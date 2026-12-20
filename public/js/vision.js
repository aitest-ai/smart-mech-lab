// 機甲的眼睛：在瀏覽器裡把一張 224×224 的畫面變成 1280 個數字（MobileNetV2 的特徵，量化版）。
// 伺服器評分用的檢定畫面，是用同一個模型、同樣的前處理在 Python 算的，結果一模一樣。
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
export const SIZE = 224;
let session = null, loading = null;

function loadScript(src) {
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('載入失敗：' + src)); document.head.append(s); });
}
export function ready() {
  if (session) return Promise.resolve(session);
  if (!loading) loading = (async () => {
    if (!window.ort) await loadScript('/vendor/ort/ort.wasm.min.js');
    const ort = window.ort; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = '/vendor/ort/';
    session = await ort.InferenceSession.create('/models/vision_q8.onnx', { executionProviders: ['wasm'] });
    return session;
  })().catch(e => { loading = null; throw e; });
  return loading;
}

// rgba：224×224 的 RGBA 像素（Uint8ClampedArray，左上角開始）→ 長度 1 的特徵向量（Float32Array）
let queue = Promise.resolve();
export function embed(rgba) {
  const job = queue.then(async () => {
    const s = await ready(), ort = window.ort, N = SIZE * SIZE, x = new Float32Array(3 * N);
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    const out = await s.run({ input: new ort.Tensor('float32', x, [1, 3, SIZE, SIZE]) });
    const v = Float32Array.from(Object.values(out)[0].data);
    let n = 0; for (const a of v) n += a * a; n = Math.sqrt(n) || 1;
    for (let i = 0; i < v.length; i++) v[i] /= n;
    return v;
  });
  queue = job.catch(() => {});
  return job;
}

export function cos(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

// 找最像的 K 張照片投票。photos：[{ cls, vec, ... }]
export const VIS = { K: 3, SIM_LO: 0.62, SIM_HI: 0.9 }; // 校準：不同類的照片相似度中位數約 0.67，同一個東西換角度約 0.8～0.93
export function guess(vec, photos) {
  const nb = photos.filter(p => p.vec).map(p => ({ p, sim: cos(vec, p.vec) })).sort((a, b) => b.sim - a.sim);
  if (!nb.length) return { label: null, conf: 0, near: [], votes: {} };
  const top = nb.slice(0, VIS.K), votes = {}; let total = 0;
  for (const n of top) { const w = Math.max(0.01, n.sim); votes[n.p.cls] = (votes[n.p.cls] || 0) + w; total += w; }
  const label = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0];
  const close = Math.min(1, Math.max(0, (top[0].sim - VIS.SIM_LO) / (VIS.SIM_HI - VIS.SIM_LO)));
  const share = {}; for (const k in votes) share[k] = Math.round(100 * votes[k] / total * (0.35 + 0.65 * close));
  return { label, conf: share[label], near: top, votes: share };
}
