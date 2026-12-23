// 題目 6～9 的把關：拍法 × 程式寫法。用法：python3 tools/exam3d/strat.py t7 && node tools/exam3d/validate_new.mjs t7
import fs from 'node:fs';
import { TASKS, mission, seer, cleanPhotos, unpackVec, passOf, visGuess } from '../../public/js/engine.js';
import { deal } from '../../worker/deal.js';
const T = process.argv[2], task = TASKS[T], sets = JSON.parse(fs.readFileSync(`/tmp/strat_${T}.json`));
export const V = v => ({ v }), sees = c => ({ o: 'mech_sees', i: { CLS: V(task.classes[c] || c) } }), A = o => [{ o: 'mech_' + o }], ife = (c, a, b) => ({ o: 'control_if_else', i: { CONDITION: c }, s1: a, s2: b }), iff = (c, a) => ({ o: 'control_if', i: { CONDITION: c }, s1: a });
const op = o => (a, b) => ({ o: 'operator_' + o, i: { OPERAND1: a, OPERAND2: b } }), gt = op('gt'), lt = op('lt'), and = op('and'), or = op('or'), num = o => (a, b) => ({ o: 'operator_' + o, i: { NUM1: a, NUM2: b } }), r = o => ({ o: 'mech_' + o }), not = a => ({ o: 'operator_not', i: { OPERAND: a } });
const mk = (...b) => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [b] }), askLow = T => iff(lt(r('conf'), V(T)), A('ask'));
const three = [ife(sees(Object.keys(task.classes)[0]), A(T === 't8' ? 'stove' : 'recycle'), [ife(sees(Object.keys(task.classes)[1]), A(T === 't8' ? 'phone' : 'food'), A(T === 't8' ? 'patrol' : 'trash'))])];
const go = k => ({ o: 'mech_go', i: { PLACE: V(k) } }), look = l => { // 照順序找，找到就拿給阿嬤
  return l.map(k => ife(sees('glasses'), [], [go(k)])).concat(iff(sees('glasses'), A('give'))); };
const P = { t6: { 直接分三類: mk(...three), 低信心先問: mk(askLow(60), ...three) }, t8: { 範例: mk(ife(sees('kettle'), A('stove'), A('patrol'))), 直接分三類: mk(...three), 低信心先問: mk(askLow(60), ...three) },
  t7: { 只看相機: mk(ife(sees('burn'), A('stove'), A('patrol'))), ...Object.fromEntries([20, 30, 35, 40, 50, 60, 70].map(t => ['只看煙霧' + t, mk(ife(gt(r('smoke'), V(t)), A('stove'), A('patrol')))])), ...Object.fromEntries([30, 35, 40, 50, 60].map(t => ['相機或煙霧' + t, mk(ife(or(sees('burn'), gt(r('smoke'), V(t))), A('stove'), A('patrol')))])), 相機且煙霧40: mk(ife(and(sees('burn'), gt(r('smoke'), V(40))), A('stove'), A('patrol'))) , ...Object.fromEntries([[30, 50], [30, 55], [32, 48], [25, 60]].map(([a, b]) => [`中間看相機${a}到${b}`, mk(ife(gt(r('smoke'), V(b)), A('stove'), [ife(and(sees('burn'), gt(r('smoke'), V(a))), A('stove'), A('patrol'))]))])), 加先問: mk(ife(or(sees('burn'), gt(r('smoke'), V(50))), A('stove'), [ife(gt(r('smoke'), V(35)), A('ask'), A('patrol'))])) },
  t9: { 只看茶几: mk(...look([1])), 照順序1到4: mk(...look([1, 2, 3, 4])), 一圈1到6: mk(...look([1, 2, 3, 4, 5, 6])), 照習慣: mk(ife(lt(r('hour'), V(11)), look([1, 2, 3, 4]), [ife(lt(r('hour'), V(14)), look([3, 4, 1, 2]), look([5, 6, 1, 2]))])), 習慣只看兩個: mk(ife(lt(r('hour'), V(11)), look([1, 2]), [ife(lt(r('hour'), V(14)), look([3, 4]), look([5, 6]))])) } }[T];
for (const [kind, list] of Object.entries(sets)) {
  const S = {}, M = {}, sims = [];
  for (const raw of list) { const ph = cleanPhotos(task, raw), see0 = seer(task, ph), see = c => c.none ? see0(c) : c.g || see0(c);
    for (let i = 1; i <= 150; i++) { const pool = deal(task, i * 7919).map(c => ({ ...c })); for (const c of pool) for (const x of c.spots ? Object.values(c.spots).filter(x => !x.none) : [c]) { x.g = see0(x); if (i <= 40) { const t = c.spots ? { gl: 'glasses', glf: 'glasses', sg: 'sun', sgf: 'sun' }[x.p] || 'other' : c.truth; (M[t] = M[t] || {})[x.g.label] = (M[t][x.g.label] || 0) + 1; const v = visGuess(x.vec, ph, task.sim); sims.push([v.near[0].sim, v.label === t, v.conf]); } }
      for (const k in P) (S[k] = S[k] || []).push(mission(task, P[k], {}, pool, {}, i, pool.length, see, true).score); } }
  const q = a => { a.sort((x, y) => x - y); return a.length ? [0.1, 0.5, 0.9].map(t => +a[Math.floor(t * a.length)].toFixed(2)).join('/') : '-'; };
  console.log('\n' + kind, JSON.stringify(M), '最像', q(sims.map(s => s[0])), '信心對', q(sims.filter(s => s[1]).map(s => s[2])), '信心錯', q(sims.filter(s => !s[1]).map(s => s[2])));
  console.log(Object.entries(S).map(([k, a]) => `${k} ${(a.reduce((x, y) => x + y) / a.length).toFixed(0)}分(過${(100 * a.filter(v => v >= passOf(task)).length / a.length).toFixed(0)}%)`).join('  '));
}
