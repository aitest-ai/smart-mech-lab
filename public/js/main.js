// 智慧機甲研究所：學生端。教（拍照）→ 編（Scratch 積木）→ 驗（練習場在瀏覽器算，檢定在伺服器算）
// 每一題各自有照片、程式、最佳成績。題目 1 在攝影棚拍道具；題目 2～7、9 在阿嬤家裡拍；題目 8 錄聲音；題目 10 直接用前面幾題的照片。
import { api, token } from './api.js';
import { RULES, TASKS, OUTCOME, ACT_NAME, ROOM_NAME, compileProject, mission, seer, packVec, eventsOf, classCap, KINDS, NOTHING, Brain, rng, passOf } from './engine.js';
import * as VIS from './vision.js';
import * as ED from './scratch.js';
import * as SFX from './sfx.js';
import * as SND from './sounds.js';
import { SCENES, makeItem, roomOf, LIGHT_OF, T2_SHOTS, T2_ROOMS, T2_POSES, t2Shot, makeT2, LOOKS, T3_TRAIN, T3_NEW, makeT3, T4_ITEMS, makeT4, T5_ITEMS, makeT5, makeT6, makeT7, T9_PLACE, makeT9, makeView9, ITEMS_OF, T6_LIE, kidPhotos } from './scenes.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLOR = ['var(--pill)', 'var(--snack)', 'var(--other)'];
let TASK = TASKS.t1, CLS = Object.keys(TASK.classes);
const isDoor = () => TASK.studio === 'door', isHouse = () => TASK.studio === 'house' || isDoor(), isSnd = () => TASK.studio === 'sound', isMix = () => !!TASK.kinds, isCat = () => TASK.id === 't5', isFlat = () => !!TASK.flat;
const isKit = () => !!ITEMS_OF[TASK.id], isItems = () => (isHouse() && !!TASK.perItem) || isKit(); // isKit：題目 5、6、7、9，拍擺在家裡的東西
const itemSrc = () => isDoor() ? LOOKS : isKit() ? ITEMS_OF[TASK.id] : isSnd() ? SND.T8_ITEMS : T4_ITEMS, lookKey = () => isDoor() ? 'look' : 'look' + TASK.id.slice(1);
const noOf = id => Object.keys(TASKS).indexOf(id) + 1;
const NEED_KIT = { t5: 't5', t6: 't6', t7: 't7', t8: 't8', t9: 't9', t10: 't5' };
const colorOf = c => COLOR[CLS.indexOf(c) % COLOR.length];
const POSE_NAME = { Sit: '坐著', Idle: '站著', Lie: '躺在床上', Fallen: '倒在地上', FallenSit: '跌坐在地上' };
const shotOf = id => T2_SHOTS.find(s => s.id === id);
let toastT = null;
const toast = (t, ms = 3000) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); };

