// 智慧機甲研究所：學生端。教（拍照）→ 編（Scratch 積木）→ 驗（練習場在瀏覽器算，檢定在伺服器算）
// 每一題各自有照片、程式、最佳成績。題目 1 在攝影棚拍道具，題目 2 在阿嬤家裡繞著阿嬤拍。
import { api, token } from './api.js';
import { RULES, TASKS, OUTCOME, ACT_NAME, ROOM_NAME, compileProject, mission, Brain, rng } from './engine.js';
import * as VIS from './vision.js';
import * as ED from './scratch.js';
import { SCENES, makeItem, roomOf, LIGHT_OF, T2_SHOTS, T2_ROOMS, T2_POSES, t2Shot, makeT2 } from './scenes.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLOR = ['var(--pill)', 'var(--snack)', 'var(--other)'];
let TASK = TASKS.t1, CLS = Object.keys(TASK.classes);
const isHouse = () => TASK.studio === 'house';
const colorOf = c => COLOR[CLS.indexOf(c) % COLOR.length];
const POSE_NAME = { Sit: '坐著', Idle: '站著', Lie: '躺在床上', Fallen: '倒在地上', FallenSit: '跌坐在地上' };
const shotOf = id => T2_SHOTS.find(s => s.id === id);
let toastT = null;
const toast = (t, ms = 3000) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); };

/* ---------- 存檔：每一題的照片（只記拍攝參數）和程式分開存 ---------- */
const BLANK = () => ({ task: 't1', ph: {}, tab: 'teach', bin: {}, runs: 0, briefed: {}, shot: 'Sit@living', light: 'day' });
let S = BLANK(), USER = null, PROJECTS = {}, STARTERS = {}, BEST = {}, saveT = null, dirtyProj = false;
const phSaved = () => (S.ph[TASK.id] = S.ph[TASK.id] || []);
const bin = () => (CLS.includes(S.bin[TASK.id]) ? S.bin[TASK.id] : CLS[0]);
let PHOTOS = []; // 目前這一題的照片 [{ cls, pose, img, vec, n }]
const phCount = c => PHOTOS.filter(p => p.cls === c).length;
function projectsBody() { if (edReady) PROJECTS[TASK.id] = ED.projectJSON(); return JSON.stringify({ __multi: 1, ...PROJECTS }); }
const saveNow = () => {
  clearTimeout(saveT); saveT = null;
  const body = { data: S }; if (dirtyProj) { body.project = projectsBody(); dirtyProj = false; }
  return api('save', body).catch(e => toast('存檔失敗：' + e.message, 4000));
};
const save = (ms = 3000) => { clearTimeout(saveT); saveT = setTimeout(saveNow, ms); };
addEventListener('pagehide', () => { if (saveT || dirtyProj) { const body = { data: S }; if (dirtyProj) body.project = projectsBody(); api('save', body, { keepalive: true }).catch(() => {}); } flushTel(true); });
function readProjects(raw) {
  PROJECTS = {};
  if (!raw) return;
  if (raw.startsWith('{"__multi"')) { try { const o = JSON.parse(raw); for (const k in TASKS) if (typeof o[k] === 'string') PROJECTS[k] = o[k]; } catch (e) { console.warn(e); } }
  else PROJECTS.t1 = raw; // 舊版只有一個作品，就是題目 1 的
}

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
    const [d, s1, s2] = await Promise.all([api('save'), fetch('/projects/starter.json').then(r => r.text()), fetch('/projects/starter_t2.json').then(r => r.text())]);
    S = Object.assign(BLANK(), d.data || {}); STARTERS = { t1: s1, t2: s2 }; readProjects(d.project || null);
    if (typeof S.bin !== 'object' || !S.bin) S.bin = {}; // 舊存檔：bin 是字串
    if (typeof S.briefed !== 'object' || !S.briefed) S.briefed = S.briefed ? { t1: 1 } : {};
    BEST = Object.fromEntries((d.best || []).map(b => [b.task, b]));
  } catch (e) { toast('資料讀不出來：' + e.message + '。請重新整理網頁。', 8000); return; }
  $('taskSel').innerHTML = Object.values(TASKS).map((t, i) => `<option value="${t.id}">題目 ${i + 1}　${esc(t.name)}</option>`).join('');
  useTask(TASKS[S.task] ? S.task : 't1');
  $('app').hidden = false;
  ED.preload(); applyLook(); showTab(['teach', 'code', 'run'].includes(S.tab) ? S.tab : 'teach');
  loadPhotos();
  if (!S.briefed[TASK.id]) openBrief();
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

