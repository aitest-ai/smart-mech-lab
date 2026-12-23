// 題目 8 的聲音：全部用算的（固定種子，每次算出來都一樣），再畫成「聲音的圖片」給機甲認。
// 圖片：橫的是時間（2 秒），直的是高低音（下面低、上面高），越亮越大聲。不用 DOM，瀏覽器和工具都能用
import { rng } from './engine.js';
export const SR = 16000, SEC = 2, LEN = SR * SEC;
const F8 = (cls, name) => ({ cls, name });
export const T8_ITEMS = {
  kettle_a: F8('kettle', '笛音水壺'), kettle_b: F8('kettle', '老茶壺'), ring_a: F8('ring', '手機鈴聲'), ring_b: F8('ring', '家裡的電話'),
  bird: F8('noise', '窗外的鳥叫'), micro: F8('noise', '微波爐'), washer: F8('noise', '洗衣機'), hair: F8('noise', '吹風機'),
};
export const BG8 = { quiet: '安靜', tv: '開著電視', rain: '下大雨' };
const TAU = Math.PI * 2;
// 帶通濾波（雙二階）
function band(x, f, q) { const w = TAU * f / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w), b0 = a / (1 + a), a1 = -2 * c / (1 + a), a2 = (1 - a) / (1 + a), y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
const white = R => { const x = new Float32Array(LEN); for (let i = 0; i < LEN; i++) x[i] = R() * 2 - 1; return x; };
const add = (o, x, g) => { for (let i = 0; i < LEN; i++) o[i] += x[i] * g; return o; };
function level(x, rms) { let s = 0; for (const v of x) s += v * v; const g = rms / (Math.sqrt(s / x.length) + 1e-9); for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
// 一個音：頻率可以隨時間變，附泛音
function tone(o, f, g, harm = [1], t0 = 0, t1 = SEC) { let ph = 0; const a = Math.max(0, Math.floor(t0 * SR)), b = Math.min(LEN, Math.floor(t1 * SR)); for (let i = a; i < b; i++) { const t = i / SR; ph += TAU * f(t) / SR; let v = 0; harm.forEach((h, k) => { v += h * Math.sin(ph * (k + 1)); }); o[i] += v * g(t); } }
const pluck = (t0, d, a = 0.006) => t => { const u = t - t0; return u < 0 ? 0 : Math.min(1, u / a) * Math.exp(-u / d); };
const MAKE = {
  kettle_a(o, R) { const f0 = 2350 + R() * 220, up = R() * 0.5, v = 5 + R() * 3; tone(o, t => f0 * (0.90 + 0.10 * Math.min(1, (t + up) / 0.9)) * (1 + 0.006 * Math.sin(TAU * v * t)), t => 0.5 * Math.min(1, (t + 0.2 + up) / 0.7), [1, 0.35, 0.08]); add(o, band(white(R), 3200, 0.8), 0.25); },
  kettle_b(o, R) { const f0 = 1480 + R() * 160, v = 9 + R() * 4; tone(o, t => f0 * (1 + 0.018 * Math.sin(TAU * v * t)), t => 0.36 * (0.8 + 0.2 * Math.sin(TAU * v * t + 1)), [1, 0.5, 0.25]); tone(o, t => f0 * 1.335 * (1 + 0.012 * Math.sin(TAU * v * t + 1)), () => 0.24, [1, 0.3]); add(o, band(white(R), 2300, 0.7), 0.45); },
  ring_a(o, R) { const m = [0, 4, 7, 12, 7, 4, 9, 7], st = 0.145, off = R() * st * 8; for (let k = -8; k < 24; k++) { const t0 = k * st - off + st * 8 * 0; if (t0 > SEC || t0 < -0.3) continue; const f = 660 * 2 ** (m[((k % 8) + 8) % 8] / 12); tone(o, () => f, pluck(t0, 0.11), [1, 0.1, 0.35, 0.04], t0, t0 + 0.4); } },
  ring_b(o, R) { const off = R() * 1.1; for (let k = -1; k < 3; k++) { const a = k * 1.25 - off, b = a + 0.85; tone(o, t => (Math.floor((t - a) * 24) % 2 ? 1060 : 820), t => 0.4 * Math.min(1, (t - a) / 0.01, (b - t) / 0.02), [1, 0.45, 0.3, 0.15], a, b); } },
  bird(o, R) { let t = -R() * 0.15; while (t < SEC) { const n = 2 + Math.floor(R() * 4), f = 3000 + R() * 1500, sw = (R() - 0.35) * 1700; for (let k = 0; k < n; k++) { const a = t + k * 0.11, d = 0.06 + R() * 0.03; tone(o, u => f + sw * (u - a) / d, u => 0.6 * Math.max(0, Math.sin(Math.PI * (u - a) / d)), [1, 0.12], a, a + d); } t += n * 0.11 + 0.18 + R() * 0.35; } },
  micro(o, R) { const f = 1950 + R() * 160, off = R() * 0.5; for (let k = -1; k < 5; k++) { const a = k * 0.52 - off, b = a + 0.26; tone(o, () => f, t => 0.5 * Math.min(1, (t - a) / 0.008, (b - t) / 0.008), [1, 0.02, 0.22], a, b); } },
  washer(o, R) { const f = 50 + R() * 14, w = 1.1 + R() * 0.6, n = band(white(R), 260, 0.6), h = band(white(R), 900, 0.5); for (let i = 0; i < LEN; i++) { const t = i / SR, e = 0.55 + 0.45 * Math.sin(TAU * w * t); o[i] += n[i] * 2.4 * e + h[i] * 0.5 * (1 - e); } tone(o, () => f, () => 0.35, [1, 0.8, 0.6, 0.5, 0.4, 0.3]); },
  hair(o, R) { const n = white(R), a = band(n, 1100, 0.45), b = band(n, 4200, 0.6), f = 310 + R() * 60; add(o, a, 1.1); add(o, b, 0.55); tone(o, () => f, () => 0.09, [1, 0.7, 0.6, 0.4, 0.3]); },
};
const BGM = {
  quiet: R => level(band(white(R), 400, 0.4), 0.006),
  // 電視：像人講話的聲音（一個字一個字，嘴型不同）加上一點配樂
  tv(R) { const o = new Float32Array(LEN), src = new Float32Array(LEN); let t = -0.1; const syl = []; while (t < SEC) { const d = 0.10 + R() * 0.16; syl.push([t, d, 115 + R() * 90, 350 + R() * 500, 1000 + R() * 1400]); t += d + (R() < 0.2 ? 0.16 : 0.02); }
    for (const [a, d, f, f1, f2] of syl) { src.fill(0); tone(src, u => f * (1 + 0.15 * Math.sin((u - a) / d * 3)), u => Math.max(0, Math.sin(Math.PI * (u - a) / d)), Array.from({ length: 24 }, (_, k) => 1 / (1 + k * 0.35)), a, a + d); add(o, band(src, f1, 4), 1); add(o, band(src, f2, 6), 0.8); add(o, band(src, 2900, 7), 0.45); if (R() < 0.35) { const n = band(white(R), 4800, 1); for (let i = Math.max(0, Math.floor(a * SR)); i < Math.min(LEN, (a + 0.07) * SR); i++) o[i] += n[i] * 0.5; } }
    for (let k = 0; k < 4; k++) { const f = 220 * 2 ** (Math.floor(R() * 12) / 12); tone(o, () => f, pluck(k * 0.5, 0.5, 0.02), [0.35, 0.2, 0.1], k * 0.5, SEC); } return level(o, 0.085); },
  rain(R) { const n = white(R), o = band(n, 2600, 0.35); add(o, band(n, 700, 0.5), 0.5); for (let k = 0; k < 160; k++) { const a = Math.floor(R() * LEN), g = R() * 1.6; for (let i = 0; i < 90 && a + i < LEN; i++) o[a + i] += g * Math.sin(i * 0.9) * Math.exp(-i / 18); } return level(o, 0.075); },
};
/** 錄一段：ps = { p 哪個聲音, bg 背景, far 0~1 多遠, n 第幾次錄（種子） } → 2 秒的波形 */
export function synth(ps) {
  const R = rng(ps.n * 7919 + 13), o = new Float32Array(LEN); MAKE[ps.p](o, R); level(o, 0.16 * (1 - 0.62 * (ps.far || 0)));
  add(o, BGM[ps.bg || 'quiet'](R), 1); for (let i = 0; i < LEN; i++) o[i] = Math.tanh(o[i] * 1.2) / 1.2; return o;
}
// ---------- 波形 → 圖片 ----------
const NF = 1024, HOP = Math.floor((LEN - NF) / 223), N = 224, WIN = Float32Array.from({ length: NF }, (_, i) => 0.5 - 0.5 * Math.cos(TAU * i / (NF - 1)));
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } } for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, wr = Math.cos(TAU / l), wi = -Math.sin(TAU / l); for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = i; k < i + h; k++) { const a = k + h, xr = re[a] * cr - im[a] * ci, xi = re[a] * ci + im[a] * cr; re[a] = re[k] - xr; im[a] = im[k] - xi; re[k] += xr; im[k] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
const STOPS = [[12, 14, 40], [40, 28, 96], [122, 34, 122], [206, 62, 90], [246, 138, 58], [252, 214, 110], [255, 250, 220]], LUT = Array.from({ length: 256 }, (_, i) => { const x = i / 255 * (STOPS.length - 1.0001), k = Math.floor(x), f = x - k; return STOPS[k].map((a, c) => Math.round(a + (STOPS[k + 1][c] - a) * f)); });
export function picture(wave) {
  const rgba = new Uint8ClampedArray(N * N * 4), re = new Float32Array(NF), im = new Float32Array(NF), mag = new Float32Array(NF / 2 + 1), lo = Math.log(120), hi = Math.log(7200);
  for (let x = 0; x < N; x++) {
    for (let i = 0; i < NF; i++) { re[i] = wave[x * HOP + i] * WIN[i]; im[i] = 0; } fft(re, im); for (let k = 0; k <= NF / 2; k++) mag[k] = Math.hypot(re[k], im[k]);
    for (let y = 0; y < N; y++) { const f = Math.exp(lo + (hi - lo) * (N - 1 - y) / (N - 1)) * NF / SR, w = Math.max(0.6, f * 0.012), a = Math.floor(f - w), b = Math.ceil(f + w); let m = 0; for (let k = a; k <= b; k++) m = Math.max(m, (mag[Math.max(0, Math.min(NF / 2, k))]) * Math.max(0, 1 - Math.abs(k - f) / (w + 1))); const v = Math.max(0, Math.min(255, Math.round((20 * Math.log10(m + 1e-6) + 22) / 58 * 255))), c = LUT[v], o = (y * N + x) * 4; rgba[o] = c[0]; rgba[o + 1] = c[1]; rgba[o + 2] = c[2]; rgba[o + 3] = 255; }
  }
  return rgba;
}
/** 錄音並畫成圖片（和相機一樣回傳 rgba、img） */
let cv = null;
export function record(ps) {
  const wave = synth(ps), rgba = picture(wave); let img = ''; if (typeof document !== 'undefined') { cv = cv || Object.assign(document.createElement('canvas'), { width: N, height: N }); cv.getContext('2d').putImageData(new ImageData(rgba, N, N), 0, 0); img = cv.toDataURL('image/jpeg', 0.85); }
  return { rgba, img, wave, pose: ps };
}
let ac = null, src = null;
export function hush() { if (src) { try { src.stop(); } catch (e) { /* 已經停了 */ } src = null; } }
export function playWave(wave, vol = 0.8) {
  hush(); try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const b = ac.createBuffer(1, LEN, SR); b.copyToChannel(wave, 0); const g = ac.createGain(); g.gain.value = vol; src = ac.createBufferSource(); src.buffer = b; src.connect(g).connect(ac.destination); src.start(); } catch (e) { /* 沒有喇叭也能照常玩 */ }
}

// 任務裡的狀況：六成的時候家裡很吵；三種聲音差不多各三分之一
export function makeT8(R, only) {
  const pick = a => a[Math.floor(R() * a.length)], c = R(), cls = c < 0.36 ? 'kettle' : c < 0.68 ? 'ring' : 'noise', p = only || pick(Object.keys(T8_ITEMS).filter(k => T8_ITEMS[k].cls === cls)), b = R(), l = R();
  return { cls: T8_ITEMS[p].cls, key: p, room: 'living', spot: 'Spot_living', light: l < 0.6 ? 'day' : l < 0.85 ? 'warm' : 'dim', sound: { p, bg: b < 0.4 ? 'quiet' : b < 0.72 ? 'tv' : 'rain', far: +(R() * 0.8).toFixed(2), n: 1000 + Math.floor(R() * 900000) } };
}
