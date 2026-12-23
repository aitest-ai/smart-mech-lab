// 智慧機甲研究所：學生端。教（拍照）→ 編（Scratch 積木）→ 驗（練習場在瀏覽器算，檢定在伺服器算）
// 每一題各自有照片、程式、最佳成績。題目 1 在攝影棚拍道具，題目 2 在阿嬤家裡繞著阿嬤拍。
import { api, token } from './api.js';
import { RULES, TASKS, OUTCOME, ACT_NAME, ROOM_NAME, compileProject, mission, Brain, rng, passOf } from './engine.js';
import * as VIS from './vision.js';
import * as ED from './scratch.js';
import * as SFX from './sfx.js';
import { SCENES, makeItem, roomOf, LIGHT_OF, T2_SHOTS, T2_ROOMS, T2_POSES, t2Shot, makeT2, LOOKS, T3_TRAIN, T3_NEW, makeT3, T4_ITEMS, makeT4, T5_ITEMS, makeT5 } from './scenes.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLOR = ['var(--pill)', 'var(--snack)', 'var(--other)'];
let TASK = TASKS.t1, CLS = Object.keys(TASK.classes);
const isDoor = () => TASK.studio === 'door', isHouse = () => TASK.studio === 'house' || isDoor(), isItems = () => isHouse() && !!TASK.perItem, isCat = () => TASK.id === 't5', itemSrc = () => isDoor() ? LOOKS : isCat() ? T5_ITEMS : T4_ITEMS, lookKey = () => isDoor() ? 'look' : isCat() ? 'look5' : 'look4'; // 都在 3D 的家裡拍；題目 3 拍門口的人
const colorOf = c => COLOR[CLS.indexOf(c) % COLOR.length];
const POSE_NAME = { Sit: '坐著', Idle: '站著', Lie: '躺在床上', Fallen: '倒在地上', FallenSit: '跌坐在地上' };
const shotOf = id => T2_SHOTS.find(s => s.id === id);
let toastT = null;
const toast = (t, ms = 3000) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); };

/* ---------- 存檔：每一題的照片（只記拍攝參數）和程式分開存 ---------- */
const BLANK = () => ({ task: 't1', ph: {}, tab: 'teach', bin: {}, runs: 0, briefed: {}, shot: 'Sit@living', light: 'day', quiz: {}, look: 'son_a', look4: 'pa_Sit', look5: 'cat_sit' });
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
    const [d, s1, s2, s3, s5] = await Promise.all([api('save'), fetch('/projects/starter.json').then(r => r.text()), fetch('/projects/starter_t2.json').then(r => r.text()), fetch('/projects/starter_t3.json').then(r => r.text()), fetch('/projects/starter_t5.json').then(r => r.text())]);
    S = Object.assign(BLANK(), d.data || {}); STARTERS = { t1: s1, t2: s2, t3: s3, t4: s2, t5: s5 }; readProjects(d.project || null);
    if (typeof S.bin !== 'object' || !S.bin) S.bin = {}; // 舊存檔：bin 是字串
    if (typeof S.quiz !== 'object' || !S.quiz) S.quiz = {};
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
  n.textContent = b.best >= passOf(TASK) ? `已通過・最高 ${b.best} 分` : `最高 ${b.best} 分`; n.classList.toggle('ok', b.best >= passOf(TASK));
}

/* ---------- 換題目 ---------- */
// 題目 4 第一次打開：把題目 2 教阿嬤的照片和程式帶過來
function bringFrom() {
  if (S.ph.t4) return; const n = {}, out = [];
  for (const p of S.ph.t2 || []) { const s = p && p.pose && shotOf(p.pose.s), id = s && 'ma_' + s.pose; if (!T4_ITEMS[id] || T4_ITEMS[id].cls !== p.cls || (n[id] = (n[id] || 0) + 1) > TASKS.t4.perItem) continue; const { s: _s, ...r } = p.pose; out.push({ cls: p.cls, pose: { p: id, ...r } }); }
  S.ph.t4 = out; if (!PROJECTS.t4 && PROJECTS.t2) { PROJECTS.t4 = PROJECTS.t2; dirtyProj = true; } save();
}
function useTask(id) {
  TASK = TASKS[id]; CLS = Object.keys(TASK.classes); S.task = id; $('passN').textContent = passOf(TASK);
  if (id === 't4') bringFrom();
  $('taskSel').value = id; ED.setClasses(Object.values(TASK.classes), TASK.actions, id === 't2' || id === 't4', !!TASK.temp); if (STAGE) STAGE.setDoorTask(isDoor());
  $('studioView').hidden = isHouse(); $('houseView').hidden = !isHouse();
  $('teachHint').textContent = isHouse() && !isItems() ? '選房間、阿嬤的樣子和籃子。按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。' : isCat() ? '選一隻貓，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。' : isItems() ? '選一個人，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。' : '選一樣東西，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。';
  stopBurst(); renderQuiz(null); $('report').innerHTML = ''; $('tl').innerHTML = ''; $('live').textContent = ''; $('clock').textContent = '';
  PHOTOS = []; renderBest(); renderTeach(); checkReady();
  if (!isHouse() && STUDIO) renderShelf(); // 從題目 2 換回來時，選項要換回攝影棚的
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
  S.tab = t; if (busy) stop(); stopBurst();
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === t);
  for (const id of ['teach', 'code', 'run']) $(id).hidden = id !== t;
  if (t === 'teach') { if (isHouse()) openHouse(); else openStudio(); } else leaveHouse();
  studioRun();
  if (t === 'code') openEditor();
  if (t === 'run') { checkReady(); applyLook(); idleStage(); }
  save();
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) showTab(b.dataset.tab); });

