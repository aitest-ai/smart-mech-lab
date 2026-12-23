// 智慧機甲研究所：教師後台（學生總覽、個別歷程、學生帳號、老師帳號）
import { api, token } from './api.js';
import * as ED from './scratch.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = t => { if (!t) return '–'; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const mins = ms => Math.round((ms || 0) / 60000);
const CONCEPTS = ['如果', '如果否則', '條件組合', '變數', '重複', '自訂積木', '廣播'];
const AI = ['信心', '問人', '記次數'];
const OUT = { right: '幫對了', ask: '問人確認', askOver: '問太多次', fuss: '白忙一場', miss: '漏掉', harm: '闖禍' };
// 積木名稱（版本比較用）
const OPN = {
  mech_remind: '提醒吃藥並遞上', mech_ask: '請阿嬤確認', mech_patrol: '繼續巡邏', mech_say: '說',
  mech_sees: '看到的是…', mech_label: '看到的東西', mech_conf: '信心', mech_temp: '溫度', mech_feed: '倒飼料', mech_tidy: '收進玩具箱', mech_smoke: '煙霧', mech_go: '去…看看', mech_left: '還能看幾個地方', mech_iskind: '現在要看的是…', mech_kind: '現在要看的是什麼', mech_recycle: '丟進資源回收', mech_food: '丟進廚餘桶', mech_trash: '丟進一般垃圾', mech_stove: '關火並開窗', mech_phone: '拿電話給阿嬤', mech_give: '拿給阿嬤', mech_hour: '現在幾點', mech_asked: '今天問過幾次', mech_lastAct: '上一次做的動作',
  control_if: '如果', control_if_else: '如果否則', control_repeat: '重複幾次', control_repeat_until: '重複直到', control_forever: '重複無限次',
  operator_gt: '>', operator_lt: '<', operator_equals: '=', operator_and: '且', operator_or: '或', operator_not: '不成立', operator_add: '+', operator_subtract: '-', operator_multiply: '×', operator_divide: '÷', operator_random: '隨機', operator_mod: '餘數',
  data_setvariableto: '變數設為', data_changevariableby: '變數改變', procedures_call: '自訂積木',
  looks_say: '說', looks_sayforsecs: '說…秒', looks_think: '想', looks_thinkforsecs: '想…秒', event_broadcast: '廣播', event_broadcastandwait: '廣播並等待', control_stop: '停止',
};
const opName = o => OPN[o] || o.replace(/^[a-z]+_/, '');
let ME = null, OV = null;

/* ---------- 登入與分頁 ---------- */
const TABS = [['students', '學生總覽'], ['detail', '個別歷程'], ['roster', '學生帳號'], ['admin', '帳號']];
function tab(k) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + k));
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.t === k));
  if (k === 'admin') loadAdmin(); if (k === 'roster') loadRoster();
}
async function init() {
  try { ME = (await api('me')).user; } catch (e) { ME = null; }
  if (!ME || ME.role === 'student') {
    let need = false; try { need = (await api('setup-status')).need; } catch (e) {}
    $('setup').hidden = !need; $('login').hidden = need; $('nav').innerHTML = ''; return;
  }
  $('login').hidden = true; $('setup').hidden = true; $('who').textContent = `${ME.name}（${ME.role === 'admin' ? '系統管理員' : '老師'}）`;
  $('nav').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('');
  $('nav').onclick = e => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); };
  await loadStudents(); tab('students');
}
$('lgo').onclick = async () => { try { const d = await api('login', { login: $('lid').value.trim(), pw: $('lpw').value }); token.set(d.token); init(); } catch (e) { $('lmsg').textContent = e.message; } };
$('sgo').onclick = async () => {
  const a = $('spw').value, b = $('spw2').value;
  if (a.length < 6) return $('smsg').textContent = '密碼至少 6 個字';
  if (a !== b) return $('smsg').textContent = '兩次輸入的密碼不一樣';
  try { const d = await api('setup', { pw: a }); token.set(d.token); init(); } catch (e) { $('smsg').textContent = e.message; }
};
$('spw2').onkeydown = e => { if (e.key === 'Enter') $('sgo').click(); };
$('lpw').onkeydown = e => { if (e.key === 'Enter') $('lgo').click(); };
$('out').onclick = async () => { await api('logout', {}).catch(() => {}); token.set(null); location.reload(); };

