// 出題把關工具：模擬四種學生，看分數有沒有落在目標範圍（規劃書「教機甲：辨識的設計」）
// 用法：node tools/validate.mjs [題目代號，預設 t1] [-v]
import fs from 'node:fs';
import { RULES, TASKS, classify, mission, rng } from '../public/js/engine.js';
const tid = process.argv.slice(2).find(a => !a.startsWith('-')) || 't1', task = TASKS[tid];
const cards = JSON.parse(fs.readFileSync(new URL(`../content/${tid}/cards.data.json`, import.meta.url)));
const byId = Object.fromEntries(cards.map(c => [c.id, c]));
const deck = cards.filter(c => c.pool === 'deck'), exam = cards.filter(c => c.pool === 'exam'), practice = cards.filter(c => c.pool === 'practice');
const CL = Object.keys(task.classes), M = RULES.MAX_PER_CLASS;
// 兩支標準程式（直接寫成編譯後的程式樹）：看到藥盒就提醒否則巡邏；前面再加一條「信心小於 T 就問阿嬤」
const core = { o: 'control_if_else', i: { CONDITION: { o: 'mech_sees', i: { CLS: { v: task.classes[CL[0]] } } } }, s1: [{ o: 'mech_remind' }], s2: [{ o: 'mech_patrol' }] };
const mk = body => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [body] });
const BASIC = mk([core]);
const careProg = T => mk([{ o: 'control_if', i: { CONDITION: { o: 'operator_lt', i: { OPERAND1: { o: 'mech_conf' }, OPERAND2: { v: T } } } }, s1: [{ o: 'mech_ask' }] }, core]);
const run = (prog, ex, pool, seed, n) => mission(task, prog, ex, pool, byId, seed, n);
const avg = (prog, ex, pool = exam, runs = 300) => { let s = 0; for (let k = 0; k < runs; k++) s += run(prog, ex, pool, 7919 * (k + 1)).score; return s / runs; };
// 沒有「問人」的程式，每張牌的得分和順序無關，可以直接算出期望值（不靠抽樣）
const exact = (prog, ex, pool = exam) => run(prog, ex, pool, 1, pool.length).raw / pool.length * RULES.EVENTS;
const acc = (ex, pool = exam) => pool.filter(c => classify(c.vec, ex, byId).label === c.truth).length / pool.length;

const naive = Object.fromEntries(CL.map(c => [c, deck.filter(d => d.truth === c).slice(0, M).map(d => d.id)]));
function careful() { // 每一種東西先各挑一張，再補滿；每次都挑「目前用得最少的背景」，背景才不會偏
  const ex = {};
  for (const c of CL) { const list = deck.filter(d => d.truth === c), pick = [], n = {};
    const take = cand => { let b = null; for (const d of cand) if (!pick.includes(d.id) && (b === null || (n[d.bg] || 0) < (n[b.bg] || 0))) b = d; if (b) { pick.push(b.id); n[b.bg] = (n[b.bg] || 0) + 1; } };
    for (const kind of [...new Set(list.map(d => d.kind))]) take(list.filter(d => d.kind === kind));
    while (pick.length < M) take(list);
    ex[c] = pick; }
  return ex;
}
function best(prog) { // 隨機起點＋逐張替換，找分數最高的組合
  let top = null, topS = -1; const R = rng(42);
  for (let t = 0; t < 12; t++) {
    const ex = Object.fromEntries(CL.map(c => { const l = deck.filter(d => d.truth === c).map(d => d.id).sort(() => R() - .5); return [c, l.slice(0, M)]; }));
    let s = avg(prog, ex, exam, 40), improved = true;
    while (improved) { improved = false;
      for (const c of CL) for (let i = 0; i < M; i++) for (const d of deck.filter(d => d.truth === c)) { if (ex[c].includes(d.id)) continue; const old = ex[c][i]; ex[c][i] = d.id; const s2 = avg(prog, ex, exam, 40); if (s2 > s + 1e-9) { s = s2; improved = true; } else ex[c][i] = old; } }
    if (s > topS) { topS = s; top = JSON.parse(JSON.stringify(ex)); }
  }
  return top;
}
function refine(start) { // 看練習場的報告，一次換一張範例，換到練習場分數不再進步
  const ex = JSON.parse(JSON.stringify(start)); const f = e => run(BASIC, e, practice, 1, practice.length).raw;
  let s = f(ex), improved = true, rounds = 0;
  while (improved && rounds++ < 4) { improved = false;
    for (const c of CL) for (let i = 0; i < M; i++) for (const d of deck.filter(d => d.truth === c)) { if (ex[c].includes(d.id)) continue; const old = ex[c][i]; ex[c][i] = d.id; const s2 = f(ex); if (s2 > s) { s = s2; improved = true; } else ex[c][i] = old; } }
  return ex;
}
const bestT = ex => { let b = 0, bs = -1; for (let T = 20; T <= 80; T += 5) { const s = avg(careProg(T), ex, exam, 100); if (s > bs) { bs = s; b = T; } } return b; };
const row = (name, ex, lo, hi) => {
  const T = bestT(ex), s1 = exact(BASIC, ex), s2 = avg(careProg(T), ex);
  console.log(`${name.padEnd(6)} 辨識正確率 ${(acc(ex) * 100).toFixed(0)}%  基本程式 ${s1.toFixed(1)} 分  加信心門檻(${T}) ${s2.toFixed(1)} 分  練習場 ${exact(BASIC, ex, practice).toFixed(1)}  目標 ${lo}–${hi}  ${s1 >= lo && s1 <= hi ? '通過' : '未通過'}`);
  return s1 >= lo && s1 <= hi;
};
const c = careful(), b = best(BASIC);
const r = refine(c);
const ok = [row('隨手選', naive, 55, 70), row('用心選', c, 70, 85), row('看報告修正', r, 85, 100), row('最佳解', b, 90, 100)];
const wrong = ex => exam.filter(x => classify(x.vec, ex, byId).label !== x.truth).map(x => `${x.id}:${x.kind}/${x.bg}→${classify(x.vec, ex, byId).label}(${classify(x.vec, ex, byId).conf})`).join(' ');
console.log('隨手選認錯:', wrong(naive)); console.log('用心選認錯:', wrong(c)); console.log('修正後認錯:', wrong(r)); console.log('最佳解認錯:', wrong(b));
const confs = ex => { const r = exam.map(x => ({ ...classify(x.vec, ex, byId), t: x.truth })); const m = a => (a.reduce((s, v) => s + v.conf, 0) / (a.length || 1)).toFixed(0); return `答對平均信心 ${m(r.filter(x => x.label === x.t))}，答錯平均信心 ${m(r.filter(x => x.label !== x.t))}`; };
console.log('隨手選', confs(naive)); console.log('用心選', confs(c));
console.log(ok.every(Boolean) ? '全部通過' : '有項目未通過');
const show = ex => CL.map(k => k + ": " + ex[k].map(id => byId[id].kind + "/" + byId[id].bg).join(", ")).join("\n  "); if (process.argv.includes("-v")) { console.log("用心選挑的:\n  " + show(c)); console.log("修正後挑的:\\n  " + show(r)); console.log("最佳解挑的:\n  " + show(b)); }
process.exit(ok.every(Boolean) ? 0 : 1);
