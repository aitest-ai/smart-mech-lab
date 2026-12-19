// 智慧機甲研究所 P0 原型：教（挑範例）→ 編（排規則）→ 驗（出任務、看報告）
import { RULES, CLASSES, ACTIONS, OUTCOME, mission } from './core.js';

const $ = id => document.getElementById(id);
const COLOR = { pill: 'var(--pill)', snack: 'var(--snack)', other: 'var(--other)' };
const PASS = 70;
const KEY = 'smart-mech-p0-v1';
let cards = [], byId = {}, timer = null, speed = 1500;
let state = { tab: 'teach', bin: 'pill', ex: { pill: [], snack: [], other: [] }, prog: { rules: [{ if: 'is', cls: 'pill', n: 60, act: 'remind' }], else: 'patrol' }, runs: 0 };

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 沒有儲存空間也能玩 */ } };
function load(hot) {
  let s = hot && hot.ex ? hot : null;
  if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
  if (s && s.ex && s.prog) {
    for (const c in state.ex) state.ex[c] = (s.ex[c] || []).filter(id => byId[id] && byId[id].pool === 'deck').slice(0, RULES.MAX_PER_CLASS);
    state.prog = s.prog; state.tab = s.tab || 'teach'; state.bin = s.bin || 'pill'; state.runs = s.runs || 0;
  }
}
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// ---------- 分頁 ----------
function showTab(t) {
  state.tab = t; stop();
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === t);
  for (const id of ['teach', 'code', 'run']) $(id).hidden = id !== t;
  if (t === 'run') checkReady();
  save();
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) showTab(b.dataset.tab); });

// ---------- 1 教機甲 ----------
const binOf = id => Object.keys(state.ex).find(c => state.ex[c].includes(id));
function renderTeach() {
  const bins = $('bins'); bins.innerHTML = '';
  for (const c in CLASSES) {
    const b = el('button', 'bin' + (state.bin === c ? ' on' : ''));
    b.style.setProperty('--c', COLOR[c]);
    b.innerHTML = `<span class="cnt">${state.ex[c].length} / ${RULES.MAX_PER_CLASS}</span><span class="name">${CLASSES[c]}</span><div class="thumbs">${state.ex[c].map(id => `<img src="${byId[id].img}" alt="">`).join('')}</div>`;
    b.onclick = () => { state.bin = c; renderTeach(); save(); };
    bins.append(b);
  }
  const deck = $('deck'); deck.innerHTML = '';
  for (const card of cards.filter(c => c.pool === 'deck')) {
    const used = binOf(card.id), p = el('button', 'pick' + (used ? ' used' : ''));
    if (used) p.style.setProperty('--c', COLOR[used]);
    p.innerHTML = `<img src="${card.img}" alt="圖卡">${used ? `<span class="tag">${CLASSES[used]}</span>` : ''}`;
    p.onclick = () => {
      if (used) state.ex[used] = state.ex[used].filter(x => x !== card.id);
      else if (state.ex[state.bin].length >= RULES.MAX_PER_CLASS) { p.classList.add('shake'); setTimeout(() => p.classList.remove('shake'), 320); return; }
      else state.ex[state.bin].push(card.id);
      renderTeach(); save();
    };
    deck.append(p);
  }
}

// ---------- 2 編程式 ----------
const opts = (map, v) => Object.entries(map).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('');
const IFS = { is: '看到的是', conf_lt: '信心小於', is_conf: '看到的是…而且信心至少' };
function renderCode() {
  const box = $('rules'); box.innerHTML = '';
  state.prog.rules.forEach((r, i) => {
    const row = el('div', 'rule');
    const cls = `<select data-k="cls" aria-label="類別">${opts(CLASSES, r.cls || 'pill')}</select>`;
    const num = `<input data-k="n" type="number" min="0" max="100" step="5" value="${r.n ?? 60}" aria-label="信心">`;
    const body = r.if === 'is' ? cls : r.if === 'conf_lt' ? num : `${cls}<span class="kw">而且信心至少</span>${num}`;
    row.innerHTML = `<span class="kw">如果</span><select data-k="if" aria-label="條件">${opts(IFS, r.if)}</select>${body}<span class="kw">就</span><select class="act" data-k="act" aria-label="動作">${opts(ACTIONS, r.act)}</select>
      <span class="ops"><button data-op="up" aria-label="往上移">↑</button><button data-op="down" aria-label="往下移">↓</button><button data-op="del" aria-label="刪除">✕</button></span>`;
    row.addEventListener('change', e => { const k = e.target.dataset.k; if (!k) return; r[k] = k === 'n' ? Math.max(0, Math.min(100, +e.target.value || 0)) : e.target.value; if (r.cls == null) r.cls = 'pill'; if (r.n == null) r.n = 60; save(); if (k === 'if') renderCode(); });
    row.addEventListener('click', e => { const op = e.target.dataset.op; if (!op) return; const a = state.prog.rules;
      if (op === 'del') a.splice(i, 1); else { const j = op === 'up' ? i - 1 : i + 1; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; }
      save(); renderCode(); });
    box.append(row);
  });
  const last = el('div', 'rule else', `<span class="kw">都不是的話就</span><select class="act" aria-label="其他情況的動作">${opts(ACTIONS, state.prog.else)}</select>`);
  last.querySelector('select').onchange = e => { state.prog.else = e.target.value; save(); };
  box.append(last);
}
$('addRule').onclick = () => { state.prog.rules.push({ if: 'conf_lt', cls: 'pill', n: 50, act: 'ask' }); save(); renderCode(); };

