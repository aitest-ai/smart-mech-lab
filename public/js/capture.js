// 機甲的相機：攝影棚和阿嬤家共用同一套拍照方式，畫面才會一致。
// 先畫成 448×448（4 倍反鋸齒），再 2×2 平均縮成 224×224，順便上下翻正。
import * as THREE from 'three';
import { SIZE } from './vision.js';

export function makeShooter(renderer) {
  const RT = new THREE.WebGLRenderTarget(SIZE * 2, SIZE * 2, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const big = new Uint8Array(SIZE * SIZE * 16), cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  const g = cv.getContext('2d', { willReadFrequently: true });
  return function shoot(scene, cam) {
    const keepRT = renderer.getRenderTarget();
    renderer.setRenderTarget(RT); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(RT, 0, 0, SIZE * 2, SIZE * 2, big); renderer.setRenderTarget(keepRT);
    const rgba = new Uint8ClampedArray(SIZE * SIZE * 4), W = SIZE * 2;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const o = ((SIZE - 1 - y) * SIZE + x) * 4, a = ((2 * y) * W + 2 * x) * 4, b = a + W * 4;
      for (let c = 0; c < 4; c++) rgba[o + c] = (big[a + c] + big[a + 4 + c] + big[b + c] + big[b + 4 + c] + 2) >> 2;
    }
    g.putImageData(new ImageData(rgba, SIZE, SIZE), 0, 0);
    return { rgba, img: cv.toDataURL('image/jpeg', 0.82) };
  };
}
// 依拍攝參數擺相機：對著 center，方位角 az、仰角 el、距離 dist
// fit：東西的半徑；有給的話，機甲會自動對焦（調整視角讓東西填滿畫面，背景比較不會干擾）
export function aim(cam, center, az, el, dist, fit = 0) {
  cam.position.set(center.x + dist * Math.cos(el) * Math.sin(az), center.y + dist * Math.sin(el), center.z + dist * Math.cos(el) * Math.cos(az));
  cam.lookAt(center);
  if (fit) { cam.fov = 2 * Math.atan(fit * 1.12 / dist) * 180 / Math.PI; cam.updateProjectionMatrix(); }
}

// 把道具放在某個高度的平面上：lie=1 時橫躺（繞 x 軸轉 90°），自動墊高讓最低點剛好貼著平面
export function setOnSurface(node, x, y, z, yaw, lie) {
  node.position.set(x, y, z); node.rotation.set(lie ? Math.PI / 2 : 0, yaw, 0, 'YXZ'); node.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(node); node.position.y += y - b.min.y; node.updateMatrixWorld(true);
}
