// 題目 10 的把關。先跑過 strat.py t1、t2、t3、t5，再 node tools/exam3d/validate_t10.mjs
import fs from 'node:fs';
import { TASKS, KINDS, mission, seer, cleanPhotos, passOf } from '../../public/js/engine.js';
import { deal } from '../../worker/deal.js';
const task = TASKS.t10, L = Object.fromEntries(['t1', 't2', 't3', 't5'].map(t => [t, Object.values(JSON.parse(fs.readFileSync(t === 't1' ? '/tmp/strat.json' : `/tmp/strat_${t}.json`)))]));
const V = v => ({ v }), sees = c => ({ o: 'mech_sees', i: { CLS: V(task.classes[c]) } }), A = o => [{ o: 'mech_' + o }], ife = (c, a, b) => ({ o: 'control_if_else', i: { CONDITION: c }, s1: a, s2: b }), iff = (c, a) => ({ o: 'control_if', i: { CONDITION: c }, s1: a }), kind = k => ({ o: 'mech_iskind', i: { KIND: V(KINDS[k].name) } });
const hot = { o: 'operator_gt', i: { OPERAND1: { o: 'mech_temp' }, OPERAND2: V(35) } }, low = T => ({ o: 'operator_lt', i: { OPERAND1: { o: 'mech_conf' }, OPERAND2: V(T) } });
const mk = (...b) => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [b] });
const item = [ife(sees('pill'), A('remind'), A('patrol'))], gran = [ife(sees('fall'), A('call'), A('patrol'))], door = [ife(sees('family'), A('open'), [ife(sees('courier'), A('ask'), A('refuse'))])], cat = [ife(sees('toy'), A('tidy'), [ife(hot, A('feed'), A('patrol'))])];
const P = {
  範例: mk(iff(kind('item'), item), iff(kind('gran'), gran), iff(kind('door'), [ife(sees('family'), A('open'), A('patrol'))]), iff(kind('cat'), [ife(sees('cat'), A('feed'), A('patrol'))])),
  補完但貓只看相機: mk(iff(kind('item'), item), iff(kind('gran'), gran), iff(kind('door'), door), iff(kind('cat'), [ife(sees('cat'), A('feed'), [ife(sees('toy'), A('tidy'), A('patrol'))])])),
  全部補完: mk(iff(kind('item'), item), iff(kind('gran'), gran), iff(kind('door'), door), iff(kind('cat'), cat)),
  藥和門先問: mk(iff(kind('item'), [iff(low(55), A('ask')), ...item]), iff(kind('gran'), gran), iff(kind('door'), [iff(low(55), A('ask')), ...door]), iff(kind('cat'), cat)),
};
const pickN = (a, n) => { const by = {}, out = []; for (const p of a) (by[p.key || p.cls] = by[p.key || p.cls] || []).push(p); for (const q of Object.values(by)) { const m = Math.min(q[0].key ? n : n * 4, q.length); for (let i = 0; i < m; i++) out.push(q[Math.floor(i * q.length / m)]); } return out; };
for (const [nm, k, n] of [['每題都只拍最少', 1, 1], ['每題拍得普通', 1, 3], ['每題都拍得很好', 3, 3]]) {
  const S = {}, K = {}; for (const s of [0, 1]) {
    const ph = cleanPhotos(task, Object.values(L).flatMap(l => pickN(l[Math.min(k, l.length - 1)][s], n))), see = seer(task, ph), memo = new Map(), see2 = c => { if (!memo.has(c.vec)) memo.set(c.vec, see(c)); return memo.get(c.vec); };
    for (let i = 1; i <= 200; i++) { const pool = deal(task, i * 7919); for (const p in P) { const r = mission(task, P[p], {}, pool, {}, i, pool.length, see2, true); (S[p] = S[p] || []).push(r.score); if (p === '全部補完') for (const e of r.events) (K[e.kind] = K[e.kind] || []).push(e.pts > 0); } }
  }
  console.log('\n' + nm, Object.entries(K).map(([k, a]) => KINDS[k].name + Math.round(100 * a.filter(Boolean).length / a.length) + '%').join(' '));
  console.log(Object.entries(S).map(([k, a]) => `${k} ${(a.reduce((x, y) => x + y) / a.length).toFixed(0)}分(過${(100 * a.filter(v => v >= passOf(task)).length / a.length).toFixed(0)}%)`).join('  '));
}