// ---------- 3 出任務 ----------
function checkReady() {
  const n = Object.values(state.ex).filter(a => a.length).length, ok = n >= 2;
  $('need').textContent = ok ? '' : '先回到「教機甲」，至少教會機甲兩類東西。';
  $('goPractice').disabled = $('goExam').disabled = !ok;
  return ok;
}
function stop() { clearTimeout(timer); timer = null; $('fast').hidden = true; }
const bot = x => { $('bot').style.transform = `translateX(${x}px)`; };
const eyes = sad => { const d = sad ? ['M74 120q5 8 10 0', 'M96 120q5 8 10 0'] : ['M74 124q5-8 10 0', 'M96 124q5-8 10 0']; $('eyeL').setAttribute('d', d[0]); $('eyeR').setAttribute('d', d[1]); };

function start(kind) {
  if (!checkReady()) return;
  stop(); speed = 1500; state.runs++; save();
  const pool = cards.filter(c => c.pool === (kind === 'exam' ? 'exam' : 'practice'));
  const seed = kind === 'exam' ? (Date.now() % 1000003) + 17 : state.runs * 7919;
  const res = mission(state.prog, state.ex, pool, byId, seed);
  $('report').innerHTML = ''; $('stage').hidden = false; $('cam').hidden = false; $('fast').hidden = false; $('live').textContent = '0 分'; bot(0); eyes(false);
  let i = 0, score = 0;
  const step = () => {
    if (i >= res.events.length) { stop(); bot(0); eyes(false); $('say').innerHTML = '任務結束'; $('cam').hidden = true; report(kind, res); return; }
    const ev = res.events[i], card = byId[ev.id];
    $('clock').textContent = `${ev.hour < 12 ? '早上' : ev.hour === 12 ? '中午' : '下午'} ${ev.hour > 12 ? ev.hour - 12 : ev.hour} 點　第 ${i + 1} / ${res.events.length} 個狀況`;
    $('camImg').src = card.img; bot(300); eyes(false);
    $('say').innerHTML = `我看到：${ev.label ? CLASSES[ev.label] : '不知道'}<small>信心 ${ev.conf}</small>`;
    timer = setTimeout(() => {
      score += ev.pts; eyes(ev.pts < 0);
      $('say').innerHTML = `${ACTIONS[ev.act]}<small><span class="chip ${ev.out}">${OUTCOME[ev.out]}　${ev.pts > 0 ? '+' : ''}${ev.pts}</span></small>`;
      $('live').textContent = `${score} 分`;
      timer = setTimeout(() => { bot(0); i++; timer = setTimeout(step, speed * .3); }, speed * .7);
    }, speed * .6);
  };
  step();
}
$('goPractice').onclick = () => start('practice');
$('goExam').onclick = () => start('exam');
$('fast').onclick = () => { speed = 120; };

function report(kind, res) {
  const box = $('report'); box.innerHTML = '';
  const order = ['right', 'ask', 'askOver', 'fuss', 'miss', 'harm'];
  const counts = order.filter(k => res.count[k]).map(k => `<span class="chip ${k}">${OUTCOME[k]} ${res.count[k]} 次</span>`).join('');
  const verdict = kind === 'exam' ? `<b style="color:${res.score >= PASS ? 'var(--good)' : 'var(--bad)'}">${res.score >= PASS ? '通過檢定！' : '還沒通過，調整後再來一次。'}</b>` : '<b>練習場報告</b>';
  box.append(el('div', 'sum', `<div class="score">${res.score}<small> 分</small></div><div>${verdict}<div class="counts">${counts}</div></div>`));
  if (kind === 'exam') return;
  for (const ev of res.events) {
    const good = ev.label === ev.truth, row = el('div', 'ev');
    const near = good ? '' : `<div class="near">機甲覺得它最像這幾張範例：${ev.near.map(n => `<span><img src="${byId[n.id].img}" alt="">${CLASSES[n.cls]}</span>`).join('')}</div>`;
    row.innerHTML = `<img class="big" src="${byId[ev.id].img}" alt="這次的狀況">
      <div><span class="chip ${ev.out}">${OUTCOME[ev.out]}　${ev.pts > 0 ? '+' : ''}${ev.pts}</span>
      <div>其實是<b>${CLASSES[ev.truth]}</b>，機甲看成<b style="color:${good ? 'var(--good)' : 'var(--bad)'}">${ev.label ? CLASSES[ev.label] : '不知道'}</b>（信心 ${ev.conf}），所以${ACTIONS[ev.act]}。</div>${near}</div>`;
    box.append(row);
  }
}

// ---------- 開始 ----------
async function boot(hot) {
  cards = await (await fetch('data/cards.json')).json();
  byId = Object.fromEntries(cards.map(c => [c.id, c]));
  load(hot); renderTeach(); renderCode(); showTab(state.tab);
  window.claude?.hot?.snapshot(() => state);
}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
