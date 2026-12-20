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

// 找最像的照片投票：規則放在 engine.js，伺服器評分也用同一套
export { VIS, vcos as cos, visGuess as guess } from './engine.js';
