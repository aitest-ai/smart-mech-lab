// 音效：全部用瀏覽器合成，不用載入檔案。預設小聲，頁首可以關掉。
let ctx = null, on = true;
try { on = localStorage.getItem('sfx') !== '0'; } catch (e) { /* 沒有儲存空間就用預設 */ }
export const isOn = () => on;
export function toggle() { on = !on; try { localStorage.setItem('sfx', on ? '1' : '0'); } catch (e) { /* 略 */ } if (on) play('ok'); return on; }
function note(f, t, d, v = 0.05, type = 'sine', to = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + d + 0.02);
}
function click(t, d, v, hp) {
  const n = ctx.sampleRate * d, b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v; s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + t);
}
const S = {
  shutter: () => { click(0, 0.04, 0.16, 1800); click(0.07, 0.05, 0.1, 1200); },
  scan: () => { note(660, 0, 0.09, 0.03); note(880, 0.1, 0.09, 0.03); note(1100, 0.2, 0.14, 0.03); },
  bell: () => { note(784, 0, 0.5, 0.05); note(622, 0.35, 0.7, 0.05); },
  go: () => { note(520, 0, 0.12, 0.04, 'triangle', 780); },
  ok: () => { note(659, 0, 0.16, 0.05, 'triangle'); note(880, 0.11, 0.28, 0.05, 'triangle'); },
  ask: () => { note(587, 0, 0.12, 0.045, 'triangle'); note(784, 0.13, 0.2, 0.045, 'triangle', 830); },
  bad: () => { note(311, 0, 0.18, 0.05, 'triangle'); note(233, 0.16, 0.32, 0.05, 'triangle'); },
  call: () => { for (const t of [0, 0.32]) { note(950, t, 0.12, 0.035); note(1180, t + 0.12, 0.12, 0.035); } },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, i === 3 ? 0.6 : 0.18, 0.055, 'triangle')); note(784, 0.36, 0.6, 0.03, 'triangle'); },
};
export function play(name) {
  if (!on || !S[name]) return;
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); S[name](); } catch (e) { /* 沒有聲音也能照常玩 */ }
}
