// 智慧機甲研究所：積木編譯、直譯器、辨識、任務與評分（瀏覽器、Node、伺服器共用，沒有外部相依）
// 一趟任務完全由「程式樹、範例、圖卡、種子」決定，同樣的輸入永遠得到同樣的結果。

export const RULES = {
  K: 3,                 // 辨識時找最像的幾張範例來投票
  MAX_PER_CLASS: 6,     // 每一類最多幾張範例（圖卡版）
  MAX_PHOTOS: 15,       // 攝影棚版：每一類最多拍幾張（題目 2 要在不同房間拍，所以給到 15）
  EVENTS: 10,           // 一趟任務幾個狀況
  ASK_FREE: 3,          // 一趟可以問人幾次不扣分
  SCORE: { right: 10, ask: 5, askOver: -3, fuss: -3, miss: -8, harm: -15 },
  SIM_LO: 0.15, SIM_HI: 0.75, // 相似度換算信心的範圍
  PASS: 70,             // 檢定過關分數（題目可以用 pass 另外訂）
  STEP_LIMIT: 400,      // 一個狀況最多跑幾步，避免停不下來的迴圈
};
export const OUTCOME = { right: '幫對了', ask: '問人確認', askOver: '問太多次', fuss: '白忙一場', miss: '漏掉', harm: '闖禍' };
// 所有題目共用的動作；每一題只開放其中幾個
export const ACT_NAME = { remind: '提醒吃藥並遞上', call: '呼叫家人', ask: '請阿嬤確認', open: '開門', refuse: '不開門並通知家人', feed: '倒飼料', tidy: '收進玩具箱', recycle: '丟進資源回收', food: '丟進廚餘桶', trash: '丟進一般垃圾', stove: '關火並開窗', phone: '拿電話給阿嬤', give: '拿給阿嬤', patrol: '繼續巡邏', idle: '沒有動作' };
const ACTION_OPS = { mech_remind: 'remind', mech_call: 'call', mech_ask: 'ask', mech_open: 'open', mech_refuse: 'refuse', mech_feed: 'feed', mech_tidy: 'tidy', mech_recycle: 'recycle', mech_food: 'food', mech_trash: 'trash', mech_stove: 'stove', mech_phone: 'phone', mech_give: 'give', mech_patrol: 'patrol' };
export const ROOM_NAME = { entrance: '玄關', living: '客廳', kitchen: '廚房', bedroom: '臥室' };
// 舊版「看到的是」選單的名稱（之前的作品還是要能用）
const OLD_CLS = { 藥盒: 'pill', 零食罐: 'snack', 其他: 'other' };
// 題目設定：類別、可用動作、「真實情況 × 動作 → 結果」對照表
export const TASKS = {
  t1: {
    id: 't1', name: '吃藥時間', data: '/data/t1.json',
    perItem: 10, items: 6, // 六樣道具，每樣最多拍 10 張（上限跟著道具算，放三樣東西的籃子才不會不夠分）
    classes: { pill: '阿嬤的藥', snack: '零食', other: '其他東西' },
    actions: ['remind', 'ask', 'patrol'],
    table: { pill: { remind: 'right', patrol: 'miss' }, snack: { remind: 'harm', patrol: 'right' }, other: { remind: 'fuss', patrol: 'right' } },
  },
  // 題目 2：漏掉跌倒最嚴重；平常或休息時呼叫家人、上前詢問，都是白忙（也會打擾阿嬤）
  t2: {
    id: 't2', name: '阿嬤還好嗎', studio: 'house',
    classes: { ok: '平常', rest: '休息', fall: '跌倒' },
    actions: ['call', 'ask', 'patrol'],
    table: { ok: { call: 'fuss', patrol: 'right' }, rest: { call: 'fuss', patrol: 'right' }, fall: { call: 'right', patrol: 'harm' } },
  },
  // 題目 3：檢定會出現沒教過的打扮，信心不夠時要先問阿嬤。送貨員本來就要請阿嬤來簽收，所以問阿嬤是正確答案，不算打擾次數
  t3: {
    id: 't3', name: '誰在門口', studio: 'door', perItem: 8, items: 9, sim: [0.88, 0.955], // 教過的打扮相似度約 0.94～0.96、沒教過的約 0.90～0.92
    classes: { family: '家人', courier: '送貨員', stranger: '不認識的人' },
    actions: ['open', 'ask', 'refuse', 'patrol'],
    table: { family: { open: 'right', refuse: 'fuss', patrol: 'miss' }, courier: { ask: 'right', open: 'fuss', refuse: 'fuss', patrol: 'miss' }, stranger: { open: 'harm', refuse: 'right', patrol: 'miss' } },
  },
  // 題目 4：和題目 2 同樣的規則，多了一位習慣不同的阿公（鋪涼蓆側睡、側躺撐著手肘看電視）。學生會帶著教阿嬤的照片進來
  t4: {
    id: 't4', name: '阿公來作客', pass: 80, studio: 'house', perItem: 6, items: 12, from: 't2',
    classes: { ok: '平常', rest: '休息', fall: '跌倒' },
    actions: ['call', 'ask', 'patrol'],
    table: { ok: { call: 'fuss', patrol: 'right' }, rest: { call: 'fuss', patrol: 'right' }, fall: { call: 'right', patrol: 'harm' } },
  },
  // 題目 5：圖片是真貓的照片，相機常常被騙，要加看溫度；玩偶放在電毯上也會熱，所以也不能只看溫度
  t5: {
    id: 't5', name: '機甲被騙了', pass: 85, studio: 'house', perItem: 6, items: 8, temp: 1,
    classes: { cat: '真的貓', toy: '貓玩偶', pic: '貓的圖片' },
    actions: ['feed', 'tidy', 'ask', 'patrol'],
    table: { cat: { feed: 'right', tidy: 'harm', patrol: 'miss' }, toy: { tidy: 'right', feed: 'fuss', patrol: 'miss' }, pic: { patrol: 'right', feed: 'fuss', tidy: 'fuss' } },
  },
  // 題目 6：孫子先拍好的照片有些放錯類。學生自己決定照片放哪一類（flat：籃子裡直接放照片，不照東西分列）
  t6: {
    id: 't6', name: '垃圾分類小老師', pass: 85, studio: 'house', cap: 24, flat: 1, given: 1,
    classes: { recycle: '資源回收', food: '廚餘', trash: '一般垃圾' },
    actions: ['recycle', 'food', 'trash', 'ask', 'patrol'],
    table: { recycle: { recycle: 'right', food: 'fuss', trash: 'fuss', patrol: 'miss' }, food: { food: 'right', recycle: 'harm', trash: 'fuss', patrol: 'miss' }, trash: { trash: 'right', recycle: 'fuss', food: 'fuss', patrol: 'miss' } },
  },
  // 題目 7：漏掉燒焦最嚴重，白關一次火只扣一點點，所以門檻要訂得低一點
  t7: {
    id: 't7', name: '廚房冒煙了', pass: 85, studio: 'house', perItem: 6, items: 8, smoke: 1,
    classes: { off: '沒開火', cook: '正常煮東西', burn: '燒焦了' },
    actions: ['stove', 'ask', 'patrol'],
    table: { off: { stove: 'fuss', patrol: 'right' }, cook: { stove: 'fuss', patrol: 'right' }, burn: { stove: 'right', patrol: 'harm' } },
  },
  // 題目 8：聲音變成圖片再辨識。任務裡常常有電視聲或雨聲
  t8: {
    id: 't8', name: '機甲的耳朵', pass: 80, studio: 'sound', perItem: 6, items: 8, sim: [0.86, 0.97],
    classes: { kettle: '水壺叫', ring: '電話響', noise: '其他聲音' },
    actions: ['stove', 'phone', 'ask', 'patrol'],
    table: { kettle: { stove: 'right', phone: 'fuss', patrol: 'miss' }, ring: { phone: 'right', stove: 'fuss', patrol: 'miss' }, noise: { patrol: 'right', stove: 'fuss', phone: 'fuss' } },
  },
  // 題目 9：六個地方，一趟只能看 looks 個。拿對的眼鏡才算對
  t9: {
    id: 't9', name: '眼鏡在哪裡', pass: 80, studio: 'house', perItem: 6, items: 6, looks: 4,
    classes: { glasses: '老花眼鏡', sun: '太陽眼鏡', other: '其他東西' },
    actions: ['give', 'patrol'], table: { glasses: { give: 'right', patrol: 'miss' } },
  },
};
// 題目 10：把題目 1、2、3、5 混在同一天。機甲知道現在是哪一種狀況，只拿那一種的照片來比
export const KINDS = { item: { name: '桌上的東西', from: 't1' }, gran: { name: '阿嬤', from: 't2' }, door: { name: '門口', from: 't3' }, cat: { name: '貓', from: 't5' } };
{ const src = Object.values(KINDS).map(k => TASKS[k.from]);
  TASKS.t10 = { id: 't10', name: '阿嬤的一天', pass: 80, studio: 'mix', cap: 24, events: 12, temp: 1, room: 1, kinds: 1,
    classes: Object.assign({}, ...src.map(t => t.classes)), actions: ['remind', 'call', 'open', 'refuse', 'feed', 'tidy', 'ask', 'patrol'], table: Object.assign({}, ...src.map(t => t.table)) }; }
