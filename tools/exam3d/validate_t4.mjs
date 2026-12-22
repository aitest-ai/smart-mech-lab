// 題目 4 的把關：模擬不同拍法＋三支程式（看到跌倒就呼叫；不確定就問；用房間判斷）
// 用法：python3 tools/exam3d/strat.py t4 && node tools/exam3d/validate_t4.mjs
import fs from 'node:fs';
import { RULES, TASKS, mission, visGuess, cleanPhotos, rng } from '../../public/js/engine.js';
import { EXAM_T4 } from '../../worker/data-t4-3d.js';
const task = TASKS.t4, sets = JSON.parse(fs.readFileSync('/tmp/strat_t4.json'));
const sees = c => ({ o: 'mech_sees', i: { CLS: { v: task.classes[c] } } });
const mk = body => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [body] });
const BASIC = mk([{ o: 'control_if_else', i: { CONDITION: sees('fall') }, s1: [{ o: 'mech_call' }], s2: [{ o: 'mech_patrol' }] }]);
const notBedroom = { o: 'operator_not', i: { OPERAND: { o: 'operator_equals', i: { OPERAND1: { o: 'mech_room' }, OPERAND2: { v: '臥室' } } } } };
const ROOM = mk([{ o: 'control_if_else', i: { CONDITION: { o: 'operator_or', i: { OPERAND1: sees('fall'), OPERAND2: { o: 'operator_and', i: { OPERAND1: sees('rest'), OPERAND2: notBedroom } } } } }, s1: [{ o: 'mech_call' }], s2: [{ o: 'mech_patrol' }] }]);
const CARE = T => mk([{ o: 'control_if', i: { CONDITION: { o: 'operator_lt', i: { OPERAND1: { o: 'mech_conf' }, OPERAND2: { v: T } } } }, s1: [{ o: 'mech_ask' }] }, ...ROOM.turn[0]]);
function examScore(prog, ph, seed) { // 和伺服器一樣抽題
  const R = rng(seed), used = new Set(), pool = [];
  while (pool.length < RULES.EVENTS) { const k = Math.floor(R() * EXAM_T4.length); if (used.has(k)) continue; used.add(k); const x = EXAM_T4[k]; pool.push({ id: 'g' + k, truth: x.truth, vec: x.vec, room: x.room }); }
  return mission(task, prog, {}, pool, {}, seed, RULES.EVENTS, c => { const g = visGuess(c.vec, ph); return { label: g.label, conf: g.conf, near: [] }; }, true).score;
}
const m = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
for (const [kind, list] of Object.entries(sets)) {
  const acc = [], fallAcc = [], r = { BASIC: [], ROOM: [], CARE30: [] };
  for (const raw of list) {
    const ph = cleanPhotos(task, raw);
    acc.push(EXAM_T4.filter(s => visGuess(s.vec, ph).label === s.truth).length / EXAM_T4.length);
    const falls = EXAM_T4.filter(s => s.truth === 'fall'); fallAcc.push(falls.filter(s => visGuess(s.vec, ph).label === 'fall').length / falls.length);
    for (const [name, prog] of [['BASIC', BASIC], ['ROOM', ROOM], ['CARE30', CARE(30)]]) { let t = 0; for (let k = 1; k <= 200; k++) t += examScore(prog, ph, k * 7919); r[name].push(t / 200); }
  }
  console.log(`${kind.padEnd(9)} 照片 ${list[0].length} 張  正確率 ${Math.round(m(acc) * 100)}%  跌倒認出 ${Math.round(m(fallAcc) * 100)}%  看到跌倒就呼叫 ${m(r.BASIC)}  加上房間 ${m(r.ROOM)}  再加不確定就問 ${m(r.CARE30)}`);
}
// 分類錯在哪裡
for (const [kind, list] of Object.entries(sets)) {
  const ph = cleanPhotos(task, list[0]), M = {};
  for (const s of EXAM_T4) { const g = visGuess(s.vec, ph), k = `${s.truth}/${s.scene.grandma.who}_${s.scene.grandma.pose}`; M[k] = M[k] || [0, 0]; M[k][1]++; if (g.label === s.truth) M[k][0]++; }
  console.log(kind, Object.entries(M).map(([k, [a, n]]) => `${k}:${a}/${n}`).join(' '));
}
