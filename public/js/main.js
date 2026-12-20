// 智慧機甲研究所：學生端。教（挑範例）→ 編（Scratch 積木）→ 驗（練習場在瀏覽器算，檢定在伺服器算）
import { api, token } from './api.js';
import { RULES, TASKS, OUTCOME, ACT_NAME, compileProject, mission, cleanExamples, Brain, rng } from './engine.js';
import * as VIS from './vision.js';
import * as ED from './scratch.js';
import { SCENES, makeItem, roomOf } from './scenes.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLOR = ['var(--pill)', 'var(--snack)', 'var(--other)'];
const TASK = TASKS.t1, CLS = Object.keys(TASK.classes);
const colorOf = c => COLOR[CLS.indexOf(c) % COLOR.length];
let toastT = null;
const toast = (t, ms = 3000) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); };

/* ---------- 存檔 ---------- */
const BLANK = () => ({ ex: {}, ph: {}, tab: 'teach', bin: CLS[0], runs: 0 });
let S = BLANK(), USER = null, PROJECT = null, STARTER = null, BEST = {}, saveT = null, dirtyProj = false;
let cards = [], byId = {}, deckIds = new Set();
const ex = () => (S.ex[TASK.id] = S.ex[TASK.id] || Object.fromEntries(CLS.map(c => [c, []])));
// 攝影棚拍的照片：存檔只記 { cls, pose }，畫面和特徵每次載入時重拍、重算
const phSaved = () => (S.ph[TASK.id] = S.ph[TASK.id] || []);
let PHOTOS = []; // [{ cls, pose, img, vec, n }]
const phCount = c => PHOTOS.filter(p => p.cls === c).length;
const saveNow = () => {
  clearTimeout(saveT); saveT = null;
  const body = { data: S }; if (dirtyProj && ED.editor.vm) { body.project = ED.projectJSON(); PROJECT = body.project; dirtyProj = false; }
  return api('save', body).catch(e => toast('存檔失敗：' + e.message, 4000));
};
const save = (ms = 3000) => { clearTimeout(saveT); saveT = setTimeout(saveNow, ms); };
addEventListener('pagehide', () => { if (saveT) { const body = { data: S }; if (dirtyProj && ED.editor.vm) body.project = ED.projectJSON(); api('save', body, { keepalive: true }).catch(() => {}); } flushTel(true); });

/* ---------- 學習歷程：編輯時間、修改次數 ---------- */
const TEL = { active_ms: 0, edits: 0, last: 0 };
function telEdit() { const n = Date.now(); if (TEL.last && n - TEL.last < 30000) TEL.active_ms += n - TEL.last; TEL.last = n; TEL.edits++; }
function flushTel(keep) {
  if (!USER || (!TEL.active_ms && !TEL.edits)) return;
  const body = { active_ms: TEL.active_ms, edits: TEL.edits }; TEL.active_ms = 0; TEL.edits = 0;
  api('telemetry', body, { keepalive: !!keep }).catch(() => {});
}
setInterval(() => flushTel(), 60000);

/* ---------- 登入 ---------- */
async function init() {
  try { USER = (await api('me')).user; } catch (e) { USER = null; }
  if (!USER) { $('login').hidden = false; $('app').hidden = true; return; }
  $('login').hidden = true; $('who').textContent = USER.name;
  try {
    const [d, c, st] = await Promise.all([api('save'), fetch(TASK.data).then(r => r.json()), fetch('/projects/starter.json').then(r => r.text())]);
    S = Object.assign(BLANK(), d.data || {}); PROJECT = d.project || null; STARTER = st;
    BEST = Object.fromEntries((d.best || []).map(b => [b.task, b]));
    cards = c; byId = Object.fromEntries(c.map(x => [x.id, x])); deckIds = new Set(c.filter(x => x.pool === 'deck').map(x => x.id));
    S.ex[TASK.id] = cleanExamples(TASK, S.ex[TASK.id], deckIds);
    if (!CLS.includes(S.bin)) S.bin = CLS[0];
  } catch (e) { toast('資料讀不出來：' + e.message + '。請重新整理網頁。', 8000); return; }
  $('app').hidden = false; $('taskName').textContent = TASK.name;
  ED.preload(); renderBest(); renderTeach(); applyLook(); showTab(['teach', 'code', 'run'].includes(S.tab) ? S.tab : 'teach');
  openStudio(); // 不管停在哪一頁，都先在背景把攝影棚和照片準備好
  if (!S.briefed) openBrief();
}
$('lform').addEventListener('submit', async e => {
  e.preventDefault(); $('lmsg').textContent = '';
  try { const d = await api('login', { login: $('lid').value.trim(), pw: $('lpw').value }); token.set(d.token); $('lpw').value = ''; init(); }
  catch (err) { $('lmsg').textContent = err.message; }
});
$('out').onclick = async () => { if (saveT || dirtyProj) await saveNow(); flushTel(); await api('logout', {}).catch(() => {}); token.set(null); location.reload(); };
function renderBest() {
  const b = BEST[TASK.id], n = $('best');
  n.hidden = !b; if (!b) return;
  n.textContent = b.best >= RULES.PASS ? `已通過・最高 ${b.best} 分` : `最高 ${b.best} 分`; n.classList.toggle('ok', b.best >= RULES.PASS);
}