/* ---------- 換題目 ---------- */
function useTask(id) {
  TASK = TASKS[id]; CLS = Object.keys(TASK.classes); S.task = id;
  $('taskSel').value = id; ED.setClasses(Object.values(TASK.classes));
  $('studioView').hidden = isHouse(); $('houseView').hidden = !isHouse();
  $('shelf').hidden = isHouse();
  $('teachHint').textContent = isHouse() ? '選房間和阿嬤的樣子，再選一個籃子，拖曳畫面繞著阿嬤換角度，按「拍照」放進籃子。點照片可以拿掉。' : '選一個籃子，拖曳畫面換角度，按「拍照」放進籃子。點照片可以拿掉。';
  $('quizBox').innerHTML = ''; $('report').innerHTML = ''; $('stage').hidden = true;
  PHOTOS = []; renderBest(); renderTeach(); checkReady();
}
$('taskSel').onchange = async () => {
  const id = $('taskSel').value; if (id === TASK.id) return;
  if (busy) stop();
  if (edReady) PROJECTS[TASK.id] = ED.projectJSON();
  leaveHouse(); useTask(id); dirtyProj = true; save(500);
  if (edReady) { projLoading = true; await ED.loadProject(PROJECTS[id] || STARTERS[id]); setTimeout(() => { projLoading = false; }, 600); checkCode(); }
  applyLook(); showTab(S.tab); loadPhotos();
  if (!S.briefed[id]) openBrief();
};

/* ---------- 分頁 ---------- */
function showTab(t) {
  S.tab = t; if (busy) stop();
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === t);
  for (const id of ['teach', 'code', 'run']) $(id).hidden = id !== t;
  if (t === 'teach') { if (isHouse()) openHouse(); else openStudio(); } else leaveHouse();
  if (t === 'code') openEditor();
  if (t === 'run') { checkReady(); applyLook(); openStage(); }
  save();
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) showTab(b.dataset.tab); });