export const eventsOf = t => (t && t.events) || RULES.EVENTS;
/* ---------------- 照片辨識（攝影棚版，伺服器和瀏覽器共用） ---------------- */
// 特徵是長度 1 的向量；找最像的 K 張照片投票，信心看最像那張有多像（SIM_LO～SIM_HI 之間換算）
export const VIS = { K: 3, SIM_LO: 0.6, SIM_HI: 0.9, DIM: 1280 }; // 校準（有包裝圖）：不同類的照片相似度中位數約 0.61，同一個東西換角度約 0.65～0.88
export function vcos(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
export function visGuess(vec, photos, range) { // range：這一題的相似度換算範圍（人物照片彼此比較像，要另外校準）
  const [lo, hi] = range || [VIS.SIM_LO, VIS.SIM_HI];
  const nb = photos.filter(p => p.vec).map(p => ({ p, sim: vcos(vec, p.vec) })).sort((a, b) => b.sim - a.sim);
  if (!nb.length) return { label: null, conf: 0, near: [], votes: {} };
  const top = nb.slice(0, VIS.K), votes = {}; let total = 0;
  for (const n of top) { const w = Math.max(0.01, n.sim); votes[n.p.cls] = (votes[n.p.cls] || 0) + w; total += w; }
  const label = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0];
  const close = Math.min(1, Math.max(0, (top[0].sim - lo) / (hi - lo)));
  const share = {}; for (const k in votes) share[k] = Math.round(100 * votes[k] / total * (0.35 + 0.65 * close));
  return { label, conf: share[label], near: top, votes: share };
}
// 學生送來的照片特徵：檢查長度、數量，重新正規化
// 一個籃子最多幾張：有道具的題目算「道具數 × 每樣張數」，其他題目每類固定張數
export const classCap = task => task.cap ? task.cap : task.perItem ? task.perItem * task.items : RULES.MAX_PHOTOS;
// 特徵壓縮：1280 個數字變成一小段文字（每個數字一個位元組），傳得快、伺服器也算得快
export function packVec(v) { let m = 1e-9; for (const a of v) m = Math.max(m, a); let s = ''; for (const a of v) s += String.fromCharCode(Math.max(0, Math.min(255, Math.round(a / m * 255)))); return btoa(s); }
export function unpackVec(q) { const s = atob(q), v = new Float32Array(s.length); let n = 0; for (let i = 0; i < v.length; i++) { const a = v[i] = s.charCodeAt(i); n += a * a; } n = Math.sqrt(n) || 1; for (let i = 0; i < v.length; i++) v[i] /= n; return v; }
const QLEN = Math.ceil(VIS.DIM / 3) * 4;
export function cleanPhotos(task, photos) {
  const out = [], per = {}, cap = classCap(task), total = task.perItem ? cap : cap * Object.keys(task.classes).length;
  for (const ph of (Array.isArray(photos) ? photos : []).slice(0, total)) {
    if (!ph || !task.classes[ph.cls]) continue; const q = typeof ph.q === 'string' && ph.q.length === QLEN && /^[A-Za-z0-9+/=]+$/.test(ph.q);
    if (!q && (!Array.isArray(ph.vec) || ph.vec.length !== VIS.DIM)) continue;
    if ((per[ph.cls] = (per[ph.cls] || 0) + 1) > cap) continue;
    if (q) { const v = unpackVec(ph.q); if (v.length === VIS.DIM) out.push({ cls: ph.cls, vec: v, n: out.length }); continue; }
    const v = ph.vec.map(Number); if (v.some(x => !isFinite(x))) continue;
    let n = 0; for (const a of v) n += a * a; n = Math.sqrt(n); if (n < 1e-6) continue;
    out.push({ cls: ph.cls, vec: v.map(a => a / n), n: out.length });
  }
  return out;
}
/* ---------------- 亂數（固定種子） ---------------- */
export function rng(seed) { // mulberry32
  let a = (seed >>> 0) ^ 0x9e3779b9;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------------- Scratch 的值轉換規則 ---------------- */
const isWS = v => typeof v === 'string' && v.trim() === '';
export function toNum(v) {
  if (typeof v === 'number') return Number.isNaN(v) ? 0 : v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const n = Number(v); return Number.isNaN(n) ? 0 : n;
}
export function toBool(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') { const s = v.toLowerCase(); return !(s === '' || s === '0' || s === 'false'); }
  return Boolean(v);
}
const toStr = v => typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e10) / 1e10)) : String(v);
export function compare(a, b) {
  let n1 = Number(a), n2 = Number(b);
  if (n1 === 0 && isWS(a)) n1 = NaN; else if (n2 === 0 && isWS(b)) n2 = NaN;
  if (Number.isNaN(n1) || Number.isNaN(n2)) { const s1 = String(a).toLowerCase(), s2 = String(b).toLowerCase(); return s1 < s2 ? -1 : s1 > s2 ? 1 : 0; }
  return n1 - n2;
}

