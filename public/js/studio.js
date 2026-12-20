// 攝影棚：把道具放在轉台上，學生拖曳換角度、拉近拉遠、換燈光和背景，按快門拍給機甲看。
// 拍照一律用固定大小的畫面（448×448 算繪後縮成 224×224），所以不管螢幕多大，拍到的照片都一樣。
// 每張照片只要記「拍攝參數」（哪個道具、相機角度、距離、燈光、背景），之後隨時可以重拍出一模一樣的畫面。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SIZE } from './vision.js';

export const LIGHTS = { bright: '明亮', dim: '昏暗', side: '側光' };
export const BGS = { plain: '素色', cloth: '桌布', dark: '深色' };

export async function createStudio(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 20);
  const tl = new THREE.TextureLoader();
  const tex = (u, rep = 1) => { const t = tl.load(u); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };

  // ---------- 佈景：弧形背景板＋轉台 ----------
  const sweepGeo = (() => { // 地板往後彎上去的背景板，看不到接縫
    const shape = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; shape.push(new THREE.Vector2(1.4 - Math.cos(a) * 0.6 - 0.8 + 0.6, Math.sin(a) * 0.6)); }
    const g = new THREE.PlaneGeometry(4, 1, 1, 32), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 0.5); const a = Math.min(1, t * 1.6) * Math.PI / 2, depth = -1.2 + t * 2.4;
      const y = t < 0.62 ? 0 : (1 - Math.cos((t - 0.62) / 0.38 * Math.PI / 2)) * 1.2; const z = t < 0.62 ? 1.2 - t / 0.62 * 1.6 : -0.4 - Math.sin((t - 0.62) / 0.38 * Math.PI / 2) * 1.0;
      p.setXYZ(i, p.getX(i), y, z); }
    g.computeVertexNormals(); return g;
  })();
  const bgMats = {
    plain: new THREE.MeshStandardMaterial({ color: 0xeceae4, roughness: 0.95 }),
    cloth: new THREE.MeshStandardMaterial({ map: tex('/img/studio/tablecloth.jpg', 3), roughness: 0.95 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.9 }),
  };
  const sweep = new THREE.Mesh(sweepGeo, bgMats.plain); sweep.receiveShadow = true; scene.add(sweep);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.205, 0.018, 64), new THREE.MeshStandardMaterial({ map: tex('/img/studio/studio_floor.jpg', 1), roughness: 0.7 }));
  table.position.y = 0.009; table.receiveShadow = true; scene.add(table);

  // ---------- 燈光 ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb8b0a0, 1); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.4, right: 0.4, top: 0.4, bottom: -0.4, near: 0.1, far: 4 }); key.shadow.bias = -0.0005; key.shadow.radius = 4;
  scene.add(key, key.target);
  const LIGHT_SET = {
    bright: () => { hemi.intensity = 1.25; key.intensity = 1.5; key.color.set(0xffffff); key.position.set(0.6, 1.2, 0.9); },
    dim: () => { hemi.intensity = 0.28; key.intensity = 0.55; key.color.set(0xffd9a8); key.position.set(-0.4, 1.0, 0.6); },
    side: () => { hemi.intensity = 0.35; key.intensity = 2.4; key.color.set(0xfff4e8); key.position.set(1.3, 0.35, 0.1); },
  };

  // ---------- 道具 ----------
  const [gltf, info] = await Promise.all([new GLTFLoader().loadAsync('/models/props.glb'), fetch('/models/props.json').then(r => r.json())]);
  const props = {};
  for (const id of Object.keys(info)) {
    const node = gltf.scene.getObjectByName('Prop_' + id); if (!node) continue;
    node.position.set(0, 0.018, 0); node.rotation.set(0, 0, 0); node.visible = false;
    node.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(node);
    const box = new THREE.Box3().setFromObject(node), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    props[id] = { id, ...info[id], node, center: c, radius: r };
  }
  const ids = Object.keys(props);

  // ---------- 相機操作 ----------
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enableDamping = true; ctl.enablePan = false; ctl.minPolarAngle = 0.05; ctl.maxPolarAngle = Math.PI / 2 - 0.06; ctl.rotateSpeed = 0.8;
  const st = { prop: ids[0], light: 'bright', bg: 'plain' };
  function frame(p, az = 0.6, el = 0.45, k = 3.6) {
    ctl.target.copy(p.center); ctl.minDistance = p.radius * 1.9; ctl.maxDistance = p.radius * 8;
    const d = p.radius * k; camera.position.set(p.center.x + d * Math.cos(el) * Math.sin(az), p.center.y + d * Math.sin(el), p.center.z + d * Math.cos(el) * Math.cos(az));
    ctl.update();
  }
  function apply(s) {
    const pid = s.prop || s.p; // 畫面狀態用 prop、拍攝參數用 p
    for (const id of ids) props[id].node.visible = id === pid;
    LIGHT_SET[s.light](); sweep.material = bgMats[s.bg];
  }
  function setProp(id) { if (!props[id]) return; st.prop = id; apply(st); frame(props[id]); }
  function setLight(k) { st.light = k; apply(st); }
  function setBg(k) { st.bg = k; apply(st); }

  // 目前的相機位置換成拍攝參數：方位角、仰角、距離（以道具大小為單位）
  function pose() {
    const p = props[st.prop], v = camera.position.clone().sub(p.center), d = v.length();
    return { p: st.prop, az: +Math.atan2(v.x, v.z).toFixed(4), el: +Math.asin(v.y / d).toFixed(4), k: +(d / p.radius).toFixed(3), light: st.light, bg: st.bg };
  }

  // ---------- 拍照（固定大小） ----------
  const RT = new THREE.WebGLRenderTarget(SIZE * 2, SIZE * 2, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const shotCam = new THREE.PerspectiveCamera(38, 1, 0.01, 20);
  const big = new Uint8Array(SIZE * SIZE * 16), thumbCv = document.createElement('canvas'); thumbCv.width = thumbCv.height = SIZE;
  function shoot(ps) {
    const keep = { ...st, cam: camera.position.clone(), tgt: ctl.target.clone() };
    const p = props[ps.p]; apply(ps);
    const d = ps.k * p.radius;
    shotCam.position.set(p.center.x + d * Math.cos(ps.el) * Math.sin(ps.az), p.center.y + d * Math.sin(ps.el), p.center.z + d * Math.cos(ps.el) * Math.cos(ps.az));
    shotCam.lookAt(p.center);
    renderer.setRenderTarget(RT); renderer.render(scene, shotCam); renderer.readRenderTargetPixels(RT, 0, 0, SIZE * 2, SIZE * 2, big); renderer.setRenderTarget(null);
    Object.assign(st, { prop: keep.prop, light: keep.light, bg: keep.bg }); apply(st);
    // 2×2 平均縮成 224，順便把上下顛倒轉正
    const rgba = new Uint8ClampedArray(SIZE * SIZE * 4), W = SIZE * 2;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const o = ((SIZE - 1 - y) * SIZE + x) * 4;
      for (let c = 0; c < 4; c++) rgba[o + c] = (big[((2 * y) * W + 2 * x) * 4 + c] + big[((2 * y) * W + 2 * x + 1) * 4 + c] + big[((2 * y + 1) * W + 2 * x) * 4 + c] + big[((2 * y + 1) * W + 2 * x + 1) * 4 + c] + 2) >> 2;
    }
    const g = thumbCv.getContext('2d'); g.putImageData(new ImageData(rgba, SIZE, SIZE), 0, 0);
    return { rgba, img: thumbCv.toDataURL('image/jpeg', 0.82), pose: ps };
  }
  const capture = () => shoot(pose());

  // 隨機出一個角度、距離、燈光、背景（考考機甲、任務都會用）
  function randomPose(rand = Math.random, only) {
    const p = only || ids[Math.floor(rand() * ids.length)], L = Object.keys(LIGHTS), B = Object.keys(BGS);
    return { p, az: +(rand() * Math.PI * 2).toFixed(4), el: +(0.08 + rand() * 1.0).toFixed(4), k: +(2.3 + rand() * 4.2).toFixed(3), light: L[Math.floor(rand() * L.length)], bg: B[Math.floor(rand() * B.length)] };
  }

  // 每個道具的小圖（道具架用）
  function propThumb(id) { return shoot({ p: id, az: 0.5, el: 0.35, k: 3.3, light: 'bright', bg: 'plain' }).img; }

  // ---------- 畫面大小、主迴圈 ----------
  function fit() { const w = container.clientWidth || 400, h = container.clientHeight || w; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(fit).observe(container); fit();
  let alive = true;
  renderer.setAnimationLoop(() => { if (!alive) return; ctl.update(); renderer.render(scene, camera); });
  apply(st); frame(props[st.prop]);

  return {
    props, ids, state: st, setProp, setLight, setBg, capture, shoot, randomPose, propThumb, pose,
    stop() { alive = false; renderer.setAnimationLoop(null); }, start() { alive = true; renderer.setAnimationLoop(() => { ctl.update(); renderer.render(scene, camera); }); },
    renderer, scene, camera,
  };
}