/* ---------- 任務說明 ---------- */
const BRIEF = {
  t1: `<h2>任務：吃藥時間</h2>
  <p>林阿嬤今年 78 歲，一個人住。醫生開了降血壓的藥給她，可是阿嬤常常忘記吃。</p>
  <p>家裡的桌上還放著維他命、糖果、餅乾和其他東西。請你教居家機甲認出阿嬤的藥：看到藥，就提醒阿嬤吃，把藥遞給她；看到別的東西，就不要亂遞。</p>
  <div class="medcard"><figure><img id="briefA" alt="阿嬤的藥"><figcaption><b>阿嬤的藥</b>白色藥罐、藍色蓋子，標籤寫著「林秀英」</figcaption></figure>
  <figure><img id="briefB" alt="維他命"><figcaption><b>小心！維他命</b>長得很像，但是橘色蓋子</figcaption></figure></div>
  <ol class="steps"><li><b>教機甲</b>　在攝影棚從不同角度拍照，教機甲分出「阿嬤的藥」「零食」「其他東西」。</li>
  <li><b>編程式</b>　決定機甲看到什麼、信心有多少的時候要怎麼做。</li>
  <li><b>出任務</b>　機甲每個小時巡一次家裡，先到練習場試試看。</li></ol>
  <p class="mute">遞錯東西給阿嬤會扣很多分。不確定的時候可以先問阿嬤，但問太多次她會累。</p>`,
  t2: `<h2>任務：阿嬤還好嗎</h2>
  <p>林阿嬤年紀大了，有時候會跌倒。家人去上班的時候，請居家機甲每個小時看看阿嬤。</p>
  <p>阿嬤跌倒了，要馬上呼叫家人。阿嬤坐著、站著，或是在床上休息，就不要吵她。</p>
  <div class="medcard"><figure><img id="briefA" alt="在床上休息"><figcaption><b>休息</b>在床上躺著</figcaption></figure>
  <figure><img id="briefB" alt="跌倒"><figcaption><b>跌倒</b>倒在地上，要呼叫家人</figcaption></figure></div>
  <ol class="steps"><li><b>教機甲</b>　到阿嬤家，從不同角度拍阿嬤「平常」「休息」「跌倒」的樣子。</li>
  <li><b>編程式</b>　決定機甲看到什麼、阿嬤在哪裡、信心有多少的時候要怎麼做。</li>
  <li><b>出任務</b>　阿嬤可能在家裡任何一個地方跌倒，先到練習場試試看。</li></ol>
  <p class="mute">沒發現阿嬤跌倒會扣很多分。沒事卻呼叫家人或一直上前詢問，也會打擾阿嬤。</p>`,
};
async function openBrief() {
  $('briefBody').innerHTML = BRIEF[TASK.id]; $('brief').showModal();
  if (TASK.id === 't1') { const st = await openStudio(); if (st) { $('briefA').src = st.propThumb('med'); $('briefB').src = st.propThumb('vitamin'); } }
  else { const st = await openStage(); if (st) { $('briefA').src = st.shootPerson({ az: 0.35, el: 0.55, k: 2.3, light: 'day' }, shotOf('Lie@bedroom')).img; $('briefB').src = st.shootPerson({ az: 0.3, el: 0.5, k: 2.2, light: 'day' }, shotOf('Fallen@living')).img; if (S.tab === 'teach' && isHouse()) openHouse(); } }
}
$('briefBtn').onclick = openBrief;
$('briefOk').onclick = () => { $('brief').close(); if (!S.briefed[TASK.id]) { S.briefed[TASK.id] = 1; save(); } };

/* ---------- 1 教機甲：題目 1 在攝影棚拍道具 ---------- */
let STUDIO = null, studioLoading = null, studioMod = null, photoN = 0;
function openStudio() {
  if (STUDIO) return Promise.resolve(STUDIO);
  if (!studioLoading) studioLoading = (async () => {
    try {
      studioMod = await import('./studio.js');
      const st = await studioMod.createStudio($('studioView'));
      STUDIO = st; $('studioMsg').hidden = true; VIS.ready().catch(() => {});
      if (!isHouse()) renderShelf();
      return st;
    } catch (e) { $('studioMsg').textContent = '攝影棚打不開：' + e.message; studioLoading = null; return null; }
  })();
  return studioLoading;
}
function seg(box, label, items, cur, fn) {
  box.innerHTML = `<span>${label}</span>`;
  for (const [k, n] of Object.entries(items)) { const b = el('button', k === cur ? 'on' : '', n); b.onclick = () => { fn(k); renderShelf(); }; box.append(b); }
}
function renderShelf() {
  const shelf = $('shelf'); shelf.innerHTML = '';
  if (isHouse()) { // 選房間、姿勢、燈光
    const cur = shotOf(S.shot) || T2_SHOTS[0], go = sh => { S.shot = sh.id; save(); if (STAGE && houseOn) STAGE.photoMode({ ...sh, light: S.light }); };
    seg($('lies'), '房間', T2_ROOMS, cur.room, k => go(t2Shot(k, cur.pose) || t2Shot(k, 'Idle')));
    const poses = Object.fromEntries(Object.entries(T2_POSES).filter(([p]) => t2Shot(cur.room, p)));
    seg($('bgs'), '阿嬤', poses, cur.pose, k => go(t2Shot(cur.room, k)));
    seg($('lights'), '燈光', LIGHT_OF, S.light, k => { S.light = k; save(); if (STAGE && houseOn) STAGE.photoMode({ ...shotOf(S.shot), light: k }); });
    return;
  }
  const st = STUDIO; if (!st) return;
  for (const id of st.ids) {
    const b = el('button', st.state.prop === id ? 'on' : '', `<img src="${st.propThumb(id)}" alt="">${esc(st.props[id].name)}`);
    b.dataset.p = id; b.onclick = () => { st.setProp(id); renderShelf(); }; shelf.append(b);
  }
  seg($('lies'), '擺法', studioMod.LIES, String(st.state.lie), k => st.setLie(k));
  seg($('lights'), '燈光', studioMod.LIGHTS, st.state.light, k => st.setLight(k));
  seg($('bgs'), '背景', studioMod.BGS, st.state.bg, k => st.setBg(k));
}