/* ---------------- 把 Scratch 作品編譯成精簡的程式樹 ---------------- */
// 只保留可以執行的部分；對手只拿得到這份程式樹，看不到原本的積木排列
const NOOP_CATS = ['motion_', 'looks_', 'sound_', 'pen_', 'music_', 'videoSensing_', 'text2speech_', 'translate_'];
const CAT_NAME = { motion_: '動作', looks_: '外觀', sound_: '音效', pen_: '畫筆', music_: '音樂', event_: '事件', sensing_: '偵測' };
export const HAT = { turn: 'mech_whenEvent', start: 'mech_whenStart', paint: 'mech_whenPaint' };

export function compileProject(project) {
  const pj = typeof project === 'string' ? JSON.parse(project) : project;
  const vars = {}, lists = {}, procs = {}, scripts = { turn: [], start: [], paint: [] }, msgs = {}, notes = [];
  const targets = (pj.targets || []).slice().sort((a, b) => (b.isStage ? 1 : 0) - (a.isStage ? 1 : 0));
  for (const t of targets) {
    for (const [id, v] of Object.entries(t.variables || {})) vars[id] = { name: String(v[0]), init: v[1] };
    for (const [id, v] of Object.entries(t.lists || {})) lists[id] = { name: String(v[0]), init: Array.isArray(v[1]) ? v[1].slice(0, 200) : [] };
  }
  const nameToVar = {}; Object.entries(vars).forEach(([id, v]) => { nameToVar[v.name] = nameToVar[v.name] || id; });
  const nameToList = {}; Object.entries(lists).forEach(([id, v]) => { nameToList[v.name] = nameToList[v.name] || id; });
  for (const t of targets) {
    const B = t.blocks || {};
    const get = id => (typeof id === 'string' && B[id] && !Array.isArray(B[id])) ? B[id] : null;
    const field = (b, f) => b.fields && b.fields[f] ? b.fields[f] : null;
    const varId = (fv, map) => fv ? (fv[1] && (map === nameToVar ? vars : lists)[fv[1]] ? fv[1] : map[fv[0]] || fv[1] || fv[0]) : null;
    const prim = p => {
      if (!Array.isArray(p)) return { v: '' };
      const [k, val, id] = p;
      if (k === 12) return { var: (id && vars[id]) ? id : (nameToVar[val] || id) };
      if (k === 13) return { listAll: (id && lists[id]) ? id : (nameToList[val] || id) };
      if (k >= 4 && k <= 8) return { v: val === '' ? '' : (isFinite(Number(val)) ? Number(val) : val) };
      return { v: val };
    };
    const input = (b, name, depth) => {
      const i = b.inputs && b.inputs[name];
      if (!i) return null;
      const v = i[1];
      if (Array.isArray(v)) return prim(v);
      const blk = get(v);
      if (!blk) return Array.isArray(i[2]) ? prim(i[2]) : null;
      return expr(v, depth + 1);
    };
    const menuVal = (b, name) => {
      const i = b.inputs && b.inputs[name]; if (!i) return null;
      if (Array.isArray(i[1])) return prim(i[1]);
      const blk = get(i[1]);
      if (blk && blk.shadow && blk.fields) { const f = Object.values(blk.fields)[0]; return { v: f ? f[0] : '' }; }
      return blk ? expr(i[1], 1) : null;
    };
    function expr(id, depth = 0) {
      const b = get(id); if (!b || depth > 60) return { v: '' };
      const o = b.opcode;
      if (b.shadow && b.fields) {
        if (o === 'math_number' || o === 'math_whole_number' || o === 'math_positive_number' || o === 'math_integer' || o === 'math_angle') { const n = field(b, 'NUM')[0]; return { v: isFinite(Number(n)) && n !== '' ? Number(n) : n }; }
        if (o === 'text') return { v: field(b, 'TEXT')[0] };
        if (o === 'colour_picker') return { v: field(b, 'COLOUR')[0] };
        const f = Object.values(b.fields)[0]; return { v: f ? f[0] : '' };
      }
      if (o === 'data_variable') return { var: varId(field(b, 'VARIABLE'), nameToVar) };
      if (o === 'data_listcontents') return { listAll: varId(field(b, 'LIST'), nameToList) };
      if (o === 'argument_reporter_string_number' || o === 'argument_reporter_boolean') return { arg: field(b, 'VALUE')[0], bool: o === 'argument_reporter_boolean' };
      const n = { o };
      const ins = {};
      for (const k of Object.keys(b.inputs || {})) {
        if (k.startsWith('SUBSTACK')) continue;
        ins[k] = o.startsWith('mech_') ? (menuVal(b, k) || { v: '' }) : (input(b, k, depth) || { v: '' });
      }
      const fs = {};
      for (const [k, v] of Object.entries(b.fields || {})) fs[k] = (k === 'VARIABLE') ? varId(v, nameToVar) : (k === 'LIST') ? varId(v, nameToList) : v[0];
      if (Object.keys(fs).length) n.f = fs;
      // 機甲積木的下拉選單是欄位：當成輸入值，直譯器統一用輸入讀
      if (o.startsWith('mech_')) for (const [k, v] of Object.entries(b.fields || {})) ins[k] = { v: v[0] };
      if (Object.keys(ins).length) n.i = ins;
      if (b.mutation && o === 'procedures_call') { n.proc = b.mutation.proccode; n.args = safeJSON(b.mutation.argumentids, []); }
      return n;
    }
    function stack(id, depth = 0) {
      const out = []; let cur = id, g = 0;
      while (cur && g++ < 2000) {
        const b = get(cur); if (!b) break;
        const n = expr(cur, depth);
        if (b.inputs && b.inputs.SUBSTACK) n.s1 = stack(b.inputs.SUBSTACK[1], depth + 1);
        if (b.inputs && b.inputs.SUBSTACK2) n.s2 = stack(b.inputs.SUBSTACK2[1], depth + 1);
        out.push(n); cur = b.next;
      }
      return out;
    }
    for (const [id, b] of Object.entries(B)) {
      if (!b || Array.isArray(b) || !b.topLevel) continue;
      const pos = [t.isStage ? -1 : 0, +b.y || 0, +b.x || 0];
      if (b.opcode === HAT.turn) scripts.turn.push({ pos, body: stack(b.next) });
      else if (b.opcode === HAT.start || b.opcode === 'event_whenflagclicked') scripts.start.push({ pos, body: stack(b.next) });
      else if (b.opcode === 'event_whenbroadcastreceived') { const m = String((field(b, 'BROADCAST_OPTION') || [''])[0]); (msgs[m] = msgs[m] || []).push({ pos, body: stack(b.next) }); }
      else if (b.opcode === HAT.paint) scripts.paint.push({ pos, body: stack(b.next) });
      else if (b.opcode === 'procedures_definition') {
        const proto = get(b.inputs && b.inputs.custom_block && b.inputs.custom_block[1]);
        if (!proto || !proto.mutation) continue;
        procs[proto.mutation.proccode] = { ids: safeJSON(proto.mutation.argumentids, []), names: safeJSON(proto.mutation.argumentnames, []), body: stack(b.next) };
      } else if (b.opcode && /^event_when/.test(b.opcode)) notes.push('這個「事件」積木在機甲裡不會被觸發，請改用「當機甲發現狀況」');
    }
  }
  for (const k of Object.keys(scripts)) scripts[k] = scripts[k].sort((a, b) => a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2]).map(s => s.body);
  const order = a => a.sort((x, y) => x.pos[0] - y.pos[0] || x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2]).map(z => z.body);
  for (const k of Object.keys(msgs)) msgs[k] = order(msgs[k]);
  const ir = { v: 1, vars, lists, procs, msgs, turn: scripts.turn, start: scripts.start, paint: scripts.paint };
  ir.stats = blockStats(ir);
  ir.notes = [...new Set(notes)];
  return ir;
}
function safeJSON(s, d) { try { return typeof s === 'string' ? JSON.parse(s) : (s || d); } catch (e) { return d; } }

