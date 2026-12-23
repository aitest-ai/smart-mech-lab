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

// ---------------- 題目 6：垃圾分類小老師 ----------------
// 孫子先拍好 27 張照片，裡面有放錯類的（KID_WRONG）。學生要自己找出來搬回正確的類別
const F6 = (cls, name, g, home) => ({ cls, name, g, home });
export const T6_ITEMS = {
  bottle: F6('recycle', '寶特瓶', 'bottle', 'tb_living'), can: F6('recycle', '鋁罐', 'can', 'tb_kitchen'), news: F6('recycle', '舊報紙', 'news', 'fl_living'),
  banana: F6('food', '香蕉皮', 'banana', 'tb_kitchen'), apple: F6('food', '蘋果核', 'apple', 'tb_living'), toast: F6('food', '吃剩的吐司', 'toast', 'tb_kitchen'),
  tissue: F6('trash', '用過的衛生紙', 'tissue', 'fl_bedroom'), brush: F6('trash', '舊牙刷', 'brush', 'tb_bedroom'), bowl: F6('trash', '打破的碗', 'bowl', 'fl_kitchen'),
};
export const T6_LIE = { bottle: 1, can: 1, apple: 1 };
const T6_AT = ['fl_living', 'fl_kitchen', 'fl_bedroom', 'fl_entrance', 'tb_living', 'tb_kitchen', 'tb_bedroom'];
const f3 = x => +x.toFixed(3), LIGHT3 = R => { const l = R(); return l < 0.5 ? 'day' : l < 0.8 ? 'warm' : 'dim'; };
export function makeT6(R, only) {
  const pick = a => a[Math.floor(R() * a.length)], c = R(), cls = c < 0.34 ? 'recycle' : c < 0.67 ? 'food' : 'trash', p = only || pick(Object.keys(T6_ITEMS).filter(k => T6_ITEMS[k].cls === cls)), place = pick(T6_AT), lie = T6_LIE[p] && R() < 0.5 ? 1 : 0;
  return { cls: T6_ITEMS[p].cls, key: p, room: T5_PLACE[place].room, spot: 'Spot_' + T5_PLACE[place].room, thing: { p, place, yaw: f3(R() * 6.283), ...(lie ? { lie } : {}) }, person: { el: f3(0.3 + R() * 0.8), k: f3(1.8 + R() * 1.6), daz: f3((R() * 2 - 1) * 0.8), light: LIGHT3(R) } };
}
// 孫子的照片：每樣三張；牙刷和吐司全部放錯（他真的以為是那一類），另外幾張是手滑放錯
export function kidPhotos() {
  const wrong = { 'brush0': 'recycle', 'brush1': 'recycle', 'brush2': 'recycle', 'toast0': 'trash', 'toast1': 'trash', 'can1': 'trash', 'tissue2': 'food', 'news0': 'food', 'apple1': 'recycle', 'bowl2': 'recycle' }, out = [];
  Object.keys(T6_ITEMS).forEach((p, i) => { for (let k = 0; k < 3; k++) out.push({ cls: wrong[p + k] || T6_ITEMS[p].cls, pose: { p, az: f3(-0.7 + k * 0.7 + i * 0.06), el: f3(0.45 + ((i + k) % 3) * 0.2), k: f3(1.9 + ((i * 2 + k) % 3) * 0.3), light: k === 2 ? 'warm' : 'day', ...(T6_LIE[p] && k === 1 ? { lie: 1 } : {}) } }); });
  return out.sort((a, b) => (a.pose.az * 97 + a.pose.k * 31) % 1 - (b.pose.az * 97 + b.pose.k * 31) % 1);
}