/* ---------- 1 教機甲：題目 2 在阿嬤家裡拍 ---------- */
let houseOn = false;
async function openHouse() {
  const st = await openStage(); if (!st || !isHouse() || S.tab !== 'teach' || busy) return;
  if (!shotOf(S.shot)) S.shot = 'Sit@living';
  st.attach($('houseView')); $('houseMsg').hidden = true; st.photoMode({ ...shotOf(S.shot), light: S.light }); houseOn = true;
  renderShelf(); VIS.ready().catch(() => {});
}
function leaveHouse() { if (STAGE && houseOn) { STAGE.photoMode(null); STAGE.attach($('view')); } houseOn = false; }

/* ---------- 照片：拍、重拍、算特徵 ---------- */
// 用拍攝參數重拍（存檔只記參數，畫面和特徵每次載入時重算）
async function shootPose(pose) {
  if (isHouse()) { const st = await openStage(); return st && shotOf(pose.s) ? st.shootPerson(pose, shotOf(pose.s)) : null; }
  const st = await openStudio(); return st && st.props[pose.p] ? st.shoot(pose) : null;
}
let photoLoad = 0;
async function loadPhotos() {
  const my = ++photoLoad, task = TASK.id, saved = phSaved().filter(p => p && p.pose && CLS.includes(p.cls));
  const list = [];
  for (const p of saved) { const s = await shootPose(p.pose); if (my !== photoLoad || task !== TASK.id) return; if (s) list.push({ ...p, img: s.img, rgba: s.rgba, n: ++photoN }); }
  PHOTOS = list; renderTeach(); if (S.tab === 'teach' && isHouse()) openHouse();
  for (const ph of PHOTOS) { if (!ph.vec) { try { ph.vec = await VIS.embed(ph.rgba); } catch (e) { toast('機甲的眼睛還沒準備好：' + e.message, 5000); return; } } ph.rgba = null; if (my !== photoLoad) return; }
  checkReady();
}
function renderTeach() {
  const bins = $('bins'); bins.innerHTML = '';
  for (const c of CLS) {
    const b = el('div', 'pbin' + (bin() === c ? ' on' : ''));
    b.style.setProperty('--c', colorOf(c));
    b.innerHTML = `<span class="cnt">${phCount(c)} / ${RULES.MAX_PHOTOS}</span><span class="name">${TASK.classes[c]}</span><div class="ph"></div>`;
    b.onclick = () => { S.bin[TASK.id] = c; renderTeach(); save(); };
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
  const c = bin();
  if (phCount(c) >= RULES.MAX_PHOTOS) { toast(`「${TASK.classes[c]}」最多 ${RULES.MAX_PHOTOS} 張，點照片可以拿掉一些。`); return; }
  let shot;
  if (isHouse()) { if (!STAGE || !houseOn) return; const ps = STAGE.photoPose(); shot = STAGE.shootPerson(ps, shotOf(ps.s)); }
  else { if (!STUDIO) return; shot = STUDIO.capture(); const vf = document.querySelector('.vf'); vf.classList.remove('flash'); void vf.offsetWidth; vf.classList.add('flash'); }
  const ph = { cls: c, pose: shot.pose, img: shot.img, n: ++photoN };
  PHOTOS.push(ph); syncPhotos(); telEdit(); renderTeach();
  try { ph.vec = await VIS.embed(shot.rgba); } catch (e) { toast('機甲的眼睛還沒準備好：' + e.message, 5000); }
  checkReady();
};
$('quiz').onclick = async () => {
  if (!PHOTOS.length) { toast('先拍幾張照片教機甲。'); return; }
  $('quiz').disabled = true;
  try {
    let shot, real;
    if (isHouse()) { // 隨機一個狀況：可能是沒拍過的房間或姿勢
      const st = await openStage(), ev = makeT2(Math.random); shot = st.lookPerson(ev);
      real = `${TASK.classes[ev.cls]}（${ROOM_NAME[ev.room]}${POSE_NAME[ev.grandma.pose]}）`;
      if (houseOn) st.photoMode({ ...shotOf(S.shot), light: S.light });
    } else { const st = STUDIO, ps = st.randomPose(); shot = st.shoot(ps); real = st.props[ps.p].name; }
    const vec = await VIS.embed(shot.rgba);
    const g = VIS.guess(vec, PHOTOS.filter(p => p.vec));
    const bars = CLS.map(c => `<div style="--c:${colorOf(c)}"><span>${TASK.classes[c]}</span><b><i style="width:${g.votes[c] || 0}%"></i></b><span>${g.votes[c] || 0}</span></div>`).join('');
    $('quizBox').innerHTML = `<div class="qz"><img class="big" src="${shot.img}" alt="考題"><div>
      <div class="ans">機甲說：${g.label ? `這是「${TASK.classes[g.label]}」` : '不知道'}</div>
      <div class="bars">${bars}</div>
      <div>其實是：<b>${esc(real)}</b></div>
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
      try { await ED.loadProject(PROJECTS[TASK.id] || STARTERS[TASK.id]); } catch (e) { console.warn(e); await ED.loadProject(STARTERS[TASK.id]); toast('上次的程式讀不出來，先換成範例程式', 4000); }
      setTimeout(() => { projLoading = false; }, 600);
      ED.editor.onChange = () => { if (projLoading) return; dirtyProj = true; telEdit(); save(10000); checkCode(); };
      edReady = true; $('edLoad').hidden = true; checkCode();
      setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    } catch (e) { edOpening = null; $('edLoad').textContent = e.message; }
  })();
  return edOpening;
}
const currentProject = () => edReady ? ED.projectJSON() : (PROJECTS[TASK.id] || STARTERS[TASK.id]);
function checkCode() {
  let msg = '';
  try { const ir = compileProject(currentProject()); if (!ir.turn.length) msg = '找不到「當機甲發現狀況」，機甲不知道該做什麼。'; else if (ir.notes.length) msg = ir.notes[0]; } catch (e) { msg = ''; }
  $('codeMsg').textContent = msg;
}
$('resetCode').onclick = async () => {
  if ($('resetCode').dataset.sure !== '1') { $('resetCode').dataset.sure = '1'; $('resetCode').textContent = '確定換回？再按一次'; setTimeout(() => { $('resetCode').dataset.sure = ''; $('resetCode').textContent = '換回範例程式'; }, 4000); return; }
  $('resetCode').dataset.sure = ''; $('resetCode').textContent = '換回範例程式';
  await openEditor(); projLoading = true; await ED.loadProject(STARTERS[TASK.id]); setTimeout(() => { projLoading = false; }, 600); dirtyProj = true; save(500); checkCode();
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

/* ---------- 3D 舞台（阿嬤的家）：出任務、題目 2 拍照都用它 ---------- */
let STAGE = null, stageLoading = null;
function openStage() {
  if (STAGE || stageLoading) return stageLoading;
  stageLoading = import('./stage3d.js').then(m => m.createStage($('view'))).then(st => { STAGE = st; $('viewMsg').remove(); applyLook(); return st; })
    .catch(e => { console.warn(e); $('viewMsg').textContent = '這台電腦打不開 3D 畫面，任務還是可以照常進行。'; $('houseMsg').textContent = '這台電腦打不開 3D 畫面。'; return null; });
  return stageLoading;
}

/* ---------- 3 出任務 ---------- */
let busy = false, fast = false, runId = 0;
function checkReady() {
  const ok = CLS.filter(c => PHOTOS.some(p => p.cls === c && p.vec)).length >= 2;
  $('need').textContent = ok ? '' : '先回到「教機甲」，至少拍兩類照片給機甲看。';
  $('goPractice').disabled = $('goExam').disabled = !ok || busy;
  return ok;
}
function stop() { runId++; busy = false; $('fast').hidden = true; checkReady(); }
const clock = h => `${h < 12 ? '早上' : h === 12 ? '中午' : '下午'} ${h > 12 ? h - 12 : h} 點`;
const pts = n => `${n > 0 ? '+' : ''}${n}`;
const EVT = {}, EV_IMG = {}; // 每個狀況的場景（播放用）和機甲拍到的畫面
const whereOf = sc => sc.where || `${ROOM_NAME[sc.spot.replace('Spot_', '')] || ''}`;

async function start(kind) {
  if (!checkReady() || busy) return;
  busy = true; fast = false; S.runs++; checkReady(); $('need').textContent = '';
  const my = ++runId, proj = currentProject(), task = TASK;
  let res;
  if (kind === 'exam') {
    if (saveT || dirtyProj) await saveNow();
    const photos = PHOTOS.filter(p => p.vec).map(p => ({ cls: p.cls, vec: Array.from(p.vec, x => Math.round(x * 1000) / 1000) }));
    try { res = await api('exam', { task: task.id, project: proj, photos }); }
    catch (e) { busy = false; checkReady(); $('need').textContent = e.message; return; }
    res.events.forEach((e, i) => { e.id = 'x' + i; EVT[e.id] = e.scene || { ...SCENES.t1(e.hour), item: e.item }; });
    const b = BEST[task.id] || { task: task.id, best: 0, n: 0 }; b.best = Math.max(b.best, res.score); b.n++; BEST[task.id] = b;
  } else {
    let ir; try { ir = compileProject(proj); } catch (e) { busy = false; checkReady(); $('need').textContent = '程式讀不出來，請到「編程式」看一下。'; return; }
    $('need').textContent = '機甲正在準備…';
    const stage = await openStage(); if (!stage) { busy = false; checkReady(); $('need').textContent = '阿嬤的家打不開，請重新整理網頁。'; return; }
    const pool = await practicePool(stage, S.runs * 7919);
    res = mission(task, ir, {}, pool, {}, S.runs * 7919, RULES.EVENTS, card => {
      const g = VIS.guess(card.vec, PHOTOS.filter(p => p.vec)); return { label: g.label, conf: g.conf, near: g.near.map(n => ({ id: 'p' + n.p.n, cls: n.p.cls })) };
    }, true);
    $('need').textContent = '';
    api('version', { kind: 'test', project: proj, stats: ir.stats, result: { task: task.id, score: res.score, count: res.count, photos: phSaved().length } }).catch(() => {});
  }
  save();
  $('report').innerHTML = ''; $('stage').hidden = false; $('cam').hidden = true; $('say').textContent = '出發！'; $('fast').hidden = false; $('live').textContent = '0 分'; $('clock').textContent = '';
  $('camImg').hidden = kind === 'exam'; $('camBlind').hidden = kind !== 'exam';
  const st = await openStage(); if (my !== runId) return;
  if (st) { leaveHouse(); applyLook(); st.reset(); }
  let score = 0;
  for (let i = 0; i < res.events.length; i++) {
    if (my !== runId) return;
    const ev = res.events[i], sc = EVT[ev.id];
    $('clock').textContent = `${clock(ev.hour)}　第 ${i + 1} / ${res.events.length} 個狀況`;
    $('cam').hidden = true; $('say').textContent = whereOf(sc);
    const see = () => {
      $('cam').hidden = false; if (kind !== 'exam') $('camImg').src = imgOf(ev.id);
      $('say').innerHTML = `我看到：${ev.label ? task.classes[ev.label] : '不知道'}<small>信心 ${ev.conf}</small>`;
    };
    const act = () => {
      score += ev.pts; $('live').textContent = `${score} 分`;
      $('say').innerHTML = `${esc(ev.say || ACT_NAME[ev.act])}<small><span class="chip ${ev.out}">${OUTCOME[ev.out]}　${pts(ev.pts)}</span></small>`;
    };
    if (st) { st.pov = $('pov').checked; await st.playEvent({ ...sc, act: ev.act, out: ev.out }, { fast, onSee: see, onAct: act }); }
    else { see(); await new Promise(r => setTimeout(r, fast ? 60 : 900)); act(); await new Promise(r => setTimeout(r, fast ? 60 : 900)); }
  }
  if (my !== runId) return;
  $('fast').hidden = true; $('cam').hidden = true; $('say').textContent = '任務結束';
  if (st) { st.home(true); st.clearItems(); }
  busy = false; checkReady(); report(kind, res, task); if (kind === 'exam') renderBest();
}
$('goPractice').onclick = () => start('practice');
$('goExam').onclick = () => start('exam');
$('fast').onclick = () => { fast = true; $('fast').hidden = true; };

function imgOf(id) { if (EV_IMG[id]) return EV_IMG[id]; const p = PHOTOS.find(x => 'p' + x.n === id); return p ? p.img : ''; }
// 練習場：題目 1 在那間房間的桌上放一樣東西；題目 2 阿嬤在家裡某個地方（可能是沒拍過的地方）。機甲靠近用相機看
async function practicePool(stage, seed) {
  const R = rng(seed + 17), out = [];
  for (let i = 0; i < RULES.EVENTS; i++) {
    const id = 'e' + TASK.id + seed + '_' + i, hour = 7 + i;
    let sc, shot, truth, room;
    if (TASK.id === 't2') { const ev = makeT2(R); sc = { spot: ev.spot, grandma: ev.grandma, person: ev.person }; shot = stage.lookPerson(sc); truth = ev.cls; room = ev.room; }
    else { room = roomOf('t1', hour); const item = makeItem(R, room); sc = { ...SCENES.t1(hour), item }; shot = stage.look(sc); truth = stage.items[item.p].cls; }
    EVT[id] = sc; EV_IMG[id] = shot.img;
    out.push({ id, truth, room, vec: await VIS.embed(shot.rgba) });
  }
  stage.clearItems();
  return out;
}
function report(kind, res, task) {
  const box = $('report'); box.innerHTML = '';
  const order = ['right', 'ask', 'askOver', 'fuss', 'miss', 'harm'];
  const counts = order.filter(k => res.count[k]).map(k => `<span class="chip ${k}">${OUTCOME[k]} ${res.count[k]} 次</span>`).join('');
  const verdict = kind === 'exam' ? `<b style="color:${res.score >= RULES.PASS ? 'var(--good)' : 'var(--bad)'}">${res.score >= RULES.PASS ? '通過檢定！' : '還沒通過，調整後再來一次。'}</b>` : '<b>練習場報告</b>';
  box.append(el('div', 'sum', `<div class="score">${res.score}<small> 分</small></div><div>${verdict}<div class="counts">${counts}</div></div>`));
  if (res.err || res.warn) box.append(el('div', 'note', esc(res.err || res.warn)));
  for (const ev of res.events) {
    const row = el('div', 'ev'), chip = `<span class="chip ${ev.out}">${OUTCOME[ev.out]}　${pts(ev.pts)}</span>`;
    const seen = `${ev.label ? task.classes[ev.label] : '不知道'}（信心 ${ev.conf}）`, where = ev.room ? `在${ROOM_NAME[ev.room]}，` : '';
    if (kind === 'exam') { row.style.gridTemplateColumns = '1fr'; row.innerHTML = `<div>${chip}　${clock(ev.hour)}：${where}機甲看成<b>${seen}</b>，所以${ACT_NAME[ev.act]}。</div>`; box.append(row); continue; }
    const good = ev.label === ev.truth;
    const near = good ? '' : `<div class="near">機甲覺得它最像這幾張照片：${ev.near.map(n => `<span><img src="${imgOf(n.id)}" alt="">${task.classes[n.cls]}</span>`).join('')}</div>`;
    row.innerHTML = `<img class="big" src="${imgOf(ev.id)}" alt="這次的狀況">
      <div>${chip}<div>${where}其實是<b>${task.classes[ev.truth]}</b>，機甲看成<b style="color:${good ? 'var(--good)' : 'var(--bad)'}">${seen}</b>，所以${ACT_NAME[ev.act]}。</div>${near}</div>`;
    box.append(row);
  }
}

init();