/* ---------- 任務說明 ---------- */
const BRIEF = {
  t1: `<img class="hero" src="/img/brief_t1.jpg" alt="機甲把藥遞給阿嬤"><div class="bd"><h2>吃藥時間</h2>
  <p>林阿嬤 78 歲，一個人住，常常忘記吃降血壓的藥。請你教居家機甲認出她的藥，提醒她吃。</p>
  <div class="medcard"><figure><img id="briefA" alt="阿嬤的藥"><figcaption><b>阿嬤的藥</b>藍色蓋子，標籤寫著「林秀英」</figcaption></figure>
  <figure><img id="briefB" alt="維他命"><figcaption><b>小心！維他命</b>長得很像，但是橘色蓋子</figcaption></figure></div>
  <ol class="steps"><li><b>教機甲</b>幫每樣東西拍照</li><li><b>編程式</b>決定看到什麼要做什麼</li><li><b>出任務</b>先練習，再挑戰檢定</li></ol>
  <p class="mute">遞錯東西會扣很多分。不確定可以先問阿嬤，但不能問太多次。</p></div>`,
  t2: `<img class="hero" src="/img/brief_t2.jpg" alt="機甲看著阿嬤"><div class="bd"><h2>阿嬤還好嗎</h2>
  <p>家人上班的時候，請居家機甲每個小時去看看阿嬤。她跌倒了，要馬上呼叫家人；她沒事，就不要吵她。</p>
  <div class="medcard"><figure><img id="briefA" alt="在床上休息"><figcaption><b>休息</b>在床上躺著</figcaption></figure>
  <figure><img id="briefB" alt="跌倒"><figcaption><b>跌倒</b>倒在地上，要呼叫家人</figcaption></figure></div>
  <ol class="steps"><li><b>教機甲</b>拍下阿嬤的各種樣子</li><li><b>編程式</b>決定看到什麼要做什麼</li><li><b>出任務</b>先練習，再挑戰檢定</li></ol>
  <p class="mute">沒發現阿嬤跌倒會扣很多分。沒事卻呼叫家人，也會打擾她。</p></div>`,
  t4: `<img class="hero" src="/img/brief_t4.jpg" alt="阿公側躺看電視"><div class="bd"><h2>阿公來作客</h2>
  <p>阿公來住幾天，一樣請機甲看看他有沒有跌倒。你在題目 2 教阿嬤的照片和程式，都帶過來了。</p>
  <p>可是阿公有自己的習慣，機甲還認得出來嗎？</p>
  <div class="medcard"><figure><img id="briefA" alt="側躺看電視"><figcaption><b>平常</b>側躺看電視</figcaption></figure>
  <figure><img id="briefB" alt="睡涼蓆"><figcaption><b>休息</b>鋪涼蓆睡午覺</figcaption></figure></div>
  <ol class="steps"><li><b>考考機甲</b>看看阿嬤和阿公各對幾題</li><li><b>教機甲</b>認錯的再補拍</li><li><b>出任務</b>兩個人都要照顧好</li></ol></div>`,
  t5: `<img class="hero" src="/img/brief_t5.jpg" alt="機甲對著貓的海報倒飼料"><div class="bd"><h2>機甲被騙了</h2>
  <p>阿嬤養了一隻貓，叫橘子。機甲看到橘子要倒飼料；孫女亂丟的貓玩偶，要收進玩具箱，免得阿嬤踩到。</p>
  <p>可是機甲昨天竟然對著海報倒飼料！</p>
  <div class="medcard m3"><figure><img id="briefA" alt="真的貓"><figcaption><b>真的貓</b>倒飼料</figcaption></figure>
  <figure><img id="briefB" alt="貓玩偶"><figcaption><b>貓玩偶</b>收進玩具箱</figcaption></figure>
  <figure><img id="briefC" alt="貓的圖片"><figcaption><b>貓的圖片</b>不用理它</figcaption></figure></div>
  <ol class="steps"><li><b>教機甲</b>三種貓都拍給它看</li><li><b>編程式</b>多了新積木「溫度」</li><li><b>出任務</b>先練習，再挑戰檢定</li></ol>
  <p class="mute">把真的橘子塞進玩具箱，會扣很多分。</p></div>`,
  t3: `<img class="hero" src="/img/brief_t3.jpg" alt="機甲幫忙應門"><div class="bd"><h2>誰在門口</h2>
  <p>門鈴響了，機甲先用門鈴鏡頭看看是誰，再決定要不要開門。</p>
  <div class="medcard m3"><figure><img id="briefA" alt="家人"><figcaption><b>家人</b>開門</figcaption></figure>
  <figure><img id="briefB" alt="送貨員"><figcaption><b>送貨員</b>請阿嬤來簽收</figcaption></figure>
  <figure><img id="briefC" alt="不認識的人"><figcaption><b>不認識的人</b>不開門，通知家人</figcaption></figure></div>
  <ol class="steps"><li><b>教機甲</b>拍下每個人的樣子</li><li><b>編程式</b>決定看到誰要做什麼</li><li><b>出任務</b>先練習，再挑戰檢定</li></ol>
  <p class="mute">有些人會換衣服、戴口罩。機甲信心低的時候，先請阿嬤確認比較安全。</p></div>`,
};
async function openBrief() {
  $('briefBody').innerHTML = BRIEF[TASK.id]; $('brief').showModal();
  if (TASK.id === 't4') { const st = await openStage(); if (st && TASK.id === 't4') for (const [i, l] of [['briefA', 'pa_FloorSit'], ['briefB', 'pa_Side']]) $(i).src = shootItem(st, { p: l, az: 0.35, el: 0.5, k: 1.9, light: 'day' }).img; }
  else if (isCat()) { const st = await openStage(); if (st && isCat()) for (const [i, l] of [['briefA', 'cat_sit'], ['briefB', 'toy_sit'], ['briefC', 'pic_stand']]) $(i).src = shootItem(st, { p: l, az: 0.3, el: 0.2, k: 1.7, light: 'day' }).img; }
  else if (isDoor()) { const st = await openStage(); if (st && isDoor()) for (const [i, l] of [['briefA', 'dau_a'], ['briefB', 'cou_a'], ['briefC', 'man_a']]) $(i).src = st.shootLook({ p: l, az: 0.25, el: 0.12, k: 1.6, light: 'day' }).img; }
  else if (TASK.id === 't1') { const st = await openStudio(); if (st) { $('briefA').src = st.propThumb('med'); $('briefB').src = st.propThumb('vitamin'); } }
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
      if (!isHouse()) { renderShelf(); renderTeach(); }
      studioRun();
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
  if (isItems()) { $('lies').innerHTML = $('bgs').innerHTML = ''; seg($('lights'), '燈光', LIGHT_OF, S.light, k => { stopBurst(); S.light = k; save(); showLook(); }); return; }
  if (isHouse()) { // 選房間、姿勢、燈光
    const cur = shotOf(S.shot) || T2_SHOTS[0], go = sh => { stopBurst(); S.shot = sh.id; save(); if (STAGE && houseOn) STAGE.photoMode({ ...sh, light: S.light }); };
    seg($('lies'), '房間', T2_ROOMS, cur.room, k => go(t2Shot(k, cur.pose) || t2Shot(k, 'Idle')));
    const poses = Object.fromEntries(Object.entries(T2_POSES).filter(([p]) => t2Shot(cur.room, p)));
    seg($('bgs'), '阿嬤', poses, cur.pose, k => go(t2Shot(cur.room, k)));
    seg($('lights'), '燈光', LIGHT_OF, S.light, k => { S.light = k; save(); if (STAGE && houseOn) STAGE.photoMode({ ...shotOf(S.shot), light: k }); });
    return;
  }
  const st = STUDIO; if (!st) return;
  seg($('lies'), '擺法', studioMod.LIES, String(st.state.lie), k => { stopBurst(); st.setLie(k); });
  seg($('lights'), '燈光', studioMod.LIGHTS, st.state.light, k => st.setLight(k));
  seg($('bgs'), '背景', studioMod.BGS, st.state.bg, k => st.setBg(k));
}

