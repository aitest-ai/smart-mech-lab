// 智慧機甲 P0 核心：辨識、規則執行、評分、任務。瀏覽器與 Node 共用，結果完全由輸入決定。
export const RULES = {
  K: 3,                 // 找最像的幾張範例來投票
  MAX_PER_CLASS: 6,     // 每一類最多幾張範例
  EVENTS: 10,           // 一趟任務幾個狀況
  ASK_FREE: 3,          // 一趟可以問人幾次不扣分
  SCORE: { right: 10, ask: 5, askOver: -3, fuss: -3, miss: -8, harm: -15 },
  SIM_LO: 0.15, SIM_HI: 0.75, // 相似度換算信心的範圍
};
export const CLASSES = { pill: '藥盒', snack: '零食罐', other: '其他' };
export const ACTIONS = { remind: '提醒吃藥並遞上', ask: '請阿嬤確認', patrol: '繼續巡邏' };
export const OUTCOME = { right: '幫對了', ask: '問人確認', askOver: '問太多次', fuss: '白忙一場', miss: '漏掉', harm: '闖禍' };
// 題目 1 的對照表：真實情況 × 動作 → 結果
const TABLE = {
  pill: { remind: 'right', patrol: 'miss' },
  snack: { remind: 'harm', patrol: 'right' },
  other: { remind: 'fuss', patrol: 'right' },
};

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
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

// program = { rules:[{ if:'is'|'conf_lt'|'is_conf', cls, n, act }], else: act }；由上往下，第一條成立的就執行
export function decide(program, p) {
  for (const r of program.rules) {
    const hit = r.if === 'is' ? p.label === r.cls : r.if === 'conf_lt' ? p.conf < r.n : r.if === 'is_conf' ? (p.label === r.cls && p.conf >= r.n) : false;
    if (hit) return { act: r.act, rule: program.rules.indexOf(r) };
  }
  return { act: program.else, rule: -1 };
}

export function mission(program, examples, pool, byId, seed, n = RULES.EVENTS) {
  const R = rng(seed), order = pool.map(c => c.id);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const events = []; let score = 0, asks = 0; const count = {};
  order.slice(0, n).forEach((id, i) => {
    const card = byId[id], p = classify(card.vec, examples, byId), d = decide(program, p);
    let out;
    if (d.act === 'ask') { asks++; out = asks > RULES.ASK_FREE ? 'askOver' : 'ask'; }
    else out = TABLE[card.truth][d.act];
    score += RULES.SCORE[out]; count[out] = (count[out] || 0) + 1;
    events.push({ i, id, truth: card.truth, label: p.label, conf: p.conf, near: p.near, act: d.act, rule: d.rule, out, pts: RULES.SCORE[out], hour: 7 + i });
  });
  return { score: Math.max(0, score), raw: score, asks, count, events, used: Object.values(examples).reduce((s, a) => s + a.length, 0) };
}
