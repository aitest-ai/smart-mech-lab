// 題目 6～9 的道具：垃圾和垃圾桶、卡式爐和鍋子（蒸氣、煙）、眼鏡和容易搞混的東西、電話。全部用程式雕，不用下載模型
// 每一組的介面和 cats.js 一樣：place(東西)、bounds()、solo(只剩東西，拍辨識照片用)、update(dt)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS_OF, PLACE_OF } from './scenes.js';

/* ---------- 雕刻工具 ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const mt = (c, r = 0.85, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const lathe = (pts, m, n = 56, from = 0, len = Math.PI * 2) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n, from, len), m);
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V3(...p)));
const tube = (pts, r, m, n = 48, closed = false) => { const c = curve(pts); c.closed = closed; return mesh(new THREE.TubeGeometry(c, n, r, 12, closed), m); };
const group = (...a) => { const g = new THREE.Group(); g.add(...a); return g; };
function paper(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
// 平滑的立體雜訊：讓表面有自然的凹凸
function noise3(x, y, z) {
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), u), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}
const warp = (o, f) => { const p = o.geometry.attributes.position, v = V3(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, i); p.setXYZ(i, v.x, v.y, v.z); } o.geometry.computeVertexNormals(); return o; };
const paint = (o, f) => { const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3), v = V3(0, 0, 0), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, c, i); a.set([c.r, c.g, c.b], i * 3); } o.geometry.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
const mix = (c, hex, t) => c.lerp(new THREE.Color(hex), Math.max(0, Math.min(1, t)));
// 沿著一條線長出來的面：f(u, v) → 位置。thick＝厚度方向再長一層，邊緣才不會像紙片
function sheet(f, nu, nv, m) {
  const g = new THREE.BufferGeometry(), P = [], U = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv); P.push(q.x, q.y, q.z); U.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return mesh(g, m);
}

/* ---------- 題目 6：九樣垃圾 ---------- */
const TRASH = {
  bottle() { // 寶特瓶：有腰身、藍蓋子、標籤，稍微壓扁
    const pet = new THREE.MeshStandardMaterial({ color: '#bfe0ea', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    const b = warp(lathe([[0, 0.004], [0.020, 0], [0.030, 0.004], [0.0325, 0.016], [0.0325, 0.045], [0.0305, 0.052], [0.0325, 0.059], [0.0325, 0.066], [0.0318, 0.118], [0.0325, 0.121], [0.0305, 0.128], [0.0325, 0.135], [0.0322, 0.150], [0.027, 0.172], [0.0165, 0.192], [0.0135, 0.200], [0.0135, 0.206]], pet, 48), v => { const k = Math.sin(Math.PI * Math.min(1, v.y / 0.19)), n = noise3(v.x * 60, v.y * 34, v.z * 60); v.x *= 1 + 0.05 * k * n; v.z *= 1 - 0.13 * k + 0.05 * k * n; });
    const lb = paper(512, 160, (c, w, h) => { c.fillStyle = '#2f86c9'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, 12, w, 5); c.fillRect(0, h - 17, w, 5); c.font = 'bold 74px "Noto Sans TC","Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; c.fillText('礦泉水', w * 0.25, 106); c.fillText('礦泉水', w * 0.75, 106); });
    const l = warp(lathe([[0.0334, 0.068], [0.0330, 0.092], [0.0327, 0.117]], new THREE.MeshStandardMaterial({ map: lb, roughness: 0.5, side: THREE.DoubleSide }), 48), v => { const k = Math.sin(Math.PI * v.y / 0.19), n = noise3(v.x * 60, v.y * 34, v.z * 60); v.x *= 1 + 0.05 * k * n; v.z *= 1 - 0.13 * k + 0.05 * k * n; });
    const cap = lathe([[0, 0.2205], [0.0130, 0.2205], [0.0148, 0.2185], [0.0148, 0.2045], [0.0135, 0.2035]], mt('#2566b0', 0.45), 40); return group(b, l, cap, lathe([[0.0135, 0.1995], [0.0168, 0.1995], [0.0168, 0.2018], [0.0135, 0.2018]], mt('#2566b0', 0.45), 40));
  },
  can() { // 鋁罐：中間被捏凹
    const tx = paper(512, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e24a3b'); g.addColorStop(1, '#b52a25'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd9a0'; for (const x of [0.25, 0.75]) { c.beginPath(); c.ellipse(w * x, h * 0.5, 92, 62, 0, 0, 7); c.fill(); } c.fillStyle = '#a3241f'; c.font = 'bold 66px "Noto Sans TC","Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; for (const x of [0.25, 0.75]) c.fillText('沙士', w * x, h * 0.5 + 24); });
    const dent = v => { const a = Math.atan2(v.x, v.z), k = Math.exp(-(((v.y - 0.062) / 0.022) ** 2)); const d = 1 - 0.30 * k * Math.exp(-((a - 0.7) ** 2) / 0.5) - 0.13 * k * Math.exp(-((a + 1.4) ** 2) / 0.3); v.x *= d; v.z *= d; if (v.y > 0.07) v.x += (v.y - 0.07) * 0.10; };
    const pts = []; for (let i = 0; i <= 26; i++) pts.push([0.0325, 0.012 + 0.094 * i / 26]); const al = mt('#cfd3d6', 0.32, 0.85);
    return group(warp(lathe(pts, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.35, metalness: 0.35 }), 72), dent), warp(lathe([[0, 0.008], [0.022, 0.006], [0.0255, 0], [0.0275, 0.002], [0.0325, 0.012]], al), dent), warp(lathe([[0.0325, 0.106], [0.0275, 0.1165], [0.0272, 0.1185], [0.0255, 0.1185], [0.0250, 0.1140], [0, 0.1140]], al), dent), box(0.0002, 0.0002, 0.0002, al), (() => { const t = mesh(new THREE.TorusGeometry(0.0062, 0.0014, 8, 24), al, 0.0045 + 0.004, 0.1150, 0.004); t.rotation.x = Math.PI / 2; t.scale.set(1, 1.35, 1); return t; })(), (() => { const o = mesh(new THREE.CircleGeometry(0.0072, 24), mt('#1c1a18', 0.9), 0.004, 0.1143, -0.0125); o.rotation.x = -Math.PI / 2; return o; })());
  },
  news() { // 舊報紙：折兩折、邊緣翹起來
    const page = s => paper(512, 384, (c, w, h) => { const R = rnd(s); c.fillStyle = '#e6e1d3'; c.fillRect(0, 0, w, h); c.fillStyle = '#26241f'; c.font = 'bold 46px "Noto Serif TC","PMingLiU",serif'; c.fillText(s === 5 ? '社區日報' : '生活專欄', 22, 54); c.fillRect(20, 66, w - 40, 3); for (let col = 0; col < 4; col++) for (let y = 84; y < h - 16; y += 9) { const x = 22 + col * 120; if (s === 5 && col < 2 && y < 232) continue; c.globalAlpha = 0.62; c.fillRect(x, y, 104 * (R() < 0.12 ? 0.5 : 1), 4); } c.globalAlpha = 1; if (s === 5) { const g = c.createLinearGradient(0, 84, 0, 226); g.addColorStop(0, '#9aa7a5'); g.addColorStop(1, '#5d6660'); c.fillStyle = g; c.fillRect(22, 84, 224, 142); c.fillStyle = '#cfd2c8'; c.beginPath(); c.moveTo(22, 200); c.lineTo(90, 130); c.lineTo(140, 180); c.lineTo(190, 120); c.lineTo(246, 190); c.lineTo(246, 226); c.lineTo(22, 226); c.fill(); } });
    const g = new THREE.Group(), T = [page(5), page(9)];
    for (let k = 0; k < 6; k++) { const m = new THREE.MeshStandardMaterial({ map: T[k === 5 ? 0 : 1], roughness: 0.95, side: THREE.DoubleSide }), y0 = 0.002 + k * 0.0042, a = (k - 2.5) * 0.016;
      const s = sheet((u, v) => { const x = (u - 0.5) * 0.30, z = (v - 0.5) * 0.215, e = Math.max(0, u - 0.62) / 0.38, f = Math.max(0, 0.25 - u) / 0.25; const p = V3(x, y0 + (0.003 + k * 0.0032) * e * e * (0.6 + 0.4 * v) + 0.0016 * noise3(x * 22 + k * 3, k, z * 22) - (k > 2 ? (k - 2) * 0.0030 * f * f : -(2 - k) * 0.0010 * f * f), z); p.applyAxisAngle(V3(0, 1, 0), a); return p; }, 36, 24, m); const uv = s.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); g.add(s); }
    const fold = mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.212, 20, 1, true, Math.PI, Math.PI), mt('#dcd6c6', 0.95, 0, { side: THREE.DoubleSide }), -0.146, 0.0125, 0); fold.rotation.x = Math.PI / 2; fold.rotation.z = 0; g.add(fold); return g;
  },
  banana() { // 香蕉皮：四片往外攤開，外面黃、裡面米白，有咖啡色斑點
    const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), R = rnd(33);
    for (let k = 0; k < 4; k++) { const az = k * Math.PI / 2 + (R() - 0.5) * 0.5, L = 0.135 + R() * 0.025, wd = 0.0245, bend = 0.8 + R() * 0.5, tw = (R() - 0.5) * 0.9;
      const at = (t, s, out) => { // t 沿著皮、s 橫向、out 1＝外面
        const w = wd * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)), 0.62), r = L * t, y = 0.040 * (1 - t) ** 2.2 * (1 - 0) + 0.030 * Math.sin(Math.PI * Math.min(1, t * 1.35)) * (1 - t * 0.5) + 0.010 * Math.max(0, t - 0.7) / 0.3 * bend;
        const x = s * w, cup = (1 - s * s) * 0.0075 * (1 - 0.5 * t); const p = V3(x * Math.cos(tw * t) + 0.012 * tw * t * t, y + cup + (out ? 0 : -0.0030 * (1 - Math.abs(s) ** 5)), 0.007 + r + x * Math.sin(tw * t) * 0.6); p.y = Math.max(p.y + 0.0022 * noise3(x * 90 + k * 7, t * 9, 1), out ? 0.0034 : 0.0006); return p.applyAxisAngle(V3(0, 1, 0), az); };
      const o = sheet((u, v) => at(u, v * 2 - 1, 1), 40, 12, skin), i = sheet((u, v) => at(u, 1 - v * 2, 0), 40, 12, skin);
      const nv = 13; paint(o, (v, c, n) => { const u = Math.floor(n / nv) / 40; c.set('#eec23a'); mix(c, '#8a9a3a', 0.45 * Math.max(0, 1 - u / 0.12)); const q = noise3(v.x * 170, v.y * 170, v.z * 170), q2 = noise3(v.x * 420, v.y * 420, v.z * 420 + 9); mix(c, '#5b3a1e', (q > 0.34 ? (q - 0.34) * 3.2 : 0) + (q2 > 0.5 ? 0.6 : 0)); mix(c, '#4a3018', Math.max(0, u - 0.93) * 12); }); paint(i, (v, c) => { c.set('#f3e6bd'); mix(c, '#cda56a', 0.5 * Math.max(0, noise3(v.x * 120, v.y * 60, v.z * 120))); }); g.add(o, i); }
    g.add(tube([[0, 0.036, 0], [0.001, 0.050, 0.001], [0.004, 0.064, 0.003], [0.010, 0.077, 0.006]], 0.0062, mt('#b59a35', 0.7), 20)); const cap = mesh(new THREE.SphereGeometry(0.0064, 16, 10), mt('#4d3417', 0.9), 0.0105, 0.078, 0.0062); cap.scale.y = 0.6; g.add(cap); const c0 = mesh(new THREE.SphereGeometry(0.0135, 24, 14), mt('#dcb63a', 0.65), 0, 0.034, 0); c0.scale.y = 0.75; g.add(c0); return g;
  },
  apple() { // 蘋果核：上下留著紅皮，中間啃到剩果肉
    const body = lathe([[0, 0.012], [0.008, 0.004], [0.018, 0], [0.028, 0.004], [0.0318, 0.012], [0.0300, 0.019], [0.0235, 0.025], [0.0165, 0.032], [0.0140, 0.041], [0.0160, 0.050], [0.0240, 0.058], [0.0325, 0.064], [0.0355, 0.071], [0.0330, 0.079], [0.0240, 0.085], [0.0130, 0.0845], [0.0060, 0.078], [0, 0.074]].flatMap((p, i, a) => i ? [[(p[0] + a[i - 1][0]) / 2, (p[1] + a[i - 1][1]) / 2], p] : [p]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), 64);
    warp(body, v => { const a = Math.atan2(v.x, v.z), k = Math.exp(-(((v.y - 0.041) / 0.017) ** 2)), b = 1 + 0.13 * k * Math.sin(a * 5 + v.y * 90) + 0.09 * k * noise3(v.x * 90, v.y * 90, v.z * 90) + 0.03 * Math.sin(a * 5) * (1 - k); v.x *= b; v.z *= b; v.y += 0.0024 * Math.sin(a * 5 + 1) * (v.y > 0.05 && v.y < 0.066 ? 1 : v.y > 0.016 && v.y < 0.03 ? -1 : 0); });
    paint(body, (v, c) => { const r = Math.hypot(v.x, v.z), sk = v.y > 0.0615 || v.y < 0.0215; if (sk) { c.set('#c22c2a'); mix(c, '#e8a93c', 0.55 * Math.max(0, noise3(Math.atan2(v.x, v.z) * 7, v.y * 40, 2))); if (r < 0.014) mix(c, '#8f7a35', 0.75); } else { c.set('#f2e4b4'); mix(c, '#c99a55', 0.55 * Math.max(0, 0.5 + noise3(v.x * 70, v.y * 70, v.z * 70)) * Math.exp(-(((v.y - 0.041) / 0.014) ** 2))); } });
    const g = group(body, tube([[0, 0.074, 0], [0.001, 0.088, 0], [0.004, 0.100, 0.001]], 0.0014, mt('#5a3d22', 0.9), 12)); for (const [a, y] of [[0.4, 0.040], [2.6, 0.043], [4.6, 0.038]]) { const s = mesh(new THREE.SphereGeometry(0.0029, 12, 8), mt('#3b2113', 0.4), Math.sin(a) * 0.0138, y, Math.cos(a) * 0.0138); s.scale.set(0.8, 1.5, 0.8); g.add(s); } return g;
  },
  toast() { // 咬過的吐司
    const s = new THREE.Shape(); s.moveTo(-0.046, -0.05); s.lineTo(0.046, -0.05); s.quadraticCurveTo(0.052, -0.05, 0.052, -0.044); s.lineTo(0.050, 0.018); s.quadraticCurveTo(0.0655, 0.030, 0.054, 0.046); s.quadraticCurveTo(0.046, 0.054, 0.034, 0.0525);
    for (let i = 0; i < 3; i++) { const x0 = 0.034 - i * 0.021, x1 = x0 - 0.021, y0 = [0.0525, 0.030, 0.018][i], y1 = [0.030, 0.018, 0.024][i]; s.quadraticCurveTo((x0 + x1) / 2 + 0.003, Math.min(y0, y1) - 0.016, x1, y1); } s.quadraticCurveTo(-0.038, 0.016, -0.050, 0.020); s.lineTo(-0.052, -0.044); s.quadraticCurveTo(-0.052, -0.05, -0.046, -0.05);
    const crumb = paper(256, 256, (c, w, h) => { const R = rnd(71); c.fillStyle = '#eccf96'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const r = 1 + R() * 3.4; c.fillStyle = R() < 0.55 ? 'rgba(178,126,62,.32)' : 'rgba(255,240,205,.55)'; c.beginPath(); c.ellipse(R() * w, R() * h, r, r * 0.7, R() * 3, 0, 7); c.fill(); } }); crumb.wrapS = crumb.wrapT = THREE.RepeatWrapping; crumb.repeat.set(9, 9);
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.013, bevelEnabled: true, bevelThickness: 0.0022, bevelSize: 0.0020, bevelSegments: 3, curveSegments: 14 }); const o = mesh(e, [new THREE.MeshStandardMaterial({ map: crumb, roughness: 0.95 }), mt('#9c5c27', 0.85)]); o.rotation.x = -Math.PI / 2; o.position.y = 0.0022; return group(o);
  },
  tissue() { // 揉成一團的衛生紙：很多摺
    const g0 = new THREE.IcosahedronGeometry(0.034, 36); g0.deleteAttribute('normal'); g0.deleteAttribute('uv'); const o = mesh(mergeVertices(g0, 1e-6), mt('#f7f5f0', 0.98)); warp(o, v => { const n = v.clone().normalize(), rg = (f, s) => 1 - Math.abs(noise3(n.x * f + s, n.y * f, n.z * f - s)); const k = 1 + 0.30 * noise3(n.x * 1.7 + 4, n.y * 1.7, n.z * 1.7) + 0.26 * (rg(2.7, 3) - 0.6) + 0.17 * (rg(5.5, 8) - 0.6) + 0.05 * (rg(9, 1) - 0.6); v.multiplyScalar(k); v.y = v.y * 0.80; }); return group(o);
  },
  brush() { // 舊牙刷：刷毛開花
    const s = [], m = mt('#35a7a0', 0.4); const body = sheet((u, v) => { const a = v * Math.PI * 2, x = (u - 0.5) * 0.178, hd = Math.max(0, (x - 0.058) / 0.031), nk = Math.exp(-(((x - 0.042) / 0.016) ** 2)), w = (0.0062 + 0.0014 * Math.sin(u * 7) - 0.0028 * nk + (hd > 0 ? 0.0008 : 0)) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.5) * 2, 26)), 0.5), h = (0.0042 - 0.0012 * nk - (hd > 0 ? 0.0010 : 0)) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.5) * 2, 26)), 0.5); return V3(x, 0.0052 + 0.0035 * Math.sin((x + 0.09) * 14) + Math.sin(a) * h, Math.cos(a) * w); }, 90, 20, m);
    const g = group(body, box(0.045, 0.0012, 0.0060, mt('#f1f6f4', 0.5), -0.035, 0.0098, 0)), R = rnd(17), N = 300, b = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.00042, 0.00052, 0.0125, 5), mt('#ffffff', 0.8), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < N; i++) { const x = 0.0605 + R() * 0.026, z = (R() - 0.5) * 0.0098, ex = (x - 0.0735) / 0.013, ez = z / 0.0049, d = V3(ex * 0.55 + (R() - 0.5) * 0.4, 1, ez * 1.15 + (R() - 0.5) * 0.4).normalize(); q.setFromUnitVectors(V3(0, 1, 0), d); M.compose(V3(x, 0.0085, z).addScaledVector(d, 0.0060), q, V3(1, 1, 1)); b.setMatrixAt(i, M); b.setColorAt(i, c.set(Math.abs(ex) < 0.45 ? '#5fa8d8' : '#f3efe2')); } b.castShadow = true; g.add(b); return g;
  },
  bowl() { // 打破的碗：缺一大角，旁邊兩塊碎片
    const tx = paper(512, 128, (c, w, h) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2f5d9c'; c.lineWidth = 6; c.strokeRect(-9, 86, w + 18, 9); c.fillStyle = '#2f5d9c'; for (let i = 0; i < 10; i++) { const x = 26 + i * 51; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.257) * 9, 56 + Math.sin(k * 1.257) * 9, 7, 4.5, k * 1.257, 0, 7); c.fill(); } } });
    tx.wrapS = THREE.RepeatWrapping; const pro = (R0 => [[0.0005, 0.0085], [0.020, 0.0085], [0.034, 0.014], [0.046, 0.027], [0.0545, 0.045], [0.0575, 0.058], [0.0592, 0.0592], [0.0608, 0.058], [0.0578, 0.044], [0.0490, 0.0245], [0.0360, 0.0095], [0.0245, 0.0060], [0.0240, 0], [0.0215, 0], [0.0210, 0.0045], [0.0005, 0.0045]])(), m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.22, side: THREE.DoubleSide }), edge = mt('#e9e2d2', 0.95, 0, { side: THREE.DoubleSide });
    const half = (from, len, seed, cut = 0) => { const pr = cut ? pro.slice(cut, pro.length - cut - 1) : pro, n = pr.length; const jag = (s, t) => 0.16 * noise3(t * 4.2 + seed, s, 3) + 0.07 * noise3(t * 12, s + seed, 7), g = new THREE.Group(), q = (j, s, al) => { const [r, y] = pr[j], t = r / 0.06, a = from + al * len + (al < 0.5 ? jag(1, t) * (1 - al * 2) : jag(2, t) * (al * 2 - 1)) * Math.min(1, t * 1.6); return V3(Math.sin(a) * r, y, Math.cos(a) * r); }; g.add(sheet((u, v) => { const j = Math.min(n - 1, Math.round(v * (n - 1))); return q(j, 0, u); }, 60, n - 1, m)); { const uv = g.children[0].geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (from + uv.getX(i) * len) / 6.283 + 1); } for (const al of [0, 1]) g.add(sheet((u, v) => { const j = Math.round(u * Math.max(1, Math.round(n / 2 - 1))); return q(j, 0, al).lerp(q(n - 1 - j, 0, al), v); }, Math.max(1, Math.round(n / 2 - 1)), 1, edge)); return g; };
    const A = half(0.75, 4.75, 1), B = half(-0.6, 0.72, 5, 3), C = half(0.2, 0.42, 9, 3); B.rotation.set(-1.15, 0.5, 0.2); B.position.set(0.018, 0.030, 0.052); C.rotation.set(-1.35, 0.9, 0.1); C.position.set(0.075, 0.034, 0.012); const g = group(A, B, C); for (const s of [B, C]) { s.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(s); s.position.y -= b.min.y; } return g;
  },
};
const LIE = { bottle: [0, 0, Math.PI / 2], can: [0, 0, Math.PI / 2], apple: [0, 0, 1.75] }; // 會倒在地上的東西

