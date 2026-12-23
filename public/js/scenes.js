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
// ---------------- 題目 4：阿公來作客 ----------------
const E4 = (who, pose, at, cls, name) => ({ who, pose, at, cls, name });
export const T4_ITEMS = {
  ma_Sit: E4('ma', 'Sit', 'Seat_Sofa', 'ok', '阿嬤坐著'), ma_Idle: E4('ma', 'Idle', 'Floor_kitchen', 'ok', '阿嬤站著'),
  pa_Sit: E4('pa', 'Sit', 'Seat_Sofa', 'ok', '阿公坐著'), pa_Idle: E4('pa', 'Idle', 'Floor_kitchen', 'ok', '阿公站著'), pa_FloorSit: E4('pa', 'FloorSit', 'Floor_living', 'ok', '阿公側躺看電視'),
  ma_Lie: E4('ma', 'Lie', 'Bed_Top', 'rest', '阿嬤躺在床上'), pa_Lie: E4('pa', 'Lie', 'Bed_Top', 'rest', '阿公躺在床上'), pa_Side: E4('pa', 'Side', 'Floor_living', 'rest', '阿公睡涼蓆'),
  ma_Fallen: E4('ma', 'Fallen', 'Floor_living', 'fall', '阿嬤倒在地上'), ma_FallenSit: E4('ma', 'FallenSit', 'Floor_kitchen', 'fall', '阿嬤跌坐'),
  pa_Fallen: E4('pa', 'Fallen', 'Floor_living', 'fall', '阿公倒在地上'), pa_FallenSit: E4('pa', 'FallenSit', 'Floor_kitchen', 'fall', '阿公跌坐'),
};
// 一個狀況：四成阿嬤、六成阿公；六成是阿公；他平常大多側躺撐著手肘看電視、休息大多睡涼蓆
export function makeT4(R, only, who0) {
  const f = x => +x.toFixed(3), pick = a => a[Math.floor(R() * a.length)], who = who0 || (R() < 0.38 ? 'ma' : 'pa'), c = R(), h = R(), l = R();
  const pose = c < 0.4 ? (who === 'pa' && h < 0.75 ? 'FloorSit' : pick(['Sit', 'Idle'])) : c < 0.7 ? (who === 'pa' && h < 0.75 ? 'Side' : 'Lie') : pick(['Fallen', 'FallenSit']);
  const id = only || who + '_' + pose, I = T4_ITEMS[id];
  const room = I.pose === 'Sit' ? pick(['living', 'kitchen']) : I.pose === 'Lie' ? 'bedroom' : /FloorSit|Side/.test(I.pose) ? pick(['living', 'bedroom']) : pick(['living', 'kitchen', 'bedroom', 'entrance']);
  return { cls: I.cls, key: id, room, spot: 'Spot_' + room, grandma: { who: I.who, pose: I.pose, at: I.pose === 'Sit' ? SEAT[room] : I.pose === 'Lie' ? 'Bed_Top' : 'Floor_' + room },
    person: { el: f(0.1 + R() * 0.9), k: f(1.6 + R() * 2), daz: f((R() * 2 - 1) * 0.7), light: l < 0.5 ? 'day' : l < 0.8 ? 'warm' : 'dim' } };
}