// ---------------- 題目 7：廚房冒煙了 ----------------
// 三種狀況、兩種鍋子。剛開始燒焦的時候只有淡淡的煙，看起來很像水蒸氣；煙霧偵測器的數字也會重疊
export const T7_PLACE = { stove: { room: 'kitchen', at: [2.48, 3.12, 0.9], bot: [2.86, 2.42], via: [3.3, 1.9], gran: [1.98, 2.38] } };
const F7 = (cls, name, g, fire, fx, sm) => ({ cls, name, g, fire, fx, sm, home: 'stove' });
export const T7_ITEMS = {
  off_pot: F7('off', '湯鍋沒開火', 'pot', 0, null, [0, 6]), off_pan: F7('off', '平底鍋沒開火', 'pan', 0, null, [0, 6]),
  cook_pot: F7('cook', '正在煮湯', 'pot', 1, 'steam', [8, 34]), cook_pan: F7('cook', '正在煎魚', 'pan', 1, 'steam', [16, 48]),
  burn_few: F7('burn', '湯鍋開始燒焦', 'potm', 1, 'haze', [32, 70]), burn_few2: F7('burn', '魚開始燒焦', 'panm', 1, 'haze', [32, 70]), burn_pot: F7('burn', '湯鍋燒焦了', 'potb', 1, 'smoke', [58, 99]), burn_pan: F7('burn', '魚燒焦了', 'panb', 1, 'smoke', [58, 99]),
};
export function makeT7(R, only) {
  const pick = a => a[Math.floor(R() * a.length)], c = R(), cls = c < 0.2 ? 'off' : c < 0.6 ? 'cook' : 'burn', p = only || pick(Object.keys(T7_ITEMS).filter(k => T7_ITEMS[k].cls === cls)), I = T7_ITEMS[p], [a, b] = I.sm;
  return { cls: I.cls, key: p, room: 'kitchen', spot: 'Spot_kitchen', smoke: Math.round(a + R() * (b - a)), thing: { p, place: 'stove', yaw: 0, v: 1 + Math.floor(R() * 40) }, person: { el: f3(0.18 + R() * 0.62), k: f3(1.6 + R() * 1.3), daz: f3((R() * 2 - 1) * 0.8), light: LIGHT3(R) } };
}

// ---------------- 題目 9：眼鏡在哪裡 ----------------
// 六個地方，一趟只能看五個。阿嬤早上在客廳看報紙、中午在廚房、下午在臥室和玄關，眼鏡大多留在那附近
export const T9_PLACE = {
  1: { name: '客廳茶几', room: 'living', at: [-1.62, 1.6, 0.45], bot: [-0.92, 1.35] }, 2: { name: '沙發', room: 'living', at: [-1.38, 2.92, 0.392], bot: [-0.9, 2.25] },
  3: { name: '餐桌', room: 'kitchen', at: [1.75, 1.4, 0.76], bot: [1.2, 0.72] }, 4: { name: '流理台', room: 'kitchen', at: [1.22, 3.06, 0.9], bot: [0.45, 2.42] },
  5: { name: '床頭櫃', room: 'bedroom', at: [6.42, 3.13, 0.55], bot: [6.57, 2.45] }, 6: { name: '玄關櫃', room: 'entrance', at: [-6.82, 2.1, 0.99], bot: [-6.1, 1.85] },
};
const F9 = (cls, name, g, home) => ({ cls, name, g, home });
export const T9_ITEMS = {
  gl: F9('glasses', '老花眼鏡（打開）', 'gl', '1'), glf: F9('glasses', '老花眼鏡（折起來）', 'glf', '3'), sg: F9('sun', '太陽眼鏡（打開）', 'sg', '6'), sgf: F9('sun', '太陽眼鏡（折起來）', 'sgf', '5'),
  mag: F9('other', '放大鏡', 'mag', '1'), key: F9('other', '鑰匙', 'key', '6'),
};
export const T9_LOOKS = 4, HABIT9 = h => h < 11 ? [1, 2] : h < 14 ? [3, 4] : [5, 6]; // 一趟能看幾個地方；幾點通常放在哪裡
const view9 = (R, p, place) => ({ p, place: String(place), yaw: f3((R() * 2 - 1) * 1.1), person: { el: f3(0.45 + R() * 0.75), k: f3(1.8 + R() * 1.6), daz: f3((R() * 2 - 1) * 0.8), light: 'day' } });
export function makeT9(R, hour) {
  const pick = a => a[Math.floor(R() * a.length)], H = HABIT9(hour), rest = [1, 2, 3, 4, 5, 6].filter(x => !H.includes(x)), where = R() < 0.88 ? pick(H) : pick(rest), light = LIGHT3(R), spots = {};
  for (let i = 1; i <= 6; i++) { const p = i === where ? pick(['gl', 'glf']) : pick(['sg', 'sgf', 'mag', 'key', 'none', 'none']); spots[i] = view9(R, p, i); spots[i].person.light = light; }
  return { cls: 'glasses', where, room: 'living', spot: 'Spot_living', spots };
}
export function makeView9(R, p) { const v = view9(R, p, 1 + Math.floor(R() * 6)); v.person.light = LIGHT3(R); return { cls: T9_ITEMS[p].cls, key: p, room: T9_PLACE[v.place].room, spot: 'Spot_living', thing: { p, place: v.place, yaw: v.yaw }, person: v.person }; }

export const ITEMS_OF = { t5: T5_ITEMS, t6: T6_ITEMS, t7: T7_ITEMS, t9: T9_ITEMS }, PLACE_OF = { t5: T5_PLACE, t6: T5_PLACE, t7: T7_PLACE, t9: T9_PLACE };
