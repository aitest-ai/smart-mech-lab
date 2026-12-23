// 阿嬤的家：3D 任務舞台（three.js）。載入房子、居家機甲、阿嬤，負責移動、表情和姿勢。
// 用法：const st = await createStage(容器)；st.reset()；await st.playEvent(ev, { fast })
// ev：{ room, act, out, label, conf, say, grandma: { pose, at } }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeShooter, aim, setOnSurface } from './capture.js';
import { LOOKS, T5_ITEMS, T5_PLACE } from './scenes.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const M = '/models/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // 人物模型有壓縮
const load = url => new Promise((ok, no) => loader.load(url, ok, undefined, no));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
// Blender（Z 朝上、Y 往後）→ three（Y 朝上、Z 往前）
const B2T = (x, y, z = 0) => new THREE.Vector3(x, z, -y);

// ---------- 機甲臉上的表情（畫在 canvas 上，貼到 FaceScreen） ----------
const FACES = {
  idle: { eyes: 'round', mouth: 'smile', color: '#7ff3e6' },
  look: { eyes: 'scan', mouth: 'flat', color: '#7ff3e6' },
  happy: { eyes: 'arc', mouth: 'grin', color: '#8dfca6' },
  ask: { eyes: 'round', mouth: 'o', color: '#8fc8ff', mark: '?' },
  sad: { eyes: 'down', mouth: 'frown', color: '#ffcf6b' },
  oops: { eyes: 'x', mouth: 'wave', color: '#ff7b6b', mark: '!' },
  confused: { eyes: 'tilt', mouth: 'wave', color: '#ffcf6b' },
  tired: { eyes: 'line', mouth: 'flat', color: '#ffcf6b' },
};
function drawFace(ctx, name, t = 0, shut = false) {
  const f0 = FACES[name] || FACES.idle, f = shut ? { ...f0, eyes: 'line' } : f0, W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = '#041214'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = f.color; ctx.fillStyle = f.color; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.shadowColor = f.color; ctx.shadowBlur = 18;
  const ey = H * 0.42, ex = W * 0.25, r = H * 0.13, dx = f.eyes === 'scan' ? Math.sin(t * 3) * 18 : 0;
  for (const s of [-1, 1]) {
    const x = W / 2 + s * ex + dx; ctx.beginPath();
    if (f.eyes === 'round') { ctx.ellipse(x, ey, r * 0.8, r, 0, 0, 7); ctx.fill(); }
    else if (f.eyes === 'scan') { ctx.ellipse(x, ey, r * 0.7, r * 0.9, 0, 0, 7); ctx.fill(); }
    else if (f.eyes === 'arc') { ctx.arc(x, ey + r * 0.4, r, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else if (f.eyes === 'down') { ctx.arc(x, ey - r * 0.2, r * 0.9, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
    else if (f.eyes === 'x') { ctx.moveTo(x - r * 0.7, ey - r * 0.7); ctx.lineTo(x + r * 0.7, ey + r * 0.7); ctx.moveTo(x + r * 0.7, ey - r * 0.7); ctx.lineTo(x - r * 0.7, ey + r * 0.7); ctx.stroke(); }
    else if (f.eyes === 'tilt') { ctx.ellipse(x, ey + s * 6, r * 0.75, r * (s > 0 ? 0.6 : 1), 0, 0, 7); ctx.fill(); }
    else if (f.eyes === 'line') { ctx.moveTo(x - r, ey); ctx.lineTo(x + r, ey); ctx.stroke(); }
  }
  const my = H * 0.78; ctx.beginPath();
  if (f.mouth === 'smile') { ctx.arc(W / 2, my - 22, 30, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); }
  else if (f.mouth === 'grin') { ctx.arc(W / 2, my - 30, 44, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
  else if (f.mouth === 'frown') { ctx.arc(W / 2, my + 26, 32, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); }
  else if (f.mouth === 'o') { ctx.ellipse(W / 2, my, 12, 15, 0, 0, 7); ctx.stroke(); }
  else if (f.mouth === 'wave') { ctx.moveTo(W / 2 - 40, my); for (let k = 0; k <= 8; k++) ctx.lineTo(W / 2 - 40 + k * 10, my + (k % 2 ? -8 : 8)); ctx.stroke(); }
  else { ctx.moveTo(W / 2 - 28, my); ctx.lineTo(W / 2 + 28, my); ctx.stroke(); }
  if (f.mark) { ctx.shadowBlur = 10; ctx.font = 'bold 70px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.mark, W * 0.9, H * 0.36); }
}

export async function createStage(container) {
  const [houseG, robotG, granG, info, propsG, propInfo] = await Promise.all([
    load(M + 'grandma_house.glb'), load(M + 'home_robot.glb'), load(M + 'grandma.glb'), fetch(M + 'grandma_house.json').then(r => r.json()),
    load(M + 'props.glb'), fetch(M + 'props.json').then(r => r.json()),
  ]);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  container.append(renderer.domElement); renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#efe6d6');
  const camera = new THREE.PerspectiveCamera(34, 2, 0.1, 60);
  const hemi = new THREE.HemisphereLight('#fff6e6', '#8a7660', 1.3); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.2); sun.position.set(-3, 9, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target); sun.target.position.set(0, 0, -1.8);

  // 房子
  const house = houseG.scene; house.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !/Floor|Rug|Window/.test(o.name); } });
  scene.add(house);
  const A = {}; for (const [k, a] of Object.entries(info.anchors)) A[k] = { p: B2T(a.x, a.y, a.z), face: a.face };
  const roomX = info.roomCenterX, X0 = r => roomX[r] - info.roomWidth / 2;
  const roomOfX = x => info.rooms.reduce((best, r) => Math.abs(roomX[r] - x) < Math.abs(roomX[best] - x) ? r : best, info.rooms[0]);

  // 機甲
  const robot = robotG.scene, N = n => robot.getObjectByName(n);
  robot.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const parts = { body: N('Body'), head: N('Head'), armL: N('ArmL'), armR: N('ArmR'), foreL: N('ForearmL'), foreR: N('ForearmR'), wheelL: N('WheelL'), wheelR: N('WheelR'), tray: N('Tray'), lights: N('Lights') };
  parts.tray.visible = false;
  const faceCanvas = document.createElement('canvas'); faceCanvas.width = 512; faceCanvas.height = 300;
  const faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.flipY = false;
  const screen = N('FaceScreen'); screen.material = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
  const earMats = []; parts.lights.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); earMats.push(o.material); } });
  N('Pillbox').visible = N('PillboxLid').visible = false; // 托盤上放真正看到的那樣東西
  const pm = new THREE.PMREMGenerator(renderer), envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  robot.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = envTex; o.material.envMapIntensity = 0.45; } });
  let faceName = 'idle', faceT = 0, blink = 0;
  const setFace = n => { faceName = n; drawFace(faceCanvas.getContext('2d'), n, faceT); faceTex.needsUpdate = true; const c = new THREE.Color((FACES[n] || FACES.idle).color); earMats.forEach(m => { m.emissive = c; m.color = c; }); };
  scene.add(robot);
  // 外觀：學生用積木設定的顏色
  const shellMats = []; robot.traverse(o => { if (o.isMesh && /Shell_White/.test(o.material.name)) { o.material = o.material.clone(); shellMats.push(o.material); } });
  const accentMats = []; robot.traverse(o => { if (o.isMesh && /Accent_Teal/.test(o.material.name)) { o.material = o.material.clone(); accentMats.push(o.material); } });
  const baseMats = []; robot.traverse(o => { if (o.isMesh && /Joint_Graphite/.test(o.material.name)) { o.material = o.material.clone(); baseMats.push(o.material); } });
  const defaults = { body: '#ebe8e0', badge: '#1a6b66', base: '#1c1d1f' };
  function setLook(look = {}) {
    shellMats.forEach(m => m.color.set(look.body || defaults.body));
    accentMats.forEach(m => m.color.set(look.badge || defaults.badge));
    baseMats.forEach(m => m.color.set(look.base || defaults.base));
    if (look.eyes) FACES.idle.color = look.eyes; setFace(faceName);
  }

  // 阿嬤
  // 家裡的長輩：阿嬤（ma）一開始就載入，阿公（pa）題目 4 才下載。gran、mixer、gHead… 永遠指向目前在場的那一位
  const elders = {};
  function makeElder(G, k) {
    const root = G.scene, faces = []; if (k === 'pa' && !root.getObjectByName('grandpa_watch')) root.scale.setScalar(0.94); // 阿公比較高，縮一點才坐得進同一張沙發
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.morphTargetDictionary && Object.keys(o.morphTargetDictionary).length) faces.push(o); } });
    root.visible = false; scene.add(root);
    const skin = []; root.traverse(o => { if (o.isMesh && /AgedSkin/.test(o.material.name)) skin.push(o.material); });
    let shoe = null; root.traverse(o => { if (o.isMesh && /shoes/.test(o.material.name)) shoe = o; }); const lids = ['lid_l', 'lid_r'].map(n => root.getObjectByName(n)).filter(Boolean), feet = ['granny_sock', 'grandpa_AgedSkinFeet'].some(n => root.getObjectByName(n)); // 自製角色：眼皮是骨頭、腳上本來就有襪子 // 在涼蓆、坐墊上要脫鞋：換成襪子
    return (elders[k] = { lids, feet, shoe, shoe0: shoe && shoe.material, sock: new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.95 }), root, faces, skin, mixer: new THREE.AnimationMixer(root), clips: Object.fromEntries(G.animations.map(c => [c.name, c])), head: root.getObjectByName('head'), action: null, mood: {} });
  }
  makeElder(granG, 'ma'); let elder = elders.ma, gran = elder.root, mixer = elder.mixer, clips = elder.clips, gHead = elder.head, granAction = null, paLoad = null;
  const hd = { yaw: 0, nod: 0, base: null, done: null };
  const loadGrandpa = () => paLoad || (paLoad = load(M + 'grandpa.glb').then(g => { makeElder(g, 'pa'); }).catch(e => { paLoad = null; throw e; }));
  function setElder(k) {
    const E = elders[k] || elders.ma; if (E === elder) return;
    headRestore(); elder.action = granAction; elder.root.visible = false; elder = E; gran = E.root; mixer = E.mixer; clips = E.clips; gHead = E.head; granAction = E.action;
  }
  const habit = {}; // Side：涼蓆＋枕頭；FloorSit（側躺看電視）：涼蓆；Lie：床上的枕頭
  function buildHabits() {
    const mt = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), rb = (w, h, d, m) => { // h 大一點的做成軟軟的枕頭形
      const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 18, 8, 18), m), p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2; if (h > 0.04) { const n = (Math.abs(x) ** 7 + Math.abs(y) ** 7 + Math.abs(z) ** 7) ** (1 / 7); x /= n; y /= n; z /= n; y *= 1 - 0.55 * Math.max(Math.abs(x), Math.abs(z)) ** 5; } p.setXYZ(i, x * w / 2, y * h / 2, z * d / 2); }
      o.geometry.computeVertexNormals(); o.castShadow = o.receiveShadow = true; return o; };
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#c9c08a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 64; i++) { c.fillStyle = i % 2 ? 'rgba(120,112,60,.28)' : 'rgba(255,250,210,.18)'; c.fillRect(0, i * 4, 256, 2); } c.fillStyle = '#5d7a4e'; c.fillRect(0, 0, 16, 256); c.fillRect(240, 0, 16, 256);
    const mtx = new THREE.CanvasTexture(cv); mtx.colorSpace = THREE.SRGBColorSpace;
    const g1 = new THREE.Group(), mat1 = rb(2.05, 0.012, 1.0, new THREE.MeshStandardMaterial({ map: mtx, roughness: 0.95 })), pil = rb(0.36, 0.19, 0.52, mt('#e8e4d8')); mat1.position.set(0, 0.006, 0.05); pil.position.set(0.6, 0.1, 0.02); g1.add(mat1, pil);
    const g2 = new THREE.Group(), mat2 = mat1.clone(); mat2.position.set(-0.05, 0.006, 0.02); g2.add(mat2);
    const g3 = new THREE.Group(), bp = rb(0.62, 0.15, 0.4, mt('#efece4')); bp.position.set(-0.03, 0.05, -0.62); g3.add(bp); // 床上正中間的枕頭
    habit.Side = g1; habit.FloorSit = g2; habit.Lie = habit.BedSit = g3; for (const k in habit) { habit[k].visible = false; scene.add(habit[k]); }
  }
  function showHabit(pose, a) { for (const k in habit) habit[k].visible = false; for (const k in habit) { if (k === pose) { habit[k].visible = true; habit[k].position.copy(a.p); habit[k].rotation.y = a.face; } } }
  buildHabits(); // 題目 2 的床也需要枕頭，一開始就做好
  // 表情（只給人看，拍辨識照片時一律還原成沒有表情）
  const MOOD = { calm: { mouthSmile: 0.4, browInnerUp: 0.15 }, smile: { mouthSmile: 1, browInnerUp: 0.35 }, worry: { browInnerUp: 1, mouthFrown: 0.5 }, hurt: { browInnerUp: 1, mouthFrown: 0.8, eyeBlinkLeft: 0.45, eyeBlinkRight: 0.45 }, sleep: { mouthSmile: 0.25, eyeBlinkLeft: 1, eyeBlinkRight: 1 } };
  let blinkT = 0; const XAX = new THREE.Vector3(1, 0, 0);
  function showMood(on) { for (const m of elder.faces) for (const k in m.morphTargetDictionary) { let v = on ? elder.mood[k] || 0 : 0; if (on && /Blink/.test(k)) v = Math.max(v, blinkT); m.morphTargetInfluences[m.morphTargetDictionary[k]] = v; } for (const l of elder.lids) l.quaternion.setFromAxisAngle(XAX, on ? Math.max(elder.mood.eyeBlinkLeft || 0, blinkT) * 0.92 : 0); }
  function mood(name, ms = 350) { const to = MOOD[name] || {}, E = elder, from = { ...E.mood }, ks = new Set([...Object.keys(from), ...Object.keys(to)]); if (!ms) { E.mood = { ...to }; return; } return tween(ms, t => { for (const k of ks) E.mood[k] = lerp(from[k] || 0, to[k] || 0, t); }); }
  function headRestore() { if (hd.done && gHead.quaternion.equals(hd.done)) gHead.quaternion.copy(hd.base); hd.done = null; }
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eu = new THREE.Euler();
  function headApply() {
    if (!hd.yaw && !hd.nod) return;
    hd.base = gHead.quaternion.clone(); gHead.parent.getWorldQuaternion(qA); gran.getWorldQuaternion(qB);
    const turn = qB.clone().multiply(new THREE.Quaternion().setFromEuler(eu.set(hd.nod, hd.yaw, 0, 'YXZ'))).multiply(qB.clone().invert());
    gHead.quaternion.copy(qA.clone().invert().multiply(turn).multiply(qA).multiply(hd.base)); hd.done = gHead.quaternion.clone();
  }
  const headTo = (yaw, nod = 0, ms = 400) => { const a = hd.yaw, b = hd.nod; return tween(ms, t => { hd.yaw = lerp(a, yaw, ease(t)); hd.nod = lerp(b, nod, ease(t)); }); };
  function grandma(pose = 'Sit', at = 'Seat_Sofa', who = 'ma') {
    setElder(who); showHabit(pose, A[at] || A.Seat_Sofa); mood(pose === 'Lie' || pose === 'Side' ? 'sleep' : /Fallen/.test(pose) ? 'hurt' : 'calm', 0);
    const a = A[at] || A.Seat_Sofa; gran.visible = true; if (elder.shoe) { const off = /^(Side|FloorSit|Lie|BedSit)$/.test(pose); if (elder.feet) elder.shoe.visible = !off; else elder.shoe.material = off ? elder.sock : elder.shoe0; } headRestore(); hd.yaw = hd.nod = 0;
    gran.position.copy(a.p); gran.rotation.set(0, a.face, 0);
    if (pose === 'Side') gran.position.y += 0.026; // 躺在涼蓆上（涼蓆在地毯上面）
    if (pose === 'FloorSit') gran.position.y += 0.026;
    if ((pose === 'Side' || pose === 'FloorSit') && habit[pose]) habit[pose].position.y += 0.014;
    const clip = clips[pose] || clips.Idle; if (granAction && granAction.getClip() === clip) return;
    const next = mixer.clipAction(clip); next.reset().setLoop(THREE.LoopRepeat).play();
    mixer.stopAllAction(); next.play(); granAction = next;
  }

  // ---------- 鏡頭：跟著機甲所在的房間 ----------
  const cam = { x: roomX.living, tx: roomX.living };
  function fitCamera() {
    const w = container.clientWidth || 640, h = container.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.updateProjectionMatrix(); camInit = false; // 視角在 placeCamera 算
  }
  // 運鏡：cine 有設定時照指定的位置拍，沒有就跟著機甲所在的房間
  let cine = null; const camP = new THREE.Vector3(), camL = new THREE.Vector3(); let camInit = false;
  function placeCamera(dt) {
    const wide = Math.max(34, Math.min(62, 2 * Math.atan(4.3 / 2 / camera.aspect / 4.9) * 180 / Math.PI));
    cam.x = lerp(cam.x, cam.tx, 1 - Math.exp(-dt * 3));
    const p = cine ? cine.p : new THREE.Vector3(cam.x, 2.55, 3.3), l = cine ? cine.l : new THREE.Vector3(cam.x, 0.75, -1.7), fov = cine ? cine.fov * Math.max(1, Math.min(1.5, 1.7 / camera.aspect)) : wide;
    const k = camInit ? 1 - Math.exp(-dt * (cine ? 4.2 : 3.4)) : 1; camInit = true;
    camP.lerp(p, k); camL.lerp(l, k); camera.position.copy(camP); camera.lookAt(camL);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, k); camera.updateProjectionMatrix(); }
  }

  // ---------- 機甲移動 ----------
  const R = { pos: A.Robot_Home.p.clone(), yaw: A.Robot_Home.face, wheel: 0, bob: 0, busy: false };
  const applyRobot = () => { robot.position.copy(R.pos); robot.rotation.set(0, R.yaw, 0); parts.wheelL.rotation.x = R.wheel; parts.wheelR.rotation.x = R.wheel; };
  // 走道：房間前方 y=frontY；房間之間從門洞穿過
  function route(fromB, toB, front) {
    const fx = fromB.x, tx = toB.x, fr = info.rooms.indexOf(roomOfX(fx)), tr = info.rooms.indexOf(roomOfX(tx)), pts = [];
    const F = info.frontY;
    if (fr === tr) { pts.push({ x: fx, y: F }, { x: tx, y: F }); }
    else {
      pts.push({ x: fx, y: F });
      const step = tr > fr ? 1 : -1;
      for (let k = fr; k !== tr; k += step) {
        const door = step > 0 ? k + 1 : k, dx = X0(info.rooms[door]), dy = info.doorY[String(door)];
        pts.push({ x: dx - step * 0.5, y: F }, { x: dx - step * 0.5, y: dy }, { x: dx + step * 0.5, y: dy }, { x: dx + step * 0.5, y: F });
      }
      pts.push({ x: tx, y: F });
    }
    if (front != null) for (const q of pts) if (q.y === F && (fr === tr || Math.abs(q.x - roomX[info.rooms[tr]]) < 1.8)) q.y = front; // 阿嬤在地上時從前面繞過去
    pts.push({ x: tx, y: toB.y });
    return pts;
  }
  const toB = v => ({ x: v.x, y: -v.z });
  let hurry = 1; // 題目 9 要跑好幾個房間，開快一點
  async function driveTo(anchor, fast, front) {
    const a = typeof anchor === 'string' ? A[anchor] : anchor; if (!a) return;
    const pts = R.pos.distanceTo(a.p) < 0.7 ? [a.p.clone()] : route(toB(R.pos), toB(a.p), front).map(p => B2T(p.x, p.y, 0));
    cam.tx = roomX[roomOfX(a.p.x)];
    if (fast) { R.pos.copy(a.p); R.yaw = a.face; applyRobot(); cam.x = cam.tx; return; }
    if (!carry) setFace('look');
    for (const p of pts) {
      const d = p.distanceTo(R.pos); if (d < 0.02) continue;
      const want = Math.atan2(p.x - R.pos.x, p.z - R.pos.z); // 機甲正面是 +Z
      await turnTo(want);
      const start = R.pos.clone(), dur = d / (1.7 * hurry) * 1000; let t0 = performance.now();
      await new Promise(done => { const tick = () => { const t = Math.min(1, (performance.now() - t0) / dur); R.pos.lerpVectors(start, p, t); R.wheel -= d / dur * 16 / 0.085 * 0.016; parts.body.rotation.x = 0.06 * Math.sin(Math.PI * t); applyRobot(); t < 1 ? requestAnimationFrame(tick) : done(); }; tick(); });
    }
    parts.body.rotation.x = 0;
    await turnTo(a.face);
  }
  async function turnTo(yaw, ms = 320) {
    let d = yaw - R.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.03) return;
    const y0 = R.yaw; await tween(ms * Math.min(1, Math.abs(d) / 1.5) + 120, t => { R.yaw = y0 + d * ease(t); applyRobot(); });
  }
  const tween = (ms, f) => new Promise(done => { const t0 = performance.now(); const tick = () => { const t = Math.min(1, (performance.now() - t0) / ms); f(t); t < 1 ? requestAnimationFrame(tick) : done(); }; tick(); });
  const pose = (o, rx, ms = 400) => { const s = o.rotation.x; return tween(ms, t => { o.rotation.x = lerp(s, rx, ease(t)); }); };
  const tilt = (o, rz, ms = 300) => { const s = o.rotation.z; return tween(ms, t => { o.rotation.z = lerp(s, rz, ease(t)); }); };
  parts.armR.rotation.order = 'YXZ'; // 端托盤時手臂往中間收，托盤才會在正前方
  function restArms() { parts.armL.rotation.set(0, 0, 0); parts.armR.rotation.set(0, 0, 0); parts.foreL.rotation.set(0, 0, 0); parts.foreR.rotation.set(0, 0, 0); parts.head.rotation.set(0, 0, 0); parts.tray.visible = false; carry = null; }

  // ---------- 分鏡：每個房間「看東西」「遞給阿嬤」的鏡頭和站位（公尺，Blender 座標 x, y, 高度） ----------
  const V = (x, y, h) => B2T(x, y, h), shotOf3 = (p, l, fov = 40) => ({ p: V(...p), l: V(...l), fov });
  const SEE_CAM = { living: shotOf3([-0.75, 2.62, 1.2], [-1.82, 1.15, 0.72], 44), kitchen: shotOf3([2.85, 2.6, 1.45], [1.75, 1.05, 0.86], 42), bedroom: shotOf3([5.45, 1.55, 1.4], [6.55, 2.85, 0.66]) };
  // 遞東西：站位 at、身體正對的地方 to（阿嬤的上半身）。托盤會停在機甲正前方約 0.47 公尺，剛好在阿嬤手邊
  const serve = (at, to, cam) => ({ at: { p: V(at[0], at[1], 0), face: Math.atan2(to[0] - at[0], -(to[1] - at[1])) }, cam });
  const SERVE = {
    living: serve([-2.8, 2.24], [-2.41, 2.84], shotOf3([-0.95, 2.05, 1.35], [-2.52, 2.5, 0.74], 40)),
    kitchen: serve([0.9, 0.82], [1.06, 1.5], shotOf3([2.25, 2.35, 1.62], [1.08, 1.2, 0.8], 36)),
    bedroom: serve([6.42, 2.52], [5.45, 2.95], shotOf3([4.8, 1.2, 1.7], [5.95, 2.78, 0.85], 44)),
  };
  // 題目 2：阿嬤可能站在或倒在房間中央，機甲要停在旁邊，不能壓到她
  const STAND = { entrance: [-4.75, 0.75], living: [-0.75, 0.75], kitchen: [1.35, 0.6], bedroom: [6.5, 0.8] };
  const headPos = () => gHead.getWorldPosition(new THREE.Vector3());
  const yawTo = v => Math.atan2(v.x - R.pos.x, v.z - R.pos.z);
  const inRoom = (v, room) => { v.x = Math.max(roomX[room] - 1.6, Math.min(roomX[room] + 1.6, v.x)); return v; };
  function closeCam(room) { return { p: inRoom(new THREE.Vector3(R.pos.x + 0.5, 1.12, R.pos.z + 1.95), room), l: new THREE.Vector3(R.pos.x, 0.78, R.pos.z), fov: 38 }; }
  function pairCam(room) { // 阿嬤和機甲都入鏡
    const c = granBox().getCenter(new THREE.Vector3()), m = c.clone().lerp(R.pos, 0.42), w = Math.hypot(c.x - R.pos.x, c.z - R.pos.z) + 1.5;
    return { p: inRoom(new THREE.Vector3(m.x + 0.3, 1.4, m.z + w * 1.02), room), l: new THREE.Vector3(m.x, 0.72, m.z), fov: 42 };
  }

  // ---------- 動作 ----------
  let carry = null; // 放在托盤上的東西
  const OUT_FACE = { right: 'happy', ask: 'ask', askOver: 'tired', fuss: 'confused', miss: 'sad', harm: 'oops' };
  function granTurn() { const h = headPos(); let y = Math.atan2(R.pos.x - h.x, R.pos.z - h.z) - gran.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); return Math.max(-0.75, Math.min(0.75, y)); }
  // 在床上：先坐起來，再接東西或回答
  async function sitUp() {
    if (!clips.SitUp) return; const up = mixer.clipAction(clips.SitUp), sit = mixer.clipAction(clips.BedSit);
    up.reset().setLoop(THREE.LoopOnce); up.clampWhenFinished = true; up.play(); granAction.crossFadeTo(up, 0.25, false); granAction = up;
    const p0 = gran.position.clone(), p1 = V(5.4, 3.0, A.Bed_Top.p.y); mood('calm', 900); await tween(3000, t => gran.position.lerpVectors(p0, p1, ease(Math.max(0, Math.min(1, (t - 0.35) / 0.6)))));
    sit.reset().setLoop(THREE.LoopRepeat).play(); up.crossFadeTo(sit, 0.3, false); granAction = sit;
  }
  async function doAct(ev, fast, room) {
    const act = ev.act, awake = ev.grandma && (/^(Sit|Idle)$/.test(ev.grandma.pose) || granAction.getClip().name === 'BedSit' || (ev.act !== 'patrol' && ev.act !== 'call' && ev.grandma.pose === 'Lie'));
    if (fast) return;
    if ((act === 'remind' || act === 'ask') && ev.grandma && ev.grandma.pose === 'Lie') { cine = SERVE.bedroom.cam; await sitUp(); }
    if (act === 'remind') { // 把看到的東西放上托盤，開到阿嬤旁邊遞給她
      const I = ev.item && items[ev.item.p], S = SERVE[room]; parts.tray.visible = true;
      await Promise.all([pose(parts.armR, -1.25, 450), pose(parts.foreR, -0.35, 450), tween(450, t => { parts.armR.rotation.y = 0.35 * ease(t); })]); carry = I || null;
      if (S) { cine = S.cam; await driveTo(S.at, false); }
      if (awake) await headTo(granTurn(), 0.12); else await sleep(250);
    }
    else if (act === 'ask') { if (!ev.person && SERVE[room]) { cine = SERVE[room].cam; await driveTo(SERVE[room].at, false); } else { cine = pairCam(room); await turnTo(yawTo(headPos())); } setFace('ask'); await Promise.all([tilt(parts.head, 0.22), pose(parts.armL, -0.9), pose(parts.foreL, -0.9), awake ? headTo(granTurn(), 0) : null]); await sleep(300); }
    else if (act === 'call') { setFace('ask'); await Promise.all([pose(parts.armR, -2.4, 400), pose(parts.foreR, -1.4, 400)]); await sleep(600); } // 手放到耳邊打電話
    else { await tilt(parts.head, 0); await sleep(150); }
  }
  async function showOutcome(ev, fast, room) {
    const out = ev.out, awake = ev.grandma && (/^(Sit|Idle)$/.test(ev.grandma.pose) || granAction.getClip().name === 'BedSit' || (ev.act !== 'patrol' && ev.act !== 'call' && ev.grandma.pose === 'Lie')), near = ev.act === 'remind' || ev.act === 'ask' || ev.act === 'call';
    setFace(OUT_FACE[out] || 'idle');
    if (fast) return;
    if (awake && near) { // 阿嬤的反應：點頭或搖頭
      mood(out === 'right' || out === 'ask' ? 'smile' : 'worry');
      const y = hd.yaw; if (out === 'right' || out === 'ask') { await headTo(y, 0.28, 220); await headTo(y, 0.02, 220); await headTo(y, 0.2, 200); await headTo(y, 0.05, 200); }
      else { await headTo(y + 0.28, 0.05, 200); await headTo(y - 0.28, 0.05, 320); await headTo(y, 0.05, 200); }
    }
    if (!near) cine = ev.person ? pairCam(room) : closeCam(room);
    if (ev.act === 'remind' || (ev.act === 'ask' && (!ev.person || ev.grandma.pose === 'Lie'))) { // 身體繼續面對阿嬤，頭最多偏一點點，不會扭過頭
      let y = Math.atan2(cine.p.x - R.pos.x, cine.p.z - R.pos.z) - R.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); y = Math.max(-0.45, Math.min(0.45, y));
      await tween(320, t => { parts.head.rotation.y = y * ease(t); }); await sleep(600); return;
    }
    await turnTo(0.25, 260); // 轉向鏡頭，讓大家看到表情
    if (out === 'right') { await tween(520, t => { parts.armL.rotation.x = -2.2 * Math.sin(t * Math.PI); parts.body.rotation.z = Math.sin(t * Math.PI * 2) * 0.05; }); parts.body.rotation.z = 0; }
    else if (out === 'harm' || out === 'miss') { await tween(500, t => { parts.head.rotation.y = Math.sin(t * Math.PI * 4) * 0.25; }); parts.head.rotation.y = 0; }
    else await sleep(250);
  }

  // ---------- 物品：放在那間房間的桌上，機甲靠近用相機看 ----------
  const items = {};
  for (const id of Object.keys(propInfo)) {
    const n = propsG.scene.getObjectByName('Prop_' + id); if (!n) continue;
    n.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    n.position.set(0, 0, 0); n.rotation.set(0, 0, 0); n.visible = false; scene.add(n);
    const b = new THREE.Box3().setFromObject(n), c = b.getCenter(new THREE.Vector3());
    items[id] = { node: n, off: c, radius: b.getSize(new THREE.Vector3()).length() / 2, ...propInfo[id] };
  }
  const roomOfSpot = name => (name || '').replace('Spot_', '');
  // item：{ p: 道具, room, dx, dz: 桌面上的位置（公尺）, yaw, el, k, daz：機甲看的角度 }
  function placeItem(it) {
    for (const k in items) items[k].node.visible = false;
    if (!it || !items[it.p]) return null;
    const I = items[it.p], top = A['Table_' + it.room]; if (!top) return null;
    setOnSurface(I.node, top.p.x + it.dx, top.p.y, top.p.z + it.dz, it.yaw, it.lie); I.node.visible = true;
    setLight(it.light);
    return I;
  }
  const povCam = new THREE.PerspectiveCamera(38, 1, 0.01, 30), shooter0 = makeShooter(renderer);
  const shooter = (sc, cm) => { beauty(false); const out = shooter0(sc, cm); beauty(true); return out; }; // 辨識照片一律用固定燈光，畫面再怎麼美化都不會影響
  function aimPov(it) {
    const I = items[it.p], c = new THREE.Box3().setFromObject(I.node).getCenter(new THREE.Vector3());
    const spot = A['Spot_' + it.room].p, az = Math.atan2(spot.x - c.x, spot.z - c.z) + (it.daz || 0);
    aim(povCam, c, az, it.el, it.k * I.radius, I.radius);
  }
  let povShow = false;
  // ---------- 看人：機甲相機對焦在阿嬤身上（用骨架的關節位置算出她佔多大） ----------
  function granBox() {
    headRestore();
    mixer.update(0.0001); gran.updateMatrixWorld(true);
    const b = new THREE.Box3(), v = new THREE.Vector3();
    gran.traverse(o => { if (o.isBone) b.expandByPoint(o.getWorldPosition(v)); });
    return b.expandByScalar(0.12);
  }
  // ---------- 門口的人（題目 3）：第一次用到才下載 ----------
  const people = {}, DOOR = { x: -5.4, y: 4.4 }; let peopleLoad = null, visitorOn = null, porch = null, doorOpen = 0;
  const leaf = house.getObjectByName('DoorLeaf'), PARTS_ALWAYS = ['Body', 'Hair', 'HairX', 'Shirt', 'Pants', 'Shoes', 'Brow', 'Lash', 'Eyes', 'Belt'];
  function loadPeople() {
    if (!peopleLoad) peopleLoad = Promise.all(['son', 'dau', 'courier', 'man', 'woman'].map(async w => {
      const f = await load(M + 'people/' + w + '.glb'), g = f.scene, P = { root: g, parts: [], mats: {}, mix: new THREE.AnimationMixer(g), clips: {}, boxes: {} };
      for (const c of f.animations) P.clips[c.name] = c;
      for (const o of g.children) if (!o.isBone) P.parts.push({ o, part: o.name });
      g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const k = o.material.name.replace('P_', ''); if (!P.mats[k]) P.mats[k] = [o.material, o.material.color.clone()]; } });
      g.position.copy(B2T(DOOR.x, DOOR.y, 0)); g.visible = false; scene.add(g); people[w] = P;
    })).then(() => { buildPorch(); }).catch(e => { peopleLoad = null; throw e; });
    return peopleLoad;
  }
  function visitor(id) { // 換成某一種打扮；沒給就收起來
    for (const w in people) people[w].root.visible = false; visitorOn = null;
    const L = LOOKS[id], P = L && people[L.who]; if (!P) return;
    const on = L.on, hat = on.includes('Cap') || on.includes('Helmet'), show = p => p === 'HairCap' ? hat : p === 'Hair' ? !hat || !P.parts.some(q => q.part === 'HairCap') : p === 'Shirt' ? !on.includes('Sleeves') : PARTS_ALWAYS.includes(p) || on.includes(p); // 戴帽子換成壓扁的頭髮；長袖是一整件
    for (const { o, part } of P.parts) o.visible = show(part);
    P.mix.stopAllAction(); P.mix.clipAction(P.clips[L.pose]).reset().play(); P.mix.setTime(0); // 每次都從第一格開始：拍照、檢定看到的姿勢永遠一樣
    for (const k in P.mats) { const [m, c] = P.mats[k]; if (L.col[k]) m.color.set(L.col[k]); else m.color.copy(c); }
    P.root.visible = true; P.root.updateMatrixWorld(true); visitorOn = P; P.look = id;
  }
  function visitorBox() { // 量第一格的大小；同一種打扮只量一次
    const P = visitorOn; if (P.boxes[P.look]) return P.boxes[P.look].clone();
    const b = new THREE.Box3(), t = new THREE.Box3();
    for (const { o } of P.parts) if (o.visible) o.traverse(m => { if (m.isSkinnedMesh) { m.computeBoundingBox(); b.union(t.copy(m.boundingBox).applyMatrix4(m.matrixWorld)); } });
    P.boxes[P.look] = b; return b.clone();
  }
  function buildPorch() { // 門外的走廊：地磚、牆、對面的門、盆栽
    porch = new THREE.Group(); const mt = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const bx = (x0, y0, z0, x1, y1, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), m); o.position.copy(B2T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o.receiveShadow = true; porch.add(o); return o; };
    const X = DOOR.x, tile = mt('#cfc7b8'), line = mt('#b3aa9a');
    bx(X - 9, 3.74, -0.1, X + 9, 7, -0.005, tile); const fr = porch.userData.front = new THREE.Group(); fr.add(bx(X - 9, 0.4, -0.1, X + 9, 3.74, -0.005, tile), bx(X - 9, 6.99, 2.44, X + 9, 7.1, 4.2, mt('#efe9da'))); porch.add(fr); // 只有看門外時才顯示
    for (let k = -15; k <= 15; k++) bx(X + k * 0.6 - 0.006, 3.74, -0.006, X + k * 0.6 + 0.006, 7, -0.002, line);
    for (let k = 0; k < 6; k++) bx(X - 9, 3.9 + k * 0.6, -0.006, X + 9, 3.912 + k * 0.6, -0.002, line);
    bx(X - 9, 7, 0, X + 9, 7.1, 2.46, mt('#efe9da')); bx(X - 9, 6.98, 0, X + 9, 7, 1.0, mt('#9dbfae')); bx(X - 9, 6.97, 1.0, X + 9, 7, 1.04, mt('#6f9483'));
    bx(X + 1.0, 6.94, 0, X + 2.1, 7, 2.15, mt('#5c4232')); bx(X + 1.08, 6.92, 0, X + 2.02, 6.96, 2.07, mt('#7d5a40', 0.6)); bx(X + 1.16, 6.88, 0.98, X + 1.2, 6.92, 1.12, mt('#c9a25a', 0.4));
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.34, 28), mt('#b5694a')); pot.position.copy(B2T(X - 1.45, 6.55, 0.17)); pot.castShadow = true; porch.add(pot);
    const lm = mt('#4f8a55'); for (const [a, b, c, r] of [[0, 0, 0.55, 0.24], [0.14, 0.06, 0.74, 0.18], [-0.14, -0.05, 0.78, 0.19], [0.02, -0.1, 0.95, 0.16]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), lm); l.position.copy(B2T(X - 1.45 + a, 6.55 + b, c)); l.castShadow = true; porch.add(l); }
    porch.userData.front.visible = false; porch.visible = !!api.doorTask; scene.add(porch);
  }
  const setDoor = t => { doorOpen = t; if (leaf) leaf.rotation.y = -1.75 * t; };
  const outside = on => { if (on) showHabit(null); house.visible = gran.visible = robot.visible = !on; if (porch) porch.userData.front.visible = on; frontWall.visible = !on; }; // 只看門外（門鈴鏡頭、拍照）
  const PERSON_BG = new THREE.Color('#8f8a82');
  function shootPersonOnly(door) { // 機甲先找到人、把人框出來，只看阿嬤的姿勢（背景不會干擾）
    const keep = [house.visible, robot.visible, scene.background], vis = [], g0 = gran.visible, p0 = porch && porch.visible, v0 = visitorOn && visitorOn.root.visible;
    if (door) gran.visible = false; else if (visitorOn) visitorOn.root.visible = false; if (porch) porch.visible = false;
    for (const k in items) { vis.push(items[k].node.visible); items[k].node.visible = false; }
    house.visible = false; robot.visible = false; scene.background = PERSON_BG;
    const out = shooter(scene, povCam);
    [house.visible, robot.visible, scene.background] = keep; let i = 0; for (const k in items) items[k].node.visible = vis[i++];
    gran.visible = g0; if (porch) porch.visible = p0; if (visitorOn) visitorOn.root.visible = v0;
    return out;
  }
  // ---------- 題目 5：真貓、玩偶、圖片 ----------
  // kit：這一題要擺的東西（題目 5 貓、6 垃圾、7 爐子、8 聲音來源、9 眼鏡），第一次用到才載入
  const kits = {}, kitLoad = {}; let kit = null;
  async function useKit(id) {
    if (!kitLoad[id]) kitLoad[id] = (id === 't5' ? import('./cats.js').then(m => m.createCats({ scene, load, B2T, renderer })).then(c => Object.assign(c, { id, items: T5_ITEMS, places: T5_PLACE })) : import('./kits.js').then(m => m.createKit(id, { scene, B2T, env: envTex }))).then(k => { kits[id] = k; }).catch(e => { delete kitLoad[id]; throw e; });
    await kitLoad[id]; if (kit && kit !== kits[id]) kit.place(null); kit = kits[id]; api.kitId = id; return kit;
  }
  function shootThing(ps, az) { // 機甲先把貓框出來，只看貓的部分；az 是相對於那樣東西正面的方位
    const b = kit.bounds(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; aim(povCam, c, az, ps.el, ps.k * r, r * 0.86);
    const g0 = gran.visible, hb = Object.values(habit).map(o => o.visible), v0 = visitorOn && visitorOn.root.visible, p0 = porch && porch.visible, keep = [house.visible, robot.visible, scene.background], it = Object.values(items).map(i => i.node.visible);
    gran.visible = house.visible = robot.visible = false; Object.values(habit).forEach(o => { o.visible = false; }); Object.values(items).forEach(i => { i.node.visible = false; }); if (visitorOn) visitorOn.root.visible = false; if (porch) porch.visible = false; scene.background = PERSON_BG; kit.solo(true);
    const out = shooter(scene, povCam);
    kit.solo(false); [house.visible, robot.visible, scene.background] = keep; gran.visible = g0; Object.values(habit).forEach((o, i) => { o.visible = hb[i]; }); Object.values(items).forEach((o, i) => { o.node.visible = it[i]; }); if (visitorOn) visitorOn.root.visible = v0; if (porch) porch.visible = p0;
    return out;
  }
  function aimVisitor(ps, az) {
    const b = visitorBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; aim(povCam, c, az, ps.el, ps.k * r, r * 0.9);
  }
  function aimPerson(ps, spotName) {
    const b = granBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    const spot = A[spotName] ? A[spotName].p : camera.position, az = Math.atan2(spot.x - c.x, spot.z - c.z) + (ps.daz || 0);
    aim(povCam, c, az, ps.el, ps.k * r, r * 0.9);
  }
  // ---------- 拍照模式（題目 2）：在阿嬤家裡繞著阿嬤拖曳換角度 ----------
  let orbit = null, photoShot = null;
  function photoMode(shot) {
    if (!shot) { if (photoShot && photoShot.look) { outside(false); visitor(null); } if (photoShot && photoShot.thing) kit.place(null); if (orbit) { orbit.dispose(); orbit = null; } photoShot = null; robot.visible = true; camera.near = 0.1; setLight('day'); fitCamera(); return; }
    photoShot = shot; placeItem(null); setLight(shot.light || 'day');
    if (shot.look) { visitor(shot.look); outside(true); } else if (shot.thing) { robot.visible = false; grandma('Sit', 'Seat_Sofa'); kit.place(shot.thing); } else { robot.visible = false; grandma(shot.pose, shot.at, shot.who); }
    const b = shot.look ? visitorBox() : shot.thing ? kit.bounds() : granBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    if (!orbit) { orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.enablePan = false; orbit.rotateSpeed = 0.7; }
    orbit.target.copy(c); orbit.minDistance = r * 1.2; orbit.maxDistance = r * 4.2;
    orbit.minPolarAngle = 0.15; orbit.maxPolarAngle = 1.45; orbit.minAzimuthAngle = -1.25; orbit.maxAzimuthAngle = 1.25; // 只能從房間開放的那一面拍，不會穿進牆裡
    const d = r * 2.4; camera.fov = 45; camera.near = shot.thing ? 0.03 : 0.1; camera.position.set(c.x + d * Math.sin(0.3) * Math.cos(0.5), c.y + d * Math.sin(0.5), c.z + d * Math.cos(0.3) * Math.cos(0.5));
    camera.updateProjectionMatrix(); orbit.update(); photoShot.c = c; photoShot.r = r;
  }
  function photoPose() { // 目前的相機位置 → 拍攝參數（方位角、仰角、距離倍數）
    const c = photoShot.c, v = camera.position.clone().sub(c), d = v.length();
    return { ...(photoShot.look || photoShot.p || photoShot.thing ? { p: photoShot.look || photoShot.p || photoShot.thing.p } : { s: photoShot.id, ...(photoShot.who ? { w: photoShot.who } : {}) }), ...(photoShot.thing && photoShot.thing.lie ? { lie: 1 } : {}), ...(photoShot.thing && photoShot.thing.v ? { v: photoShot.thing.v } : {}), az: +Math.atan2(v.x, v.z).toFixed(4), el: +Math.asin(v.y / d).toFixed(4), k: +(d / photoShot.r).toFixed(3), light: photoShot.light || 'day' };
  }
  // 時段燈光：白天、傍晚（暖色、斜射）、昏暗
  const LIGHT = { day: ['#fff6e6', 1.3, '#fff1dc', 2.2, [-3, 9, 7]], warm: ['#ffe2bd', 0.75, '#ffbf7a', 1.6, [-8, 3.5, 5]], dim: ['#c9d3e6', 0.38, '#ffd9a8', 0.55, [-3, 9, 7]] };
// 給人看的畫面另外打燈：傍晚和昏暗時檯燈會亮、窗外天色會變
  const SHOW = { day: ['#fff8ec', 1.35, '#fff1dc', 2.2, 0.15, '#cfe9f5'], warm: ['#ffdcb8', 0.95, '#ffb468', 1.7, 1.0, '#ffb877'], dim: ['#a9b9dc', 0.75, '#c3cff0', 0.45, 2.1, '#2b3856'] };
  const lamps = [[-3.1, 2.95, 1.5, 2.2], [6.4, 2.9, 1.25, 0.9], [1.8, 1.6, 2.2, 3.6], [-5.4, 1.8, 2.2, 2.4], [-5.4, 4.9, 2.3, 2.6]].map(([x, y, h, w]) => { const L = new THREE.PointLight('#ffcf94', 0, 6, 1.6); L.position.copy(B2T(x, y, h)); L.userData.w = w; scene.add(L); return L; });
  const shadeM = [], skyM = []; house.traverse(o => { if (o.isMesh) { if (o.material.name === 'Lamp_Shade') shadeM.push(o.material); if (o.material.name === 'Window_Sky') skyM.push(o.material); } });
  const shadeE = shadeM.map(m => m.emissiveIntensity), sky0 = skyM.map(m => [m.color.clone(), m.emissive.clone()]);
  let lightNow = 'day';
  function beauty(on) {
    const L = LIGHT[lightNow] || LIGHT.day, B = SHOW[lightNow] || SHOW.day, U = on ? B : L;
    hemi.color.set(U[0]); hemi.intensity = U[1]; sun.color.set(U[2]); sun.intensity = U[3]; sun.position.set(...L[4]);
    showMood(on); elder.skin.forEach(m => m.color.setScalar(on ? 1.55 : 1)); // 給人看的時候臉亮一點
    frontWall.visible = on && house.visible;
    lamps.forEach(l => { l.intensity = on ? l.userData.w * B[4] : 0; });
    if (on) lamps[4].intensity = porch && porch.visible ? 5 + 2.5 * B[4] : 0; // 走廊的燈
    shadeM.forEach((m, i) => { m.emissiveIntensity = on ? shadeE[i] * (0.6 + B[4]) : shadeE[i]; });
    skyM.forEach((m, i) => { if (on) { m.color.set(B[5]); m.emissive.set(B[5]).multiplyScalar(0.75); } else { m.color.copy(sky0[i][0]); m.emissive.copy(sky0[i][1]); } });
  }
  function setLight(k = 'day') { lightNow = LIGHT[k] ? k : 'day'; beauty(true); }

  // 房間開放的那一面補上牆：單面材質，只有從屋裡往外拍才看得到，辨識照片裡不會出現
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 2.5), new THREE.MeshStandardMaterial({ color: '#e9dcc6', roughness: 0.95 }));
  frontWall.position.set(0, 1.25, 0.0); frontWall.rotation.y = Math.PI; scene.add(frontWall);

  // ---------- 對話泡泡：跟著機甲或阿嬤的頭 ----------
  const bubs = {}; const bubV = new THREE.Vector3();
  function say(who, html) {
    if (!bubs[who]) { const d = document.createElement('div'); d.className = 'bub ' + who; d.hidden = true; container.append(d); bubs[who] = d; }
    bubs[who].innerHTML = html || ''; bubs[who].hidden = !html;
  }
  function placeBubs() {
    const W = container.clientWidth, H = container.clientHeight;
    for (const who in bubs) { const d = bubs[who]; if (d.hidden) continue; d.style.visibility = povShow || orbit ? 'hidden' : 'visible';
      if (who === 'gran') gHead.getWorldPosition(bubV), bubV.y += 0.2; else if (who === 'thing') { if (!kit || !kit.now.it) continue; const tb = kit.bounds(); tb.getCenter(bubV); bubV.y = tb.max.y + 0.05; } else if (who === 'visitor') { if (!visitorOn) continue; bubV.copy(visitorOn.root.position); bubV.y = visitorBox().max.y + 0.1; } else parts.head.getWorldPosition(bubV), bubV.y += 0.46;
      bubV.project(camera); const w = d.offsetWidth / 2, x = Math.max(w + 8, Math.min(W - w - 8, (bubV.x + 1) / 2 * W)), y = Math.max(d.offsetHeight + 8, Math.min(H - 16, (1 - bubV.y) / 2 * H));
      d.style.transform = `translate(${x - w}px,${y - d.offsetHeight}px)`; }
  }

  // ---------- 播放迴圈 ----------
  const clock = new THREE.Clock(); let running = true, lastFace = 0;
  function frame() {
    if (!running) return;
    // 看不到畫面時（在編程式、或畫面被收起來）不重畫，把電腦留給積木；動作計時照常，回來就接著播
    if (!renderer.domElement.offsetParent) { setTimeout(() => requestAnimationFrame(frame), 250); clock.getDelta(); return; }
    const real = Math.min(0.4, clock.getDelta()), dt = Math.min(0.05, real); faceT += dt;
    blinkT = faceT % 4.3 > 4.16 ? 1 : 0; showMood(true); headRestore(); mixer.update(dt); if (visitorOn && !(photoShot && photoShot.look)) visitorOn.mix.update(dt); if (kit) kit.update(dt); gran.updateMatrixWorld(true); if (!orbit) headApply(); if (orbit) orbit.update(); else placeCamera(real);
    if (carry) { parts.tray.getWorldPosition(bubV); setOnSurface(carry.node, bubV.x, bubV.y + 0.012, bubV.z, R.yaw, 0); carry.node.visible = true; }
    if (faceName === 'idle') { const b = faceT % 3.7 > 3.55; if (b !== !!blink) { blink = b; drawFace(faceCanvas.getContext('2d'), 'idle', faceT, b); faceTex.needsUpdate = true; } if (!cine) parts.head.rotation.y = Math.sin(faceT * 0.7) * 0.12; }
    if (faceName === 'look' && faceT - lastFace > 0.05) { lastFace = faceT; drawFace(faceCanvas.getContext('2d'), faceName, faceT); faceTex.needsUpdate = true; }
    renderer.render(scene, povShow ? povCam : camera); placeBubs(); requestAnimationFrame(frame);
  }
  let ro = new ResizeObserver(() => { if (!orbit) fitCamera(); else { const w = container.clientWidth || 640, h = container.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } });
  fitCamera(); ro.observe(container);

  // ---------- 題目 3 的演出：門鈴響 → 開到玄關 → 門鈴鏡頭看是誰 → 開門／請阿嬤來看／不開門 ----------
  const DOOR_CAM = shotOf3([-5.15, -0.35, 1.6], [-5.42, 3.6, 0.98], 36), DOOR_SPOT = { p: V(-4.72, 2.15, 0), face: Math.PI + 0.42 }, DOOR_GRAN = { p: V(-6.05, 1.85, 0), face: Math.PI - 0.3 };
  async function playDoor(ev, fast, onSee, onAct) {
    restArms(); cine = null; setDoor(0); grandma('Sit', 'Seat_Sofa'); visitor(ev.visitor.look); setLight(ev.person.light);
    await driveTo(DOOR_SPOT, fast); setFace('look');
    if (!fast) { aimVisitor(ev.person, ev.person.daz); const e = renderer.domElement; povCam.aspect = (e.clientWidth || 2) / (e.clientHeight || 1); povCam.fov *= 1.22; povCam.updateProjectionMatrix(); outside(true); povShow = true; }
    onSee && onSee();
    const cls = LOOKS[ev.visitor.look].cls, open = ev.act === 'open' || (ev.act === 'ask' && cls !== 'stranger');
    if (!fast) { await sleep(1700); povShow = false; povCam.aspect = 1; povCam.updateProjectionMatrix(); outside(false); }
    if (ev.act === 'ask') { A.Door_Gran = DOOR_GRAN; grandma('Idle', 'Door_Gran'); }
    if (!fast) {
      cine = DOOR_CAM; camInit = false; await sleep(450);
      if (ev.act === 'refuse') { setFace('ask'); await Promise.all([pose(parts.armR, -2.4, 400), pose(parts.foreR, -1.4, 400)]); await sleep(350); }
      if (ev.act === 'ask') { await turnTo(yawTo(headPos())); await tilt(parts.head, 0.2); await sleep(300); await turnTo(DOOR_SPOT.face); }
      if (open && visitorOn && LOOKS[visitorOn.look].pose === 'wave') visitorOn.mix.setTime(visitorOn.clips.wave.duration - 1); // 門一開才舉手揮
      if (open) await tween(650, t => setDoor(ease(t)));
    }
    onAct && onAct(); setFace(OUT_FACE[ev.out] || 'idle'); if (ev.act === 'ask') mood(cls === 'stranger' ? 'worry' : 'smile', fast ? 0 : 350); if (fast) return;
    await sleep(500); await turnTo(0.2, 260);
    if (ev.out === 'right') { await tween(520, t => { parts.armL.rotation.x = -2.2 * Math.sin(t * Math.PI); }); }
    else if (ev.out === 'harm' || ev.out === 'miss') { await tween(500, t => { parts.head.rotation.y = Math.sin(t * Math.PI * 4) * 0.25; }); parts.head.rotation.y = 0; }
    await sleep(1000);
  }

  // ---------- 題目 5 的演出：開到貓的旁邊 → 用相機和溫度計看 → 倒飼料／收進玩具箱／問阿嬤 ----------
  const GRAN5 = { living: [-2.75, 0.95, 0.9], kitchen: [0.85, 0.75, 0.8], bedroom: [4.35, 1.0, 0.8], entrance: [-6.4, 1.05, 0.7] }; // 被請來看的時候站哪裡
  const ev5Low = { wall_entrance: 1 };
  const FINDCAM = { 1: [-0.15, 0.2, 1.25], 2: [-1.9, 0.9, 1.35], 3: [2.5, -0.1, 1.5], 4: [1.9, 0.95, 1.65], 5: [5.75, 1.0, 1.4], 6: [-5.0, 0.6, 1.6], stove: [1.55, 1.0, 1.62] };
  const WALLCAM = { wall_entrance: [-4.05, 0.25, 1.45], wall_fridge: [2.5, 0.85, 1.85], wall_bedroom: [5.75, 0.75, 1.7], sofa: [-1.75, 0.75, 1.35], bed: [5.75, 0.05, 1.6], tb_living: [-1.85, 0.05, 1.2], tb_kitchen: [2.2, -0.15, 1.5], tb_bedroom: [5.75, 1.2, 1.35] };
  function thingCam(place, who) { // 東西、機甲（和阿嬤）都入鏡
    const c = kit.bounds().getCenter(new THREE.Vector3()), P = kit.places[place]; let m = c.clone().lerp(R.pos, 0.45), w = Math.hypot(c.x - R.pos.x, c.z - R.pos.z) * 0.9 + 0.95;
    if (who) { m.lerp(gran.position, 0.35); w += 1.0; }
    const W5 = WALLCAM[place] || FINDCAM[place]; if (W5) { const q = W5; const back = who ? 0.75 : 0; if (who && place === 'stove') return { p: V(2.46, 0.2, 1.62), l: V(2.44, 2.8, 0.98), fov: 42 }; return { p: V(q[0], q[1] - back, q[2]), l: new THREE.Vector3(m.x, P.at[2] > 0.8 && ev5Low[place] ? 0.62 : c.y * 0.65 + 0.24, m.z), fov: who ? 50 : 40 }; }
    return { p: inRoom(new THREE.Vector3(m.x + (c.x < R.pos.x ? -0.25 : 0.25), 1.15, m.z + w), P.room), l: new THREE.Vector3(m.x, 0.5, m.z), fov: 42 };
  }
  async function playThing(ev, fast, onSee, onAct) {
    const P = kit.places[ev.thing.place], I = kit.items[ev.thing.p], cls = I.cls, BIN = kit.bins && kit.bins[ev.act];
    restArms(); cine = null; placeItem(null); grandma('Sit', 'Seat_Sofa'); kit.place(ev.thing); setLight(ev.person.light);
    const c0 = kit.bounds().getCenter(new THREE.Vector3()), bot = V(P.bot[0], P.bot[1], 0), node = kit.now.node;
    if (P.via && !fast) await driveTo({ p: V(...P.via, 0), face: Math.PI }, fast);
    await driveTo({ p: bot, face: Math.atan2(c0.x - bot.x, c0.z - bot.z) }, fast); setFace('look');
    if (fast) { onSee && onSee(); await sleep(60); onAct && onAct(); setFace(OUT_FACE[ev.out] || 'idle'); return; }
    cine = thingCam(ev.thing.place); await tween(500, t => { parts.head.rotation.x = 0.3 * ease(t); });
    if (api.pov) { const b = kit.bounds(), r = b.getSize(new THREE.Vector3()).length() / 2; aim(povCam, c0, ev.person.daz, ev.person.el, ev.person.k * r, r * 0.86); const e = renderer.domElement; povCam.aspect = (e.clientWidth || 2) / (e.clientHeight || 1); povCam.updateProjectionMatrix(); povShow = true; onSee && onSee(); await sleep(1700); povShow = false; povCam.aspect = 1; povCam.updateProjectionMatrix(); }
    else { onSee && onSee(); await sleep(1500); }
    parts.head.rotation.x = 0; const floor = c0.y < 0.35 && ev.thing.place.startsWith('fl_');
    if (ev.act === 'feed') { // 碗放在貓的前面；真貓會低頭吃
      const eatYaw = floor ? node.rotation.y : -Math.PI / 2, eatAt = node.position.clone(), to = cls === 'cat' || floor ? eatAt.clone().add(new THREE.Vector3(Math.sin(eatYaw), 0, Math.cos(eatYaw)).multiplyScalar(cls === 'cat' ? 0.232 : 0.3)) : V(...P.bowl);
      if (floor) to.y = P.at[2] + 0.001;
      parts.tray.visible = true; kit.bowl.visible = true; const at = new THREE.Vector3(), up = () => { parts.tray.getWorldPosition(at); kit.bowl.position.copy(at); kit.bowl.position.y += 0.012; };
      await Promise.all([pose(parts.armR, -1.25, 450), pose(parts.foreR, -0.35, 450), tween(450, t => { parts.armR.rotation.y = 0.35 * ease(t); up(); })]);
      const a = kit.bowl.position.clone(); await tween(650, t => { kit.bowl.position.lerpVectors(a, to, ease(t)); kit.bowl.position.y += Math.sin(Math.PI * t) * 0.06; }); parts.tray.visible = false;
      if (cls === 'cat') { kit.cat.set('eat'); node.rotation.y = eatYaw; }
      await Promise.all([pose(parts.armR, 0, 350), pose(parts.foreR, 0, 350), tween(350, t => { parts.armR.rotation.y = 0.35 * (1 - t); })]);
    } else if (ev.act === 'tidy') { // 玩具箱放在機甲旁邊
      const s = ev.thing.place.startsWith('wall') || ev.thing.place === 'sofa' ? -1 : 1, bx = kit.bin; bx.position.set(0, 0, 0); const d = new THREE.Vector3(c0.x - R.pos.x, 0, c0.z - R.pos.z).normalize(); bx.position.copy(R.pos).addScaledVector(new THREE.Vector3(d.z * 0.9 * s, 0, 0.62), 1); bx.position.x = Math.max(roomX[P.room] - 1.45, Math.min(roomX[P.room] + 1.45, bx.position.x)); bx.position.y = 0.013; bx.rotation.y = 0; bx.visible = true;
      await Promise.all([pose(parts.armR, -1.1, 400), pose(parts.armL, -1.1, 400)]);
      if (cls === 'cat') { kit.cat.set('mad'); const y = node.position.y; await tween(420, t => { node.position.y = y + Math.sin(Math.PI * t) * 0.16; }); node.position.y = y; }
      else if (cls === 'toy') { const a = node.position.clone(), b = bx.position.clone(); b.y += 0.12; await tween(900, t => { const e = ease(t); node.position.lerpVectors(a, b, e); node.position.y += Math.sin(Math.PI * e) * 0.45; node.scale.setScalar(1 - 0.12 * e); }); }
      else { const z = node.rotation.z; await tween(700, t => { node.rotation.z = z + Math.sin(t * Math.PI * 5) * 0.05 * (1 - t); }); node.rotation.z = z; }
      await Promise.all([pose(parts.armR, 0, 300), pose(parts.armL, 0, 300)]);
    } else if (BIN) { // 題目 6：垃圾桶放在機甲旁邊，把東西丟進去
      BIN.position.set(Math.max(roomX[P.room] - 1.45, Math.min(roomX[P.room] + 1.45, R.pos.x + (c0.x < R.pos.x ? 0.42 : -0.42))), 0.013, R.pos.z + 0.42); BIN.rotation.y = 0.12; BIN.visible = true;
      { const m = new THREE.Vector3().add(R.pos).add(BIN.position).add(new THREE.Vector3(c0.x, 0, c0.z)).multiplyScalar(1 / 3), w = Math.max(Math.abs(c0.x - BIN.position.x), 0.6); cine = { p: inRoom(new THREE.Vector3(m.x + 0.2, 1.55, Math.max(R.pos.z, BIN.position.z) + 1.25 + w * 0.7), P.room), l: new THREE.Vector3(m.x, 0.62, m.z), fov: 44 }; } await sleep(350);
      await Promise.all([pose(parts.armR, -1.1, 400), pose(parts.armL, -1.1, 400)]);
      const a = node.position.clone(), b = BIN.position.clone(), y0 = node.rotation.y; b.y += 0.20; await tween(950, t => { const e = ease(t); node.position.lerpVectors(a, b, e); node.position.y += Math.sin(Math.PI * e) * 0.5; node.rotation.y = y0 + e * 2.4; }); const s0 = node.scale.x; await tween(260, t => { node.position.y = b.y - 0.16 * t; node.scale.setScalar(s0 * (1 - 0.35 * t)); }); node.visible = false;
      await Promise.all([pose(parts.armR, 0, 300), pose(parts.armL, 0, 300)]);
    } else if (ev.act === 'stove') { // 題目 7：伸手把爐火關掉，煙慢慢散掉
      await Promise.all([pose(parts.armR, -1.35, 450), pose(parts.foreR, -0.25, 450)]); await sleep(250); kit.off(); await sleep(250);
      await Promise.all([pose(parts.armR, 0, 400), pose(parts.foreR, 0, 400), tween(1100, t => kit.fade(1 - t))]);
    } else if (ev.act === 'ask') {
      const g = P.gran || GRAN5[P.room]; A.Cat_Gran = { p: V(g[0], g[1], 0), face: Math.atan2(c0.x - g[0], c0.z + g[1]) }; if (A.Cat_Gran.p.distanceTo(new THREE.Vector3(c0.x, 0, c0.z)) < 0.55) A.Cat_Gran.p.x += c0.x > g[0] ? -0.35 : 0.35; grandma('Idle', 'Cat_Gran');
      camInit = false; cine = thingCam(ev.thing.place, 1); setFace('ask'); await turnTo(yawTo(headPos())); await Promise.all([tilt(parts.head, 0.22), pose(parts.armL, -0.9), pose(parts.foreL, -0.9)]); await sleep(300);
    } else await sleep(350);
    if (kit.id === 't7' && cls === 'burn' && ev.act === 'patrol') kit.worse();
    onAct && onAct(); setFace(OUT_FACE[ev.out] || 'idle'); if (ev.act === 'ask') mood(cls === 'burn' ? 'worry' : 'smile');
    await sleep(ev.act === 'feed' ? 900 : 400); if (ev.act !== 'ask') await turnTo(0.2, 260);
    if (ev.out === 'right') await tween(520, t => { parts.armL.rotation.x = -2.2 * Math.sin(t * Math.PI); }); else if (ev.out === 'harm' || ev.out === 'miss') { await tween(500, t => { parts.head.rotation.y = Math.sin(t * Math.PI * 4) * 0.25; }); parts.head.rotation.y = 0; }
    await sleep(1100);
  }

  // ---------- 把東西放上托盤，開到沙發旁邊拿給阿嬤（題目 8 電話、題目 9 眼鏡） ----------
  const lift = () => { parts.tray.visible = true; return Promise.all([pose(parts.armR, -1.25, 450), pose(parts.foreR, -0.35, 450), tween(450, t => { parts.armR.rotation.y = 0.35 * ease(t); })]); };
  async function bringGran(node) {
    await lift(); carry = node ? { node } : null; if (node) node.visible = true; cine = null; camInit = false;
    const far = roomOfX(R.pos.x) !== roomOfX(SERVE.living.at.p.x); if (!far) cine = SERVE.living.cam;
    await driveTo(SERVE.living.at, false); cine = SERVE.living.cam; await headTo(granTurn(), 0.12);
  }
  // ---------- 題目 8 的演出：機甲在客廳聽到聲音 → 關火／拿電話給阿嬤／請阿嬤聽聽看 ----------
  const HEAR = { p: V(-1.0, 1.1, 0), face: 0.1 }, KETTLE = { p: V(1.72, 2.38, 0), face: Math.PI };
  const waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 8, 64), new THREE.MeshBasicMaterial({ color: '#7ff3e6', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return m; });
  async function hear(ms) { const h = new THREE.Vector3(); waves.forEach(w => { w.visible = true; }); await tween(ms, t => { parts.head.getWorldPosition(h); waves.forEach((w, i) => { const u = (t * ms / 1100 + i / 3) % 1; w.position.copy(h); w.position.y += 0.1; w.quaternion.copy(camera.quaternion); w.scale.setScalar(0.24 + 0.42 * u); w.material.opacity = 0.75 * (1 - u) * Math.min(1, u * 6) * Math.min(1, (1 - t) * 6); }); parts.head.rotation.z = 0.12 * Math.sin(t * Math.PI); }); waves.forEach(w => { w.visible = false; }); parts.head.rotation.z = 0; }
  async function playSound(ev, fast, onSee, onAct) {
    restArms(); cine = null; placeItem(null); grandma('Sit', 'Seat_Sofa'); kit.place(ev.sound); setLight(ev.light);
    await driveTo(HEAR, fast); setFace('look');
    if (fast) { onSee && onSee(); await sleep(60); onAct && onAct(); setFace(OUT_FACE[ev.out] || 'idle'); return; }
    cine = shotOf3([-1.9, -0.75, 1.35], [-1.55, 1.7, 0.78], 42); onSee && onSee(); await hear(2100);
    const E = { ...ev, act: ev.act === 'phone' ? 'remind' : ev.act, grandma: { pose: 'Sit' } };
    if (ev.act === 'stove') { cine = null; await driveTo(KETTLE, false); cine = shotOf3([0.55, 0.75, 1.62], [1.62, 2.95, 0.92], 40); await Promise.all([pose(parts.armR, -1.35, 450), pose(parts.foreR, -0.25, 450)]); await sleep(300); await Promise.all([pose(parts.armR, 0, 400), pose(parts.foreR, 0, 400), tween(900, t => kit.fade(1 - t))]); }
    else if (ev.act === 'phone') await bringGran(kit.phone);
    else if (ev.act === 'ask') await doAct(E, false, 'living'); else await sleep(300);
    onAct && onAct(); if (ev.act === 'stove') { setFace(OUT_FACE[ev.out] || 'idle'); await sleep(1300); } else await showOutcome(E, false, 'living'); await sleep(700);
  }
  // ---------- 題目 9 的演出：照程式的順序一個地方一個地方找，找到就拿給阿嬤 ----------
  async function playFind(ev, fast, onLook, onAct) { hurry = 2.3; try { await find9(ev, fast, onLook, onAct); } finally { hurry = 1; carry = null; kit.all && kit.all(null); } }
  async function find9(ev, fast, onLook, onAct) {
    restArms(); cine = null; placeItem(null); grandma('Sit', 'Seat_Sofa'); const all = kit.all(ev.spots); setLight(ev.spots[1].person.light);
    if (!fast) { await driveTo(HEAR, false); setFace('look'); cine = shotOf3([-1.9, -0.75, 1.35], [-1.55, 1.7, 0.78], 42); await sleep(1100); cine = null; }
    let last = 0;
    for (const [i, L] of (ev.trail || []).entries()) {
      const it = ev.spots[L.at], P = kit.places[L.at]; kit.place(it); if (kit.now.node) kit.now.node.visible = false; last = L.at;
      const c0 = kit.bounds().getCenter(new THREE.Vector3()), bot = V(P.bot[0], P.bot[1], 0); await driveTo({ p: bot, face: Math.atan2(c0.x - bot.x, c0.z - bot.z) }, fast); setFace('look');
      if (fast) { onLook && onLook(i); continue; }
      cine = thingCam(L.at); await tween(350, t => { parts.head.rotation.x = 0.3 * ease(t); });
      if (api.pov) { const b = kit.bounds(), r = b.getSize(new THREE.Vector3()).length() / 2; aim(povCam, c0, it.person.daz, it.person.el, it.person.k * r, r * 1.6); const e = renderer.domElement; povCam.aspect = (e.clientWidth || 2) / (e.clientHeight || 1); povCam.updateProjectionMatrix(); povShow = true; onLook && onLook(i); await sleep(1200); povShow = false; povCam.aspect = 1; povCam.updateProjectionMatrix(); }
      else { onLook && onLook(i); await sleep(1050); }
      parts.head.rotation.x = 0; if (i < ev.trail.length - 1) cine = null;
    }
    if (fast) { await sleep(60); onAct && onAct(); setFace(OUT_FACE[ev.out] || 'idle'); return; }
    if (ev.act === 'give') { await bringGran(all[last] || null); onAct && onAct(); await showOutcome({ ...ev, act: 'remind', grandma: { pose: 'Sit' } }, false, 'living'); }
    else { cine = null; onAct && onAct(); setFace(OUT_FACE[ev.out] || 'idle'); await turnTo(0.2, 260); await tween(500, t => { parts.head.rotation.y = Math.sin(t * Math.PI * 4) * 0.25; }); parts.head.rotation.y = 0; }
    await sleep(800); carry = null; kit.all(null);
  }

  const api = {
    doorTask: false, loadGrandpa, mood, setElder, loadPeople, visitor, setDoor,
    /** 題目 3：這一題才看得到門外的走廊 */
    setDoorTask(on) { api.doorTask = on; if (porch) porch.visible = on; if (!on) { visitor(null); setDoor(0); } beauty(true); },
    /** 門鈴鏡頭看到的人（練習場、檢定） */
    lookVisitor(ev) { if (kit) kit.place(null); visitor(ev.visitor.look); setLight(ev.person.light); aimVisitor(ev.person, ev.person.daz); return shootPersonOnly(true); },
    useKit, kitId: null, photoShot: () => photoShot, get kit() { return kit; },
    /** 題目 5：機甲看到的貓（練習場、檢定） */
    lookThing(ev) { placeItem(null); kit.place(ev.thing); setLight(ev.person.light); return shootThing(ev.person, ev.person.daz); },
    /** 用拍攝參數重拍（ps.p 是哪一樣東西） */
    shootThing(ps) { const keep = photoShot && photoShot.thing, l0 = lightNow; kit.place({ p: ps.p, place: kit.items[ps.p].home, yaw: 0, lie: ps.lie, v: ps.v }); setLight(ps.light || 'day'); const out = shootThing(ps, ps.az); kit.place(keep || null); setLight(l0); return { ...out, pose: ps }; },
    keepView() { if (photoShot && photoShot.look) outside(true); },
    /** 用拍攝參數重拍（ps.p 是打扮） */
    shootLook(ps) {
      const keep = photoShot && photoShot.look, l0 = lightNow; visitor(ps.p); setLight(ps.light || 'day'); aimVisitor(ps, ps.az); const out = shootPersonOnly(true);
      visitor(keep || null); setLight(l0); return { ...out, pose: ps };
    },
    scene, camera, renderer, anchors: A, info,
    setLook, setFace, say, grandma, items, pov: false,
    /** 機甲在這個狀況會看到的畫面（拍照前先把物品、阿嬤擺好，機甲自己不入鏡） */
    look(ev) {
      if (ev.grandma) grandma(ev.grandma.pose, ev.grandma.at, ev.grandma.who);
      if (!placeItem(ev.item)) return null;
      headRestore(); mixer.update(0.001); aimPov(ev.item);
      const vis = robot.visible; robot.visible = false; const out = shooter(scene, povCam); robot.visible = vis;
      return out;
    },
    clearItems() { placeItem(null); setLight('day'); },
    /** 機甲看人（題目 2）：ev.person = { el, k, daz, light } */
    lookPerson(ev) {
      if (kit) kit.place(null); placeItem(null); grandma(ev.grandma.pose, ev.grandma.at, ev.grandma.who); setLight(ev.person.light); aimPerson(ev.person, ev.spot);
      return shootPersonOnly();
    },
    /** 測試和截圖用：指定鏡頭 */
    elderPos: () => [...gran.position.toArray(), gran.rotation.y],
    setCine(p, l, fov = 40) { cine = p ? { p: new THREE.Vector3(...p), l: new THREE.Vector3(...l), fov } : null; camInit = false; },
    /** 把 3D 畫面搬到另一個框裡（教機甲和出任務共用同一個舞台） */
    attach(el) { if (el === container) return; ro.unobserve(container); container = el; el.append(renderer.domElement); ro.observe(el); if (!orbit) fitCamera(); },
    photoMode, photoPose,
    /** 用拍攝參數重拍一張（拍照模式用；shot 是拍照場景） */
    shootPerson(ps, shot) {
      if (ps.w) shot = { ...shot, who: ps.w };
      const keepCam = camera.position.clone(); grandma(shot.pose, shot.at, shot.who); setLight(ps.light || shot.light || 'day'); placeItem(null);
      const b = granBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
      aim(povCam, c, ps.az, ps.el, ps.k * r, r * 0.9);
      const out = shootPersonOnly();
      if (photoShot) { grandma(photoShot.pose, photoShot.at, photoShot.who); setLight(photoShot.light || 'day'); camera.position.copy(keepCam); }
      return { ...out, pose: ps };
    },
    reset() { R.pos.copy(A.Robot_Home.p); R.yaw = 0.35; // 待命時面向鏡頭
      restArms(); cine = null; say('robot'); say('gran'); say('visitor'); say('thing'); if (kit) kit.place(null); visitor(null); setDoor(0); applyRobot(); setFace('idle'); grandma('Sit', 'Seat_Sofa'); cam.tx = cam.x = roomX.living; },
    /** 播一個狀況：開到那間房間，看、做動作、顯示結果。onSee/onAct 讓網頁更新文字 */
    async playEvent(ev, { fast = false, onSee, onAct, onLook } = {}) {
      if (ev.sound) return playSound(ev, fast, onSee, onAct);
      if (ev.spots) return playFind(ev, fast, onLook, onAct);
      if (ev.visitor) { if (kit) kit.place(null); placeItem(null); return playDoor(ev, fast, onSee, onAct); }
      visitor(null); setDoor(0); if (ev.thing) return playThing(ev, fast, onSee, onAct);
      if (kit) kit.place(null); visitor(null); setDoor(0);
      const room = roomOfSpot(ev.spot);
      restArms(); cine = null;
      if (ev.grandma) grandma(ev.grandma.pose, ev.grandma.at, ev.grandma.who);
      placeItem(ev.item); if (ev.person) setLight(ev.person.light);
      if (ev.person && STAND[room]) { const std = room === 'kitchen' && ev.grandma.pose === 'Sit' ? [2.35, 0.62] : room === 'living' && ev.grandma.pose === 'Side' ? [-0.5, 0.6] : STAND[room]; await driveTo({ p: V(...std, 0), face: 0 }, fast, 0.3); if (!fast) await turnTo(yawTo(granBox().getCenter(new THREE.Vector3()))); }
      else await driveTo(ev.spot, fast);
      setFace('look'); if (!fast) { cine = ev.person ? pairCam(room) : SEE_CAM[room] || null; await tween(500, t => { parts.head.rotation.x = 0.3 * ease(t); }); }
      onSee && onSee();
      if (!fast) {
        if (api.pov && (ev.item || ev.person)) { // 機甲視角：切到機甲的相機看一下（畫面比較寬，左右多看到一點，不會變形）
          if (ev.item) aimPov(ev.item); else aimPerson(ev.person, ev.spot); const el = renderer.domElement; povCam.aspect = (el.clientWidth || 2) / (el.clientHeight || 1); povCam.updateProjectionMatrix();
          povShow = true; await sleep(1500); povShow = false; povCam.aspect = 1; povCam.updateProjectionMatrix();
        }
        else await sleep(1100);
        parts.head.rotation.x = 0;
      }
      await doAct(ev, fast, room); onAct && onAct();
      await showOutcome(ev, fast, room); if (!fast) await sleep(800);
    },
    async home(fast) { restArms(); cine = null; say('robot'); say('gran'); say('visitor'); say('thing'); if (kit) kit.place(null); setFace('idle'); visitor(null); setDoor(0); await driveTo('Robot_Home', fast); if (fast) { R.yaw = 0.35; applyRobot(); } else await turnTo(0.35); },
    stop() { running = false; },
    start() { if (!running) { running = true; clock.getDelta(); frame(); } },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); },
  };
  api.reset(); frame();
  return api;
}