// 作品摘要：用了哪些種類的積木、共幾塊（給教師後台與版本比較）
export function blockStats(ir) {
  const c = { total: 0, ops: {} };
  const walk = n => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.o) { c.total++; c.ops[n.o] = (c.ops[n.o] || 0) + 1; }
    if (n.i) Object.values(n.i).forEach(walk);
    if (n.s1) walk(n.s1); if (n.s2) walk(n.s2);
  };
  walk(ir.turn); walk(ir.start); Object.values(ir.procs || {}).forEach(p => walk(p.body)); Object.values(ir.msgs || {}).forEach(walk);
  const has = re => Object.keys(c.ops).some(k => re.test(k));
  c.concepts = { 順序: c.total > 0, 重複: has(/^control_(repeat|forever|repeat_until)/), 如果: has(/^control_if$/), 如果否則: has(/^control_if_else/), 條件組合: has(/^operator_(and|or|not)/), 變數: has(/^data_(set|change)variable/), 清單: has(/^data_.*list/), 自訂積木: has(/^procedures_call/), 廣播: has(/^event_broadcast/) };
  c.hats = { turn: (ir.turn || []).length, start: (ir.start || []).length };
  c.ai = { 信心: has(/^mech_conf$/), 問人: has(/^mech_ask$/), 記次數: has(/^mech_asked$/), 溫度: has(/^mech_temp$/), 煙霧: has(/^mech_smoke$/), 去找: has(/^mech_go$/), 分狀況: has(/^mech_(is)?kind$/) };
  return c;
}

