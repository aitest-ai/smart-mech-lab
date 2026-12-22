// 題目 3 的把關：不同拍法 × 有沒有用信心門檻
// 用法：python3 tools/exam3d/strat.py t3 && node tools/exam3d/validate_t3.mjs
import fs from 'node:fs';
import { RULES, TASKS, mission, visGuess, cleanPhotos, rng } from '../../public/js/engine.js';
import { LOOKS } from '../../public/js/scenes.js';
import { EXAM_T3 } from '../../worker/data-t3-3d.js';
const task = TASKS.t3, sets = JSON.parse(fs.readFileSync('/tmp/strat_t3.json'));
const sees = c => ({ o: 'mech_sees', i: { CLS: { v: task.classes[c] } } }), ife = (c, a, b) => ({ o: 'control_if_else', i: { CONDITION: c }, s1: a, s2: b }), A = o => [{ o: 'mech_' + o }];
const mk = body => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [body] });
const FULL = ife(sees('family'), A('open'), [ife(sees('courier'), A('ask'), A('refuse'))]);
const STARTER = mk([ife(sees('family'), A('open'), A('patrol'))]);
const low = T => ({ o: 'operator_lt', i: { OPERAND1: { o: 'mech_conf' }, OPERAND2: { v: T } } });
const CARE = T => mk([{ o: 'control_if', i: { CONDITION: low(T) }, s1: A('ask') }, FULL]);
function score(prog, ph, seed) {
  const R = rng(seed), used = new Set(), pool = [];
  while (pool.length < RULES.EVENTS) { const k = Math.floor(R() * EXAM_T3.length); if (used.has(k)) continue; used.add(k); const x = EXAM_T3[k]; pool.push({ id: 'g' + k, truth: x.truth, vec: x.vec, room: x.room }); }
  return mission(task, prog, {}, pool, {}, seed, RULES.EVENTS, c => { const g = visGuess(c.vec, ph, task.sim); return { label: g.label, conf: g.conf, near: [] }; }, true).score;
}
for (const [kind, list] of Object.entries(sets)) {
  const o = {}; let line = '';
  for (const raw of list) {
    const ph = cleanPhotos(task, raw), old = EXAM_T3.filter(e => LOOKS[e.scene.visitor.look].train), nw = EXAM_T3.filter(e => !LOOKS[e.scene.visitor.look].train);
    const acc = l => 100 * l.filter(e => visGuess(e.vec, ph, task.sim).label === e.truth).length / l.length, conf = l => l.reduce((a, e) => a + visGuess(e.vec, ph, task.sim).conf, 0) / l.length;
    const put = (k, v) => (o[k] = o[k] || []).push(v);
    put('教過', acc(old)); put('沒教過', acc(nw)); put('信心教過', conf(old)); put('信心沒教過', conf(nw));
    for (const [k, p] of [['範例', STARTER], ['完整', mk([FULL])], ['信心<30', CARE(30)], ['<40', CARE(40)], ['<50', CARE(50)], ['<60', CARE(60)], ['<70', CARE(70)], ['<80', CARE(80)]]) { let t = 0; for (let i = 1; i <= 200; i++) t += score(p, ph, i * 7919); put(k, t / 200); }
    if (raw === list[0]) { const M = {}; for (const e of EXAM_T3) { const k = e.scene.visitor.look; M[k] = M[k] || [0, 0]; M[k][1]++; if (visGuess(e.vec, ph, task.sim).label === e.truth) M[k][0]++; } line = Object.entries(M).sort().map(([k, [a, n]]) => `${k}:${a}/${n}`).join(' '); }
  }
  console.log(kind, list[0].length + '張', Object.entries(o).map(([k, a]) => `${k} ${(a.reduce((x, y) => x + y) / a.length).toFixed(0)}`).join('  ')); console.log('   ', line);
}