/* ---------- 學生總覽 ---------- */
let sortK = 'seat', sortD = 1;
const T1 = 't1';
async function loadStudents() {
  OV = await api('t/overview');
  $('cls').innerHTML = '<option value="">全部組別</option>' + OV.classes.map(c => `<option>${esc(c)}</option>`).join('');
  renderStudents();
}
$('reload').onclick = loadStudents; $('q').oninput = () => renderStudents(); $('cls').onchange = () => renderStudents();
const passFor = id => ((OV && OV.tasks || []).find(t => t.id === id) || OV || {}).pass;
const exam = s => s.exams[T1] || null;
const usedOf = s => Object.values((s.ex && s.ex[T1]) || {}).reduce((a, l) => a + l.length, 0);
const tagsOf = s => { const st = s.last[T1] && s.last[T1].stats; if (!st) return []; return [...AI.filter(c => st.ai && st.ai[c]), ...CONCEPTS.filter(c => st.concepts && st.concepts[c])]; };
function renderStudents() {
  const q = $('q').value.trim(), c = $('cls').value;
  let rows = OV.students.filter(s => (!q || s.name.includes(q)) && (!c || s.cls === c));
  const key = { seat: s => s.cls + String(s.seat).padStart(3, '0'), name: s => s.name, best: s => exam(s) ? exam(s).best : -1, tries: s => exam(s) ? exam(s).n : 0, used: usedOf, err: s => exam(s) ? exam(s).harm * 100 + exam(s).miss : 0, time: s => s.tel ? s.tel.ms : 0, tests: s => s.tel ? s.tel.tests : 0, con: s => tagsOf(s).length, seen: s => s.updated_at || 0 }[sortK];
  rows.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * sortD);
  const all = OV.students;
  $('kpi').innerHTML = [['學生', all.length], ['挑過範例', all.filter(s => usedOf(s) > 0).length], ['檢定過', all.filter(s => exam(s)).length], ['通過檢定', all.filter(s => exam(s) && exam(s).best >= passFor(T1)).length], ['今天有動作', all.filter(s => s.updated_at > Date.now() - 864e5).length]].map(([n, v]) => `<div><span class="mute">${n}</span><b>${v}</b></div>`).join('');
  const th = (k, n, cl = '') => `<th data-k="${k}" class="${cl}">${n}${sortK === k ? (sortD > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  $('stbl').innerHTML = `<tr>${th('seat', '組別・帳號')}${th('name', '姓名')}${th('best', '檢定最高分', 'num')}${th('tries', '檢定次數', 'num')}${th('used', '範例張數', 'num')}${th('err', '檢定時的錯誤（累計）')}${th('con', '程式用到的')}${th('tests', '練習場', 'num')}${th('time', '投入（分）', 'num')}${th('seen', '最後存檔')}<th></th></tr>` +
    rows.map(s => { const e = exam(s); return `<tr><td>${esc(s.cls)}<br><span class="mute mono">${esc(s.login || '')}</span></td><td>${esc(s.name)}</td>
      <td class="num">${e ? `<b class="${e.best >= passFor(T1) ? 'win' : 'lose'}">${e.best}</b>` : '–'}</td><td class="num">${e ? e.n : 0}</td><td class="num">${usedOf(s) || '–'}</td>
      <td>${e ? [['harm', '闖禍'], ['miss', '漏掉'], ['fuss', '白忙一場']].filter(([k]) => e[k]).map(([k, n]) => `<span class="flag ${k === 'fuss' ? 'warn' : ''}">${n} ${e[k]}</span>`).join('') || '<span class="mute">沒有</span>' : '<span class="mute">–</span>'}</td>
      <td>${tagsOf(s).map(x => `<span class="tag ${AI.includes(x) ? 'add' : ''}">${x}</span>`).join('') || '<span class="mute">–</span>'}</td>
      <td class="num">${s.tel ? s.tel.tests : 0}</td><td class="num">${mins(s.tel && s.tel.ms)}</td>
      <td class="mute">${fmt(s.updated_at)}</td>
      <td><button class="btn sm" data-d="${s.id}">歷程</button></td></tr>`; }).join('');
}
$('stbl').onclick = e => {
  const h = e.target.closest('th[data-k]'); if (h) { if (sortK === h.dataset.k) sortD = -sortD; else { sortK = h.dataset.k; sortD = 1; } return renderStudents(); }
  const d = e.target.closest('[data-d]'); if (d) openDetail(+d.dataset.d);
};

/* ---------- 個別歷程 ---------- */
function opsDiff(a, b) {
  const A = (a && a.ops) || {}, Bo = (b && b.ops) || {}, out = [];
  new Set([...Object.keys(A), ...Object.keys(Bo)]).forEach(k => { const d = (Bo[k] || 0) - (A[k] || 0); if (d) out.push([k, d]); });
  return out.sort((x, y) => y[1] - x[1]).map(([k, d]) => `<span class="tag ${d > 0 ? 'add' : 'del'}">${d > 0 ? '+' : ''}${d} ${esc(opName(k))}</span>`).join('') || '<span class="mute">積木種類沒變（可能是改了數字或順序）</span>';
}
// 照片數：新版記在 photos（數字，或每一類幾張），舊版記在 ex（圖卡）
const exCount = r => !r ? 0 : typeof r.photos === 'number' ? r.photos : r.photos ? Object.values(r.photos).reduce((a, n) => a + n, 0) : r.ex ? Object.values(r.ex).reduce((a, l) => a + l.length, 0) : 0;
const TASK_NAME = { t1: '題目 1', t2: '題目 2', t3: '題目 3', t4: '題目 4', t5: '題目 5', t6: '題目 6', t7: '題目 7', t8: '題目 8', t9: '題目 9', t10: '題目 10' };
// 學生的作品：新版每一題一個，存成 { __multi: 1, t1: …, t2: … }
const projectsOf = raw => { if (!raw) return {}; if (raw.startsWith('{"__multi"')) { try { const o = JSON.parse(raw); delete o.__multi; return o; } catch (e) { return {}; } } return { t1: raw }; };
const exDiff = (a, b) => { if (!a || !b) return ''; if (!a.ex || !b.ex) { const x = exCount(a), y = exCount(b); return x === y ? '照片數沒變' : `照片 ${x} → ${y} 張`; } const A = new Set(Object.entries(a.ex).flatMap(([c, l]) => l.map(i => c + ':' + i))), B = new Set(Object.entries(b.ex).flatMap(([c, l]) => l.map(i => c + ':' + i))); const add = [...B].filter(x => !A.has(x)).length, del = [...A].filter(x => !B.has(x)).length; return add || del ? `範例換了 ${Math.max(add, del)} 張` : '範例沒變'; };
async function openDetail(id) {
  tab('detail'); $('detail').innerHTML = '<div class="card">載入中…</div>';
  const d = await api('t/student?id=' + id), u = d.user;
  const sum = k => d.tel.reduce((a, t) => a + (t[k] || 0), 0);
  const vs = d.versions.slice().reverse(); // 舊到新
  const exams = vs.filter(v => v.kind === 'exam'), best = exams.reduce((m, v) => Math.max(m, v.result ? v.result.score : 0), 0);
  const res = v => { const r = v.result; if (!r || r.score == null) return ''; const c = r.count || {}; return `<b class="${v.kind === 'exam' ? (r.score >= (passFor(v.task) || d.pass) ? 'win' : 'lose') : ''}">${r.score} 分</b><span class="mute">${Object.keys(OUT).filter(k => c[k] && k !== 'right').map(k => `${OUT[k]} ${c[k]}`).join('、')}</span>`; };
  const verHtml = vs.map((v, i) => {
    const prev = vs[i - 1], gap = prev ? Math.round((v.created_at - prev.created_at) / 1000) : null;
    const kind = { test: '練習場', exam: '<b style="color:var(--ok)">檢定</b>', paint: '外觀' }[v.kind] || v.kind;
    return `<details class="ver"><summary><span class="mono mute">#${i + 1}</span><span>${fmt(v.created_at)}</span>${gap != null ? `<span class="mute">（距上一次 ${gap < 120 ? gap + ' 秒' : Math.round(gap / 60) + ' 分'}）</span>` : ''}<span>${kind}</span>${v.result && TASK_NAME[v.result.task] ? `<span class="tag">${TASK_NAME[v.result.task]}</span>` : ''}${res(v)}<span class="mute">${v.stats ? v.stats.total + ' 塊積木' : ''}・${exCount(v.result)} 張照片</span></summary>
      <div><div style="margin:4px 0">${prev ? '和上一次比：' + opsDiff(prev.stats, v.stats) + ' <span class="tag">' + exDiff(prev.result, v.result) + '</span>' : '第一次'}</div><div>${v.stats ? [...AI.filter(c => v.stats.ai && v.stats.ai[c]), ...CONCEPTS.filter(c => v.stats.concepts && v.stats.concepts[c])].map(c => `<span class="tag">${c}</span>`).join('') : ''}</div><button class="btn sm" data-view="${v.id}">看這一次的積木</button></div></details>`;
  }).reverse().join('');
  $('detail').innerHTML = `<div class="card"><div class="row"><h2 style="margin:0">${esc(u.name)} <span class="mute">${esc(u.cls)}・${esc(u.login || '')}</span></h2><span class="sp"></span>${Object.keys(projectsOf(d.project)).map(t => `<button class="btn" data-cur="${t}">看${TASK_NAME[t] || t}目前的程式</button>`).join(' ')}</div>
    <div class="kpi" style="margin-top:10px"><div><span class="mute">投入時間</span><b>${mins(sum('active_ms'))} 分</b></div><div><span class="mute">修改次數</span><b>${sum('edits')}</b></div><div><span class="mute">練習場</span><b>${sum('tests')} 次</b></div><div><span class="mute">檢定</span><b>${exams.length} 次</b></div><div><span class="mute">檢定最高分</span><b>${exams.length ? best : '–'}</b></div></div></div>
    <div class="grid2"><div class="card"><h2>每一次出任務（${vs.length}）</h2>${verHtml || '<p class="mute">還沒有出過任務</p>'}</div>
    <div><div class="card"><h2>每天的投入</h2><table><tr><th>日期</th><th class="num">投入（分）</th><th class="num">修改</th><th class="num">練習場</th><th class="num">檢定</th></tr>${d.tel.map(t => `<tr><td>${t.day}</td><td class="num">${mins(t.active_ms)}</td><td class="num">${t.edits}</td><td class="num">${t.tests}</td><td class="num">${t.uploads}</td></tr>`).join('') || '<tr><td colspan="5" class="mute">沒有紀錄</td></tr>'}</table></div></div></div>`;
  $('detail').onclick = async e => {
    const b = e.target.closest('[data-view]');
    if (b) { const r = await api('t/version?id=' + b.dataset.view); return viewProject(r.version.project, `${u.name}・${fmt(r.version.created_at)}`); }
    const c = e.target.closest('[data-cur]'); if (c) viewProject(projectsOf(d.project)[c.dataset.cur], `${u.name}・${TASK_NAME[c.dataset.cur] || ''}目前的程式`);
  };
}
// 在教師後台打開 Scratch 看學生的積木（改了也不會存回去）
async function viewProject(proj, title) {
  $('pv').hidden = false; $('pvT').textContent = title + '（只能看，改了不會存）'; $('pvMsg').textContent = '正在打開 Scratch…';
  try { await ED.mount($('pvSlot')); await ED.loadProject(proj); $('pvMsg').textContent = ''; setTimeout(() => window.dispatchEvent(new Event('resize')), 50); }
  catch (e) { $('pvMsg').textContent = '打不開：' + e.message; }
}
$('pvClose').onclick = () => { $('pv').hidden = true; };

/* ================= 學生帳號（老師開帳號、密碼給學生） ================= */
const PWC = 'abcdefghjkmnpqrstuvwxyz23456789';
const genPw = () => { const a = new Uint8Array(6); crypto.getRandomValues(a); return [...a].map(x => PWC[x % PWC.length]).join(''); };
let ACC = null, NEWACC = [];
async function loadRoster() {
  ACC = await api('t/accounts');
  $('aclsList').innerHTML = ACC.groups.map(g => `<option value="${esc(g)}">`).join('');
  const cur = $('agrp').value;
  $('agrp').innerHTML = '<option value="">全部組別</option>' + ACC.groups.map(g => `<option>${esc(g)}</option>`).join(''); $('agrp').value = ACC.groups.includes(cur) ? cur : '';
  drawAcc();
}
function drawAcc() {
  const g = $('agrp').value, rows = ACC.rows.filter(r => !g || r.cls === g);
  $('alist').innerHTML = rows.length ? `<table><tr><th>組別</th><th>帳號</th><th>姓名</th><th>狀態</th><th></th></tr>${rows.map(r => `<tr class="${r.active ? '' : 'mute'}"><td>${esc(r.cls)}</td><td class="mono">${esc(r.login)}</td><td>${esc(r.name)} <button class="btn sm ghost" data-ren="${r.id}">改名</button></td><td>${r.active ? '使用中' : '停用'}</td><td><button class="btn sm ghost" data-rpw="${r.id}">重設密碼</button> <button class="btn sm ghost" data-act="${r.id}" data-v="${r.active ? 0 : 1}">${r.active ? '停用' : '啟用'}</button></td></tr>`).join('')}</table>${g ? `<div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn sm danger" data-rmg="${esc(g)}">停用整個組別</button></div>` : ''}`
    : '<p class="mute">還沒有學生帳號。</p>';
}
$('agrp').onchange = drawAcc;
$('alist').onclick = async e => {
  const t = e.target.closest('button'); if (!t || t.dataset.ok || t.dataset.no) return;
  try {
    if (t.dataset.rpw || t.dataset.ren) { // 在表格裡直接輸入（不用瀏覽器的小彈出框）
      const r = ACC.rows.find(x => x.id === +(t.dataset.rpw || t.dataset.ren)), pwMode = !!t.dataset.rpw, td = t.closest('td');
      td.innerHTML = `<input class="mono" value="${esc(pwMode ? genPw() : r.name)}" style="width:130px" ${pwMode ? 'autocomplete="off" spellcheck="false" lang="en"' : ''}> <button class="btn sm hot" data-ok="1">確定</button> <button class="btn sm ghost" data-no="1">取消</button><div class="msg bad" style="margin:4px 0 0"></div>`;
      const inp = td.querySelector('input'); inp.focus(); inp.select();
      const go = async () => {
        const v = inp.value.trim(), m = td.querySelector('.msg');
        if (pwMode && !/^[\x21-\x7e]{4,30}$/.test(v.normalize('NFKC'))) { m.textContent = '密碼請用 4～30 個英文字母或數字（請切成英文輸入）'; return; }
        try {
          if (pwMode) { await api('t/accounts/op', { id: r.id, op: 'reset', pw: v }); NEWACC = [{ login: r.login, name: r.name, pw: v.normalize('NFKC').toLowerCase(), cls: r.cls }]; showNew(`已重設 ${r.name} 的密碼：`); $('anew').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
          else await api('t/accounts/op', { id: r.id, op: 'rename', name: v });
          await loadRoster(); loadStudents();
        } catch (er) { m.textContent = er.message; }
      };
      td.querySelector('[data-ok]').onclick = e2 => { e2.stopPropagation(); go(); };
      td.querySelector('[data-no]').onclick = e2 => { e2.stopPropagation(); drawAcc(); };
      inp.onkeydown = e2 => { if (e2.key === 'Enter') go(); if (e2.key === 'Escape') drawAcc(); };
      return;
    }
    if (t.dataset.act) { await api('t/accounts/op', { id: +t.dataset.act, op: 'active', active: +t.dataset.v }); await loadRoster(); loadStudents(); }
    if (t.dataset.rmg && confirm(`確定停用「${t.dataset.rmg}」全部的學生帳號？（作品和紀錄會保留）`)) { await api('t/group/remove', { cls: t.dataset.rmg }); await loadRoster(); loadStudents(); }
  } catch (er) { alert(er.message); }
};
$('agen').onclick = () => {
  const pre = $('apre').value.trim().toLowerCase(), a = +$('afrom').value || 1, b = Math.min(a + 199, +$('ato').value || a), w = String(b).length < 2 ? 2 : String(b).length;
  const lines = []; for (let i = a; i <= b; i++) lines.push(`${pre}${String(i).padStart(w, '0')}`);
  $('atxt').value = ($('atxt').value.trim() ? $('atxt').value.trim() + '\n' : '') + lines.join('\n');
};
$('ago').onclick = async () => {
  const cls = $('acls').value.trim(); if (!cls) { $('amsg').className = 'msg bad'; $('amsg').textContent = '請填組別'; return; }
  const rows = $('atxt').value.split('\n').map(l => l.trim().split(/[\s,，\t]+/).filter(Boolean)).filter(p => p.length).map(p => ({ login: p[0], name: p[1] || p[0], pw: (p[2] || genPw()).normalize('NFKC').toLowerCase(), cls }));
  if (!rows.length) { $('amsg').className = 'msg bad'; $('amsg').textContent = '還沒有要建立的帳號'; return; }
  $('ago').disabled = true;
  try { const r = await api('t/accounts/create', { cls, rows }); NEWACC = rows; showNew(`已建立 ${r.n} 個帳號。密碼只會顯示這一次，請先列印或下載：`); $('atxt').value = ''; await loadRoster(); loadStudents(); }
  catch (e) { $('amsg').className = 'msg bad'; $('amsg').textContent = e.message; }
  $('ago').disabled = false;
};
function showNew(title) {
  $('amsg').className = 'msg ok'; $('amsg').textContent = '';
  $('anew').innerHTML = `<p class="ok">${esc(title)}</p><table><tr><th>組別</th><th>帳號</th><th>姓名</th><th>密碼</th></tr>${NEWACC.map(r => `<tr><td>${esc(r.cls)}</td><td class="mono">${esc(r.login)}</td><td>${esc(r.name)}</td><td class="mono">${esc(r.pw)}</td></tr>`).join('')}</table><div class="row" style="margin-top:8px"><button class="btn" id="aprint">列印帳號卡</button><button class="btn ghost" id="acsv">下載 CSV</button></div>`;
  $('aprint').onclick = () => {
    const w = open('', '_blank'); if (!w) return alert('瀏覽器擋住了新視窗，請允許彈出視窗');
    w.document.write(`<!DOCTYPE html><meta charset="utf-8"><title>帳號卡</title><style>body{font-family:"Noto Sans TC",sans-serif;margin:10mm}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}.c{border:1px dashed #888;padding:5mm;break-inside:avoid}.c h3{margin:0 0 3mm;font-size:13pt}.c p{margin:1.5mm 0;font-size:12pt}.c b{font-family:monospace;font-size:14pt;letter-spacing:.05em}.c small{color:#666}</style><div class="g">${NEWACC.map(r => `<div class="c"><h3>智慧機甲研究所</h3><p>${esc(r.name)}</p><p>帳號：<b>${esc(r.login)}</b></p><p>密碼：<b>${esc(r.pw)}</b></p><small>${esc(location.origin)}</small></div>`).join('')}</div><script>print()<\/script>`);
    w.document.close();
  };
  $('acsv').onclick = () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [['組別', '帳號', '姓名', '密碼'].map(q).join(',')].concat(NEWACC.map(r => [r.cls, r.login, r.name, r.pw].map(q).join(','))).join('\r\n')], { type: 'text/csv' }));
    a.download = '學生帳號.csv'; a.click();
  };
}