/* ---------- 分頁 ---------- */
function showTab(t) {
  S.tab = t; if (busy) stop();
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === t);
  for (const id of ['teach', 'code', 'run']) $(id).hidden = id !== t;
  if (t === 'teach') openStudio();
  if (t === 'code') openEditor();
  if (t === 'run') { checkReady(); applyLook(); openStage(); }
  save();
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) showTab(b.dataset.tab); });

/* ---------- 任務說明 ---------- */
async function openBrief() {
  $('brief').showModal();
  const st = await openStudio();
  if (st) { $('briefMed').src = st.propThumb('med'); $('briefVit').src = st.propThumb('vitamin'); }
}
$('briefBtn').onclick = openBrief;
$('briefOk').onclick = () => { $('brief').close(); if (!S.briefed) { S.briefed = 1; save(); } };

/* ---------- 1 教機甲：攝影棚 ---------- */
let STUDIO = null, studioLoading = null, studioMod = null, photoN = 0;
function openStudio() {
  if (STUDIO) return Promise.resolve(STUDIO);
  if (!studioLoading) studioLoading = (async () => {
    try {
      studioMod = await import('./studio.js');
      const st = await studioMod.createStudio($('studioView'));
      STUDIO = st; $('studioMsg').hidden = true;
      $('shelf').innerHTML = '';
      for (const id of st.ids) {
        const b = el('button', '', `<img src="${st.propThumb(id)}" alt="">${esc(st.props[id].name)}`); b.dataset.p = id;
        b.onclick = () => { st.setProp(id); renderStudioOpts(); };
        $('shelf').append(b);
      }
      renderStudioOpts(); VIS.ready().catch(() => {});
      // 把之前拍過的照片重拍一次（只存了拍攝參數）
      PHOTOS = phSaved().filter(p => p && st.props[p.pose?.p] && CLS.includes(p.cls)).map(p => ({ ...p, img: st.shoot(p.pose).img, n: ++photoN }));
      renderTeach();
      for (const ph of PHOTOS) if (!ph.vec) { ph.vec = await VIS.embed(st.shoot(ph.pose).rgba); }
      checkReady();
      return st;
    } catch (e) { $('studioMsg').textContent = '攝影棚打不開：' + e.message; studioLoading = null; return null; }
  })();
  return studioLoading;
}
function renderStudioOpts() {
  const st = STUDIO; if (!st) return;
  for (const b of $('shelf').children) b.classList.toggle('on', b.dataset.p === st.state.prop);
  const seg = (box, label, items, cur, fn) => {
    box.innerHTML = `<span>${label}</span>`;
    for (const [k, n] of Object.entries(items)) { const b = el('button', k === cur ? 'on' : '', n); b.onclick = () => { fn(k); renderStudioOpts(); }; box.append(b); }
  };
  seg($('lies'), '擺法', studioMod.LIES, String(st.state.lie), k => st.setLie(k));
  seg($('lights'), '燈光', studioMod.LIGHTS, st.state.light, k => st.setLight(k));
  seg($('bgs'), '背景', studioMod.BGS, st.state.bg, k => st.setBg(k));
}
function renderTeach() {
  const bins = $('bins'); bins.innerHTML = '';
  for (const c of CLS) {
    const b = el('div', 'pbin' + (S.bin === c ? ' on' : ''));
    b.style.setProperty('--c', colorOf(c));
    b.innerHTML = `<span class="cnt">${phCount(c)} / ${RULES.MAX_PHOTOS}</span><span class="name">${TASK.classes[c]}</span><div class="ph"></div>`;
    b.onclick = () => { S.bin = c; renderTeach(); save(); };
    for (const ph of PHOTOS.filter(p => p.cls === c)) {
      const im = el('img'); im.src = ph.img; im.alt = '照片'; im.title = '拿掉這張';
      im.onclick = e => { e.stopPropagation(); PHOTOS = PHOTOS.filter(p => p !== ph); syncPhotos(); telEdit(); renderTeach(); checkReady(); };
      b.querySelector('.ph').append(im);
    }
    bins.append(b);
  }
}
function syncPhotos() { S.ph[TASK.id] = PHOTOS.map(p => ({ cls: p.cls, pose: p.pose })); save(); }
$('snap').onclick = async () => {
  const st = STUDIO; if (!st) return;
  if (phCount(S.bin) >= RULES.MAX_PHOTOS) { toast(`「${TASK.classes[S.bin]}」最多 ${RULES.MAX_PHOTOS} 張，點照片可以拿掉一些。`); return; }
  const shot = st.capture(), ph = { cls: S.bin, pose: shot.pose, img: shot.img, n: ++photoN };
  const vf = document.querySelector('.vf'); vf.classList.remove('flash'); void vf.offsetWidth; vf.classList.add('flash');
  PHOTOS.push(ph); syncPhotos(); telEdit(); renderTeach();
  try { ph.vec = await VIS.embed(shot.rgba); } catch (e) { toast('機甲的眼睛還沒準備好：' + e.message, 5000); }
  checkReady();
};
$('quiz').onclick = async () => {
  const st = STUDIO; if (!st) return;
  if (!PHOTOS.length) { toast('先拍幾張照片教機甲。'); return; }
  $('quiz').disabled = true;
  try {
    const ps = st.randomPose(), shot = st.shoot(ps), vec = await VIS.embed(shot.rgba);
    await Promise.all(PHOTOS.filter(p => !p.vec).map(async p => { p.vec = await VIS.embed(st.shoot(p.pose).rgba); }));
    const g = VIS.guess(vec, PHOTOS), real = st.props[ps.p];
    const bars = CLS.map(c => `<div style="--c:${colorOf(c)}"><span>${TASK.classes[c]}</span><b><i style="width:${g.votes[c] || 0}%"></i></b><span>${g.votes[c] || 0}</span></div>`).join('');
    $('quizBox').innerHTML = `<div class="qz"><img class="big" src="${shot.img}" alt="考題"><div>
      <div class="ans">機甲說：${g.label ? `這是「${TASK.classes[g.label]}」` : '不知道'}</div>
      <div class="bars">${bars}</div>
      <div>其實是：<b>${esc(real.name)}</b></div>
      <div class="near">最像的照片：${g.near.map(n => `<img src="${n.p.img}" alt="">`).join('')}</div></div></div>`;
  } catch (e) { toast('機甲的眼睛還沒準備好：' + e.message, 5000); }
  $('quiz').disabled = false;
};

