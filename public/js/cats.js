// 題目 5 的東西：真貓、貓玩偶、貓的圖片（海報、立牌、平板），還有貓碗、玩具箱、電毯。第一次用到才下載
import * as THREE from 'three';
import { T5_ITEMS, T5_PLACE } from './scenes.js';

export async function createCats({ scene, load, B2T, renderer }) {
  const tl = new THREE.TextureLoader(), img = async n => { const t = await tl.loadAsync('/img/cat/' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const [catG, toyG, size] = await Promise.all([load('/models/cat.glb'), load('/models/plush.glb'), fetch('/img/cat/photos.json').then(r => r.json())]);
  const PHOTO = Object.fromEntries(await Promise.all(Object.keys(size).map(async n => [n, await img(n)]))); // 九張橘子的照片
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const mt = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);

  // 真貓和玩偶：每個姿勢是一組節點，動作名稱就是姿勢名稱
  function model(G) {
    const g = G.scene, parts = {}, mix = new THREE.AnimationMixer(g), clips = Object.fromEntries(G.animations.map(c => [c.name, c]));
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const [p, k] = o.name.split('_'); if (k === 'hair') { o.castShadow = false; o.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; } /* 細毛是單層三角形，背面也照正面打光 */ (parts[p] = parts[p] || []).push({ o, k }); o.visible = false; } });
    root.add(g);
    return { g, parts, mix, clips, pose: null, set(p) { this.pose = p; for (const q in parts) for (const { o, k } of parts[q]) o.visible = q === p && k !== 'lid'; mix.stopAllAction(); if (clips[p]) { mix.clipAction(clips[p]).reset().play(); mix.setTime(0); } } };
  }
  const cat = model(catG), toy = model(toyG);

  // 印在平面上的貓：cut 是貓的部分（辨識時機甲只看這一塊），其餘是相框、底座、平板外殼
  const pics = {};
  function pic(id, light, fit, deco) { // fit(照片寬, 高) → 印出來的寬、高、中心高度
    const g = new THREE.Group(), m = light ? new THREE.MeshBasicMaterial({ map: PHOTO.sit1, alphaTest: 0.5, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: PHOTO.sit1, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide, emissiveMap: PHOTO.sit1, emissive: '#ffffff', emissiveIntensity: 0.28 });
    const cut = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m), d = new THREE.Group(); cut.castShadow = id === 'stand'; if (id === 'stand') cut.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: PHOTO.sit1, alphaTest: 0.5 });
    g.add(cut, d); deco(d, cut); g.visible = false; root.add(g); pics[id] = { g, cut, deco: d, base: cut.position.clone(), show(n) { const t = PHOTO[n], [w, h, y] = fit(...size[n]); m.map = t; if (m.emissiveMap) m.emissiveMap = t; if (cut.customDepthMaterial) cut.customDepthMaterial.map = t; cut.scale.set(w, h, 1); cut.position.y = this.base.y + y; } };
  }
  const paper = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  pic('poster', false, (w, h) => { const k = Math.min(0.40 / w, 0.46 / h); return [w * k, h * k, h * k / 2 - 0.25]; }, (d, cut) => { // 相框裡的海報：正面朝 +z，背面貼牆
    const bg = paper(420, 560, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#bfe0dc'); g.addColorStop(0.72, '#e9f1e2'); g.addColorStop(0.721, '#d9b98d'); g.addColorStop(1, '#cfa877'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const W = 0.46, H = 0.60, wood = mt('#7a4d30', 0.6); d.add(box(W, H, 0.012, new THREE.MeshStandardMaterial({ map: bg, roughness: 0.85 }), 0, 0, 0.008));
    for (const [x, y, w, h] of [[0, H / 2, W + 0.05, 0.026], [0, -H / 2, W + 0.05, 0.026], [W / 2 + 0.012, 0, 0.026, H], [-W / 2 - 0.012, 0, 0.026, H]]) d.add(box(w, h, 0.028, wood, x, y, 0.014));
    cut.position.set(0, 0, 0.0155);
  });
  pic('stand', false, (w, h) => [w, h, h / 2], (d, cut) => { cut.position.y = 0.006; const w = mt('#e8dcc2'); d.add(box(0.26, 0.012, 0.12, w, 0, 0.006, 0), box(0.02, 0.10, 0.05, w, 0, 0.056, -0.03)); }); // 紙板做的立牌
  pic('tab', true, (w, h) => { const k = Math.min(0.225 / w, 0.150 / h); return [w * k, h * k, 0]; }, (d, cut) => { // 平板電腦，靠著小支架往後仰
    const bg = paper(512, 340, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fb7c9'); g.addColorStop(1, '#dfe9e6'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const s = new THREE.Group(); s.rotation.x = -0.26; s.position.y = 0.092; s.add(box(0.27, 0.182, 0.009, mt('#24262b', 0.35), 0, 0, -0.006)); const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.163), new THREE.MeshBasicMaterial({ map: bg })); scr.position.z = 0; s.add(scr); d.add(s, box(0.13, 0.012, 0.09, mt('#4a4d55', 0.5), 0, 0.006, -0.025));
    cut.rotation.x = -0.26; cut.position.set(0, 0.092, 0).add(new THREE.Vector3(0, -0.004, 0.0018).applyEuler(new THREE.Euler(-0.26, 0, 0)));
  });

  // 機甲會用到的東西
  const lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 48), m);
  const bowl = new THREE.Group(); { // 貓碗和飼料
    bowl.add(lathe([[0, 0], [0.062, 0], [0.066, 0.004], [0.058, 0.036], [0.054, 0.038], [0.050, 0.034], [0.046, 0.012], [0, 0.010]], mt('#4f9aa0', 0.35)));
    const km = mt('#8a5a34', 0.9), k = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0052, 8, 6), km, 90), M = new THREE.Matrix4(); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.044; M.makeRotationFromEuler(new THREE.Euler(R() * 3, R() * 3, 0)); M.setPosition(Math.cos(a) * r, 0.024 + 0.008 * (1 - r / 0.044) + R() * 0.003, Math.sin(a) * r); k.setMatrixAt(i, M); } k.castShadow = k.receiveShadow = true; bowl.add(k); bowl.userData.food = k;
  }
  const bin = new THREE.Group(); { // 布做的玩具箱
    const c = mt('#e2c48f', 0.95), e = mt('#c56b4a', 0.9), w = 0.46, h = 0.27, d = 0.34, t = 0.014; bin.add(box(w, t, d, c, 0, t / 2, 0), box(w, h, t, c, 0, h / 2, d / 2), box(w, h, t, c, 0, h / 2, -d / 2), box(t, h, d, c, w / 2, h / 2, 0), box(t, h, d, c, -w / 2, h / 2, 0));
    for (const [x, z, a, b] of [[0, d / 2, w + 0.02, 0.022], [0, -d / 2, w + 0.02, 0.022], [w / 2, 0, 0.022, d + 0.02], [-w / 2, 0, 0.022, d + 0.02]]) bin.add(box(a, 0.03, b, e, x, h, z));
    for (const [x, col, r] of [[-0.11, '#5d8fc4', 0.06], [0.1, '#e0a63a', 0.05]]) bin.add(mesh(new THREE.SphereGeometry(r, 24, 18), mt(col, 0.6), x, 0.1, 0.02));
  }
  const pad = new THREE.Group(); { // 電毯：玩偶放在上面會變熱
    const tx = paper(256, 256, (c, w, h) => { c.fillStyle = '#c9604c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9b98f'; c.lineWidth = 7; for (let i = 1; i < 5; i++) { c.strokeRect(i * 24, i * 24, w - i * 48, h - i * 48); } });
    const pg = new THREE.BoxGeometry(0.52, 0.016, 0.44, 12, 1, 12); pad.add(mesh(pg, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }), 0, 0.008, 0));
    const cv = new THREE.CatmullRomCurve3([[0.26, 0.008, 0.1], [0.34, 0.006, 0.14], [0.42, 0.006, 0.05], [0.4, 0.006, -0.1]].map(p => new THREE.Vector3(...p))); pad.add(mesh(new THREE.TubeGeometry(cv, 24, 0.004, 8), mt('#efe8da')), box(0.05, 0.022, 0.085, mt('#efe8da', 0.5), 0.4, 0.011, -0.13), box(0.012, 0.006, 0.012, new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), 0.4, 0.025, -0.155));
  }
  for (const g of [bowl, bin, pad]) { g.visible = false; root.add(g); }

  const now = { it: null, node: null, look: null };
  /** 把一樣東西放到家裡：it = { p, place, yaw, hot } */
  function place(it) {
    root.visible = !!it; now.it = it; cat.set(null); toy.set(null); for (const k in pics) pics[k].g.visible = false; bowl.visible = bin.visible = pad.visible = false; if (!it) { now.node = null; return; }
    const I = T5_ITEMS[it.p], P = T5_PLACE[it.place], node = I.pic ? pics[I.pic].g : I.cls === 'cat' ? cat.g : toy.g;
    if (I.pic) { node.visible = true; pics[I.pic].show(it.im || I.im); } else (I.cls === 'cat' ? cat : toy).set(I.pose);
    node.position.copy(B2T(P.at[0], P.at[1], P.at[2])); node.rotation.set(0, (P.face || 0) + (it.yaw || 0), 0); node.scale.setScalar(1);
    if (it.hot) { pad.visible = true; pad.position.copy(node.position); pad.rotation.y = P.face || 0; node.position.y += 0.015; }
    root.updateMatrixWorld(true); now.node = node;
  }
  /** 機甲框出來的範圍（只有貓的部分） */
  const boxes = {};
  function bounds() {
    const I = T5_ITEMS[now.it.p], b = new THREE.Box3(); if (I.pic) return b.setFromObject(pics[I.pic].cut);
    const k = I.pose, M = I.cls === 'cat' ? cat : toy;
    if (!boxes[k]) { const t = new THREE.Box3(), inv = M.g.matrixWorld.clone().invert(); M.mix.setTime(0); M.g.updateMatrixWorld(true); const l = new THREE.Box3(); for (const { o, k: q } of M.parts[k]) if (q !== 'lid') { o.computeBoundingBox(); l.union(t.copy(o.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv)); } boxes[k] = l; }
    return b.copy(boxes[k]).applyMatrix4(M.g.matrixWorld);
  }
  /** 拍辨識照片前後：藏起相框、平板外殼、電毯，動作回到第 0 秒 */
  let keep = null;
  function solo(on) {
    if (on) { keep = [cat.mix.time, toy.mix.time, pad.visible, bowl.visible, bin.visible]; cat.mix.setTime(0); toy.mix.setTime(0); for (const k in pics) pics[k].deco.visible = false; pad.visible = bowl.visible = bin.visible = false; root.updateMatrixWorld(true); }
    else { cat.mix.setTime(keep[0]); for (const k in pics) pics[k].deco.visible = true; [, , pad.visible, bowl.visible, bin.visible] = keep; }
  }
  let blinkT = 0;
  function update(dt) { if (!root.visible) return; cat.mix.update(dt); blinkT += dt; const shut = blinkT % 5.1 > 4.95; if (cat.pose) for (const { o, k } of cat.parts[cat.pose]) if (k === 'lid') o.visible = shut; }
  return { place, bounds, solo, update, cat, toy, pics, bowl, bin, pad, now, root };
}