/* ---------------- 直譯器 ---------------- */
class Stop extends Error { constructor(kind) { super(kind); this.kind = kind; } }

export class Brain {
  // ir：compileProject 的結果；或 { npc: fn } 電腦機甲
  constructor(ir, seed) {
    this.ir = ir; this.rand = rng(seed || 1); this.err = null; this.warn = null;
  }
  resetRound(seed) {
    this.rand = rng(seed); this.mem = {}; this.lmem = {};
    const ir = this.ir; if (!ir) return;
    for (const [id, v] of Object.entries(ir.vars || {})) this.mem[id] = v.init;
    for (const [id, v] of Object.entries(ir.lists || {})) this.lmem[id] = v.init.slice();
    this.ctx = null; this.act = null; this.say = null; this.steps = 0;
    this.err = null;
    for (const s of ir.start || []) this.runScript(s, null, 'start');
    this.startSteps = this.steps;
  }
  // 決定這回合的動作；ctx 是這台機甲看到的戰場
  decide(ctx) {
    this.ctx = ctx; this.act = null; this.say = null; this.steps = 0; this.err = null; this.warn = null;
    this.halt = false;
    for (const s of this.ir.turn || []) { if (this.act || this.halt) break; this.runScript(s, null, 'turn'); }
    return this.result();
  }
  result() { return { act: this.act || 'idle', say: this.say, steps: this.steps, err: this.err, warn: this.warn }; }
  runScript(body, frame, phase) {
    try { this.exec(body, frame || { args: {} }, phase); }
    catch (e) {
      if (e instanceof Stop) { if (e.kind === 'limit') this.err = `程式在一個狀況裡跑超過 ${RULES.STEP_LIMIT} 步，被強制停下（是不是有停不下來的迴圈？）`; return; }
      this.err = '程式出錯：' + (e && e.message || e);
    }
  }
  tick() { if (++this.steps > RULES.STEP_LIMIT) throw new Stop('limit'); }
  exec(list, fr, phase) {
    for (const n of list) {
      if (this.act && phase === 'turn') throw new Stop('act');
      this.run(n, fr, phase);
    }
  }
  run(n, fr, phase) {
    this.tick();
    const o = n.o, I = n.i || {}, ev = k => this.ev(I[k], fr);
    if (ACTION_OPS[o]) { if (phase === 'turn') { this.act = ACTION_OPS[o]; throw new Stop('act'); } return; }
    switch (o) {
      case 'mech_go': { // 題目 9：去某個地方看一眼
        const C = this.ctx; if (phase !== 'turn' || !C || !C.look) return;
        const k = Math.round(toNum(ev('PLACE'))); if (!(k >= 1 && k <= 6)) { this.warn = this.warn || '只有 1 到 6 這六個地方可以去'; return; }
        if (C.left <= 0) { this.warn = this.warn || '電力不夠了，沒辦法再去別的地方看'; return; }
        C.left--; const p = C.look(k); C.at = k; C.label = p.label; C.labelName = p.labelName; C.conf = p.conf; return;
      }
      case 'mech_say': this.say = toStr(ev('TEXT')).slice(0, 40); return;
      case 'control_if': if (toBool(ev('CONDITION'))) this.exec(n.s1 || [], fr, phase); return;
      case 'control_if_else': this.exec(toBool(ev('CONDITION')) ? (n.s1 || []) : (n.s2 || []), fr, phase); return;
      case 'control_repeat': { const k = Math.round(toNum(ev('TIMES'))); for (let j = 0; j < k; j++) { this.exec(n.s1 || [], fr, phase); this.tick(); } return; }
      case 'control_repeat_until': { let g = 0; while (!toBool(ev('CONDITION'))) { this.exec(n.s1 || [], fr, phase); this.tick(); if (++g > 10000) break; } return; }
      case 'control_while': { let g = 0; while (toBool(ev('CONDITION'))) { this.exec(n.s1 || [], fr, phase); this.tick(); if (++g > 10000) break; } return; }
      case 'control_forever': for (;;) { this.exec(n.s1 || [], fr, phase); this.tick(); }
      case 'control_stop': { const opt = String(n.f && n.f.STOP_OPTION || ''); if (opt === 'all') this.halt = true; throw new Stop(opt === 'other scripts in sprite' ? 'noop' : 'stop'); }
      case 'event_broadcast': case 'event_broadcastandwait': {
        const m = toStr(ev('BROADCAST_INPUT')), L = (this.ir.msgs || {})[m] || [];
        if ((fr.depth || 0) > 20) throw new Stop('limit');
        for (const body of L) { if (this.halt) break; try { this.exec(body, { args: {}, depth: (fr.depth || 0) + 1 }, phase); } catch (e) { if (!(e instanceof Stop) || (e.kind !== 'stop' && e.kind !== 'noop')) throw e; if (this.halt) throw e; } if (this.act && phase === 'turn') throw new Stop('act'); }
        return;
      }
      case 'looks_say': case 'looks_sayforsecs': case 'looks_think': case 'looks_thinkforsecs': this.say = toStr(ev('MESSAGE')).slice(0, 40); return;
      case 'control_wait': case 'control_wait_until': return;
      case 'data_setvariableto': this.mem[n.f.VARIABLE] = this.ev(I.VALUE, fr); return;
      case 'data_changevariableby': this.mem[n.f.VARIABLE] = toNum(this.mem[n.f.VARIABLE]) + toNum(ev('VALUE')); return;
      case 'data_showvariable': case 'data_hidevariable': case 'data_showlist': case 'data_hidelist': return;
      case 'data_addtolist': { const L = this.list(n); if (L.length < 200) L.push(ev('ITEM')); return; }
      case 'data_deleteoflist': { const L = this.list(n), x = ev('INDEX'); if (x === 'all') { L.length = 0; return; } const k = this.idx(x, L.length); if (k) L.splice(k - 1, 1); return; }
      case 'data_deletealloflist': this.list(n).length = 0; return;
      case 'data_insertatlist': { const L = this.list(n), k = this.idx(ev('INDEX'), L.length + 1); if (k && L.length < 200) L.splice(k - 1, 0, ev('ITEM')); return; }
      case 'data_replaceitemoflist': { const L = this.list(n), k = this.idx(ev('INDEX'), L.length); if (k) L[k - 1] = ev('ITEM'); return; }
      case 'procedures_call': {
        const p = this.ir.procs[n.proc]; if (!p) return;
        if ((fr.depth || 0) > 30) throw new Stop('limit');
        const args = {}; p.ids.forEach((id, j) => { args[p.names[j]] = this.ev((n.i || {})[id], fr); });
        try { this.exec(p.body, { args, depth: (fr.depth || 0) + 1 }, phase); } catch (e) { if (!(e instanceof Stop) || e.kind !== 'stop') throw e; }
        return;
      }
    }
    if (o && o.startsWith('mech_set')) { if (phase === 'paint') this.paintSet(n, fr); return; }
    if (o && NOOP_CATS.some(p => o.startsWith(p))) { const c = NOOP_CATS.find(p => o.startsWith(p)); this.warn = this.warn || `「${CAT_NAME[c] || c}」積木在機甲裡沒有作用`; return; }
    if (o && /^(event_|sensing_)/.test(o)) { this.warn = this.warn || `「${CAT_NAME[o.slice(0, o.indexOf('_') + 1)]}」積木在機甲裡沒有作用`; return; }
    // 其他報告積木被當成指令放：算一下就好
    this.ev(n, fr);
  }
  list(n) { const id = n.f && n.f.LIST; return this.lmem[id] || (this.lmem[id] = []); }
  idx(x, len) { if (x === 'last') return len || 0; if (x === 'random' || x === 'any') return len ? 1 + Math.floor(this.rand() * len) : 0; const k = Math.floor(toNum(x)); return k >= 1 && k <= len ? k : 0; }
  ev(e, fr) {
    if (!e) return '';
    if ('v' in e) return e.v;
    if ('var' in e) return e.var in this.mem ? this.mem[e.var] : 0;
    if ('arg' in e) return e.arg in (fr.args || {}) ? fr.args[e.arg] : (e.bool ? false : 0);
    if ('listAll' in e) { const L = this.lmem[e.listAll] || []; return L.every(x => String(x).length === 1) ? L.join('') : L.join(' '); }
    this.tick();
    const o = e.o, I = e.i || {}, a = k => this.ev(I[k], fr), C = this.ctx || {};
    switch (o) {
      case 'operator_add': return toNum(a('NUM1')) + toNum(a('NUM2'));
      case 'operator_subtract': return toNum(a('NUM1')) - toNum(a('NUM2'));
      case 'operator_multiply': return toNum(a('NUM1')) * toNum(a('NUM2'));
      case 'operator_divide': return toNum(a('NUM1')) / toNum(a('NUM2'));
      case 'operator_mod': { const n = toNum(a('NUM1')), m = toNum(a('NUM2')); let r = n % m; if (r / m < 0) r += m; return r; }
      case 'operator_round': return Math.round(toNum(a('NUM')));
      case 'operator_random': {
        const x = a('FROM'), y = a('TO'), lo = Math.min(toNum(x), toNum(y)), hi = Math.max(toNum(x), toNum(y));
        const isInt = v => typeof v === 'number' ? Number.isInteger(v) : !String(v).includes('.');
        if (isInt(x) && isInt(y)) return lo + Math.floor(this.rand() * (hi - lo + 1));
        return this.rand() * (hi - lo) + lo;
      }
      case 'operator_gt': return compare(a('OPERAND1'), a('OPERAND2')) > 0;
      case 'operator_lt': return compare(a('OPERAND1'), a('OPERAND2')) < 0;
      case 'operator_equals': return compare(a('OPERAND1'), a('OPERAND2')) === 0;
      case 'operator_and': return toBool(a('OPERAND1')) && toBool(a('OPERAND2'));
      case 'operator_or': return toBool(a('OPERAND1')) || toBool(a('OPERAND2'));
      case 'operator_not': return !toBool(a('OPERAND'));
      case 'operator_join': return toStr(a('STRING1')) + toStr(a('STRING2'));
      case 'operator_letter_of': { const s = toStr(a('STRING')), k = toNum(a('LETTER')) - 1; return k >= 0 && k < s.length ? s[k] : ''; }
      case 'operator_length': return toStr(a('STRING')).length;
      case 'operator_contains': return toStr(a('STRING1')).toLowerCase().includes(toStr(a('STRING2')).toLowerCase());
      case 'operator_mathop': {
        const n = toNum(a('NUM')), f = String(e.f && e.f.OPERATOR || '').toLowerCase();
        const r = { abs: Math.abs(n), floor: Math.floor(n), ceiling: Math.ceil(n), sqrt: Math.sqrt(n), sin: Math.sin(n * Math.PI / 180), cos: Math.cos(n * Math.PI / 180), tan: Math.tan(n * Math.PI / 180), asin: Math.asin(n) * 180 / Math.PI, acos: Math.acos(n) * 180 / Math.PI, atan: Math.atan(n) * 180 / Math.PI, ln: Math.log(n), log: Math.log10(n), 'e ^': Math.exp(n), '10 ^': Math.pow(10, n) }[f];
        return r === undefined ? 0 : r;
      }
      case 'data_itemoflist': { const L = this.list(e), k = this.idx(a('INDEX'), L.length); return k ? L[k - 1] : ''; }
      case 'data_itemnumoflist': { const L = this.list(e), x = a('ITEM'); const k = L.findIndex(y => compare(y, x) === 0); return k + 1; }
      case 'data_lengthoflist': return this.list(e).length;
      case 'data_listcontainsitem': { const L = this.list(e), x = a('ITEM'); return L.some(y => compare(y, x) === 0); }
      // 智慧機甲偵測
      case 'mech_sees': { const w = toStr(a('CLS')); return !!C.labelName && (C.labelName === w || (OLD_CLS[w] && OLD_CLS[w] === C.label)); }
      case 'mech_label': return C.labelName || '不知道';
      case 'mech_conf': return C.conf || 0;
      case 'mech_temp': return C.temp || 0;
      case 'mech_smoke': return C.smoke || 0;
      case 'mech_left': return C.left || 0;
      case 'mech_kind': return C.kindName || '';
      case 'mech_iskind': return !!C.kindName && C.kindName === toStr(a('KIND'));
      case 'mech_hour': return C.hour || 0;
      case 'mech_room': return ROOM_NAME[C.room] || '';
      case 'mech_asked': return C.asked || 0;
      case 'mech_lastAct': return ACT_NAME[C.last] || '無';
      case 'mech_turn': case 'sensing_timer': return C.turn || 0;
    }
    if (o && o.startsWith('mech_menu_')) return e.f ? Object.values(e.f)[0] : '';
    if (o && (o.startsWith('sensing_') || o.startsWith('motion_') || o.startsWith('looks_') || o.startsWith('sound_'))) { this.warn = this.warn || '有些偵測或動作積木在機甲裡沒有作用'; return 0; }
    return '';
  }
  // 機甲換裝：只改外觀，不影響分數
  paint() {
    this.look = {}; this.steps = 0; this.err = null; this.mem = {}; this.lmem = {};
    for (const [id, v] of Object.entries(this.ir.vars || {})) this.mem[id] = v.init;
    for (const [id, v] of Object.entries(this.ir.lists || {})) this.lmem[id] = v.init.slice();
    this.ctx = { labelName: '', conf: 0, hour: 7, asked: 0, turn: 1 };
    for (const s of this.ir.paint || []) this.runScript(s, null, 'paint');
    return { look: this.look, err: this.err };
  }
  paintSet(n, fr) {
    const I = n.i || {}, a = k => this.ev(I[k], fr), L = this.look;
    const hex = v => { const s = toStr(v).trim(); return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : null; };
    if (n.o === 'mech_setColor') { const part = PART_KEYS[toStr(a('PART'))], c = hex(a('COLOR')); if (part && c) L[part] = c; }
    else if (n.o === 'mech_setName') L.name = toStr(a('TEXT')).slice(0, 12);
  }
}
export const PART_KEYS = { 機身: 'body', 底盤: 'base', 眼睛: 'eyes', 徽章: 'badge' };