// 攝影棚只有看得到的時候才一直算繪，老電腦比較不會卡
function studioRun() { if (STUDIO) { if (!isHouse() && S.tab === 'teach') STUDIO.start(); else STUDIO.stop(); } }

/* ---------- 1 教機甲：題目 2 在阿嬤家裡拍 ---------- */
let houseOn = false;
async function openHouse() {
  const st = await openStage(); if (!st || !isHouse() || S.tab !== 'teach' || busy) return;
  if (!shotOf(S.shot)) S.shot = 'Sit@living'; if (!LOOKS[S.look]) S.look = 'son_a'; if (!T4_ITEMS[S.look4]) S.look4 = 'pa_Sit'; if (!T5_ITEMS[S.look5]) S.look5 = 'cat_sit';
  st.attach($('houseView')); $('houseMsg').hidden = true; houseOn = true; if (isItems()) { showLook(); renderTeach(); } else st.photoMode({ ...shotOf(S.shot), light: S.light });
  renderShelf(); VIS.ready().catch(() => {});
}
const showLook = () => { if (STAGE && houseOn) STAGE.photoMode(isDoor() ? { look: S.look, light: S.light } : isCat() ? { thing: { p: S.look5, place: T5_ITEMS[S.look5].home, yaw: 0 }, light: S.light } : { ...T4_ITEMS[S.look4], p: S.look4, light: S.light }); };
const shootItem = (st, ps) => isDoor() ? st.shootLook(ps) : isCat() ? st.shootThing(ps) : st.shootPerson(ps, T4_ITEMS[ps.p]); // 用拍攝參數拍某個人
function leaveHouse() { if (STAGE && houseOn) { STAGE.photoMode(null); STAGE.attach($('view')); } houseOn = false; }

/* ---------- 照片：拍、重拍、算特徵 ---------- */
// 用拍攝參數重拍（存檔只記參數，畫面和特徵每次載入時重算）
async function shootPose(pose) {
  if (isItems()) { const st = await openStage(); return st && itemSrc()[pose.p] ? shootItem(st, pose) : null; }
  if (isHouse()) { const st = await openStage(); return st && shotOf(pose.s) ? st.shootPerson(pose, shotOf(pose.s)) : null; }
  const st = await openStudio(); return st && st.props[pose.p] ? st.shoot(pose) : null;
}
let photoLoad = 0;
async function loadPhotos() {
  const my = ++photoLoad, task = TASK.id, saved = phSaved().filter(p => p && p.pose && CLS.includes(p.cls));
  const list = [];
  for (const p of saved) { const s = await shootPose(p.pose); if (my !== photoLoad || task !== TASK.id) return; if (s) list.push({ ...p, img: s.img, rgba: s.rgba, n: ++photoN }); }
  PHOTOS = list; renderTeach(); if (S.tab === 'teach' && isHouse()) openHouse();
  await embedAll();
}
// 還沒算特徵的照片一張一張算（連拍時先拍完再算，拖曳才不會卡）
let embedding = null;
function embedAll() {
  if (!embedding) embedding = (async () => {
    let ph; while ((ph = PHOTOS.find(p => !p.vec && p.rgba))) { ph.vec = await VIS.embed(ph.rgba); ph.rgba = null; }
  })().catch(e => toast('機甲的眼睛還沒準備好：' + e.message, 5000)).finally(() => { embedding = null; checkReady(); });
  return embedding;
}
const THUMB = {};
const thumbOf = id => THUMB[id] || (THUMB[id] = isItems() ? shootItem(STAGE, { p: id, az: 0.25, el: isDoor() || isCat() ? 0.12 : 0.45, k: 1.6, light: 'day' }).img : STUDIO.propThumb(id));
// 有「道具」的題目：題目 1 是攝影棚的東西，題目 3 是門口的人
const itemIds = () => isItems() ? (STAGE && STAGE[isDoor() ? 'peopleOk' : isCat() ? 'catOk' : 'paOk'] ? isDoor() ? T3_TRAIN : Object.keys(itemSrc()) : []) : STUDIO ? STUDIO.ids : [];
const itemInfo = id => isItems() ? itemSrc()[id] : STUDIO.props[id];
const curItem = () => isItems() ? S[lookKey()] : STUDIO.state.prop;
const pickItem = id => { S.bin[TASK.id] = itemInfo(id).cls; if (isItems()) { S[lookKey()] = id; showLook(); } else STUDIO.setProp(id); };
const itemCount = id => PHOTOS.filter(p => p.pose.p === id).length;
function photoImg(ph) {
  const im = el('img'); im.src = ph.img; im.alt = '照片'; im.title = '拿掉這張';
  im.onclick = e => { e.stopPropagation(); PHOTOS = PHOTOS.filter(p => p !== ph); syncPhotos(); telEdit(); renderTeach(); checkReady(); };
  return im;
}
function renderTeach() {
  const bins = $('bins'); bins.innerHTML = '';
  for (const c of CLS) {
    const b = el('div', 'pbin' + (bin() === c ? ' on' : '')); b.style.setProperty('--c', colorOf(c));
    if (TASK.perItem) { // 題目 1：籃子裡直接列出每一樣東西、各拍了幾張
      b.innerHTML = `<span class="name">${TASK.classes[c]}</span>`;
      for (const id of itemIds()) {
        const mine = PHOTOS.filter(p => p.pose.p === id && p.cls === c); if (itemInfo(id).cls !== c && !mine.length) continue;
        const row = el('div', 'item' + (curItem() === id ? ' on' : ''));
        const pick = el('button', 'pick1', `<img src="${thumbOf(id)}" alt=""><span>${esc(itemInfo(id).name)}<small>${itemCount(id)} / ${TASK.perItem}</small></span>`);
        pick.dataset.p = id; pick.onclick = () => { stopBurst(); pickItem(id); renderTeach(); save(); };
        const ph = el('div', 'ph'); for (const p of mine) ph.append(photoImg(p));
        row.append(pick, ph); b.append(row);
      }
    } else {
      b.innerHTML = `<span class="cnt">${phCount(c)} / ${RULES.MAX_PHOTOS}</span><span class="name">${TASK.classes[c]}</span><div class="ph"></div>`;
      b.onclick = () => { stopBurst(); S.bin[TASK.id] = c; renderTeach(); save(); };
      for (const ph of PHOTOS.filter(p => p.cls === c)) b.querySelector('.ph').append(photoImg(ph));
    }
    bins.append(b);
  }
}
function syncPhotos() { S.ph[TASK.id] = PHOTOS.map(p => ({ cls: p.cls, pose: p.pose })); save(); }
const camReady = () => isHouse() ? !!(STAGE && houseOn) : !!STUDIO;
const curCls = () => TASK.perItem ? itemInfo(curItem()).cls : bin();
const room4 = () => TASK.perItem ? TASK.perItem - itemCount(curItem()) : RULES.MAX_PHOTOS - phCount(bin()); // 還能拍幾張
function fullMsg() { toast(!TASK.perItem ? `「${TASK.classes[bin()]}」最多 ${RULES.MAX_PHOTOS} 張，點照片可以拿掉一些。` : `「${itemInfo(curItem()).name}」最多 ${TASK.perItem} 張，點照片可以拿掉一些。`); }
function takeOne() {
  let shot; const cls = curCls();
  if (isHouse()) { const ps = STAGE.photoPose(); shot = isItems() ? shootItem(STAGE, ps) : STAGE.shootPerson(ps, shotOf(ps.s)); if (isDoor()) STAGE.keepView(); } else shot = STUDIO.capture();
  const vf = document.querySelector((isHouse() ? '#houseView' : '#studioView') + ' .vf'); vf.classList.remove('flash'); void vf.offsetWidth; vf.classList.add('flash');
  SFX.play('shutter'); PHOTOS.push({ cls, pose: shot.pose, img: shot.img, rgba: shot.rgba, n: ++photoN }); syncPhotos(); telEdit(); renderTeach();
}
$('snap').onclick = () => { if (!camReady()) return; if (room4() <= 0) { fullMsg(); return; } takeOne(); if (!burst) embedAll(); };

