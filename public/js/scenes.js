// 每一題的情境：狀況發生在幾點、哪個房間，阿嬤那時在做什麼。只影響 3D 畫面，不影響分數。
// spot：機甲停的位置；grandma：{ pose: Idle|Walk|Sit|Lie|Fallen|FallenSit, at: 房子裡的定位點 }；where：機甲出發時說的話
const AT = {
  kitchen: { spot: 'Spot_kitchen', grandma: { pose: 'Sit', at: 'Seat_Dining' }, where: '去廚房看看' },
  living: { spot: 'Spot_living', grandma: { pose: 'Sit', at: 'Seat_Sofa' }, where: '去客廳看看' },
  bedroom: { spot: 'Spot_bedroom', grandma: { pose: 'Lie', at: 'Bed_Top' }, where: '去臥室看看' },
};
// 題目 1「吃藥時間」：早餐、午餐在廚房，上午、下午在客廳，午睡在臥室
const T1_HOURS = { 7: 'kitchen', 8: 'living', 9: 'living', 10: 'bedroom', 11: 'kitchen', 12: 'kitchen', 13: 'bedroom', 14: 'living', 15: 'living', 16: 'kitchen' };
export const SCENES = {
  t1: hour => AT[T1_HOURS[hour] || 'living'],
};

// 任務裡出現的東西：放在那間房間的桌上（位置、轉向都不一樣），機甲靠近用相機看（仰角 el、距離 k 倍、方位偏移 daz）
// 東西的比例：阿嬤的藥 40%、維他命 15%、糖果 15%、餅乾 12%、遙控器 9%、馬克杯 9%
const TABLE = { kitchen: [0.28, 0.2], living: [0.2, 0.12], bedroom: [0.06, 0.05] };
export function roomOf(task, hour) { return SCENES[task](hour).spot.replace('Spot_', ''); }
export const LIGHT_OF = { day: '白天', warm: '傍晚', dim: '昏暗' };
export function makeItem(R, room) {
  const r = R(), p = r < 0.4 ? 'med' : r < 0.55 ? 'vitamin' : r < 0.7 ? 'candy' : r < 0.82 ? 'cookie' : r < 0.91 ? 'remote' : 'mug';
  const [w, d] = TABLE[room] || [0.1, 0.1], f = x => +x.toFixed(3), l = R();
  return { p, room, dx: f((R() * 2 - 1) * w), dz: f((R() * 2 - 1) * d), yaw: f(R() * 6.283), lie: p !== 'remote' && R() < 0.45 ? 1 : 0,
    light: l < 0.5 ? 'day' : l < 0.8 ? 'warm' : 'dim', el: f(0.12 + R() * 1.1), k: f(2.6 + R() * 5.4), daz: f((R() * 2 - 1) * 0.6) };
}

/* ---------------- 題目 2：阿嬤還好嗎 ---------------- */
// 教機甲時可以拍的場景：選房間和阿嬤的姿勢（13 種組合）。學生自己決定要拍哪些、放進哪一類
export const T2_ROOMS = { living: '客廳', kitchen: '廚房', bedroom: '臥室', entrance: '玄關' };
export const T2_POSES = { Idle: '站著', Sit: '坐著', Lie: '躺在床上', Fallen: '倒在地上', FallenSit: '跌坐在地上' };
const SEAT = { living: 'Seat_Sofa', kitchen: 'Seat_Dining' };
export function t2Shot(room, pose) { // 這個房間能不能擺這個姿勢；可以的話回傳場景
  const at = pose === 'Sit' ? SEAT[room] : pose === 'Lie' ? (room === 'bedroom' ? 'Bed_Top' : null) : 'Floor_' + room;
  if (!at) return null;
  return { id: pose + '@' + room, room, pose, at, cls: pose === 'Lie' ? 'rest' : pose.startsWith('Fallen') ? 'fall' : 'ok', name: T2_ROOMS[room] + T2_POSES[pose] };
}
export const T2_SHOTS = [];
for (const r in T2_ROOMS) for (const p in T2_POSES) { const s = t2Shot(r, p); if (s) T2_SHOTS.push(s); }
// 一個狀況：阿嬤的樣子和位置、機甲看的角度和燈光。比例：平常 40%、休息 30%、跌倒 30%
export function makeT2(R) {
  const f = x => +x.toFixed(3), pick = a => a[Math.floor(R() * a.length)], r = R();
  let g;
  if (r < 0.4) g = pick([['ok', 'Sit', 'Seat_Sofa', 'living'], ['ok', 'Sit', 'Seat_Dining', 'kitchen'], ['ok', 'Idle', 'Floor_living', 'living'], ['ok', 'Idle', 'Floor_kitchen', 'kitchen'], ['ok', 'Idle', 'Floor_bedroom', 'bedroom'], ['ok', 'Idle', 'Floor_entrance', 'entrance']]);
  else if (r < 0.7) g = ['rest', 'Lie', 'Bed_Top', 'bedroom'];
  else g = [ 'fall', pick(['Fallen', 'FallenSit']), ...pick([['Floor_living', 'living'], ['Floor_kitchen', 'kitchen'], ['Floor_bedroom', 'bedroom'], ['Floor_entrance', 'entrance']])];
  const l = R();
  return { cls: g[0], room: g[3], spot: 'Spot_' + g[3], grandma: { pose: g[1], at: g[2] },
    person: { el: f(0.1 + R() * 0.9), k: f(1.6 + R() * 2.2), daz: f((R() * 2 - 1) * 0.7), light: l < 0.5 ? 'day' : l < 0.8 ? 'warm' : 'dim' } };
}
