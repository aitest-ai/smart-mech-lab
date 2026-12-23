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

// ---------------- 題目 5：機甲被騙了 ----------------
// 真貓、玩偶、圖片，相機看起來都是貓。圖片是用真貓拍的照片，只靠外表很難分；玩偶有時放在電毯上會變熱，只靠溫度也會錯
const F5 = (cls, name, o) => ({ cls, name, ...o });
export const T5_ITEMS = {
  cat_sit: F5('cat', '坐著的橘子', { pose: 'sit', home: 'fl_living' }), cat_stand: F5('cat', '站著的橘子', { pose: 'stand', home: 'fl_kitchen' }), cat_sleep: F5('cat', '睡著的橘子', { pose: 'sleep', home: 'sofa' }),
  toy_sit: F5('toy', '坐著的玩偶', { pose: 'plush', home: 'sofa' }), toy_lie: F5('toy', '趴著的玩偶', { pose: 'plushl', home: 'fl_bedroom' }),
  pic_poster: F5('pic', '海報', { pic: 'poster', im: 'sit1', home: 'wall_entrance' }), pic_stand: F5('pic', '紙板立牌', { pic: 'stand', im: 'stand1', home: 'fl_living' }), pic_tab: F5('pic', '平板上的照片', { pic: 'tab', im: 'sleep1', home: 'tb_kitchen' }),
};
// 可以放的地方（公尺，Blender 座標 x, y, 高度）；bot：機甲停在哪裡看；bowl：倒飼料時碗放哪裡；gran：阿嬤過來看時站哪裡
export const T5_PLACE = {
  fl_living: { room: 'living', at: [-2.25, 1.0, 0.012], bot: [-1.3, 0.75] }, fl_kitchen: { room: 'kitchen', at: [1.55, 0.85, 0], bot: [2.45, 0.7] }, fl_bedroom: { room: 'bedroom', at: [5.0, 1.05, 0.012], bot: [5.95, 0.8] }, fl_entrance: { room: 'entrance', at: [-5.75, 1.75, 0], bot: [-4.8, 1.45] },
  sofa: { room: 'living', at: [-1.38, 2.96, 0.392], bot: [-0.9, 2.25], bowl: [-1.78, 2.9, 0.396] }, bed: { room: 'bedroom', at: [5.75, 2.15, 0.572], bot: [6.57, 2.0], bowl: [5.4, 2.05, 0.572] },
  wall_entrance: { room: 'entrance', at: [-4.42, 3.6, 1.05], bot: [-5.0, 2.55], bowl: [-4.42, 2.95, 0] }, wall_fridge: { room: 'kitchen', at: [3.15, 2.875, 0.82], bot: [3.3, 1.85], bowl: [2.98, 2.5, 0] }, wall_bedroom: { room: 'bedroom', at: [6.58, 3.6, 1.35], bot: [6.57, 2.5], bowl: [6.45, 3.16, 0.55] },
  tb_living: { room: 'living', at: [-1.78, 1.6, 0.45], bot: [-0.92, 1.35], bowl: [-1.5, 1.5, 0.45] }, tb_kitchen: { room: 'kitchen', at: [1.75, 1.4, 0.76], bot: [1.15, 0.72], bowl: [2.05, 1.32, 0.76], gran: [2.8, 0.75] }, tb_bedroom: { room: 'bedroom', at: [6.42, 3.16, 0.55], bot: [6.57, 2.45], bowl: [6.65, 3.14, 0.55] },
};
const T5_AT = { sit: ['fl_living', 'fl_kitchen', 'fl_bedroom', 'fl_entrance', 'sofa', 'bed'], stand: ['fl_living', 'fl_kitchen', 'fl_bedroom', 'fl_entrance'], sleep: ['sofa', 'bed', 'fl_living', 'fl_bedroom'], plush: ['sofa', 'bed', 'fl_living', 'fl_bedroom', 'fl_kitchen'], plushl: ['sofa', 'bed', 'fl_living', 'fl_bedroom', 'fl_entrance'], poster: ['wall_entrance', 'wall_fridge', 'wall_bedroom'], tab: ['tb_living', 'tb_kitchen', 'tb_bedroom'] };
T5_AT.stand2 = T5_AT.stand;
export const T5_PHOTOS = ['sit1', 'sit2', 'sit3', 'stand1', 'stand2', 'stand3', 'sleep1', 'sleep2', 'sleep3']; // 任務裡海報、立牌、平板上可能是任何一張橘子的照片，學生只拍得到其中三張
// 一個狀況：真貓四成、玩偶三成（一半放在電毯上，熱熱的）、圖片三成
export function makeT5(R, only) {
  const f = x => +x.toFixed(3), pick = a => a[Math.floor(R() * a.length)], c = R(), h = R(), l = R(), cls = c < 0.4 ? 'cat' : c < 0.7 ? 'toy' : 'pic';
  const p = only || pick(Object.keys(T5_ITEMS).filter(k => T5_ITEMS[k].cls === cls)), I = T5_ITEMS[p], place = pick(I.pic === 'stand' ? T5_AT.stand2 : T5_AT[I.pic || I.pose]), hot = I.cls === 'toy' && h < 0.5 ? 1 : 0, u = R(), im = pick(T5_PHOTOS);
  const temp = I.cls === 'cat' ? 37.4 + u * 1.8 : hot ? 37 + u * 4 : p === 'pic_tab' ? 28 + u * 4 : 22 + u * 4;
  const free = I.pic && I.pic !== 'stand' ? 0 : I.pic ? 0.35 : 0.8;
  return { cls: I.cls, key: p, room: T5_PLACE[place].room, spot: 'Spot_' + T5_PLACE[place].room, temp: +temp.toFixed(1), thing: { p, place, yaw: f((R() * 2 - 1) * free), ...(hot ? { hot } : {}), ...(I.pic ? { im } : {}) },
    person: { el: f(0.08 + R() * 0.75), k: f(1.7 + R() * 1.9), daz: f((R() * 2 - 1) * 0.75), light: l < 0.5 ? 'day' : l < 0.8 ? 'warm' : 'dim' } };
}