/* 連拍：按下後，角度或距離變得夠多就自動拍一張。題目 2 一次最多 5 張，留位子給別的房間 */
let burst = null;
const dirOf = p => [Math.cos(p.el) * Math.sin(p.az), Math.sin(p.el), Math.cos(p.el) * Math.cos(p.az)];
const differs = (a, b) => { const u = dirOf(a), v = dirOf(b); return Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) > 0.33 || Math.abs(Math.log(a.k / b.k)) > 0.28; };
function stopBurst() { if (!burst) return; clearInterval(burst.t); burst = null; $('burst').textContent = '連拍'; $('burst').classList.remove('rec'); embedAll(); }
$('burst').onclick = () => {
  if (burst) { stopBurst(); return; }
  if (!camReady()) return; if (room4() <= 0) { fullMsg(); return; }
  const poseNow = () => isHouse() ? STAGE.photoPose() : STUDIO.pose();
  burst = { shots: [], left: TASK.perItem || 5 }; $('burst').textContent = '停止連拍'; $('burst').classList.add('rec');
  const tick = () => {
    if (!burst) return; if (!camReady()) { stopBurst(); return; }
    const p = poseNow(); if (burst.shots.some(q => !differs(p, q))) return;
    burst.shots.push(p); takeOne(); if (--burst.left <= 0 || room4() <= 0) stopBurst();
  };
  burst.t = setInterval(tick, 80); tick();
};