/* ---------- 2 編程式 ---------- */
let edReady = false, edOpening = null, projLoading = false;
function openEditor() {
  if (edReady) { setTimeout(() => window.dispatchEvent(new Event('resize')), 50); return edOpening; }
  if (edOpening) return edOpening;
  edOpening = (async () => {
    try {
      await ED.mount($('edSlot'));
      projLoading = true;
      try { await ED.loadProject(PROJECT || STARTER); } catch (e) { console.warn(e); await ED.loadProject(STARTER); toast('上次的程式讀不出來，先換成範例程式', 4000); }
      setTimeout(() => { projLoading = false; }, 600);
      ED.editor.onChange = () => { if (projLoading) return; dirtyProj = true; telEdit(); save(10000); checkCode(); };
      edReady = true; $('edLoad').hidden = true; checkCode();
      setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    } catch (e) { edOpening = null; $('edLoad').textContent = e.message; }
  })();
  return edOpening;
}
const currentProject = () => edReady ? ED.projectJSON() : (PROJECT || STARTER);
function checkCode() {
  let msg = '';
  try { const ir = compileProject(currentProject()); if (!ir.turn.length) msg = '找不到「當機甲發現狀況」，機甲不知道該做什麼。'; else if (ir.notes.length) msg = ir.notes[0]; } catch (e) { msg = ''; }
  $('codeMsg').textContent = msg;
}
$('resetCode').onclick = async () => {
  if ($('resetCode').dataset.sure !== '1') { $('resetCode').dataset.sure = '1'; $('resetCode').textContent = '確定換回？再按一次'; setTimeout(() => { $('resetCode').dataset.sure = ''; $('resetCode').textContent = '換回範例程式'; }, 4000); return; }
  $('resetCode').dataset.sure = ''; $('resetCode').textContent = '換回範例程式';
  await openEditor(); projLoading = true; await ED.loadProject(STARTER); setTimeout(() => { projLoading = false; }, 600); dirtyProj = true; save(500); checkCode();
};
// 機甲換裝：照「當機甲換裝」裡的積木上色
function lookOf() {
  try { return new Brain(compileProject(currentProject()), 1).paint().look || {}; } catch (e) { return {}; }
}
function applyLook() {
  const look = lookOf();
  $('botName').textContent = look.name ? `機甲：${look.name}` : '';
  if (STAGE) STAGE.setLook(look);
}