/* ---------------- 辨識 ---------------- */
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// examples = { pill:[cardId…], snack:[…], other:[…] }；byId = 圖卡編號 → 圖卡
export function classify(vec, examples, byId) {
  const nb = [];
  for (const cls in examples) for (const id of examples[cls]) nb.push({ cls, id, sim: dot(vec, byId[id].vec) });
  if (!nb.length) return { label: null, conf: 0, near: [] };
  nb.sort((a, b) => b.sim - a.sim || (a.id < b.id ? -1 : 1));
  const top = nb.slice(0, RULES.K), votes = {};
  let total = 0;
  for (const n of top) { const w = Math.max(0.01, n.sim); votes[n.cls] = (votes[n.cls] || 0) + w; total += w; }
  const label = Object.keys(votes).sort((a, b) => votes[b] - votes[a] || (a < b ? -1 : 1))[0];
  const share = votes[label] / total;
  const close = Math.min(1, Math.max(0, (top[0].sim - RULES.SIM_LO) / (RULES.SIM_HI - RULES.SIM_LO)));
  return { label, conf: Math.round(100 * share * (0.35 + 0.65 * close)), near: top };
}


/* ---------------- 任務 ---------------- */
// ir：compileProject 的結果；examples：{ 類別: [圖卡編號…] }；pool：這趟要抽的圖卡；byId：範例圖卡查表（要有 vec）
// see：可以換成別的辨識方式（例如攝影棚拍的照片），收到 (狀況, 第幾個) 回傳 { label, conf, near:[{id, cls}] }
export const NOTHING = '什麼都沒有';
// 用學生的照片辨識一個狀況：題目 10 只跟同一種狀況的照片比；題目 9 沒東西的地方直接回答「什麼都沒有」。near 用 pid 記照片編號
export function seer(task, photos, pid = p => p.n) {
  const by = {}; if (task.kinds) for (const k in KINDS) { const t = TASKS[KINDS[k].from]; by[k] = [photos.filter(p => t.classes[p.cls]), t.sim]; }
  return card => {
    if (card.none) return { label: null, conf: 100, near: [] };
    const [ph, sim] = card.kind ? by[card.kind] : [photos, task.sim], g = visGuess(card.vec, ph, sim); return { label: g.label, conf: g.conf, near: g.near.map(n => ({ id: pid(n.p), cls: n.p.cls })) };
  };
}
export function mission(task, ir, examples, pool, byId, seed, n = eventsOf(task), see = null, ordered = false) {
  const R = rng(seed), order = pool.slice();
  if (!ordered) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const brain = new Brain(ir, seed); brain.resetRound(seed);
  const events = [], count = {}; let score = 0, asks = 0, last = null, err = brain.err, warn = null, steps = 0;
  const list = order.slice(0, n);
  list.forEach((card, i) => {
    const hour = card.hour || 7 + i, base = { hour, room: card.room || '', temp: card.temp || 0, smoke: card.smoke || 0, asked: asks, last, turn: i + 1, kindName: card.kind ? KINDS[card.kind].name : '' };
    let p, d, trail = null, ctx;
    if (task.looks) { // 題目 9：由程式決定要去哪裡看
      trail = []; ctx = { ...base, label: null, labelName: '', conf: 0, left: task.looks, at: 0, look: k => { const g = see(card.spots[k], i); trail.push({ at: k, label: g.label, conf: g.conf, near: g.near }); return { ...g, labelName: g.label ? task.classes[g.label] : NOTHING }; } };
      d = brain.decide(ctx); p = trail[trail.length - 1] || { label: null, conf: 0, near: [] };
    } else {
      p = see ? see(card, i) : classify(card.vec, examples, byId);
      d = brain.decide({ ...base, label: p.label, labelName: p.label ? task.classes[p.label] : '', conf: p.conf });
    }
    const act = task.actions.includes(d.act) ? d.act : 'patrol'; // 沒有做動作，或用了這一題沒有的動作，就當成繼續巡邏
    if (d.act && d.act !== 'idle' && !task.actions.includes(d.act)) d.warn = d.warn || `這一題用不到「${ACT_NAME[d.act]}」，機甲會繼續巡邏`;
    let out;
    if (trail) out = act !== 'give' ? 'miss' : ctx.at === card.where ? 'right' : 'fuss';
    else if (act === 'ask' && !task.table[card.truth].ask) { asks++; out = asks > RULES.ASK_FREE ? 'askOver' : 'ask'; }
    else out = task.table[card.truth][act] || 'fuss';
    score += RULES.SCORE[out]; count[out] = (count[out] || 0) + 1; last = act; steps += d.steps;
    err = err || d.err; warn = warn || d.warn;
    events.push({ i, id: card.id, truth: card.truth, label: p.label, conf: p.conf, near: p.near.map(x => ({ id: x.id, cls: x.cls })), act, idle: d.act === 'idle', say: d.say, out, pts: RULES.SCORE[out], hour, room: card.room || '', ...(card.temp ? { temp: card.temp } : {}), ...(task.smoke ? { smoke: card.smoke } : {}), ...(card.kind ? { kind: card.kind } : {}), ...(trail ? { trail, where: card.where } : {}) });
  });
  if (list.length > 10) score = Math.round(score * 10 / list.length); // 狀況比較多的題目也換算成 100 分
  return { score: Math.max(0, score), raw: score, asks, count, events, err, warn, steps, used: Object.values(examples).reduce((s, a) => s + a.length, 0) };
}
// 把學生送來的範例清乾淨：只留這一題練習牌裡有的圖卡，每類最多 MAX_PER_CLASS 張，一張只能放一類
export function cleanExamples(task, ex, deckIds) {
  const out = {}, seen = new Set();
  for (const c of Object.keys(task.classes)) { out[c] = []; for (const id of (ex && ex[c]) || []) if (deckIds.has(id) && !seen.has(id) && out[c].length < RULES.MAX_PER_CLASS) { out[c].push(id); seen.add(id); } }
  return out;
}
export const passOf = t => (t && t.pass) || RULES.PASS;
