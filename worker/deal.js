// 檢定抽題：每一題的 3D 畫面（或聲音）特徵只放在伺服器，這裡照種子抽出一趟任務的狀況
import { unpackVec, rng, RULES, KINDS } from '../public/js/engine.js';
import { roomOf, makeT9, HABIT9 } from '../public/js/scenes.js';
import { EXAM3D } from './data-t1-3d.js';
import { EXAM_T2 } from './data-t2-3d.js';
import { EXAM_T3 } from './data-t3-3d.js';
import { EXAM_T4 } from './data-t4-3d.js';
import { EXAM_T5 } from './data-t5-3d.js';
import { EXAM_T6 } from './data-t6-3d.js';
import { EXAM_T7 } from './data-t7-3d.js';
import { EXAM_T8 } from './data-t8-3d.js';
import { EXAM_T9 } from './data-t9-3d.js';
const ALL = { t2: EXAM_T2, t3: EXAM_T3, t4: EXAM_T4, t5: EXAM_T5, t6: EXAM_T6, t7: EXAM_T7, t8: EXAM_T8 };
const vecOf = x => x.vec || (x.vec = unpackVec(x.q));
export function deal(task, seed) {
  const R = rng(seed), used = new Set(), pool = [];
  const item = (hour, id = '') => { // 題目 1：從那個時段的房間裡抽
    const room = roomOf('t1', hour), list = EXAM3D[room] || []; let k, tries = 0; do { k = Math.floor(R() * list.length); } while (used.has(room + k) && ++tries < 50);
    used.add(room + k); return { id: id + room + k, truth: list[k].truth, vec: list[k].vec, item: list[k].item, room };
  };
  const from = (t, id = 'g') => { const list = ALL[t]; let k; do { k = Math.floor(R() * list.length); } while (used.has(t + k)); used.add(t + k); const x = list[k]; return { id: id + k, truth: x.truth, vec: vecOf(x), room: x.room, scene: x.scene, temp: x.scene.temp, smoke: x.scene.smoke }; };
  if (task.id === 't1') for (let i = 0; i < RULES.EVENTS; i++) pool.push(item(7 + i));
  else if (task.id === 't9') for (let i = 0; i < RULES.EVENTS; i++) { // 六個地方各放什麼，從拍好的畫面裡組出來
    const ev = makeT9(R, 7 + i), spots = {}; for (const k in ev.spots) { const p = ev.spots[k].p; if (p === 'none') { spots[k] = { p, place: k, none: 1 }; continue; } const l = EXAM_T9.filter(x => x.scene.p === p && x.scene.place === k), x = l[Math.floor(R() * l.length)]; spots[k] = { ...x.scene, vec: vecOf(x) }; }
    pool.push({ id: 'f' + i, truth: 'glasses', where: ev.where, room: ev.room, spots, scene: { spot: ev.spot, spots: Object.fromEntries(Object.entries(spots).map(([k, { vec, none, ...r }]) => [k, r.person ? r : { ...r, person: { el: 0.6, k: 2.2, daz: 0, light: 'day' } }])) } });
  }
  else if (task.kinds) { // 題目 10：四種狀況各三個，順序打散
    const ks = Object.keys(KINDS).flatMap(k => [k, k, k]); for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; }
    ks.forEach((kind, i) => { const t = KINDS[kind].from, x = t === 't1' ? item(7 + i % 10, 'i') : from(t, kind); pool.push({ ...x, id: kind + i, kind, hour: 7 + i }); });
  }
  else for (let i = 0; i < RULES.EVENTS; i++) pool.push(from(task.id));
  return pool;
}