/* ---------- 存檔：每一題的照片（只記拍攝參數）和程式分開存 ---------- */
const BLANK = () => ({ task: 't1', ph: {}, tab: 'teach', bin: {}, runs: 0, briefed: {}, shot: 'Sit@living', light: 'day', quiz: {}, look: 'son_a', look4: 'pa_Sit', look5: 'cat_sit', look6: 'bottle', lie6: 0, look7: 'off_pot', look8: 'kettle_a', bg8: 'quiet', far8: 0, look9: 'gl' });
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
    const own = ['t2', 't3', 't5', 't6', 't7', 't8', 't9', 't10'], [d, s1, ...ss] = await Promise.all([api('save'), ...['starter', ...own.map(t => 'starter_' + t)].map(f => fetch(`/projects/${f}.json`).then(r => r.text()))]);
    S = Object.assign(BLANK(), d.data || {}); STARTERS = { t1: s1, ...Object.fromEntries(own.map((t, i) => [t, ss[i]])) }; STARTERS.t4 = STARTERS.t2; readProjects(d.project || null);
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
const HINT = {
  t5: '選一隻貓，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。',
  t6: '這些是孫子拍的照片，有幾張放錯類了。點照片可以搬到別類。要自己補拍，先選東西和類別，再按「連拍」。',
  t7: '選一種狀況，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。',
  t8: '選一種聲音和環境，按「連錄 6 次」。機甲會把聲音變成圖片來認。點圖片可以拿掉。',
  t9: '選一樣東西，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。',
  t10: '機甲會用你在前面四題教過的照片。哪一種還認不好，就回那一題多拍幾張。',
};
function useTask(id) {
  TASK = TASKS[id]; CLS = Object.keys(TASK.classes); S.task = id; $('passN').textContent = passOf(TASK);
  if (id === 't4') bringFrom(); if (id === 't6' && !S.ph.t6) { S.ph.t6 = kidPhotos(); save(); } // 題目 6 第一次打開：孫子先拍好的照片
  $('taskSel').value = id; ED.setClasses(Object.values(TASK.classes), TASK.actions, id === 't2' || id === 't4', { temp: TASK.temp, smoke: TASK.smoke, looks: TASK.looks, kinds: TASK.kinds, hear: isSnd(), med: id === 't1' || isMix() }); if (STAGE) STAGE.setDoorTask(isDoor() || isMix());
  SND.hush(); $('studioView').hidden = TASK.id !== 't1'; $('houseView').hidden = !isHouse(); $('soundView').hidden = !isSnd(); $('mixView').hidden = !isMix(); $('burst').hidden = $('snap').hidden = isMix(); $('burst').textContent = isSnd() ? '連錄 6 次' : '連拍'; $('snap').textContent = isSnd() ? '錄一次' : '拍一張';
  $('teachHint').textContent = HINT[id] || (isHouse() && !isItems() ? '選房間、阿嬤的樣子和籃子。按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。' : isItems() ? '選一個人，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。' : '選一樣東西，按「連拍」後拖曳畫面，會自動拍下好幾個角度。點照片可以拿掉。');
  stopBurst(); renderQuiz(null); $('report').innerHTML = ''; $('tl').innerHTML = ''; $('live').textContent = ''; $('clock').textContent = '';
  PHOTOS = []; renderBest(); renderTeach(); checkReady();
  renderShelf(); // 換題目時，選項也要跟著換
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
  SND.hush(); if (t === 'teach') { if (isHouse()) openHouse(); else if (isSnd()) { renderShelf(); showSound(); VIS.ready().catch(() => {}); } else if (!isMix()) openStudio(); } else leaveHouse();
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
const step3 = (a, b, c = '先練習，再挑戰檢定') => `<ol class="steps"><li><b>教機甲</b>${a}</li><li><b>編程式</b>${b}</li><li><b>出任務</b>${c}</li></ol>`;
const figs = (l, cls = 'm3') => `<div class="medcard ${cls}">${l.map(([t, x], i) => `<figure><img id="brief${'ABCD'[i]}" alt="${t}"><figcaption><b>${t}</b>${x}</figcaption></figure>`).join('')}</div>`;
const hero = (t, alt) => `<img class="hero" src="/img/brief_${t}.jpg" alt="${alt}"><div class="bd">`;
Object.assign(BRIEF, {
  t6: hero('t6', '機甲把香蕉皮丟進廚餘桶') + `<h2>垃圾分類小老師</h2>
  <p>孫子想幫忙，先拍好了照片教機甲分類垃圾。可是機甲常常丟錯，原來有些照片放錯類了。</p>
  ${figs([['資源回收', '寶特瓶、鋁罐、報紙'], ['廚餘', '香蕉皮、蘋果核、吐司'], ['一般垃圾', '衛生紙、舊牙刷、破碗']])}
  ${step3('找出放錯的照片，搬回正確的類別', '看到哪一類就丟進哪個桶子')}
  <p class="mute">把回收物和垃圾丟進廚餘桶，廚餘就不能再利用了。</p></div>`,
  t7: hero('t7', '機甲關掉爐火') + `<h2>廚房冒煙了</h2>
  <p>阿嬤煮東西常常忘了關火。鍋子在冒煙，是水蒸氣，還是快燒焦了？請機甲幫忙看著。</p>
  ${figs([['沒開火', '不用管它'], ['正常煮東西', '冒白色的水蒸氣'], ['燒焦了', '快關火並開窗']])}
  ${step3('拍下爐子的各種樣子', '多了新積木「煙霧」，數字從 0 到 100')}
  <p class="mute">燒焦了卻沒關火，會扣很多分。沒事卻關火，也會打擾阿嬤煮飯。</p></div>`,
  t8: hero('t8', '機甲聽到水壺叫') + `<h2>機甲的耳朵</h2>
  <p>阿嬤的耳朵不太好，水開了、電話響了常常沒聽到。機甲會把聲音變成圖片，就能用看的方式聽。</p>
  ${figs([['水壺叫', '關火'], ['電話響', '拿電話給阿嬤'], ['其他聲音', '不用管它']])}
  ${step3('錄下每一種聲音', '決定聽到什麼要做什麼')}
  <p class="mute">阿嬤家常常開著電視，有時候外面還下大雨。</p></div>`,
  t9: hero('t9', '機甲幫阿嬤找眼鏡') + `<h2>眼鏡在哪裡</h2>
  <p>阿嬤又找不到老花眼鏡了。家裡有六個地方可以找，可是機甲的電力一次只夠看 <b>4 個地方</b>。</p>
  ${figs([['老花眼鏡', '拿給阿嬤'], ['太陽眼鏡', '不是這一副'], ['其他東西', '不用拿']])}
  <div class="habit"><b>阿嬤的習慣</b><span>早上 11 點以前<i>客廳茶几、沙發</i></span><span>11 點到下午 2 點以前<i>餐桌、流理台</i></span><span>下午 2 點以後<i>床頭櫃、玄關櫃</i></span></div>
  ${step3('拍下眼鏡和容易搞混的東西', '決定先去哪裡找，找到就拿給阿嬤')}</div>`,
  t10: hero('t10', '機甲和阿嬤、橘子在客廳') + `<h2>阿嬤的一天</h2>
  <p>今天家人都不在。桌上的東西、阿嬤、門口、貓，什麼狀況都可能發生，機甲要自己照顧好一整天。</p>
  ${figs([['桌上的東西', '題目 1'], ['阿嬤', '題目 2'], ['門口', '題目 3'], ['貓', '題目 5']], 'm3 m4')}
  ${step3('用前面四題的照片', '把大問題拆成四個小問題', '一天有 12 個狀況')}
  <p class="mute">範例程式先寫好四個自訂積木，把每一個補完整就可以了。</p></div>`,
});
async function briefShots(ids, light = 'day') { const t = TASK.id, st = await openStage(); if (!st) return; ids.forEach((ps, i) => { if (TASK.id === t && $('brief' + 'ABCD'[i])) $('brief' + 'ABCD'[i]).src = shootItem(st, { az: 0.35, el: 0.6, k: 1.9, light, v: 7, ...ps }).img; }); }
const MIX_FIG = ['t1', 't2', 't3', 't5'].map(t => `/img/mix_${t}.jpg`);
async function openBrief() {
  $('briefBody').innerHTML = BRIEF[TASK.id]; $('brief').showModal();
  if (TASK.id === 't6') await briefShots([{ p: 'bottle' }, { p: 'banana' }, { p: 'brush' }]);
  else if (TASK.id === 't7') await briefShots([{ p: 'off_pot' }, { p: 'cook_pot' }, { p: 'burn_pan' }]);
  else if (TASK.id === 't9') await briefShots([{ p: 'gl' }, { p: 'sg' }, { p: 'key' }]);
  else if (isSnd()) ['kettle_a', 'ring_a', 'bird'].forEach((p, i) => { $('brief' + 'ABC'[i]).src = SND.record({ p, bg: 'quiet', far: 0, n: 3 }).img; });
  else if (isMix()) MIX_FIG.forEach((u, i) => { $('brief' + 'ABCD'[i]).src = u; });
  else if (TASK.id === 't4') { const st = await openStage(); if (st && TASK.id === 't4') for (const [i, l] of [['briefA', 'pa_FloorSit'], ['briefB', 'pa_Side']]) $(i).src = shootItem(st, { p: l, az: 0.35, el: 0.5, k: 1.9, light: 'day' }).img; }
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
      if (TASK.id === 't1') { renderShelf(); renderTeach(); }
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
  $('strip').innerHTML = '';
  if (isMix()) { $('lies').innerHTML = $('lights').innerHTML = $('bgs').innerHTML = ''; return; }
  if (isSnd()) { $('lies').innerHTML = ''; seg($('bgs'), '環境', SND.BG8, S.bg8, k => { stopBurst(); S.bg8 = k; save(); showSound(1); }); seg($('lights'), '距離', { 0: '近', 1: '遠' }, String(S.far8), k => { stopBurst(); S.far8 = +k; save(); showSound(1); }); return; }
  if (isFlat()) for (const id of itemIds()) { const b = el('button', id === curItem() ? 'on' : '', `<img src="${thumbOf(id)}" alt=""><span>${esc(itemInfo(id).name)}</span>`); b.dataset.p = id; b.onclick = () => { stopBurst(); pickItem(id); renderShelf(); save(); }; $('strip').append(b); }
  if (isItems()) { $('lies').innerHTML = $('bgs').innerHTML = ''; if (TASK.id === 't6' && T6_LIE[S.look6]) seg($('lies'), '擺法', { 0: '直立', 1: '倒下' }, String(S.lie6), k => { stopBurst(); S.lie6 = +k; showLook(); }); seg($('lights'), '燈光', LIGHT_OF, S.light, k => { stopBurst(); S.light = k; save(); showLook(); }); return; }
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
function studioRun() { if (STUDIO) { if (TASK.id === 't1' && S.tab === 'teach') STUDIO.start(); else STUDIO.stop(); } }

/* ---------- 1 教機甲：題目 2 在阿嬤家裡拍 ---------- */
let houseOn = false;
async function openHouse() {
  const st = await openStage(); if (!st || !isHouse() || S.tab !== 'teach' || busy) return;
  if (!shotOf(S.shot)) S.shot = 'Sit@living'; if (!LOOKS[S.look]) S.look = 'son_a'; if (!T4_ITEMS[S.look4]) S.look4 = 'pa_Sit'; if (isKit() && !itemSrc()[S[lookKey()]]) S[lookKey()] = Object.keys(itemSrc())[0];
  st.attach($('houseView')); $('houseMsg').hidden = true; houseOn = true; if (isItems()) { showLook(); renderTeach(); } else st.photoMode({ ...shotOf(S.shot), light: S.light });
  renderShelf(); VIS.ready().catch(() => {});
}
let vary = 1; // 題目 7 的煙每次長得不一樣
const showLook = () => { const p = S[lookKey()]; if (STAGE && houseOn) STAGE.photoMode(isDoor() ? { look: S.look, light: S.light } : isKit() ? { thing: { p, place: itemSrc()[p].home, yaw: 0, ...(TASK.id === 't6' && T6_LIE[p] && S.lie6 ? { lie: 1 } : {}), ...(TASK.id === 't7' ? { v: vary = 1 + Math.floor(Math.random() * 40) } : {}) }, light: S.light } : { ...T4_ITEMS[S.look4], p: S.look4, light: S.light }); };
const shootItem = (st, ps) => isDoor() ? st.shootLook(ps) : isKit() ? st.shootThing(ps) : st.shootPerson(ps, T4_ITEMS[ps.p]); // 用拍攝參數拍某個人
function leaveHouse() { if (STAGE && houseOn) { STAGE.photoMode(null); STAGE.attach($('view')); } houseOn = false; }

/* ---------- 照片：拍、重拍、算特徵 ---------- */
// 用拍攝參數重拍（存檔只記參數，畫面和特徵每次載入時重算）
async function shootPose(pose, from) {
  if (isSnd()) return SND.T8_ITEMS[pose.p] ? SND.record(pose) : null;
  if (isMix()) { // 題目 10：照每張照片原本是哪一題拍的來重拍
    const st = await (from === 't1' ? openStudio() : openStage()); if (!st) return null;
    return from === 't1' ? st.props[pose.p] ? st.shoot(pose) : null : from === 't2' ? shotOf(pose.s) ? st.shootPerson(pose, shotOf(pose.s)) : null : from === 't3' ? LOOKS[pose.p] ? st.shootLook(pose) : null : T5_ITEMS[pose.p] ? st.shootThing(pose) : null;
  }
  if (isItems()) { const st = await openStage(); return st && itemSrc()[pose.p] ? shootItem(st, pose) : null; }
  if (isHouse()) { const st = await openStage(); return st && shotOf(pose.s) ? st.shootPerson(pose, shotOf(pose.s)) : null; }
  const st = await openStudio(); return st && st.props[pose.p] ? st.shoot(pose) : null;
}
let photoLoad = 0;
// 題目 10 的照片：從題目 1、2、3、5 帶過來，每樣東西最多三張（分散著挑），不用再拍一次
function mixPhotos() {
  const out = []; for (const k in KINDS) { const from = KINDS[k].from, by = {}, n = {}; for (const p of S.ph[from] || []) if (p && p.pose && TASKS[from].classes[p.cls]) (by[p.pose.p || p.pose.s] = by[p.pose.p || p.pose.s] || []).push(p);
    for (const q of Object.values(by)) for (let i = 0; i < Math.min(3, q.length); i++) { const p = q[Math.floor(i * q.length / Math.min(3, q.length))]; if ((n[p.cls] = (n[p.cls] || 0) + 1) <= TASK.cap) out.push({ cls: p.cls, pose: p.pose, from, kind: k }); } }
  return out;
}
let phLoading = false;
async function loadPhotos() {
  const my = ++photoLoad, task = TASK.id, saved = isMix() ? mixPhotos() : phSaved().filter(p => p && p.pose && CLS.includes(p.cls));
  const list = []; phLoading = saved.length > 0; checkReady();
  for (const p of saved) { const s = await shootPose(p.pose, p.from); if (my !== photoLoad || task !== TASK.id) return; if (s) list.push({ ...p, img: s.img, rgba: s.rgba, n: ++photoN }); }
  PHOTOS = list; renderTeach(); if (isFlat() || isMix()) renderShelf(); if (S.tab === 'teach' && isHouse()) openHouse();
  await embedAll(); if (my === photoLoad) { phLoading = false; checkReady(); }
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
const thumbOf = id => THUMB[id] || (THUMB[id] = isSnd() ? SND.record({ p: id, bg: 'quiet', far: 0, n: 3 }).img : isItems() ? shootItem(STAGE, { p: id, az: 0.25, el: isDoor() || isCat() ? 0.12 : isKit() ? 0.6 : 0.45, k: 1.6, light: 'day', v: 7 }).img : STUDIO.propThumb(id));
// 有「道具」的題目：題目 1 是攝影棚的東西，題目 3 是門口的人
const itemIds = () => isSnd() ? Object.keys(SND.T8_ITEMS) : isItems() ? (stageOk() ? isDoor() ? T3_TRAIN : Object.keys(itemSrc()) : []) : STUDIO ? STUDIO.ids : [];
const itemInfo = id => isItems() || isSnd() ? itemSrc()[id] : STUDIO.props[id];
const curItem = () => isItems() || isSnd() ? S[lookKey()] : STUDIO.state.prop;
const pickItem = id => { if (!isFlat()) S.bin[TASK.id] = itemInfo(id).cls; if (isSnd()) { S.look8 = id; showSound(1); } else if (isItems()) { S[lookKey()] = id; showLook(); } else STUDIO.setProp(id); };
const itemCount = id => PHOTOS.filter(p => p.pose.p === id).length;
function photoImg(ph) {
  const im = el('img'); im.src = ph.img; im.alt = '照片'; im.title = '拿掉這張';
  if (isFlat()) { im.title = '搬到別類'; im.onclick = e => { e.stopPropagation(); movePhoto(ph, im); }; return im; }
  im.onclick = e => { e.stopPropagation(); PHOTOS = PHOTOS.filter(p => p !== ph); syncPhotos(); telEdit(); renderTeach(); checkReady(); };
  return im;
}
// 題目 6：點照片，選要搬去哪一類
function movePhoto(ph, at) {
  const m = $('mv'); m.innerHTML = `<img src="${ph.img}" alt="">`; const go = f => () => { m.hidden = true; f(); syncPhotos(); telEdit(); renderTeach(); checkReady(); };
  for (const c of CLS) if (c !== ph.cls) { const b = el('button', '', `搬到「${TASK.classes[c]}」`); b.style.setProperty('--c', colorOf(c)); b.dataset.c = c; b.onclick = phCount(c) >= classCap(TASK) ? () => toast(`「${TASK.classes[c]}」已經滿了。`) : go(() => { ph.cls = c; }); m.append(b); }
  const d = el('button', 'del', '拿掉'); d.onclick = go(() => { PHOTOS = PHOTOS.filter(p => p !== ph); }); m.append(d);
  m.hidden = false; const r = at.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; m.style.top = (r.bottom + h + 8 > innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px';
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#mv')) $('mv').hidden = true; });
addEventListener('scroll', () => { $('mv').hidden = true; }, true);
// 題目 10：四種狀況各有幾張照片、那一題考了幾分
function renderMix() {
  $('mixView').innerHTML = '';
  for (const k in KINDS) { const t = KINDS[k].from, mine = PHOTOS.filter(p => p.kind === k), b = BEST[t], ok = b && b.best >= passOf(TASKS[t]); const c = el('div', 'mix' + (mine.length ? '' : ' none'), `<div class="mh"><b>${KINDS[k].name}</b><small>${mine.length} 張照片${b ? `・檢定最高 ${b.best} 分${ok ? '，已通過' : ''}` : ''}</small></div><div class="ph">${mine.slice(0, 12).map(p => `<img src="${p.img}" alt="">`).join('')}</div>`);
    const g = el('button', 'btn alt sm', mine.length ? `回題目 ${noOf(t)} 補拍` : `先去題目 ${noOf(t)} 拍照`); g.dataset.go = t; g.onclick = () => { $('taskSel').value = t; $('taskSel').onchange(); showTab('teach'); }; c.append(g); $('mixView').append(c); }
}
function renderTeach() {
  if (isMix()) { $('bins').innerHTML = ''; renderMix(); return; }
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
      b.innerHTML = `<span class="cnt">${phCount(c)} / ${classCap(TASK)}</span><span class="name">${TASK.classes[c]}</span><div class="ph"></div>`;
      b.onclick = () => { stopBurst(); S.bin[TASK.id] = c; renderTeach(); save(); };
      for (const ph of PHOTOS.filter(p => p.cls === c)) b.querySelector('.ph').append(photoImg(ph));
    }
    bins.append(b);
  }
}
function syncPhotos() { S.ph[TASK.id] = PHOTOS.map(p => ({ cls: p.cls, pose: p.pose })); save(); }
const camReady = () => isSnd() ? true : isHouse() ? !!(STAGE && houseOn) : !!STUDIO;
const curCls = () => TASK.perItem ? itemInfo(curItem()).cls : bin();
const room4 = () => TASK.perItem ? TASK.perItem - itemCount(curItem()) : classCap(TASK) - phCount(bin()); // 還能拍幾張
function fullMsg() { toast(!TASK.perItem ? `「${TASK.classes[bin()]}」最多 ${classCap(TASK)} 張，點照片可以拿掉一些。` : `「${itemInfo(curItem()).name}」最多 ${TASK.perItem} 張，點照片可以拿掉一些。`); }
function takeOne() {
  let shot; const cls = curCls();
  if (isSnd()) { shot = SND.record({ p: S.look8, bg: S.bg8, far: +(S.far8 * 0.5 + Math.random() * 0.3).toFixed(2), n: 1 + Math.floor(Math.random() * 900) }); drawSound(shot, SFX.isOn()); PHOTOS.push({ cls, pose: shot.pose, img: shot.img, rgba: shot.rgba, n: ++photoN }); syncPhotos(); telEdit(); renderTeach(); return; }
  if (isHouse()) { const ps = STAGE.photoPose(); shot = isItems() ? shootItem(STAGE, ps) : STAGE.shootPerson(ps, shotOf(ps.s)); if (isDoor()) STAGE.keepView(); } else shot = STUDIO.capture();
  const vf = document.querySelector((isHouse() ? '#houseView' : '#studioView') + ' .vf'); vf.classList.remove('flash'); void vf.offsetWidth; vf.classList.add('flash');
  SFX.play('shutter'); PHOTOS.push({ cls, pose: shot.pose, img: shot.img, rgba: shot.rgba, n: ++photoN }); syncPhotos(); telEdit(); renderTeach();
}
$('snap').onclick = () => { if (!camReady()) return; if (room4() <= 0) { fullMsg(); return; } takeOne(); if (!burst) embedAll(); };

/* 連拍：按下後，角度或距離變得夠多就自動拍一張。題目 2 一次最多 5 張，留位子給別的房間 */
let burst = null;
const dirOf = p => [Math.cos(p.el) * Math.sin(p.az), Math.sin(p.el), Math.cos(p.el) * Math.cos(p.az)];
const differs = (a, b) => { const u = dirOf(a), v = dirOf(b); return Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) > 0.33 || Math.abs(Math.log(a.k / b.k)) > 0.28; };
function stopBurst() { if (!burst) return; clearInterval(burst.t); burst = null; $('burst').textContent = isSnd() ? '連錄 6 次' : '連拍'; $('burst').classList.remove('rec'); embedAll(); }
$('burst').onclick = () => {
  if (burst) { stopBurst(); return; }
  if (!camReady()) return; if (room4() <= 0) { fullMsg(); return; }
  if (isSnd()) { burst = { left: TASK.perItem }; $('burst').textContent = '停止連錄'; $('burst').classList.add('rec'); const f = () => { if (!burst) return; takeOne(); if (--burst.left <= 0 || room4() <= 0) stopBurst(); }; burst.t = setInterval(f, 900); f(); return; }
  const poseNow = () => isHouse() ? STAGE.photoPose() : STUDIO.pose();
  burst = { shots: [], left: TASK.perItem || 5 }; $('burst').textContent = '停止連拍'; $('burst').classList.add('rec');
  const tick = () => {
    if (!burst) return; if (!camReady()) { stopBurst(); return; }
    const p = poseNow(); if (burst.shots.some(q => !differs(p, q))) return;
    burst.shots.push(p); takeOne(); if (TASK.id === 't7') { const c = STAGE.photoShot(); if (c && c.thing) { c.thing.v = 1 + Math.floor(Math.random() * 40); STAGE.kit.plume.set(itemSrc()[c.thing.p].fx || null, c.thing.v); } } if (--burst.left <= 0 || room4() <= 0) stopBurst();
  };
  burst.t = setInterval(tick, 80); tick();
};

/* ---------- 題目 8：錄音棚 ---------- */
let sndNow = null, sndT = 0;
function drawSound(shot, play) { sndNow = shot; $('sndImg').src = shot.img; $('sndName').textContent = `${itemInfo(shot.pose.p).name}・${SND.BG8[shot.pose.bg]}`; if (play) hearIt(); }
function hearIt() { if (!sndNow) return; SND.playWave(sndNow.wave); const b = $('sndBar'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = 'sweep 2s linear'; }
function showSound(play) { if (isSnd() && S.tab === 'teach') { if (!SND.T8_ITEMS[S.look8]) S.look8 = 'kettle_a'; drawSound(SND.record({ p: S.look8, bg: S.bg8, far: S.far8 * 0.6, n: 3 }), play && SFX.isOn()); } }
$('sndPlay').onclick = hearIt;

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
    if (houseOn) showLook(); else st.kit.place(null);
  } else if (isKit() || isSnd()) { // 題目 6～9
    const st = isSnd() ? null : await openStage(), n = { t6: 'bottle bottle can can news news banana banana apple apple toast toast tissue tissue brush brush bowl bowl', t7: 'off_pot off_pot off_pan off_pan cook_pot cook_pot cook_pot cook_pan cook_pan cook_pan burn_few burn_few burn_few2 burn_few2 burn_pot burn_pot burn_pan burn_pan', t8: 'kettle_a kettle_a kettle_a kettle_b kettle_b kettle_b ring_a ring_a ring_a ring_b ring_b ring_b bird bird micro micro washer hair', t9: 'gl gl gl glf glf glf sg sg sg sgf sgf sgf mag mag mag key key key' }[id].split(' ');
    for (const k of n) {
      if (isSnd()) { const ev = SND.makeT8(R, k), s = SND.record(ev.sound); out.push({ img: s.img, rgba: s.rgba, wave: s.wave, cls: ev.cls, key: k, bg: ev.sound.bg, name: `${SND.T8_ITEMS[k].name}（${SND.BG8[ev.sound.bg]}）` }); continue; }
      const ev = id === 't6' ? makeT6(R, k) : id === 't7' ? makeT7(R, k) : makeView9(R, k), s = st.lookThing(ev); out.push({ img: s.img, rgba: s.rgba, cls: ev.cls, key: k, name: itemInfo(k).name, ...(ev.smoke != null ? { smoke: ev.smoke } : {}) });
    }
    if (houseOn) showLook(); else if (st) st.kit.place(null);
  } else if (isMix()) { // 題目 10：四種狀況各五題
    const st = await openStage(); for (const k in KINDS) for (let i = 0; i < 5; i++) { const c = makeCase(st, R, KINDS[k].from, 7 + i * 2); out.push({ img: c.shot.img, rgba: c.shot.rgba, cls: c.truth, key: k, kind: k, grp: KINDS[k].name, name: TASK.classes[c.truth] }); }
    st.clearItems(); st.visitor(null); st.kit.place(null);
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
  const wrong = rs.filter(r => !r.ok);
  if (isFlat() && PHOTOS.some(p => itemInfo(p.pose.p).cls !== p.cls)) return wrong.length ? '有些題目答錯，是因為照片放錯類了。點答錯的題目，看看最像的照片放在哪一類。' : '全部認對了！不過好像還有照片放錯類，再找找看。';
  if (TASK.id === 't7') { const mix = wrong.filter(r => (r.q.cls === 'burn') !== (r.g.label === 'burn')).length; if (mix && !Object.keys(itemSrc()).some(k => itemCount(k) < 3)) return `有 ${mix} 題分不出是不是燒焦了。點錯的題目看煙霧，編程式時用得到。`; }
  if (isSnd()) { const loud = wrong.filter(r => r.q.bg !== 'quiet'), bgs = new Set(PHOTOS.map(p => p.pose.bg)), no = Object.keys(SND.BG8).filter(b => !bgs.has(b)); if (loud.length && no.length) return `答錯的 ${wrong.length} 題裡，有 ${loud.length} 題家裡很吵。試試看也在「${SND.BG8[no.find(b => loud.some(r => r.q.bg === b)) || no[0]]}」的時候錄。`; }
  if (isMix()) { const k = Object.keys(bad).sort((a, b) => bad[b] - bad[a])[0]; return k ? `「${KINDS[k].name}」答錯 ${bad[k]} 題，回題目 ${noOf(KINDS[k].from)} 多拍幾張。` : '全部認對了！可以去編程式了。'; }
  const num = k => isHouse() && !isItems() ? PHOTOS.filter(p => shotOf(p.pose.s)?.pose === k).length : itemCount(k);
  const k = Object.keys(bad).sort((a, b) => bad[b] - bad[a] || num(a) - num(b))[0];
  if (!k) return '全部認對了！可以去編程式了。';
  const n = num(k), nm = isHouse() && !isItems() ? POSE_NAME[k] : itemInfo(k).name, head = `「${nm}」答錯 ${bad[k]} 題，`;
  if (!n) return head + (isSnd() ? '因為還沒有錄過它。' : '因為還沒有拍過它。');
  if (n < 5 && !isSnd()) return head + `現在只有 ${n} 張照片，再多拍幾張。`;
  const ps = PHOTOS.filter(p => isHouse() && !isItems() ? shotOf(p.pose.s)?.pose === k : p.pose.p === k).map(p => p.pose), kinds = f => new Set(ps.map(f)).size;
  if (isHouse()) { const no = Object.keys(LIGHT_OF).find(l => l !== 'day' && !ps.some(p => p.light === l)); return head + (no ? `「${LIGHT_OF[no]}」的燈光也拍幾張。` : '換沒拍過的角度再拍幾張。'); }
  if (isSnd()) { const no = Object.keys(SND.BG8).find(b => !ps.some(p => p.bg === b)); return head + (no ? `在「${SND.BG8[no]}」的時候也錄幾次。` : '換個距離再多錄幾次。'); }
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
      det.innerHTML = `<div class="bars">${(r.q.kind ? CLS.filter(c => TASKS[KINDS[r.q.kind].from].classes[c]) : CLS).map(c => `<div style="--c:${colorOf(c)}"><span>${TASK.classes[c]}</span><b><i style="width:${r.g.votes[c] || 0}%"></i></b><span>${r.g.votes[c] || 0}</span></div>`).join('')}</div>
        <div>其實是<b>${esc(r.q.name)}</b>，機甲說是<b>${r.g.label ? TASK.classes[r.g.label] : '不知道'}</b>。</div>${r.q.heat ? `<div class="twin"><figure><img src="${r.q.img}" alt="相機看到的樣子"><figcaption>相機</figcaption></figure><figure><img src="${r.q.heat}" alt="溫度畫面"><figcaption>溫度 <b>${r.q.temp}</b> 度</figcaption></figure></div>` : ''}${r.q.smoke != null ? `<div class="twin"><figure><img src="${r.q.img}" alt="相機看到的樣子"><figcaption>煙霧 <b>${r.q.smoke}</b></figcaption></figure></div>` : ''}
        <div class="near">${isSnd() ? '最像的錄音' : '最像的照片'}：${r.g.near.map(n => isFlat() ? `<button class="nb"><img src="${n.p.img}" alt=""><small style="--c:${colorOf(n.p.cls)}">${TASK.classes[n.p.cls]}</small></button>` : `<img src="${n.p.img}" alt="">`).join('')}${r.q.wave ? '<button class="btn alt sm" id="qhear">聽一次</button>' : ''}</div>`;
      if (r.q.wave) det.querySelector('#qhear').onclick = () => SND.playWave(r.q.wave);
      if (isFlat()) det.querySelectorAll('.nb').forEach((b, i) => { b.onclick = () => { const p = r.g.near[i].p; if (PHOTOS.includes(p)) movePhoto(p, b); }; });
    };
    for (const r of rs) { const t = el('button', r.ok ? 'ok' : 'no', `<img src="${r.q.img}" alt="${esc(r.q.name)}"><i>${r.ok ? '✓' : '✗'}</i>`); t.r = r; t.onclick = () => show(r); grid.append(t); }
    q.append(grid, det); show(rs.find(r => !r.ok) || rs[0]);
  }
  q.append(el('div', 'hist', `<b>每次測驗的進步</b><div>${h.map(x => `<span><em>${x.p}%</em><i style="height:${Math.max(3, x.p * 0.5)}px"></i><small>${x.n} ${isSnd() ? '段' : '張'}</small></span>`).join('')}</div>`));
  box.append(q);
}
$('quiz').onclick = async () => {
  if (!PHOTOS.length) { toast('先' + (isSnd() ? '錄幾段聲音' : '拍幾張照片') + '教機甲。'); return; }
  stopBurst(); const task = TASK.id; $('quiz').disabled = true; $('quiz').textContent = '考試中…';
  try {
    await new Promise(r => setTimeout(r, 30)); await embedAll();
    const qs = await quizSet(), ph = PHOTOS.filter(p => p.vec);
    if (task === TASK.id && ph.length) {
      const rs = qs.map(q => { const g = q.kind ? VIS.guess(q.vec, ph.filter(p => p.kind === q.kind), TASKS[KINDS[q.kind].from].sim) : VIS.guess(q.vec, ph, TASK.sim); return { q, g, ok: g.label === q.cls }; });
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
const people = () => isDoor() || isMix(), stageOk = () => !!STAGE && (!people() || STAGE.peopleOk) && (TASK.id !== 't4' || STAGE.paOk) && (!NEED_KIT[TASK.id] || STAGE.kitId === NEED_KIT[TASK.id]);
async function ensure(st) { if (people() && !st.peopleOk) { await st.loadPeople(); st.peopleOk = true; } if (TASK.id === 't4' && !st.paOk) { await st.loadGrandpa(); st.paOk = true; } if (NEED_KIT[TASK.id]) await st.useKit(NEED_KIT[TASK.id]); }
async function openStage() {
  const st = STAGE || await firstStage(); if (!st) return null;
  try { while (!stageOk()) await ensure(st); } catch (e) { console.warn(e); toast('道具下載失敗，請檢查網路，再重新整理網頁。', 6000); return null; } // 這一題的人物、道具第一次用到才下載；下載到一半換題目，就再補一次
  st.setDoorTask(isDoor() || isMix()); return st;
}
function firstStage() {
  if (stageLoading) return stageLoading;
  stageLoading = import('./stage3d.js').then(m => m.createStage($('view'))).then(st => { STAGE = st; $('viewMsg').remove(); applyLook(); return st; })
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
  if (sc.sound) { // 題目 8
    const c = SND.T8_ITEMS[sc.sound.p].cls, n = SND.T8_ITEMS[sc.sound.p].name;
    if (ev.act === 'ask') return ev.out === 'askOver' ? '又要我聽啊…' : { kettle: '是水壺在叫，水開了！', ring: '是電話在響，拿來給我吧。', noise: `那是${n}啦，沒事。` }[c];
    if (ev.act === 'stove') return c === 'kettle' ? '水開了，謝謝你幫我關火！' : '我沒有在燒開水啊…';
    if (ev.act === 'phone') return c === 'ring' ? '是女兒打來的，謝謝你！' : '電話沒有響啊…'; return { kettle: '奇怪，什麼聲音一直叫？', ring: '怎麼沒人接電話…', noise: '' }[c];
  }
  if (sc.spots) { // 題目 9
    const at = ev.trail && ev.trail.length ? ev.trail[ev.trail.length - 1].at : 0, p = at ? sc.spots[at].p : 'none';
    return ev.act !== 'give' ? '唉，還是沒找到…' : ev.out === 'right' ? '找到了，謝謝你！' : p === 'none' ? '你手上沒有東西呀…' : /^sg/.test(p) ? '這是太陽眼鏡，不是這一副。' : '這不是我的眼鏡啦。';
  }
  if (sc.thing && ITEMS_OF.t6[sc.thing.p]) { const I = ITEMS_OF.t6[sc.thing.p]; return ev.act !== 'ask' ? '' : ev.out === 'askOver' ? '又要我看啊…' : `${I.name}要丟${TASKS.t6.classes[I.cls]}。`; }
  if (sc.thing && ITEMS_OF.t7[sc.thing.p]) return ev.act !== 'ask' ? '' : ev.out === 'askOver' ? '又要我看啊…' : { off: '我還沒開火啦。', cook: '我在煮東西，沒事。', burn: '哎呀，燒焦了！謝謝你叫我。' }[ITEMS_OF.t7[sc.thing.p].cls];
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
  if (!sc.thing || ITEMS_OF.t6[sc.thing.p]) return ''; if (ITEMS_OF.t7[sc.thing.p]) { const c = ITEMS_OF.t7[sc.thing.p].cls; return ev.act === 'stove' ? { off: '（本來就沒開火）', cook: '（湯和魚都還沒煮好…）', burn: '' }[c] : ev.act === 'patrol' && c === 'burn' ? '（煙越來越大了！）' : ''; }
  const c = T5_ITEMS[sc.thing.p].cls;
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
  $('need').textContent = ok ? '' : phLoading ? '機甲正在準備照片，請等一下。' : isMix() ? '先到前面四題拍照片，機甲才認得出來。' : `先回到「教機甲」，至少${isSnd() ? '錄兩種聲音給機甲聽' : '拍兩類照片給機甲看'}。`;
  $('goPractice').disabled = $('goExam').disabled = !ok || busy;
  return ok;
}
function stop() { runId++; busy = false; $('fast').hidden = true; $('cam').hidden = true; checkReady(); }
const clock = h => `${h < 12 ? '早上' : h === 12 ? '中午' : '下午'} ${h > 12 ? h - 12 : h} 點`;
const pts = n => `${n > 0 ? '+' : ''}${n}`;
const EVT = {}, EV_IMG = {}, EV_HEAT = {}; // 每個狀況的場景（播放用）和機甲拍到的畫面
const whereOf = sc => sc.sound ? '咦，好像有聲音？' : sc.spots ? '阿嬤，我來幫你找！' : sc.thing && ITEMS_OF.t6[sc.thing.p] ? `${ROOM_NAME[sc.spot.replace('Spot_', '')]}有一樣垃圾` : sc.thing && ITEMS_OF.t7[sc.thing.p] ? '去廚房看看爐子' : sc.thing ? `${ROOM_NAME[sc.spot.replace('Spot_', '')]}好像有一隻貓` : sc.visitor ? '門鈴響了，去看看是誰' : sc.grandma && sc.grandma.who ? `去${ROOM_NAME[sc.spot.replace('Spot_', '')]}看看${sc.grandma.who === 'pa' ? '阿公' : '阿嬤'}` : sc.where || `${ROOM_NAME[sc.spot.replace('Spot_', '')] || ''}`;

async function start(kind) {
  if (!checkReady() || busy) return;
  busy = true; fast = false; S.runs++; checkReady(); $('need').textContent = '';
  const my = ++runId, proj = currentProject(), task = TASK;
  let res;
  if (kind === 'exam') {
    if (saveT || dirtyProj) await saveNow();
    const photos = PHOTOS.filter(p => p.vec).map(p => ({ cls: p.cls, q: packVec(p.vec) }));
    try { res = await api('exam', { task: task.id, project: proj, photos }); }
    catch (e) { busy = false; checkReady(); $('need').textContent = e.message; return; }
    res.events.forEach((e, i) => { e.id = 'x' + i; EVT[e.id] = e.scene || { ...SCENES.t1(e.hour), item: e.item }; });
    const b = BEST[task.id] || { task: task.id, best: 0, n: 0 }; b.best = Math.max(b.best, res.score); b.n++; BEST[task.id] = b;
  } else {
    let ir; try { ir = compileProject(proj); } catch (e) { busy = false; checkReady(); $('need').textContent = '程式讀不出來，請到「編程式」看一下。'; return; }
    $('need').textContent = '機甲正在準備…';
    const stage = await openStage(); if (!stage) { busy = false; checkReady(); $('need').textContent = '阿嬤的家打不開，請重新整理網頁。'; return; }
    const pool = await practicePool(stage, S.runs * 7919);
    res = mission(task, ir, {}, pool, {}, S.runs * 7919, eventsOf(task), seer(task, PHOTOS.filter(p => p.vec), p => 'p' + p.n), true);
    $('need').textContent = '';
    api('version', { kind: 'test', project: proj, stats: ir.stats, result: { task: task.id, score: res.score, count: res.count, photos: PHOTOS.length } }).catch(() => {});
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
    $('clock').textContent = `${clock(ev.hour)}　${sc.spots ? '' : ROOM_NAME[(sc.spot || '').replace('Spot_', '')] || ''}`; // 題目 9 會跑好幾個房間
    $('cam').hidden = true; dot.className = 'now'; if (!quick()) SFX.play(sc.visitor ? 'bell' : 'go');
    if (st) { st.say('gran'); st.say('visitor'); st.say('thing'); st.say('robot', esc(whereOf(sc))); if (sc.spots) st.say('gran', '我的老花眼鏡呢？'); }
    const seeOne = (g, img) => {
      if (!quick() && !sc.sound) SFX.play('scan');
      $('cam').hidden = false; if (kind !== 'exam') $('camImg').src = img;
      const nm = g.label ? task.classes[g.label] : task.looks ? NOTHING : '不知道';
      $('camSee').innerHTML = `${g.at ? `<small>${T9_PLACE[g.at].name}</small>` : ''}<b>${nm}</b>${g.label ? `<span class="cf"><i style="width:${g.conf}%"></i></span><small>信心 ${g.conf}</small>` : ''}${ev.temp ? `<small class="tmp" style="--h:rgb(${heatCol(ev.temp).map(Math.round)})">溫度 ${ev.temp} 度</small>` : ''}${ev.smoke != null ? `<small class="smk">煙霧 ${ev.smoke}</small>` : ''}`;
      if (st) st.say('robot', g.label ? `我${sc.sound ? '聽' : '看'}到${nm}` : task.looks ? '這裡什麼都沒有' : '我看不出來');
    };
    const see = () => { if (sc.sound && !quick() && SFX.isOn()) SND.playWave(SND.synth(sc.sound)); seeOne(ev, kind === 'exam' ? '' : imgOf(ev.id)); };
    const onLook = k => { if (st && !k) st.say('gran'); const L = ev.trail[k]; seeOne(L, kind === 'exam' ? '' : EV_IMG[ev.id + '_' + L.at] || BLANK_IMG()); };
    const act = () => {
      score += ev.pts; $('live').textContent = `${res.events.length > 10 ? Math.round(score * 10 / res.events.length) : score} 分`; dot.className = ev.out; if (!quick()) SFX.play((ev.act === 'call' || ev.act === 'refuse') && ev.out === 'right' ? 'call' : OUT_SFX[ev.out]);
      if (st) { st.say('robot', `${esc(ev.say || ACT_NAME[ev.act])}<br><span class="chip ${ev.out}">${OUTCOME[ev.out]}　${pts(ev.pts)}</span>`); st.say('gran', granLine(ev, sc)); st.say('visitor', visitorLine(ev, sc)); st.say('thing', thingLine(ev, sc)); }
    };
    if (st) { st.pov = $('pov').checked; await st.playEvent({ ...sc, act: ev.act, out: ev.out, trail: ev.trail }, { fast, onSee: see, onAct: act, onLook }); }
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

let blankImg = ''; function BLANK_IMG() { if (!blankImg) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#8f8a82'; g.fillRect(0, 0, 32, 32); blankImg = c.toDataURL(); } return blankImg; } // 沒東西的地方
function imgOf(id) { if (EV_IMG[id]) return EV_IMG[id]; const p = PHOTOS.find(x => 'p' + x.n === id); return p ? p.img : ''; }
// 出一個狀況：把場景擺好，拍下機甲會看到（或聽到）的畫面。練習場和題目 10 的測驗都用它
function makeCase(stage, R, tid, hour) {
  if (stage.kit && !['t5', 't6', 't7'].includes(tid)) stage.kit.place(null);
  const pack = (ev, sc, shot) => ({ sc: { spot: ev.spot, person: ev.person, ...sc }, shot, truth: ev.cls, room: ev.room });
  if (tid === 't1') { const room = roomOf('t1', hour), item = makeItem(R, room), sc = { ...SCENES.t1(hour), item }; return { sc, shot: stage.look(sc), truth: stage.items[item.p].cls, room }; }
  if (tid === 't3') { const ev = makeT3(R), sc = { visitor: ev.visitor }; return pack(ev, sc, stage.lookVisitor(ev)); }
  if (tid === 't2' || tid === 't4') { const ev = tid === 't4' ? makeT4(R) : makeT2(R); return pack(ev, { grandma: ev.grandma }, stage.lookPerson(ev)); }
  if (tid === 't8') { const ev = SND.makeT8(R); return pack(ev, { sound: ev.sound, light: ev.light }, SND.record(ev.sound)); }
  const ev = tid === 't5' ? makeT5(R) : tid === 't6' ? makeT6(R) : makeT7(R); return pack(ev, { thing: ev.thing, ...(ev.temp ? { temp: ev.temp } : {}), ...(ev.smoke != null ? { smoke: ev.smoke } : {}) }, stage.lookThing(ev));
}
// 練習場：題目 1 在那間房間的桌上放一樣東西；題目 2 阿嬤在家裡某個地方（可能是沒拍過的地方）。機甲靠近用相機看
async function practicePool(stage, seed) {
  const R = rng(seed + 17), out = [], ks = Object.keys(KINDS).flatMap(k => [k, k, k]);
  for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; }
  for (let i = 0; i < eventsOf(TASK); i++) {
    const id = 'e' + TASK.id + seed + '_' + i, hour = 7 + i;
    if (TASK.looks) { // 題目 9：六個地方先各拍一張，機甲去了才看得到
      const ev = makeT9(R, hour), spots = {}; for (const k in ev.spots) { const v = ev.spots[k]; if (v.p === 'none') { spots[k] = { none: 1 }; continue; } const s = stage.lookThing({ thing: v, person: v.person }); EV_IMG[id + '_' + k] = s.img; spots[k] = { vec: await VIS.embed(s.rgba) }; }
      EVT[id] = { spot: ev.spot, spots: ev.spots }; EV_IMG[id] = EV_IMG[id + '_' + ev.where]; out.push({ id, truth: 'glasses', where: ev.where, room: '', hour, spots }); continue;
    }
    const kind = isMix() ? ks[i] : null, c = makeCase(stage, R, kind ? KINDS[kind].from : TASK.id, kind === 'item' ? 7 + i % 10 : hour), sc = c.sc;
    if (sc.temp) EV_HEAT[id] = heatImg(c.shot.rgba, sc.temp);
    EVT[id] = sc; EV_IMG[id] = c.shot.img;
    out.push({ id, truth: c.truth, room: c.room, hour, ...(kind ? { kind } : {}), ...(sc.temp ? { temp: sc.temp } : {}), ...(sc.smoke != null ? { smoke: sc.smoke } : {}), vec: await VIS.embed(c.shot.rgba) });
  }
  stage.clearItems(); stage.visitor(null); if (stage.kit) stage.kit.place(null);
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
  const bars = l => box.append(el('div', 'grp', l.filter(x => x[2]).map(([n, k, m]) => `<span>${n}<b>${k} / ${m}</b><u><i style="width:${100 * k / m}%"></i></u></span>`).join('')));
  if (task.kinds) bars(Object.keys(KINDS).map(k => { const l = res.events.filter(e => e.kind === k); return [KINDS[k].name, l.filter(e => e.pts > 0).length, l.length]; }));
  if (task.smoke) box.append(el('div', 'grp fp', `<span>誤報<b>${res.count.fuss || 0} 次</b><small>沒燒焦卻關火</small></span><span>漏報<b>${res.count.harm || 0} 次</b><small>燒焦了卻沒關火</small></span>`));
  if (res.err || res.warn) box.append(el('div', 'note', esc(res.err || res.warn)));
  const grid = el('div', 'rgrid'), det = el('div', 'rdet'); box.append(grid, det);
  const show = (ev, card) => {
    for (const c of grid.children) c.classList.toggle('on', c === card);
    if (ev.trail) { // 題目 9：走過哪些地方
      det.innerHTML = `<div class="trail">${ev.trail.map(t => `<span${t.at === ev.where ? ' class="hit"' : ''}>${kind === 'exam' ? '' : `<img src="${EV_IMG[ev.id + '_' + t.at] || BLANK_IMG()}" alt="">`}<b>${T9_PLACE[t.at].name}</b><small>${t.label ? `${task.classes[t.label]}（信心 ${t.conf}）` : NOTHING}</small></span>`).join('<i>→</i>') || '機甲哪裡都沒去。'}</div><div>${clock(ev.hour)}，眼鏡其實在<b>${T9_PLACE[ev.where].name}</b>${ev.act === 'give' ? `，機甲${ev.out === 'right' ? '找到了。' : '拿錯了。'}` : '，機甲沒有找到。'}</div>`; return;
    }
    const seen = `${ev.label ? task.classes[ev.label] : '不知道'}（信心 ${ev.conf}${ev.temp ? `，溫度 ${ev.temp} 度` : ''}${ev.smoke != null ? `，煙霧 ${ev.smoke}` : ''}）`, sees = task.studio === 'sound' ? '聽成' : '看成', where = ev.room ? `在${ROOM_NAME[ev.room]}` : '';
    if (kind === 'exam') { det.innerHTML = `<div>${clock(ev.hour)}${where}，機甲${sees}<b>${seen}</b>，所以${ACT_NAME[ev.act]}。</div>`; return; }
    const good = ev.label === ev.truth;
    det.innerHTML = `<div>${clock(ev.hour)}${where}，其實是<b>${task.classes[ev.truth]}</b>，機甲${sees}<b style="color:${good ? 'var(--good)' : 'var(--bad)'}">${seen}</b>，所以${ACT_NAME[ev.act]}。</div>
      ${EV_HEAT[ev.id] ? `<div class="twin"><figure><img src="${imgOf(ev.id)}" alt="相機看到的樣子"><figcaption>相機</figcaption></figure><figure><img src="${EV_HEAT[ev.id]}" alt="溫度畫面"><figcaption>溫度 <b>${ev.temp}</b> 度</figcaption></figure></div>` : ''}${good ? '' : `<div class="near">${task.studio === 'sound' ? '機甲覺得它最像這幾段錄音' : '機甲覺得它最像這幾張照片'}：${ev.near.map(n => `<span><img src="${imgOf(n.id)}" alt="">${task.classes[n.cls]}</span>`).join('')}</div>`}`;
  };
  for (const ev of res.events) {
    const c = el('button', 'rc ' + ev.out, `${kind === 'exam' ? '' : `<img src="${imgOf(ev.id)}" alt="">`}<span>${clock(ev.hour)}</span><b>${ACT_NAME[ev.act]}</b><span class="chip ${ev.out}">${OUTCOME[ev.out]} ${pts(ev.pts)}</span>`);
    c.onclick = () => show(ev, c); grid.append(c);
  }
  const k = Math.max(0, res.events.findIndex(e => e.pts < 0)); show(res.events[k], grid.children[k]);
}

init();