function trashKit({ root }) {
  const node = {}, inner = {}; for (const k in TRASH) { const g = TRASH[k](), w = new THREE.Group(); w.add(g); w.visible = false; root.add(w); node[k] = w; inner[k] = g; }
  const lay = (k, lie) => { const g = inner[k]; g.position.set(0, 0, 0); g.rotation.set(...(lie && LIE[k] ? LIE[k] : [0, 0, 0])); g.updateMatrixWorld(true); const w = node[k], p = w.position.clone(), r = w.rotation.clone(), s = w.scale.clone(); w.position.set(0, 0, 0); w.rotation.set(0, 0, 0); w.scale.setScalar(1); w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true); g.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); w.position.copy(p); w.rotation.copy(r); w.scale.copy(s); };
  // 三個垃圾桶：回收（藍）、廚餘（棕綠）、一般垃圾（灰）
  const bins = {}; for (const [k, name, col, dk] of [['recycle', '資源回收', '#3f7fc0', '#2f66a0'], ['food', '廚餘', '#6f9a45', '#587c35'], ['trash', '一般垃圾', '#8b8f94', '#6d7176']]) {
    const g = new THREE.Group(), m = mt(col, 0.55, 0, { side: THREE.DoubleSide }), n = 40; const sq = (h, r) => (u) => { const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, -1 / 5); return V3(c * e * r * 0.115, h, s * e * r * 0.095); };
    const ring = [[0, 0.80], [0.012, 0.86], [0.24, 1.0], [0.262, 1.02], [0.266, 1.10], [0.276, 1.10], [0.276, 1.03], [0.262, 0.975], [0.02, 0.82]]; g.add(sheet((u, v) => { const j = Math.round(v * (ring.length - 1)); return sq(...ring[j])(u); }, n, ring.length - 1, m)); const bt = mesh(new THREE.CircleGeometry(0.088, 24), mt(dk, 0.8, 0, { side: THREE.DoubleSide }), 0, 0.022, 0); bt.rotation.x = -Math.PI / 2; g.add(bt);
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.066), new THREE.MeshStandardMaterial({ map: paper(400, 176, (c, w, h) => { c.fillStyle = '#fdfaf0'; c.beginPath(); c.roundRect(0, 0, w, h, 26); c.fill(); c.fillStyle = dk; c.font = `bold ${name.length > 2 ? 82 : 100}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, h / 2 + 6); }), roughness: 0.7, transparent: true })); lb.position.set(0, 0.150, 0.0945); lb.rotation.x = -0.062; g.add(lb);
    g.visible = false; g.scale.setScalar(1.35); root.add(g); bins[k] = g;
  }
  return { bins, set(it, I) { lay(I.g, it ? it.lie : 0); node[I.g].scale.setScalar(1.35); return node[I.g]; }, hide() { for (const k in node) node[k].visible = false; for (const k in bins) bins[k].visible = false; }, extras: () => Object.values(bins) };
}

/* ---------- 題目 7：卡式爐、湯鍋和平底鍋、蒸氣和煙 ---------- */
function puffTex() { return paper(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(0.7, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }); }
// 一縷煙：kind steam 白、haze 剛燒焦的淡灰煙、smoke 濃濃的黑煙。t 固定時每次畫出來都一樣（拍辨識照片要用）
export function makePlume(tex) {
  const g = new THREE.Group(), N = 40, P = []; for (let i = 0; i < N; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); g.add(s); P.push(s); }
  const K = { boil: { n: 40, c: ['#ffffff', '#e9f1f6'], a: 0.75, h: 0.42, w: 0.05, r: 0.05 }, steam: { n: 26, c: ['#ffffff', '#fbfdff'], a: 0.42, h: 0.34, w: 0.055, r: 0.050 }, haze: { n: 28, c: ['#a8a29a', '#c9c4bb'], a: 0.34, h: 0.40, w: 0.060, r: 0.052 }, smoke: { n: 40, c: ['#2b2826', '#57534f'], a: 0.42, h: 0.52, w: 0.085, r: 0.074 } };
  let kind = null, seed = 1; const c0 = new THREE.Color(), c1 = new THREE.Color();
  return { g, dim: 1, boost: 1,  set(k, sd = 1) { kind = k; seed = sd; g.visible = !!k; this.dim = 1; }, at(t) {
    if (!kind) return; const q = K[kind], R = rnd(seed * 7919 + 11); c0.set(q.c[0]); c1.set(q.c[1]);
    P.forEach((s, i) => { const a = R(), b = R(), d = R(), e = R(); s.visible = i < q.n; if (!s.visible) return; const u = (i / q.n + a * 0.04 + t * (0.16 + 0.05 * b)) % 1, lean = 0.10 * Math.sin(seed * 2.1) * u; s.position.set((b - 0.5) * q.r * 1.5 + lean + q.w * 0.6 * u * Math.sin(u * 7 + d * 6.28 + seed), u * q.h, (d - 0.5) * q.r * 1.5 + q.w * 0.5 * u * Math.cos(u * 6 + e * 6.28)); const z = q.r * (0.75 + 2.1 * u) * (0.8 + 0.5 * e); s.scale.set(z, z, 1); s.material.rotation = d * 6.28 + t * (b - 0.5); s.material.color.copy(c0).lerp(c1, u); s.material.opacity = q.a * Math.min(1, u * 7) * Math.pow(1 - u, 0.8) * this.dim * this.boost; });
  } };
}
function stoveKit({ root, env }) {
  const st = mt('#c9ccce', 0.34, 0.55, { envMap: env, envMapIntensity: 0.5 }), dark = mt('#2a2b2d', 0.6, 0.2), body = mt('#e7e3da', 0.45), g = new THREE.Group(); g.visible = false; root.add(g);
  const rb = (w, h, d, m, x, y, z, r = 0.012) => { const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const e = new THREE.ExtrudeGeometry(s, { depth: h - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3 }), o = mesh(e, m, x, y + 0.003, z); o.rotation.x = -Math.PI / 2; return o; };
  g.add(rb(0.35, 0.060, 0.27, body, 0, 0.008, 0), rb(0.235, 0.006, 0.235, mt('#4a4d50', 0.35, 0.7), -0.048, 0.067, 0)); for (const x of [-0.15, 0.15]) for (const z of [-0.11, 0.11]) g.add(mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.01, 16), dark, x, 0.005, z));
  const knob = mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.018, 28), dark, 0.128, 0.040, 0.142); knob.rotation.x = Math.PI / 2; const mark = box(0.0030, 0.014, 0.0025, mt('#e0573c', 0.5), 0, 0.009, -0.0055); mark.rotation.x = Math.PI / 2; const kg = new THREE.Group(); kg.position.set(0.128, 0.040, 0.145); knob.position.set(0, 0, 0); kg.add(knob, box(0.003, 0.013, 0.003, mt('#e0573c', 0.5), 0, 0.005, 0.0095)); g.add(kg, mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.18, 32, 1), mt('#3f7f6e', 0.4), 0.128, 0.066, -0.015)); g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  g.add(lathe([[0, 0.083], [0.030, 0.083], [0.036, 0.078], [0.036, 0.070]], dark)); const X = -0.048; g.children[g.children.length - 1].position.x = X;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785, b = box(0.066, 0.008, 0.007, dark, X + Math.cos(a) * 0.072, 0.098, Math.sin(a) * 0.072); b.rotation.y = -a; const l = box(0.007, 0.028, 0.007, dark, X + Math.cos(a) * 0.104, 0.084, Math.sin(a) * 0.104); g.add(b, l); }
  const fire = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ color: '#4aa3ff', transparent: true, opacity: 0.78, depthWrite: false }), fi = new THREE.MeshBasicMaterial({ color: '#d5f0ff', transparent: true, opacity: 0.85, depthWrite: false });
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; for (const [m, s] of [[fm, 1], [fi, 0.5]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.0050 * s, 0.019 * s, 8), m); f.position.set(X + Math.cos(a) * 0.041, 0.081 + 0.0085 * s, Math.sin(a) * 0.041); f.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); fire.add(f); } } g.add(fire);
  // 鍋子：clean 乾淨的、burnt 燒黑的
  const ware = {}, Y = 0.102, black = mt('#1c1815', 0.95), soup = c => mt(c, 0.25);
  const lumps = (c, n, R0, y, s, sd) => { const q = new THREE.Group(), R = rnd(sd); for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * R0, o = mesh(new THREE.IcosahedronGeometry(s * (0.7 + R() * 0.7), 3), mt(c[i % c.length], 0.6), Math.cos(a) * r, y + R() * s * 0.35, Math.sin(a) * r); warp(o, v => v.multiplyScalar(1 + 0.22 * noise3(v.x * 90 + i, v.y * 90, v.z * 90))); o.scale.y = 0.62; q.add(o); } return q; };
  const char = o => paint(o, (v, c) => { c.set('#c9ccce'); const n = noise3(v.x * 45, v.y * 45, v.z * 45); mix(c, '#15110e', 1.5 * Math.max(0, 1 - v.y / 0.055) + 0.75 * Math.max(0, n) + (v.y > 0.085 ? 0.5 * Math.max(0, n + 0.3) : 0)); });
  const potPts = [[0, 0], [0.086, 0], [0.094, 0.004], [0.096, 0.012], [0.096, 0.100], [0.100, 0.104], [0.099, 0.1065], [0.0935, 0.104], [0.0925, 0.012], [0.088, 0.006], [0, 0.006]].flatMap((p, i, a) => { if (!i) return [p]; const q = a[i - 1], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.009), o = []; for (let k = 1; k <= n; k++) o.push([q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n]); return o; });
  const pot = burnt => { const o = lathe(potPts, burnt ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.5, envMap: env, envMapIntensity: 0.4 }) : st, 64); if (burnt) char(o); const q = group(o); for (const s of [-1, 1]) q.add(tube([[s * 0.094, 0.082, -0.026], [s * 0.120, 0.086, -0.024], [s * 0.126, 0.087, 0], [s * 0.120, 0.086, 0.024], [s * 0.094, 0.082, 0.026]], 0.0052, dark, 28)); return q; };
  ware.pot = group(pot(0), (() => { const s = mesh(new THREE.CircleGeometry(0.092, 40), soup('#d98b3c'), 0, 0.078, 0); s.rotation.x = -Math.PI / 2; return s; })(), lumps(['#e8742c', '#f0e2b6', '#6f9a3c', '#e9c27a'], 16, 0.074, 0.078, 0.013, 5));
  ware.potb = group(pot(1), (() => { const s = mesh(new THREE.CircleGeometry(0.091, 40), black, 0, 0.022, 0); s.rotation.x = -Math.PI / 2; return s; })(), lumps(['#17110d', '#2b1c13'], 14, 0.074, 0.024, 0.012, 8));
  const panPts = [[0, 0], [0.088, 0], [0.098, 0.004], [0.120, 0.040], [0.1235, 0.0415], [0.1235, 0.0445], [0.1175, 0.0430], [0.095, 0.0075], [0.086, 0.0045], [0, 0.0045]], pan = () => group(lathe(panPts, mt('#35373a', 0.42, 0.55, { envMap: env, envMapIntensity: 0.5 }), 64), tube([[0.030, 0.034, 0.112], [0.040, 0.046, 0.150], [0.056, 0.058, 0.215], [0.066, 0.061, 0.262]], 0.0098, mt('#1f1d1b', 0.7), 24), mesh(new THREE.SphereGeometry(0.0098, 16, 12), mt('#1f1d1b', 0.7), 0.066, 0.061, 0.262));
  ware.potm = group(pot(0), (() => { const s = mesh(new THREE.CircleGeometry(0.0915, 40), mt('#5a3517', 0.8), 0, 0.040, 0); s.rotation.x = -Math.PI / 2; return s; })(), lumps(['#8a4a1e', '#6b4a22', '#4a2c14'], 16, 0.074, 0.041, 0.012, 5));
  const fish = burnt => { const o = mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: burnt ? 0.95 : 0.5 }), 0, 0.017, 0); warp(o, v => { const u = v.x; v.x = u * 0.078; const w = Math.pow(1 - Math.min(0.999, u * u), 0.12) * (u < -0.55 ? 0.35 + 1.1 * Math.abs(u + 0.62) ** 0.8 : 1 - 0.35 * Math.max(0, u - 0.2)); v.z *= 0.029 * w; v.y *= 0.012 * (u < -0.55 ? 0.45 : 1); }); paint(o, (v, c) => { if (burnt) { c.set(burnt > 1 ? '#1d1510' : '#6b3a17'); mix(c, burnt > 1 ? '#4a2b16' : '#24140b', (burnt > 1 ? 0.5 : 1.4) * Math.max(0, noise3(v.x * 90, v.y * 90, v.z * 90))); } else { c.set('#d59a4d'); mix(c, '#8a4c1d', Math.max(0, noise3(v.x * 80, v.y * 80, v.z * 80)) * 1.1 + (Math.abs(Math.sin(v.x * 130 + v.z * 40)) > 0.94 ? 0.5 : 0)); mix(c, '#efd9a4', 0.4 * Math.max(0, noise3(v.x * 40, 5, v.z * 40))); } }); o.rotation.y = 0.5; const e = mesh(new THREE.SphereGeometry(0.0032, 12, 8), mt(burnt ? '#0b0907' : '#f8f6ee', 0.4), 0.052, 0.026, -0.018); return group(o, e); };
  ware.pan = group(pan(), fish(0), lumps(['#e7e2c2', '#7fa648'], 7, 0.07, 0.007, 0.006, 21)); ware.panm = group(pan(), fish(1), lumps(['#7a4a20', '#4a2c14'], 9, 0.074, 0.006, 0.006, 21)); ware.panb = group(pan(), fish(2), lumps(['#120d0a', '#291a10'], 16, 0.078, 0.006, 0.008, 12)); for (const k in ware) { ware[k].position.set(X, Y, 0); ware[k].visible = false; g.add(ware[k]); }
  const pl = makePlume(puffTex()); pl.g.position.set(X, Y + 0.05, 0); g.add(pl.g);
  let lit = true, clock = 0, frozen = 0, fx = null;
  const show = (it, I) => { for (const k in ware) ware[k].visible = false; ware[I.g].visible = true; lit = I.fire; fire.visible = lit; kg.rotation.z = lit ? -1.2 : 0; pl.set(I.fx || null, (it && it.v) || 1); pl.g.position.y = Y + (/pan/.test(I.g) ? 0.028 : I.fx === 'steam' ? 0.085 : 0.05); fx = I.fx; pl.boost = 1.8; pl.at(0); g.visible = true; return g; };
  return { set: show, hide() { g.visible = false; }, extras: () => [], update(dt) { clock += dt; pl.at(clock); if (fire.visible) fire.children.forEach((f, i) => { f.scale.y = 1 + 0.16 * Math.sin(clock * 21 + i * 2.3); }); }, solo(on) { pl.boost = on ? 1 : 1.8; if (on) { frozen = clock; pl.at(0); fire.children.forEach(f => { f.scale.y = 1; }); } else pl.at(frozen); }, off() { lit = false; fire.visible = false; kg.rotation.z = 0; }, fade(a) { pl.dim = a; }, worse() { pl.set('smoke', 3); }, plume: pl, knob: kg,
    box() { const b = new THREE.Box3(); b.min.set(X - 0.125, 0.085, -0.125); b.max.set(X + 0.125, 0.33, 0.125); return b; } };
}

/* ---------- 題目 9：老花眼鏡、太陽眼鏡、放大鏡、鑰匙 ---------- */
function glasses({ rim, r, lens, op, w = 0.046, h = 0.038, sq = 2.6, fold = 0, chain = 0 }) {
  const g = new THREE.Group(), ring = (cx, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), e = Math.pow(Math.abs(c) ** sq + Math.abs(s) ** sq, -1 / sq); return [cx + c * e * w / 2, s * e * h / 2 - (s < 0 ? 0 : 0.0015 * c * Math.sign(cx)), -0.10 * (cx + c * e * w / 2) ** 2 * 6]; }), m = mt(rim, 0.35, 0), cx = w / 2 + 0.0095, lm = new THREE.MeshStandardMaterial({ color: lens, roughness: 0.05, metalness: 0.1, transparent: true, opacity: op, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { g.add(tube(ring(s * cx), r, m, 80, true)); const sh = new THREE.Shape(); ring(s * cx).forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); const l = mesh(new THREE.ShapeGeometry(sh), lm, 0, 0, -0.10 * 6 * cx * cx); l.castShadow = false; g.add(l); }
  g.add(tube([[-0.0105, 0.004, -0.0002], [-0.005, 0.0095, 0.0012], [0.005, 0.0095, 0.0012], [0.0105, 0.004, -0.0002]], r * 0.95, m, 24));
  for (const s of [-1, 1]) { const t = new THREE.Group(); t.position.set(s * (w + 0.0125), 0.007, -0.0035); const arm = tube([[0, 0, 0], [s * 0.002, 0, -0.012], [s * 0.003, 0.000, -0.06], [s * 0.001, -0.002, -0.100], [-s * 0.004, -0.016, -0.128], [-s * 0.006, -0.026, -0.136]], r * 0.92, m, 60); t.add(arm); t.rotation.y = fold ? s * (1.50 + (s > 0 ? 0.03 : -0.03)) : 0; if (fold) t.position.z -= s > 0 ? 0.004 : 0; g.add(t, box(0.006, r * 2.6, 0.006, m, s * (w + 0.0105), 0.007, -0.002)); }
  if (chain) { const P = []; const n = 60; for (let i = 0; i <= n; i++) { const u = i / n; P.push([(u - 0.5) * (fold ? 0.154 : 0.106) * (1 + 0.35 * Math.sin(Math.PI * u)), -0.0185, -(fold ? 0.018 : 0.139) - 0.075 * Math.sin(Math.PI * u) + 0.004 * Math.sin(u * 17) * Math.sin(Math.PI * u)]); } const cm = mt('#c9a24a', 0.3, 0.8), bm = [mt('#c5503f', 0.35), mt('#e9e2cf', 0.4)]; g.add(tube(P, 0.0009, cm, 120)); for (let i = 3; i < n; i += 4) g.add(mesh(new THREE.SphereGeometry(0.0026, 14, 10), bm[(i >> 2) % 2], ...P[i])); }
  return g;
}
const LOOKFOR = {
  gl: () => glasses({ rim: '#7a4a2a', r: 0.0019, lens: '#e8f3f4', op: 0.25, chain: 1 }), glf: () => glasses({ rim: '#7a4a2a', r: 0.0019, lens: '#e8f3f4', op: 0.25, fold: 1, chain: 1 }),
  sg: () => glasses({ rim: '#1b1b1d', r: 0.0026, lens: '#17191d', op: 0.93, w: 0.052, h: 0.044, sq: 2.3 }), sgf: () => glasses({ rim: '#1b1b1d', r: 0.0026, lens: '#17191d', op: 0.93, w: 0.052, h: 0.044, sq: 2.3, fold: 1 }),
  mag() { const m = mt('#2a2c30', 0.4), r = mesh(new THREE.TorusGeometry(0.036, 0.0038, 14, 64), mt('#b9bdc1', 0.25, 0.9), 0, 0, 0), l = mesh(new THREE.CircleGeometry(0.035, 48), new THREE.MeshStandardMaterial({ color: '#e4f1f3', roughness: 0.05, transparent: true, opacity: 0.3, side: THREE.DoubleSide })); l.castShadow = false; const h = lathe([[0, 0], [0.0060, 0.001], [0.0078, 0.008], [0.0070, 0.034], [0.0076, 0.066], [0.0055, 0.074], [0.0036, 0.078], [0.0034, 0.088]], m, 28); h.position.y = -0.126; return group(r, l, h); },
  key() { const br = mt('#c8a04a', 0.32, 0.85), ni = mt('#b7bcc0', 0.3, 0.9), key = (m, rot, z) => { const s = new THREE.Shape(); s.absarc(0, 0, 0.0115, 0.32, 6.283 - 0.32, false); s.lineTo(0.043, -0.0036); [[0.046, 0], [0.043, 0.0022], [0.040, 0.0040], [0.037, 0.0016], [0.034, 0.0040], [0.031, 0.0018], [0.028, 0.0036]].forEach(p => s.lineTo(...p)); const o = new THREE.Path(); o.absarc(-0.0055, 0, 0.0030, 0, 6.283, true); s.holes.push(o); const k = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelSegments: 2, curveSegments: 24 }), m), q = new THREE.Group(); k.position.x = 0.0055 + 0.012; q.add(k); q.rotation.z = rot; q.position.z = z; return q; }; const rg = mesh(new THREE.TorusGeometry(0.0125, 0.0011, 10, 48), ni, 0, 0, 0.002), tag = mesh(new THREE.TorusGeometry(0.012, 0.0062, 12, 36), mt('#d8584a', 0.6), -0.026, 0.004, 0.002); tag.scale.z = 0.55; return group(rg, key(br, -0.5, 0), key(ni, -1.5, 0.0026), tag); },
};
const FLAT = { mag: 1, key: 1 };
function findKit({ root }) {
  const node = {}; for (const k in LOOKFOR) { const g = LOOKFOR[k](), w = new THREE.Group(); if (FLAT[k]) g.rotation.x = -Math.PI / 2; w.add(g); w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w, true); g.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); w.scale.setScalar(1.3); w.visible = false; root.add(w); node[k] = w; }
  let clones = [];
  /** 六個地方的東西一起擺出來（spots 是 { 1: {p, place, yaw}, … }），回傳每個地方的節點 */
  function all(spots) { clones.forEach(c => root.remove(c)); clones = []; const out = {}; root.visible = !!spots; if (spots) for (const k in spots) { const it = spots[k]; if (it.p === 'none') continue; const P = PLACE_OF.t9[k], n = node[it.p].clone(); n.visible = true; n.position.set(P.at[0], P.at[2], -P.at[1]); n.rotation.set(0, it.yaw || 0, 0); root.add(n); clones.push(n); out[k] = n; } root.updateMatrixWorld(true); return out; }
  return { node, all, set: (it, I) => node[I.g], hide() { for (const k in node) node[k].visible = false; }, extras: () => clones }; // 拍照時藏起來，不然會和要拍的東西疊在一起
}

/* ---------- 題目 8 出任務用：電話、水壺的蒸氣 ---------- */
export function makePhone() {
  const scr = paper(160, 320, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2d6f86'); g.addColorStop(1, '#173a4a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#f3d9b8'; c.beginPath(); c.arc(w / 2, 104, 36, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 30px "Noto Sans TC","Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; c.fillText('女兒', w / 2, 180); c.fillStyle = '#54c26b'; c.beginPath(); c.arc(w * 0.72, 262, 22, 0, 7); c.fill(); c.fillStyle = '#e0574a'; c.beginPath(); c.arc(w * 0.28, 262, 22, 0, 7); c.fill(); });
  const s = new THREE.Shape(), a = 0.036, b = 0.074, r = 0.010; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const o = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 3 }), mt('#22252a', 0.3, 0.4)), p = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.134), new THREE.MeshBasicMaterial({ map: scr })); p.position.z = 0.0076; const g = group(o, p), w = new THREE.Group(); g.rotation.x = -Math.PI / 2; g.position.y = 0.0015; w.add(g); w.scale.setScalar(1.35); return w;
}
// 題目 8：看得到的聲音來源。水壺叫的時候冒蒸氣，電話響的時候電話在茶几上
function soundKit(root) {
  const pl = makePlume(puffTex()), phone = makePhone(), now = { it: null, node: null }; let t = 0; pl.g.position.set(1.80, 1.09, -3.25); phone.position.set(-1.62, 0.452, -1.42); phone.rotation.y = 0.5; root.add(pl.g, phone);
  return { id: 't8', now, root, phone, items: {}, places: {}, fade(a) { pl.dim = a; }, bounds: () => new THREE.Box3().setFromObject(phone), solo() {}, place(it) { root.visible = !!it; now.it = it; phone.position.set(-1.62, 0.452, -1.42); phone.rotation.set(0, 0.5, 0); phone.visible = !!it; pl.set(it && /^kettle/.test(it.p) ? 'boil' : null, 5); if (it && /^ring/.test(it.p)) phone.userData.ring = 1; else phone.userData.ring = 0; }, update(dt) { if (!root.visible) return; t += dt; pl.at(t); if (phone.userData.ring) phone.rotation.z = Math.sin(t * 60) * 0.02; } };
}

/* ---------- 共用外殼 ---------- */
const MAKE = { t6: trashKit, t7: stoveKit, t9: findKit };
export function createKit(id, { scene, B2T, env }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root); if (id === 't8') return soundKit(root); const K = MAKE[id]({ root, env }), items = ITEMS_OF[id], places = PLACE_OF[id], now = { it: null, node: null }, bx = {};
  function place(it) {
    root.visible = !!it; now.it = it; K.hide(); if (!it || it.p === 'none') { now.node = null; return; }
    const I = items[it.p], P = places[it.place], n = K.set(it, I); n.visible = true; n.position.copy(B2T(P.at[0], P.at[1], P.at[2])); n.rotation.set(0, (P.face || 0) + (it.yaw || 0), 0); root.updateMatrixWorld(true); now.node = n;
  }
  function bounds() {
    if (!now.node) { const P = places[now.it.place], c = B2T(P.at[0], P.at[1], P.at[2]); return new THREE.Box3(c.clone().subScalar(0.08), c.clone().addScalar(0.08)); }
    if (K.box) return K.box().applyMatrix4(now.node.matrixWorld); const k = now.it.p + (now.it.lie || ''), n = now.node;
    if (!bx[k]) { const p = n.position.clone(), r = n.rotation.clone(); n.position.set(0, 0, 0); n.rotation.set(0, 0, 0); n.updateMatrixWorld(true); bx[k] = new THREE.Box3().setFromObject(n, true); n.position.copy(p); n.rotation.copy(r); n.updateMatrixWorld(true); }
    const s = n.scale.clone(); return bx[k].clone().applyMatrix4(new THREE.Matrix4().compose(n.position, n.quaternion, V3(1, 1, 1)));
  }
  let ex = null;
  function solo(on) { if (on) { ex = K.extras().map(o => o.visible); K.extras().forEach(o => { o.visible = false; }); K.solo && K.solo(true); root.updateMatrixWorld(true); } else { K.extras().forEach((o, i) => { o.visible = ex[i]; }); K.solo && K.solo(false); } }
  return { ...K, id, items, places, place, bounds, solo, update(dt) { if (root.visible && K.update) K.update(dt); }, now, root };
}