// ---------------- 題目 3：誰在門口 ----------------
// 每一種打扮：who 人物模型、pose 姿勢、on 顯示哪些配件、col 顏色。train 是學生可以拍的，其他只會出現在任務裡（沒教過的打扮）
export const LOOKS = {
  son_a: { cls: 'family', name: '兒子', who: 'son', pose: 'wave', on: [], col: { Shirt: '#3f73b8', Pants: '#2b3a55' }, train: 1 },
  son_b: { cls: 'family', name: '兒子（長袖）', who: 'son', pose: 'stand', on: ['Sleeves'], col: { Shirt: '#9a9ea6', Sleeves: '#9a9ea6', Pants: '#c2ab82' }, train: 1 },
  dau_a: { cls: 'family', name: '女兒', who: 'dau', pose: 'wave', on: [], col: { Shirt: '#f0c04a', Pants: '#e9e4da', Belt: '#cfc8ba' }, train: 1 },
  dau_b: { cls: 'family', name: '女兒（提袋）', who: 'dau', pose: 'stand', on: ['Sleeves', 'Bag'], col: { Shirt: '#d98a9a', Sleeves: '#d98a9a', Pants: '#33405c', Bag: '#d9bf8c' }, train: 1 },
  cou_a: { cls: 'courier', name: '橘色制服', who: 'courier', pose: 'hold', on: ['Vest', 'Cap', 'Box'], col: { Shirt: '#33363d', Pants: '#23252b', Vest: '#ef7d22', Cap: '#ef7d22' }, train: 1 },
  cou_b: { cls: 'courier', name: '綠色制服', who: 'courier', pose: 'hold', on: ['Sleeves', 'Cap', 'Box'], col: { Shirt: '#2f7d4c', Sleeves: '#2f7d4c', Pants: '#2a3b30', Cap: '#2f7d4c' }, train: 1 },
  man_a: { cls: 'stranger', name: '拿文件夾的人', who: 'man', pose: 'folder', on: ['Sleeves', 'Folder'], col: { Shirt: '#f1f1ee', Sleeves: '#f1f1ee', Pants: '#2a2c33' }, train: 1 },
  man_b: { cls: 'stranger', name: '黑衣服的人', who: 'man', pose: 'stand', on: ['Sleeves'], col: { Shirt: '#2c2d32', Sleeves: '#2c2d32', Pants: '#4b4f58' }, train: 1 },
  wom_a: { cls: 'stranger', name: '紫衣服的人', who: 'woman', pose: 'stand', on: ['Sleeves', 'Bag'], col: { Shirt: '#7a5a9c', Sleeves: '#7a5a9c', Pants: '#3a3a44', Bag: '#5a4636' }, train: 1 },
  son_c: { cls: 'family', name: '戴帽子和口罩的兒子', who: 'son', pose: 'stand', on: ['Sleeves', 'Cap', 'Mask'], col: { Shirt: '#2f8f8a', Sleeves: '#2f8f8a', Pants: '#2b3a55', Cap: '#a33b35' } },
  dau_c: { cls: 'family', name: '戴口罩的女兒', who: 'dau', pose: 'stand', on: ['Sleeves', 'Mask'], col: { Shirt: '#b8433b', Sleeves: '#b8433b', Pants: '#e9e4da', Belt: '#cfc8ba' } },
  cou_c: { cls: 'courier', name: '戴安全帽的送貨員', who: 'courier', pose: 'hold', on: ['Sleeves', 'Helmet', 'Box'], col: { Shirt: '#2f5fa8', Sleeves: '#2f5fa8', Pants: '#23252b', Helmet: '#f2f2ee' } },
  man_c: { cls: 'stranger', name: '灰衣服的陌生人', who: 'man', pose: 'stand', on: ['Sleeves'], col: { Shirt: '#9a9ea6', Sleeves: '#9a9ea6', Pants: '#c2ab82' } }, // 故意和長袖的兒子穿得一樣
  wom_b: { cls: 'stranger', name: '粉紅衣服的陌生人', who: 'woman', pose: 'stand', on: ['Sleeves', 'Bag'], col: { Shirt: '#d98f98', Sleeves: '#d98f98', Pants: '#33405c', Bag: '#d0b684' } }, // 故意像提袋的女兒：沒把握就要先問
};
export const T3_TRAIN = Object.keys(LOOKS).filter(k => LOOKS[k].train), T3_NEW = Object.keys(LOOKS).filter(k => !LOOKS[k].train);
// 一個狀況：誰按門鈴。七成是教過的打扮、三成是沒教過的
export function makeT3(R, only) {
  const f = x => +x.toFixed(3), pick = a => a[Math.floor(R() * a.length)], c = R(), cls = c < 0.36 ? 'family' : c < 0.66 ? 'courier' : 'stranger', nov = R() < 0.3;
  const look = only || pick((nov ? T3_NEW : T3_TRAIN).filter(k => LOOKS[k].cls === cls)), l = R();
  return { cls: LOOKS[look].cls, room: 'entrance', spot: 'Spot_entrance', visitor: { look },
    person: { el: f(0.02 + R() * 0.45), k: f(1.5 + R() * 1.4), daz: f((R() * 2 - 1) * 0.65), light: l < 0.5 ? 'day' : l < 0.8 ? 'warm' : 'dim' } };
}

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
