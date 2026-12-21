// 阿嬤的家：3D 任務舞台（three.js）。載入房子、居家機甲、阿嬤，負責移動、表情和姿勢。
// 用法：const st = await createStage(容器)；st.reset()；await st.playEvent(ev, { fast })
// ev：{ room, act, out, label, conf, say, grandma: { pose, at } }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeShooter, aim, setOnSurface } from './capture.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const M = '/models/';
const loader = new GLTFLoader();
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
function drawFace(ctx, name, t = 0) {
  const f = FACES[name] || FACES.idle, W = ctx.canvas.width, H = ctx.canvas.height;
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
  let faceName = 'idle', faceT = 0;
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
  const gran = granG.scene; gran.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  scene.add(gran);
  const mixer = new THREE.AnimationMixer(gran), clips = Object.fromEntries(granG.animations.map(c => [c.name, c]));
  let granAction = null;
  function grandma(pose = 'Sit', at = 'Seat_Sofa', extra = {}) {
    const a = A[at] || A.Seat_Sofa; gran.visible = true;
    gran.position.copy(a.p); gran.rotation.set(0, a.face + (extra.turn || 0), 0);
    const clip = clips[pose] || clips.Idle; if (granAction && granAction.getClip() === clip) return;
    const next = mixer.clipAction(clip); next.reset().setLoop(THREE.LoopRepeat).play();
    if (granAction) granAction.stop(); granAction = next;
  }

  // ---------- 鏡頭：跟著機甲所在的房間 ----------
  const cam = { x: roomX.living, tx: roomX.living };
  function fitCamera() {
    const w = container.clientWidth || 640, h = container.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // 至少看得到整個房間寬度（約 4 m）
    const needW = 4.3, vf = 2 * Math.atan(needW / 2 / camera.aspect / 4.9) * 180 / Math.PI;
    camera.fov = Math.max(34, Math.min(62, vf)); camera.updateProjectionMatrix();
  }
  function placeCamera(dt) {
    cam.x = lerp(cam.x, cam.tx, 1 - Math.exp(-dt * 3));
    camera.position.set(cam.x, 2.55, 3.3); camera.lookAt(cam.x, 0.75, -1.7);
  }

  // ---------- 機甲移動 ----------
  const R = { pos: A.Robot_Home.p.clone(), yaw: A.Robot_Home.face, wheel: 0, bob: 0, busy: false };
  const applyRobot = () => { robot.position.copy(R.pos); robot.rotation.set(0, R.yaw, 0); parts.wheelL.rotation.x = R.wheel; parts.wheelR.rotation.x = R.wheel; };
  // 走道：房間前方 y=frontY；房間之間從門洞穿過
  function route(fromB, toB) {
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
    pts.push({ x: tx, y: toB.y });
    return pts;
  }
  const toB = v => ({ x: v.x, y: -v.z });
  async function driveTo(anchorName, fast) {
    const a = A[anchorName]; if (!a) return;
    const pts = route(toB(R.pos), toB(a.p)).map(p => B2T(p.x, p.y, 0));
    cam.tx = roomX[roomOfX(a.p.x)];
    if (fast) { R.pos.copy(a.p); R.yaw = a.face; applyRobot(); cam.x = cam.tx; return; }
    setFace('look');
    for (const p of pts) {
      const d = p.distanceTo(R.pos); if (d < 0.02) continue;
      const want = Math.atan2(p.x - R.pos.x, p.z - R.pos.z); // 機甲正面是 +Z
      await turnTo(want);
      const start = R.pos.clone(), dur = d / 1.5 * 1000; let t0 = performance.now();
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
  function restArms() { parts.armL.rotation.set(0, 0, 0); parts.armR.rotation.set(0, 0, 0); parts.foreL.rotation.set(0, 0, 0); parts.foreR.rotation.set(0, 0, 0); parts.head.rotation.set(0, 0, 0); parts.tray.visible = false; }

  // ---------- 動作 ----------
  const OUT_FACE = { right: 'happy', ask: 'ask', askOver: 'tired', fuss: 'confused', miss: 'sad', harm: 'oops' };
  async function doAct(act, fast) {
    if (fast) return;
    if (act === 'remind') { parts.tray.visible = true; await Promise.all([pose(parts.armR, -1.25, 450), pose(parts.foreR, -0.35, 450)]); await sleep(350); }
    else if (act === 'ask') { await Promise.all([tilt(parts.head, 0.22), pose(parts.armL, -0.9), pose(parts.foreL, -0.9)]); await sleep(400); }
    else if (act === 'call') { setFace('ask'); await Promise.all([pose(parts.armR, -2.4, 400), pose(parts.foreR, -1.4, 400)]); await sleep(600); } // 手放到耳邊打電話
    else { await tilt(parts.head, 0); await sleep(150); }
  }
  async function showOutcome(out, fast) {
    setFace(OUT_FACE[out] || 'idle');
    if (fast) return;
    await turnTo(0.35, 260); // 轉向鏡頭，讓大家看到表情
    if (out === 'right') { await tween(500, t => { robot.position.y = Math.sin(t * Math.PI * 2) * 0.05; }); robot.position.y = 0; }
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
  const povCam = new THREE.PerspectiveCamera(38, 1, 0.01, 30), shooter = makeShooter(renderer);
  function aimPov(it) {
    const I = items[it.p], c = new THREE.Box3().setFromObject(I.node).getCenter(new THREE.Vector3());
    const spot = A['Spot_' + it.room].p, az = Math.atan2(spot.x - c.x, spot.z - c.z) + (it.daz || 0);
    aim(povCam, c, az, it.el, it.k * I.radius, I.radius);
  }
  let povShow = false;
  // ---------- 看人：機甲相機對焦在阿嬤身上（用骨架的關節位置算出她佔多大） ----------
  function granBox() {
    mixer.update(0.0001); gran.updateMatrixWorld(true);
    const b = new THREE.Box3(), v = new THREE.Vector3();
    gran.traverse(o => { if (o.isBone) b.expandByPoint(o.getWorldPosition(v)); });
    return b.expandByScalar(0.12);
  }
  const PERSON_BG = new THREE.Color('#8f8a82');
  function shootPersonOnly() { // 機甲先找到人、把人框出來，只看阿嬤的姿勢（背景不會干擾）
    const keep = [house.visible, robot.visible, scene.background], vis = [];
    for (const k in items) { vis.push(items[k].node.visible); items[k].node.visible = false; }
    house.visible = false; robot.visible = false; scene.background = PERSON_BG;
    const out = shooter(scene, povCam);
    [house.visible, robot.visible, scene.background] = keep; let i = 0; for (const k in items) items[k].node.visible = vis[i++];
    return out;
  }
  function aimPerson(ps, spotName) {
    const b = granBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    const spot = A[spotName] ? A[spotName].p : camera.position, az = Math.atan2(spot.x - c.x, spot.z - c.z) + (ps.daz || 0);
    aim(povCam, c, az, ps.el, ps.k * r, r * 0.9);
  }
  // ---------- 拍照模式（題目 2）：在阿嬤家裡繞著阿嬤拖曳換角度 ----------
  let orbit = null, photoShot = null;
  function photoMode(shot) {
    if (!shot) { if (orbit) { orbit.dispose(); orbit = null; } photoShot = null; robot.visible = true; setLight('day'); fitCamera(); return; }
    photoShot = shot; robot.visible = false; placeItem(null); grandma(shot.pose, shot.at); setLight(shot.light || 'day');
    const b = granBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    if (!orbit) { orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.enablePan = false; orbit.rotateSpeed = 0.7; }
    orbit.target.copy(c); orbit.minDistance = r * 1.2; orbit.maxDistance = r * 4.2;
    orbit.minPolarAngle = 0.15; orbit.maxPolarAngle = 1.45; orbit.minAzimuthAngle = -1.25; orbit.maxAzimuthAngle = 1.25; // 只能從房間開放的那一面拍，不會穿進牆裡
    const d = r * 2.4; camera.fov = 45; camera.position.set(c.x + d * Math.sin(0.3) * Math.cos(0.5), c.y + d * Math.sin(0.5), c.z + d * Math.cos(0.3) * Math.cos(0.5));
    camera.updateProjectionMatrix(); orbit.update(); photoShot.c = c; photoShot.r = r;
  }
  function photoPose() { // 目前的相機位置 → 拍攝參數（方位角、仰角、距離倍數）
    const c = photoShot.c, v = camera.position.clone().sub(c), d = v.length();
    return { s: photoShot.id, az: +Math.atan2(v.x, v.z).toFixed(4), el: +Math.asin(v.y / d).toFixed(4), k: +(d / photoShot.r).toFixed(3), light: photoShot.light || 'day' };
  }
  // 時段燈光：白天、傍晚（暖色、斜射）、昏暗
  const LIGHT = { day: ['#fff6e6', 1.3, '#fff1dc', 2.2, [-3, 9, 7]], warm: ['#ffe2bd', 0.75, '#ffbf7a', 1.6, [-8, 3.5, 5]], dim: ['#c9d3e6', 0.38, '#ffd9a8', 0.55, [-3, 9, 7]] };
  function setLight(k = 'day') { const L = LIGHT[k] || LIGHT.day; hemi.color.set(L[0]); hemi.intensity = L[1]; sun.color.set(L[2]); sun.intensity = L[3]; sun.position.set(...L[4]); }

  // ---------- 播放迴圈 ----------
  const clock = new THREE.Clock(); let running = true, lastFace = 0;
  function frame() {
    if (!running) return;
    const dt = Math.min(0.05, clock.getDelta()); faceT += dt;
    mixer.update(dt); if (orbit) orbit.update(); else placeCamera(dt);
    if (faceName === 'look' && faceT - lastFace > 0.05) { lastFace = faceT; drawFace(faceCanvas.getContext('2d'), faceName, faceT); faceTex.needsUpdate = true; }
    renderer.render(scene, povShow ? povCam : camera); requestAnimationFrame(frame);
  }
  let ro = new ResizeObserver(() => { if (!orbit) fitCamera(); else { const w = container.clientWidth || 640, h = container.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } });
  fitCamera(); ro.observe(container);

  const api = {
    scene, camera, renderer, anchors: A, info,
    setLook, setFace, grandma, items, pov: false,
    /** 機甲在這個狀況會看到的畫面（拍照前先把物品、阿嬤擺好，機甲自己不入鏡） */
    look(ev) {
      if (ev.grandma) grandma(ev.grandma.pose, ev.grandma.at);
      if (!placeItem(ev.item)) return null;
      mixer.update(0.001); aimPov(ev.item);
      const vis = robot.visible; robot.visible = false; const out = shooter(scene, povCam); robot.visible = vis;
      return out;
    },
    clearItems() { placeItem(null); setLight('day'); },
    /** 機甲看人（題目 2）：ev.person = { el, k, daz, light } */
    lookPerson(ev) {
      placeItem(null); grandma(ev.grandma.pose, ev.grandma.at); setLight(ev.person.light); aimPerson(ev.person, ev.spot);
      return shootPersonOnly();
    },
    /** 把 3D 畫面搬到另一個框裡（教機甲和出任務共用同一個舞台） */
    attach(el) { if (el === container) return; ro.unobserve(container); container = el; el.append(renderer.domElement); ro.observe(el); if (!orbit) fitCamera(); },
    photoMode, photoPose,
    /** 用拍攝參數重拍一張（拍照模式用；shot 是拍照場景） */
    shootPerson(ps, shot) {
      const keepCam = camera.position.clone(); grandma(shot.pose, shot.at); setLight(ps.light || shot.light || 'day'); placeItem(null);
      const b = granBox(), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
      aim(povCam, c, ps.az, ps.el, ps.k * r, r * 0.9);
      const out = shootPersonOnly();
      if (photoShot) { grandma(photoShot.pose, photoShot.at); setLight(photoShot.light || 'day'); camera.position.copy(keepCam); }
      return { ...out, pose: ps };
    },
    reset() { R.pos.copy(A.Robot_Home.p); R.yaw = 0.35; // 待命時面向鏡頭
      restArms(); applyRobot(); setFace('idle'); grandma('Sit', 'Seat_Sofa'); cam.tx = cam.x = roomX.living; },
    /** 播一個狀況：開到那間房間，看、做動作、顯示結果。onSee/onAct 讓網頁更新文字 */
    async playEvent(ev, { fast = false, onSee, onAct } = {}) {
      restArms();
      if (ev.grandma) grandma(ev.grandma.pose, ev.grandma.at);
      placeItem(ev.item); if (ev.person) setLight(ev.person.light);
      await driveTo(ev.spot, fast);
      setFace('look'); onSee && onSee();
      if (!fast) {
        if (api.pov && (ev.item || ev.person)) { // 機甲視角：切到機甲的相機看一下（畫面比較寬，左右多看到一點，不會變形）
          if (ev.item) aimPov(ev.item); else aimPerson(ev.person, ev.spot); const el = renderer.domElement; povCam.aspect = (el.clientWidth || 2) / (el.clientHeight || 1); povCam.updateProjectionMatrix();
          povShow = true; await sleep(1500); povShow = false; povCam.aspect = 1; povCam.updateProjectionMatrix();
        }
        else await sleep(700);
      }
      await doAct(ev.act, fast); onAct && onAct();
      await showOutcome(ev.out, fast); if (!fast) await sleep(650);
    },
    async home(fast) { restArms(); setFace('idle'); await driveTo('Robot_Home', fast); if (fast) { R.yaw = 0.35; applyRobot(); } else await turnTo(0.35); },
    stop() { running = false; },
    start() { if (!running) { running = true; clock.getDelta(); frame(); } },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); },
  };
  api.reset(); frame();
  return api;
}