/* ================= 帳號 ================= */
async function loadAdmin() {
  $('adm').hidden = ME.role !== 'admin';
  if (ME.role !== 'admin') return;
  const r = await api('a/teachers');
  const opts = sel => `<option value="">（管理員）</option>` + r.teachers.map(t => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  $('ttbl').innerHTML = `<tr><th>帳號</th><th>姓名</th><th>狀態</th><th></th></tr>` + r.teachers.map(t => `<tr><td class="mono">${esc(t.login)}</td><td>${esc(t.name)}</td><td>${t.active ? '使用中' : '<span class="mute">停用</span>'}</td><td><button class="btn sm ghost" data-reset="${t.id}">重設密碼</button> <button class="btn sm ghost" data-act="${t.id}" data-v="${t.active ? 0 : 1}">${t.active ? '停用' : '啟用'}</button></td></tr>`).join('');
  $('ctbl').innerHTML = `<tr><th>組別</th><th>負責老師</th></tr>` + r.classes.map(c => `<tr><td>${esc(c.cls)}</td><td><select data-own="${esc(c.cls)}">${opts(c.owner_id)}</select></td></tr>`).join('');
}
const amsg = (t, ok) => { $('nmsg').className = 'msg ' + (ok ? 'ok' : 'bad'); $('nmsg').textContent = t; };
$('ttbl').onclick = async e => {
  const r = e.target.closest('[data-reset]'), a = e.target.closest('[data-act]');
  try {
    if (r) { const pw = prompt('新密碼（至少 6 個字）'); if (!pw) return; await api('a/teacher', { op: 'reset', id: +r.dataset.reset, pw }); amsg('密碼已重設', true); }
    if (a) { await api('a/teacher', { op: 'active', id: +a.dataset.act, active: +a.dataset.v }); loadAdmin(); }
  } catch (er) { amsg(er.message); }
};
$('ctbl').onchange = async e => { const s = e.target.closest('[data-own]'); if (!s) return; try { await api('a/teacher', { op: 'assign', cls: s.dataset.own, id: s.value ? +s.value : null }); amsg('已更新負責老師', true); } catch (er) { amsg(er.message); } };
$('nadd').onclick = async () => {
  try { await api('a/teacher', { op: 'add', login: $('nlogin').value.trim(), name: $('nname').value.trim(), pw: $('npw').value }); amsg('已建立老師帳號', true); ['nlogin', 'nname', 'npw'].forEach(k => $(k).value = ''); loadAdmin(); }
  catch (e) { amsg(e.message); }
};
$('pwgo').onclick = async () => { try { await api('pw', { old: $('pwold').value, pw: $('pwnew').value }); $('pwmsg').className = 'msg ok'; $('pwmsg').textContent = '密碼已更新'; $('pwold').value = $('pwnew').value = ''; } catch (e) { $('pwmsg').className = 'msg bad'; $('pwmsg').textContent = e.message; } };
init();