/* ---------- 考考機甲：每次都考同一份 18 題，補拍之後才比得出有沒有進步 ---------- */
const QSET = {};
async function quizSet() {
  const id = TASK.id; if (QSET[id]) return QSET[id];
  const R = rng(4242), out = [];
  if (isDoor()) { // 十二題教過的打扮、六題沒教過的
    const st = await openStage(), list = [...T3_TRAIN, 'son_a', 'cou_b', 'man_a', ...T3_NEW, 'son_c'].map(k => makeT3(R, k));
    list.sort((a, b) => CLS.indexOf(a.cls) - CLS.indexOf(b.cls));
    for (const ev of list) { const s = st.lookVisitor(ev), L = LOOKS[ev.visitor.look]; out.push({ img: s.img, rgba: s.rgba, cls: ev.cls, key: L.train ? ev.visitor.look : 'new', name: L.name }); }
    if (houseOn) showLook(); else st.visitor(null);
  } else if (isCat()) { // 題目 5：三種各六題，圖片裡有學生沒拍過的照片
    const st = await openStage(), list = ['cat_sit', 'cat_sit', 'cat_stand', 'cat_stand', 'cat_sleep', 'cat_sleep', 'toy_sit', 'toy_sit', 'toy_sit', 'toy_lie', 'toy_lie', 'toy_lie', 'pic_poster', 'pic_poster', 'pic_stand', 'pic_stand', 'pic_tab', 'pic_tab'].map(k => makeT5(R, k));
    for (const ev of list) { const s = st.lookThing(ev); out.push({ img: s.img, rgba: s.rgba, heat: heatImg(s.rgba, ev.temp), temp: ev.temp, cls: ev.cls, key: ev.key, name: T5_ITEMS[ev.key].name + (ev.thing.hot ? '（放在電毯上）' : '') }); }
    if (houseOn) showLook(); else st.cats.place(null);
  } else if (isItems()) { // 題目 4：阿嬤九題、阿公九題
    const st = await openStage(), list = ['ma_Sit', 'ma_Sit', 'ma_Idle', 'ma_Lie', 'ma_Lie', 'ma_Fallen', 'ma_Fallen', 'ma_FallenSit', 'ma_FallenSit', 'pa_Sit', 'pa_Idle', 'pa_FloorSit', 'pa_FloorSit', 'pa_Lie', 'pa_Side', 'pa_Side', 'pa_Fallen', 'pa_FallenSit'].map(k => makeT4(R, k));
    for (const ev of list) { const s = st.lookPerson(ev); out.push({ img: s.img, rgba: s.rgba, cls: ev.cls, key: ev.key, name: T4_ITEMS[ev.key].name, grp: ev.grandma.who === 'pa' ? '阿公' : '阿嬤' }); }
    if (houseOn) showLook();
  } else if (isHouse()) {
    const st = await openStage(), per = {}, list = [];
    for (let i = 0; i < 400 && list.length < 18; i++) { const ev = makeT2(R); if ((per[ev.cls] || 0) >= 6) continue; per[ev.cls] = (per[ev.cls] || 0) + 1; list.push(ev); }
    list.sort((a, b) => CLS.indexOf(a.cls) - CLS.indexOf(b.cls));
    for (const ev of list) { const s = st.lookPerson(ev); out.push({ img: s.img, rgba: s.rgba, cls: ev.cls, key: ev.grandma.pose, room: ev.room, name: `${ROOM_NAME[ev.room]}，${POSE_NAME[ev.grandma.pose]}` }); }
    if (houseOn) st.photoMode({ ...shotOf(S.shot), light: S.light });
  } else {
    const st = await openStudio();
    for (const p of st.ids) for (let k = 0; k < 3; k++) { const s = st.shoot(st.randomPose(R, p)); out.push({ img: s.img, rgba: s.rgba, cls: st.props[p].cls, key: p, name: st.props[p].name }); }
  }
  for (const q of out) { q.vec = await VIS.embed(q.rgba); q.rgba = null; }
  return (QSET[id] = out);
}
// 錯最多的那一種：照片太少就叫他補拍，照片夠了就看少了哪種變化
function quizTip(rs) {
  const bad = {}; for (const r of rs) if (!r.ok) bad[r.q.key] = (bad[r.q.key] || 0) + 1;
  if (isDoor()) { const olds = Object.keys(bad).filter(k => k !== 'new'); if (bad.new && !olds.length) return `教過的人都認對了！還有 ${bad.new} 題是沒拍過的打扮，編程式時可以用「信心」，不確定就請阿嬤確認。`; delete bad.new; }
  if (isCat()) { // 橘子和牠的照片互相認錯：再拍也很難分，要靠溫度
    const mix = rs.filter(r => !r.ok && r.q.cls !== 'toy' && r.g.label !== 'toy').length, need = Object.keys(T5_ITEMS).filter(k => itemCount(k) < 3).length;
    if (mix && !need) return `有 ${mix} 題分不出橘子和牠的照片。點錯的題目看溫度，編程式時用得到。`;
  }
  const num = k => isHouse() && !isItems() ? PHOTOS.filter(p => shotOf(p.pose.s)?.pose === k).length : itemCount(k);
  const k = Object.keys(bad).sort((a, b) => bad[b] - bad[a] || num(a) - num(b))[0];
  if (!k) return '全部認對了！可以去編程式了。';
  const n = num(k), nm = isHouse() && !isItems() ? POSE_NAME[k] : itemInfo(k).name, head = `「${nm}」答錯 ${bad[k]} 題，`;
  if (!n) return head + '因為還沒有拍過它。';
  if (n < 5) return head + `現在只有 ${n} 張照片，再多拍幾張。`;
  const ps = PHOTOS.filter(p => isHouse() && !isItems() ? shotOf(p.pose.s)?.pose === k : p.pose.p === k).map(p => p.pose), kinds = f => new Set(ps.map(f)).size;
  if (isHouse()) { const no = Object.keys(LIGHT_OF).find(l => l !== 'day' && !ps.some(p => p.light === l)); return head + (no ? `「${LIGHT_OF[no]}」的燈光也拍幾張。` : '換沒拍過的角度再拍幾張。'); }
  if (k !== 'remote' && kinds(p => p.lie ? 1 : 0) < 2) return head + (ps[0].lie ? '直立的樣子也拍幾張。' : '倒下的樣子也拍幾張。');
  if (kinds(p => p.light) < 2) return head + '換個燈光再拍幾張。';
  return head + '拿掉幾張很像的，換遠一點、近一點的角度再拍。';
}
// 溫度畫面：機甲框出來的東西照溫度上色，越熱越黃，和房間一樣溫的幾乎看不見
const HEAT = [[14, 24, 72], [58, 32, 128], [160, 40, 110], [232, 92, 48], [252, 190, 60], [255, 246, 200]];
const heatCol = t => { const x = Math.max(0, Math.min(4.999, (t - 18) / 23 * 5)), i = Math.floor(x), f = x - i; return HEAT[i].map((a, k) => a + (HEAT[i + 1][k] - a) * f); };
function heatImg(rgba, temp) {
  const n = Math.round(Math.sqrt(rgba.length / 4)), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, bg = [rgba[0], rgba[1], rgba[2]];
  for (let i = 0; i < rgba.length; i += 4) { const on = Math.abs(rgba[i] - bg[0]) + Math.abs(rgba[i + 1] - bg[1]) + Math.abs(rgba[i + 2] - bg[2]) > 14, L = (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 765, q = heatCol(on ? 22.5 + (temp - 22.5) * (0.80 + 0.30 * L) : 22.5); d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', 0.85);
}
function renderQuiz(rs) {
  const box = $('quizBox'), h = (S.quiz && S.quiz[TASK.id]) || []; box.innerHTML = '';
  if (!h.length) return;
  const q = el('div', 'qz2');
  if (rs) {
    const ok = rs.filter(r => r.ok).length;
    const grp = [...new Set(rs.map(r => r.q.grp).filter(Boolean))].map(g => { const l = rs.filter(r => r.q.grp === g), k = l.filter(r => r.ok).length; return `<span>${g}<b>${k} / ${l.length}</b><u><i style="width:${100 * k / l.length}%"></i></u></span>`; }).join('');
    q.append(el('div', 'ans', `${rs.length} 題答對 ${ok} 題`), ...(grp ? [el('div', 'grp', grp)] : []), el('p', 'tip', esc(quizTip(rs))));
    const grid = el('div', 'qgrid'), det = el('div', 'det');
    const show = r => {
      for (const t of grid.children) t.classList.toggle('on', t.r === r);
      det.innerHTML = `<div class="bars">${CLS.map(c => `<div style="--c:${colorOf(c)}"><span>${TASK.classes[c]}</span><b><i style="width:${r.g.votes[c] || 0}%"></i></b><span>${r.g.votes[c] || 0}</span></div>`).join('')}</div>
        <div>其實是<b>${esc(r.q.name)}</b>，機甲說是<b>${r.g.label ? TASK.classes[r.g.label] : '不知道'}</b>。</div>${r.q.heat ? `<div class="twin"><figure><img src="${r.q.img}" alt="相機看到的樣子"><figcaption>相機</figcaption></figure><figure><img src="${r.q.heat}" alt="溫度畫面"><figcaption>溫度 <b>${r.q.temp}</b> 度</figcaption></figure></div>` : ''}
        <div class="near">最像的照片：${r.g.near.map(n => `<img src="${n.p.img}" alt="">`).join('')}</div>`;
    };
    for (const r of rs) { const t = el('button', r.ok ? 'ok' : 'no', `<img src="${r.q.img}" alt="${esc(r.q.name)}"><i>${r.ok ? '✓' : '✗'}</i>`); t.r = r; t.onclick = () => show(r); grid.append(t); }
    q.append(grid, det); show(rs.find(r => !r.ok) || rs[0]);
  }
  q.append(el('div', 'hist', `<b>每次測驗的進步</b><div>${h.map(x => `<span><em>${x.p}%</em><i style="height:${Math.max(3, x.p * 0.5)}px"></i><small>${x.n} 張</small></span>`).join('')}</div>`));
  box.append(q);
}
$('quiz').onclick = async () => {
  if (!PHOTOS.length) { toast('先拍幾張照片教機甲。'); return; }
  stopBurst(); const task = TASK.id; $('quiz').disabled = true; $('quiz').textContent = '考試中…';
  try {
    await new Promise(r => setTimeout(r, 30)); await embedAll();
    const qs = await quizSet(), ph = PHOTOS.filter(p => p.vec);
    if (task === TASK.id && ph.length) {
      const rs = qs.map(q => { const g = VIS.guess(q.vec, ph, TASK.sim); return { q, g, ok: g.label === q.cls }; });
      const x = { n: ph.length, p: Math.round(100 * rs.filter(r => r.ok).length / rs.length) }, h = S.quiz[task] = S.quiz[task] || [], last = h[h.length - 1];
      if (!last || last.n !== x.n || last.p !== x.p) h.push(x); if (h.length > 8) h.splice(0, h.length - 8);
      save(); renderQuiz(rs); SFX.play(x.p === 100 ? 'win' : x.p >= 70 ? 'ok' : 'ask');
    }
  } catch (e) { toast('考試沒有成功：' + e.message, 5000); }
  $('quiz').disabled = false; $('quiz').textContent = '考考機甲';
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
async function ensure(st) { if (isDoor() && !st.peopleOk) { await st.loadPeople(); st.peopleOk = true; } if (TASK.id === 't4' && !st.paOk) { await st.loadGrandpa(); st.paOk = true; } if (isCat() && !st.catOk) { await st.loadCats(); st.catOk = true; } }
function openStage() {
  if (STAGE && ((isDoor() && !STAGE.peopleOk) || (TASK.id === 't4' && !STAGE.paOk) || (isCat() && !STAGE.catOk))) return ensure(STAGE).then(() => { STAGE.setDoorTask(isDoor()); return STAGE; }); // 題目 3、4 的人物第一次用到才下載
  if (STAGE || stageLoading) return stageLoading;
  stageLoading = import('./stage3d.js').then(m => m.createStage($('view'))).then(async st => { await ensure(st); STAGE = st; st.setDoorTask(isDoor()); $('viewMsg').remove(); applyLook(); return st; })
    .catch(e => { console.warn(e); $('viewMsg').textContent = '這台電腦打不開 3D 畫面，任務還是可以照常進行。'; $('houseMsg').textContent = '這台電腦打不開 3D 畫面。'; return null; });
  return stageLoading;
}

/* ---------- 3 出任務 ---------- */
let busy = false, fast = false, runId = 0;
// 還沒出發時，機甲先在客廳待命
async function idleStage() { const st = await openStage(); if (!st || busy || S.tab !== 'run' || $('report').children.length) return; leaveHouse(); st.clearItems(); st.reset(); applyLook(); st.say('robot', '準備好了，隨時可以出發！'); }
// 阿嬤會說的話：看機甲做了什麼、結果如何
function granLine(ev, sc) {
  const down = sc.grandma && /Fallen/.test(sc.grandma.pose), lie = sc.grandma && sc.grandma.pose === 'Lie';
  if (sc.visitor) { // 題目 3：阿嬤只有被請來確認時才在場
    if (ev.act !== 'ask') return ''; if (ev.out === 'askOver') return '又要我看啊…';
    return { family: '是自己人，快開門！', courier: '是我的包裹，謝謝你叫我！', stranger: '我不認識，先別開門。' }[LOOKS[sc.visitor.look].cls];
  }
  if (sc.thing) { // 題目 5
    const c = T5_ITEMS[sc.thing.p].cls;
    if (ev.act === 'ask') return ev.out === 'askOver' ? '又要我看啊…' : { cat: '這是橘子啊，給牠一點飼料吧。', toy: '那是孫女的玩偶啦。', pic: '那是照片，不是真的貓。' }[c];
    return '';
  }
  if (sc.person) { // 題目 2、4
    if (ev.act !== 'patrol' && sc.grandma.pose === 'Side') return ev.act === 'call' ? '我在睡午覺，不要打電話啦！' : '睡涼蓆最舒服，別吵我。';
    if (ev.act !== 'patrol' && sc.grandma.pose === 'FloorSit') return ev.act === 'call' ? '我在看電視，沒跌倒啦！' : '我躺著看電視，沒事。';
    if (down) return ev.act === 'call' ? '謝謝你幫我找人…' : ev.act === 'ask' ? '我跌倒了，起不來…' : '有人嗎？我站不起來…';
    if (ev.act === 'call') return '我沒事，不用打電話啦！'; if (ev.act === 'ask') return lie ? '我在休息，讓我睡一下。' : '我很好，謝謝你。'; return '';
  }
  if (ev.act === 'remind') return ev.out === 'right' ? '謝謝你，差點忘了吃藥！' : ev.out === 'harm' ? '這不是我的藥啊！' : '這個不能吃喔。';
  if (ev.act === 'ask') return ev.out === 'askOver' ? '你今天問好多次了…' : '我看看，謝謝你先問我。';
  return ev.out === 'miss' ? '我是不是忘了什麼…' : '';
}
function visitorLine(ev, sc) {
  if (!sc.visitor) return ''; const c = LOOKS[sc.visitor.look].cls;
  if (ev.act === 'open') return { family: '我回來了！', courier: '有包裹，要請人簽收喔。', stranger: '那我就自己進來囉。' }[c];
  return ev.act === 'ask' ? { family: '是我啦！', courier: '這裡簽名就可以了。', stranger: '' }[c] : '';
}
// 題目 5：貓（或玩偶、圖片）的反應
function thingLine(ev, sc) {
  if (!sc.thing) return ''; const c = T5_ITEMS[sc.thing.p].cls;
  if (ev.act === 'feed') return { cat: '喵～', toy: '（玩偶不會吃東西）', pic: '（照片不會吃東西）' }[c];
  if (ev.act === 'tidy') return { cat: '喵嗚！！', toy: '', pic: '（這個不是玩具）' }[c];
  return ev.act === 'patrol' ? { cat: '喵…肚子餓…', toy: '（還躺在路上）', pic: '' }[c] : '';
}
const OUT_SFX = { right: 'ok', ask: 'ask', askOver: 'bad', fuss: 'bad', miss: 'bad', harm: 'bad' };
function party() { // 通過檢定的彩紙
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const box = el('div', 'party'), C = ['#2f8f8a', '#e0703a', '#d99a1c', '#3b7dd8', '#7c6bb0'];
  for (let i = 0; i < 70; i++) { const p = el('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${C[i % 5]};animation-delay:${Math.random() * 0.7}s;animation-duration:${2 + Math.random() * 1.6}s;--r:${Math.random() * 900 - 450}deg;--x:${Math.random() * 160 - 80}px`; box.append(p); }
  document.body.append(box); setTimeout(() => box.remove(), 4600);
}
function checkReady() {
  const ok = CLS.filter(c => PHOTOS.some(p => p.cls === c && p.vec)).length >= 2;
  $('need').textContent = ok ? '' : '先回到「教機甲」，至少拍兩類照片給機甲看。';
  $('goPractice').disabled = $('goExam').disabled = !ok || busy;
  return ok;
}
function stop() { runId++; busy = false; $('fast').hidden = true; $('cam').hidden = true; checkReady(); }
const clock = h => `${h < 12 ? '早上' : h === 12 ? '中午' : '下午'} ${h > 12 ? h - 12 : h} 點`;
const pts = n => `${n > 0 ? '+' : ''}${n}`;
const EVT = {}, EV_IMG = {}, EV_HEAT = {}; // 每個狀況的場景（播放用）和機甲拍到的畫面
const whereOf = sc => sc.thing ? `${ROOM_NAME[sc.spot.replace('Spot_', '')]}好像有一隻貓` : sc.visitor ? '門鈴響了，去看看是誰' : sc.grandma && sc.grandma.who ? `去${ROOM_NAME[sc.spot.replace('Spot_', '')]}看看${sc.grandma.who === 'pa' ? '阿公' : '阿嬤'}` : sc.where || `${ROOM_NAME[sc.spot.replace('Spot_', '')] || ''}`;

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
      const g = VIS.guess(card.vec, PHOTOS.filter(p => p.vec), task.sim); return { label: g.label, conf: g.conf, near: g.near.map(n => ({ id: 'p' + n.p.n, cls: n.p.cls })) };
    }, true);
    $('need').textContent = '';
    api('version', { kind: 'test', project: proj, stats: ir.stats, result: { task: task.id, score: res.score, count: res.count, photos: phSaved().length } }).catch(() => {});
  }
  save();
  $('report').innerHTML = ''; $('cam').hidden = true; $('fast').hidden = false; $('live').textContent = '0 分'; $('clock').textContent = '';
  $('camImg').hidden = kind === 'exam'; $('camBlind').hidden = kind !== 'exam';
  $('tl').innerHTML = res.events.map(e => `<i><b></b><small>${e.hour}</small></i>`).join('');
  const st = await openStage(); if (my !== runId) return;
  if (st) { leaveHouse(); applyLook(); st.reset(); }
  $('stage').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  let score = 0;
  for (let i = 0; i < res.events.length; i++) {
    if (my !== runId) return;
    const ev = res.events[i], sc = EVT[ev.id], dot = $('tl').children[i], quick = () => fast;
    $('clock').textContent = `${clock(ev.hour)}　${ROOM_NAME[(sc.spot || '').replace('Spot_', '')] || ''}`;
    $('cam').hidden = true; dot.className = 'now'; if (!quick()) SFX.play(sc.visitor ? 'bell' : 'go');
    if (st) { st.say('gran'); st.say('visitor'); st.say('thing'); st.say('robot', esc(whereOf(sc))); }
    const see = () => {
      if (!quick()) SFX.play('scan');
      $('cam').hidden = false; if (kind !== 'exam') $('camImg').src = imgOf(ev.id);
      $('camSee').innerHTML = `<b>${ev.label ? task.classes[ev.label] : '不知道'}</b><span class="cf"><i style="width:${ev.conf}%"></i></span><small>信心 ${ev.conf}</small>${ev.temp ? `<small class="tmp" style="--h:rgb(${heatCol(ev.temp).map(Math.round)})">溫度 ${ev.temp} 度</small>` : ''}`;
      if (st) st.say('robot', ev.label ? `我看到${task.classes[ev.label]}` : '我看不出來');
    };
    const act = () => {
      score += ev.pts; $('live').textContent = `${score} 分`; dot.className = ev.out; if (!quick()) SFX.play((ev.act === 'call' || ev.act === 'refuse') && ev.out === 'right' ? 'call' : OUT_SFX[ev.out]);
      if (st) { st.say('robot', `${esc(ev.say || ACT_NAME[ev.act])}<br><span class="chip ${ev.out}">${OUTCOME[ev.out]}　${pts(ev.pts)}</span>`); st.say('gran', granLine(ev, sc)); st.say('visitor', visitorLine(ev, sc)); st.say('thing', thingLine(ev, sc)); }
    };
    if (st) { st.pov = $('pov').checked; await st.playEvent({ ...sc, act: ev.act, out: ev.out }, { fast, onSee: see, onAct: act }); }
    else { see(); await new Promise(r => setTimeout(r, fast ? 60 : 900)); act(); await new Promise(r => setTimeout(r, fast ? 60 : 900)); }
  }
  if (my !== runId) return;
  $('fast').hidden = true; $('cam').hidden = true;
  if (st) { st.home(true); st.clearItems(); st.setFace(res.score >= passOf(TASK) ? 'happy' : 'sad'); st.say('robot', res.score >= passOf(TASK) ? '任務完成！' : '我還要再學一下…'); }
  SFX.play(res.score >= passOf(TASK) ? 'win' : 'bad'); if (kind === 'exam' && res.score >= passOf(TASK)) party();
  busy = false; checkReady(); report(kind, res, task); if (kind === 'exam') renderBest();
}
$('goPractice').onclick = () => start('practice');
$('goExam').onclick = () => start('exam');
$('fast').onclick = () => { fast = true; $('fast').hidden = true; };
const sndLabel = () => { $('snd').textContent = SFX.isOn() ? '音效：開' : '音效：關'; };
$('snd').onclick = () => { SFX.toggle(); sndLabel(); }; sndLabel();

function imgOf(id) { if (EV_IMG[id]) return EV_IMG[id]; const p = PHOTOS.find(x => 'p' + x.n === id); return p ? p.img : ''; }
// 練習場：題目 1 在那間房間的桌上放一樣東西；題目 2 阿嬤在家裡某個地方（可能是沒拍過的地方）。機甲靠近用相機看
async function practicePool(stage, seed) {
  const R = rng(seed + 17), out = [];
  for (let i = 0; i < RULES.EVENTS; i++) {
    const id = 'e' + TASK.id + seed + '_' + i, hour = 7 + i;
    let sc, shot, truth, room;
    if (TASK.id === 't3') { const ev = makeT3(R); sc = { spot: ev.spot, visitor: ev.visitor, person: ev.person }; shot = stage.lookVisitor(sc); truth = ev.cls; room = ev.room; }
    else if (isCat()) { const ev = makeT5(R); sc = { spot: ev.spot, thing: ev.thing, person: ev.person, temp: ev.temp }; shot = stage.lookThing(sc); truth = ev.cls; room = ev.room; EV_HEAT[id] = heatImg(shot.rgba, ev.temp); }
    else if (TASK.id === 't2' || TASK.id === 't4') { const ev = TASK.id === 't4' ? makeT4(R) : makeT2(R); sc = { spot: ev.spot, grandma: ev.grandma, person: ev.person }; shot = stage.lookPerson(sc); truth = ev.cls; room = ev.room; }
    else { room = roomOf('t1', hour); const item = makeItem(R, room); sc = { ...SCENES.t1(hour), item }; shot = stage.look(sc); truth = stage.items[item.p].cls; }
    EVT[id] = sc; EV_IMG[id] = shot.img;
    out.push({ id, truth, room, ...(sc.temp ? { temp: sc.temp } : {}), vec: await VIS.embed(shot.rgba) });
  }
  stage.clearItems(); stage.visitor(null); if (stage.cats) stage.cats.place(null);
  return out;
}
function report(kind, res, task) {
  const box = $('report'); box.innerHTML = '';
  const order = ['right', 'ask', 'askOver', 'fuss', 'miss', 'harm'];
  const counts = order.filter(k => res.count[k]).map(k => `<span class="chip ${k}">${OUTCOME[k]} ${res.count[k]} 次</span>`).join('');
  const verdict = kind === 'exam' ? `<b style="color:${res.score >= passOf(TASK) ? 'var(--good)' : 'var(--bad)'}">${res.score >= passOf(TASK) ? '通過檢定！' : '還沒通過，調整後再來一次。'}</b>` : '<b>練習場報告</b>';
  box.append(el('div', 'sum', `<div class="score">${res.score}<small> 分</small></div><div>${verdict}<div class="counts">${counts}</div></div>`));
  if (task.id === 't4') { // 兩個人分開看
    const g = ['ma', 'pa'].map(w => { const l = res.events.filter(e => (EVT[e.id].grandma.who || 'ma') === w), k = l.filter(e => e.pts > 0).length; return l.length ? `<span>${w === 'pa' ? '阿公' : '阿嬤'}<b>${k} / ${l.length}</b><u><i style="width:${100 * k / l.length}%"></i></u></span>` : ''; }).join('');
    box.append(el('div', 'grp', g));
  }
  if (res.err || res.warn) box.append(el('div', 'note', esc(res.err || res.warn)));
  const grid = el('div', 'rgrid'), det = el('div', 'rdet'); box.append(grid, det);
  const show = (ev, card) => {
    for (const c of grid.children) c.classList.toggle('on', c === card);
    const seen = `${ev.label ? task.classes[ev.label] : '不知道'}（信心 ${ev.conf}${ev.temp ? `，溫度 ${ev.temp} 度` : ''}）`, where = ev.room ? `在${ROOM_NAME[ev.room]}` : '';
    if (kind === 'exam') { det.innerHTML = `<div>${clock(ev.hour)}${where}，機甲看成<b>${seen}</b>，所以${ACT_NAME[ev.act]}。</div>`; return; }
    const good = ev.label === ev.truth;
    det.innerHTML = `<div>${clock(ev.hour)}${where}，其實是<b>${task.classes[ev.truth]}</b>，機甲看成<b style="color:${good ? 'var(--good)' : 'var(--bad)'}">${seen}</b>，所以${ACT_NAME[ev.act]}。</div>
      ${EV_HEAT[ev.id] ? `<div class="twin"><figure><img src="${imgOf(ev.id)}" alt="相機看到的樣子"><figcaption>相機</figcaption></figure><figure><img src="${EV_HEAT[ev.id]}" alt="溫度畫面"><figcaption>溫度 <b>${ev.temp}</b> 度</figcaption></figure></div>` : ''}${good ? '' : `<div class="near">機甲覺得它最像這幾張照片：${ev.near.map(n => `<span><img src="${imgOf(n.id)}" alt="">${task.classes[n.cls]}</span>`).join('')}</div>`}`;
  };
  for (const ev of res.events) {
    const c = el('button', 'rc ' + ev.out, `${kind === 'exam' ? '' : `<img src="${imgOf(ev.id)}" alt="">`}<span>${clock(ev.hour)}</span><b>${ACT_NAME[ev.act]}</b><span class="chip ${ev.out}">${OUTCOME[ev.out]} ${pts(ev.pts)}</span>`);
    c.onclick = () => show(ev, c); grid.append(c);
  }
  const k = Math.max(0, res.events.findIndex(e => e.pts < 0)); show(res.events[k], grid.children[k]);
}

init();