/* ---------- 3D 舞台：第一次出任務時才載入 ---------- */
let STAGE = null, stageLoading = null;
function openStage() {
  if (STAGE || stageLoading) return stageLoading;
  stageLoading = import('./stage3d.js').then(m => m.createStage($('view'))).then(st => { STAGE = st; $('viewMsg').remove(); applyLook(); return st; })
    .catch(e => { console.warn(e); $('viewMsg').textContent = '這台電腦打不開 3D 畫面，任務還是可以照常進行。'; return null; });
  return stageLoading;
}

/* ---------- 3 出任務 ---------- */
let busy = false, fast = false, runId = 0;
function checkReady() {
  const ok = CLS.filter(c => PHOTOS.some(p => p.cls === c && p.vec)).length >= 2;
  $('need').textContent = ok ? '' : '先回到「教機甲」，至少拍兩類東西給機甲看。';
  $('goPractice').disabled = $('goExam').disabled = !ok || busy;
  return ok;
}
function stop() { runId++; busy = false; $('fast').hidden = true; checkReady(); }
const clock = h => `${h < 12 ? '早上' : h === 12 ? '中午' : '下午'} ${h > 12 ? h - 12 : h} 點`;
const pts = n => `${n > 0 ? '+' : ''}${n}`;

async function start(kind) {
  if (!checkReady() || busy) return;
  busy = true; fast = false; S.runs++; checkReady(); $('need').textContent = '';
  const my = ++runId, proj = currentProject();
  let res;
  if (kind === 'exam') {
    if (saveT || dirtyProj) await saveNow();
    const studio = await openStudio(); if (studio) await Promise.all(PHOTOS.filter(p => !p.vec).map(async p => { p.vec = await VIS.embed(studio.shoot(p.pose).rgba); }));
    const photos = PHOTOS.filter(p => p.vec).map(p => ({ cls: p.cls, vec: Array.from(p.vec, x => Math.round(x * 1000) / 1000) }));
    try { res = await api('exam', { task: TASK.id, project: proj, photos }); res.events.forEach((e, i) => { e.id = 'x' + i; ITEMS[e.id] = e.item; }); }
    catch (e) { busy = false; checkReady(); $('need').textContent = e.message; return; }
    const b = BEST[TASK.id] || { task: TASK.id, best: 0, n: 0 }; b.best = Math.max(b.best, res.score); b.n++; BEST[TASK.id] = b;
  } else {
    let ir; try { ir = compileProject(proj); } catch (e) { busy = false; checkReady(); $('need').textContent = '程式讀不出來，請到「編程式」看一下。'; return; }
    $('need').textContent = '機甲正在準備…';
    const stage = await openStage(); if (!stage) { busy = false; checkReady(); $('need').textContent = '阿嬤的家打不開，請重新整理網頁。'; return; }
    const pool = await practicePool(stage, S.runs * 7919);
    res = mission(TASK, ir, {}, pool, {}, S.runs * 7919, RULES.EVENTS, card => {
      const g = VIS.guess(card.vec, PHOTOS); return { label: g.label, conf: g.conf, near: g.near.map(n => ({ id: 'p' + n.p.n, cls: n.p.cls })) };
    }, true);
    $('need').textContent = '';
    api('version', { kind: 'test', project: proj, stats: ir.stats, result: { task: TASK.id, score: res.score, count: res.count, photos: phSaved().length } }).catch(() => {});
  }
  save();
  $('report').innerHTML = ''; $('stage').hidden = false; $('cam').hidden = true; $('say').textContent = '出發！'; $('fast').hidden = false; $('live').textContent = '0 分'; $('clock').textContent = '';
  $('camImg').hidden = kind === 'exam'; $('camBlind').hidden = kind !== 'exam';
  const st = await openStage(); if (my !== runId) return;
  if (st) { applyLook(); st.reset(); }
  let score = 0;
  for (let i = 0; i < res.events.length; i++) {
    if (my !== runId) return;
    const ev = res.events[i], sc = SCENES[TASK.id](ev.hour);
    $('clock').textContent = `${clock(ev.hour)}　第 ${i + 1} / ${res.events.length} 個狀況`;
    $('cam').hidden = true; $('say').textContent = sc.where;
    const see = () => {
      $('cam').hidden = false; if (kind !== 'exam') $('camImg').src = imgOf(ev.id);
      $('say').innerHTML = `我看到：${ev.label ? TASK.classes[ev.label] : '不知道'}<small>信心 ${ev.conf}</small>`;
    };
    const act = () => {
      score += ev.pts; $('live').textContent = `${score} 分`;
      $('say').innerHTML = `${esc(ev.say || ACT_NAME[ev.act])}<small><span class="chip ${ev.out}">${OUTCOME[ev.out]}　${pts(ev.pts)}</span></small>`;
    };
    if (st) { st.pov = $('pov').checked; await st.playEvent({ ...sc, item: ITEMS[ev.id], act: ev.act, out: ev.out }, { fast, onSee: see, onAct: act }); }
    else { see(); await new Promise(r => setTimeout(r, fast ? 60 : 900)); act(); await new Promise(r => setTimeout(r, fast ? 60 : 900)); }
  }
  if (my !== runId) return;
  $('fast').hidden = true; $('cam').hidden = true; $('say').textContent = '任務結束';
  if (st) { st.home(true); st.clearItems(); }
  busy = false; checkReady(); report(kind, res); if (kind === 'exam') renderBest();
}
$('goPractice').onclick = () => start('practice');
$('goExam').onclick = () => start('exam');
$('fast').onclick = () => { fast = true; $('fast').hidden = true; };

