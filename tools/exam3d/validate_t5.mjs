// 題目 5 的把關：拍法 × 程式寫法。用法：python3 tools/exam3d/strat.py t5 && node tools/exam3d/validate_t5.mjs
import fs from 'node:fs';
import { RULES, TASKS, mission, visGuess, cleanPhotos, rng, passOf } from '../../public/js/engine.js';
import { EXAM_T5 } from '../../worker/data-t5-3d.js';
const task = TASKS.t5, sets = JSON.parse(fs.readFileSync('/tmp/strat_t5.json'));
const sees = c => ({ o: 'mech_sees', i: { CLS: { v: task.classes[c] } } }), A = o => [{ o: 'mech_' + o }], ife = (c, a, b) => ({ o: 'control_if_else', i: { CONDITION: c }, s1: a, s2: b });
const hot = T => ({ o: 'operator_gt', i: { OPERAND1: { o: 'mech_temp' }, OPERAND2: { v: T } } }), and = (a, b) => ({ o: 'operator_and', i: { OPERAND1: a, OPERAND2: b } }), low = T => ({ o: 'operator_lt', i: { OPERAND1: { o: 'mech_conf' }, OPERAND2: { v: T } } });
const mk = b => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [b] });
const P = {
  範例: mk([ife(sees('cat'), A('feed'), A('patrol'))]),
  只看相機: mk([ife(sees('cat'), A('feed'), [ife(sees('toy'), A('tidy'), A('patrol'))])]),
  相機加先問: mk([{ o: 'control_if', i: { CONDITION: low(60) }, s1: A('ask') }, ife(sees('cat'), A('feed'), [ife(sees('toy'), A('tidy'), A('patrol'))])]),
  只看溫度: mk([ife(hot(35), A('feed'), A('patrol'))]),
  貓且熱: mk([ife(and(sees('cat'), hot(35)), A('feed'), [ife(sees('toy'), A('tidy'), A('patrol'))])]),
  玩偶再溫度: mk([ife(sees('toy'), A('tidy'), [ife(hot(35), A('feed'), A('patrol'))])]),
  門檻訂25: mk([ife(sees('toy'), A('tidy'), [ife(hot(25), A('feed'), A('patrol'))])]),
};
function run(prog, ph, seed) { const R = rng(seed), used = new Set(), pool = []; while (pool.length < RULES.EVENTS) { const k = Math.floor(R() * EXAM_T5.length); if (used.has(k)) continue; used.add(k); const x = EXAM_T5[k]; pool.push({ id: 'g' + k, truth: x.truth, vec: x.vec, room: x.room, temp: x.scene.temp }); }
  return mission(task, prog, {}, pool, {}, seed, RULES.EVENTS, c => { const g = visGuess(c.vec, ph, task.sim); return { label: g.label, conf: g.conf, near: [] }; }, true).score; }
for (const [kind, list] of Object.entries(sets)) {
  const M = {}, S = {}; let sim = [];
  for (const raw of list) { const ph = cleanPhotos(task, raw); for (const e of EXAM_T5) { const g = visGuess(e.vec, ph, task.sim), m = M[e.truth] = M[e.truth] || {}; m[g.label] = (m[g.label] || 0) + 1; sim.push([g.near[0].sim, g.label === e.truth, g.conf]); }
    for (const k in P) for (let i = 1; i <= 300; i++) { const v = run(P[k], ph, i * 7919); (S[k] = S[k] || []).push(v); } }
  const q = a => { a.sort((x, y) => x - y); return [0.1, 0.5, 0.9].map(t => a[Math.floor(t * a.length)].toFixed(2)).join('/'); };
  console.log('\n' + kind, JSON.stringify(M), '最像', q(sim.map(s => s[0])), '信心對', q(sim.filter(s => s[1]).map(s => s[2])), '信心錯', q(sim.filter(s => !s[1]).map(s => s[2])));
  console.log(Object.entries(S).map(([k, a]) => `${k} ${(a.reduce((x, y) => x + y) / a.length).toFixed(0)}分(過${(100 * a.filter(v => v >= passOf(task)).length / a.length).toFixed(0)}%)`).join('  '));
}
