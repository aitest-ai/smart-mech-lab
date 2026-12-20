// 3D 檢定的把關：模擬不同拍照方式＋兩支標準程式，算檢定分數的期望值
// 用法：python3 tools/exam3d/strat.py && node tools/exam3d/validate3d.mjs
import fs from 'node:fs';
import { RULES, TASKS, mission, visGuess, cleanPhotos, rng } from '../../public/js/engine.js';
import { roomOf } from '../../public/js/scenes.js';
import { EXAM3D } from '../../worker/data-t1-3d.js';
const task = TASKS.t1, sets = JSON.parse(fs.readFileSync('/tmp/strat.json'));
const core = { o: 'control_if_else', i: { CONDITION: { o: 'mech_sees', i: { CLS: { v: task.classes.pill } } } }, s1: [{ o: 'mech_remind' }], s2: [{ o: 'mech_patrol' }] };
const mk = body => ({ v: 1, vars: {}, lists: {}, procs: {}, msgs: {}, start: [], paint: [], turn: [body] });
const BASIC = mk([core]);
const CARE = T => mk([{ o: 'control_if', i: { CONDITION: { o: 'operator_lt', i: { OPERAND1: { o: 'mech_conf' }, OPERAND2: { v: T } } } }, s1: [{ o: 'mech_ask' }] }, core]);
function examScore(prog, photos, seed) { // 和伺服器一樣抽題
  const R = rng(seed), used = new Set(), pool = [];
  for (let i = 0; i < RULES.EVENTS; i++) { const room = roomOf('t1', 7 + i), l = EXAM3D[room]; let k, t = 0; do { k = Math.floor(R() * l.length); } while (used.has(room + k) && ++t < 50); used.add(room + k); pool.push({ id: room + k, truth: l[k].truth, vec: l[k].vec }); }
  return mission(task, prog, {}, pool, {}, seed, RULES.EVENTS, c => { const g = visGuess(c.vec, photos); return { label: g.label, conf: g.conf, near: [] }; }, true).score;
}
const all = Object.values(EXAM3D).flat();
for (const [kind, list] of Object.entries(sets)) {
  const accs = [], b = [], c = [];
  for (const raw of list) {
    const ph = cleanPhotos(task, raw);
    accs.push(all.filter(s => visGuess(s.vec, ph).label === s.truth).length / all.length);
    let sb = 0, sc = 0; for (let k = 1; k <= 200; k++) { sb += examScore(BASIC, ph, k * 7919); sc += examScore(CARE(40), ph, k * 7919); }
    b.push(sb / 200); c.push(sc / 200);
  }
  const m = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  console.log(`${kind.padEnd(11)} 照片 ${list[0].length} 張  辨識正確率 ${Math.round(m(accs) * 100)}%  基本程式 ${m(b)} 分  不確定就問 ${m(c)} 分`);
}
