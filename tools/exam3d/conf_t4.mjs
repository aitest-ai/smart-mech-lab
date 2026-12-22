// 題目 4：不同拍法把每種樣子認成什麼（先跑 strat.py t4）
import fs from 'node:fs';
import { TASKS, visGuess, cleanPhotos } from '../../public/js/engine.js';
import { EXAM_T4 } from '../../worker/data-t4-3d.js';
const sets = JSON.parse(fs.readFileSync('/tmp/strat_t4.json'));
for (const [k, list] of Object.entries(sets)) { const M = {}; for (const raw of list) { const ph = cleanPhotos(TASKS.t4, raw); for (const s of EXAM_T4) { const g = visGuess(s.vec, ph).label, n = (s.scene.grandma.who || 'ma') + '_' + s.scene.grandma.pose; M[n] = M[n] || { ok: 0, rest: 0, fall: 0 }; M[n][g] += 1 / list.length; } }
  console.log(k, Object.entries(M).filter(([n]) => /pa_/.test(n)).map(([n, m]) => `${n} ok${m.ok.toFixed(0)}/rest${m.rest.toFixed(0)}/fall${m.fall.toFixed(0)}`).join('  ')); }