// 練習場的狀況：用攝影棚隨機擺出道具（角度、遠近、燈光、背景都不一樣）
const EV_IMG = {};
function imgOf(id) { if (EV_IMG[id]) return EV_IMG[id]; const p = PHOTOS.find(x => 'p' + x.n === id); return p ? p.img : (byId[id] && byId[id].img) || ''; }
// 練習場：每個時段在那間房間的桌上放一樣東西（角度、位置都不一樣），機甲靠近用相機看
const ITEMS = {};
async function practicePool(stage, seed) {
  const R = rng(seed + 17), out = [];
  for (let i = 0; i < RULES.EVENTS; i++) {
    const hour = 7 + i, sc = SCENES[TASK.id](hour), item = makeItem(R, roomOf(TASK.id, hour)), shot = stage.look({ ...sc, item }), id = 'e' + seed + '_' + i;
    ITEMS[id] = item; EV_IMG[id] = shot.img;
    out.push({ id, truth: stage.items[item.p].cls, vec: await VIS.embed(shot.rgba) });
  }
  stage.clearItems();
  return out;
}
function report(kind, res) {
  const box = $('report'); box.innerHTML = '';
  const order = ['right', 'ask', 'askOver', 'fuss', 'miss', 'harm'];
  const counts = order.filter(k => res.count[k]).map(k => `<span class="chip ${k}">${OUTCOME[k]} ${res.count[k]} 次</span>`).join('');
  const verdict = kind === 'exam' ? `<b style="color:${res.score >= RULES.PASS ? 'var(--good)' : 'var(--bad)'}">${res.score >= RULES.PASS ? '通過檢定！' : '還沒通過，調整後再來一次。'}</b>` : '<b>練習場報告</b>';
  box.append(el('div', 'sum', `<div class="score">${res.score}<small> 分</small></div><div>${verdict}<div class="counts">${counts}</div></div>`));
  if (res.err || res.warn) box.append(el('div', 'note', esc(res.err || res.warn)));
  for (const ev of res.events) {
    const row = el('div', 'ev'), chip = `<span class="chip ${ev.out}">${OUTCOME[ev.out]}　${pts(ev.pts)}</span>`;
    const seen = `${ev.label ? TASK.classes[ev.label] : '不知道'}（信心 ${ev.conf}）`;
    if (kind === 'exam') { row.style.gridTemplateColumns = '1fr'; row.innerHTML = `<div>${chip}　${clock(ev.hour)}：機甲看成<b>${seen}</b>，所以${ACT_NAME[ev.act]}。</div>`; box.append(row); continue; }
    const good = ev.label === ev.truth;
    const near = good ? '' : `<div class="near">機甲覺得它最像這幾張範例：${ev.near.map(n => `<span><img src="${imgOf(n.id)}" alt="">${TASK.classes[n.cls]}</span>`).join('')}</div>`;
    row.innerHTML = `<img class="big" src="${imgOf(ev.id)}" alt="這次的狀況">
      <div>${chip}<div>其實是<b>${TASK.classes[ev.truth]}</b>，機甲看成<b style="color:${good ? 'var(--good)' : 'var(--bad)'}">${seen}</b>，所以${ACT_NAME[ev.act]}。</div>${near}</div>`;
    box.append(row);
  }
}

init();
