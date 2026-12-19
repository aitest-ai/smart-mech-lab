# 把圖卡算成特徵向量：MobileNetV2（ONNX，倒數第二層 1280 維）→ PCA 32 維 → 正規化
# 用法：python3 tools/cards/embed.py t1  → content/t1/cards.data.json
# 模型檔 mobilenetv2-12.onnx 從 onnx/models 下載後放在 tools/cards/models/（不進版本庫）
import onnx, onnxruntime as ort, numpy as np, cv2, json, os, base64, sys
HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, '..', '..', 'content', sys.argv[1] if len(sys.argv) > 1 else 't1')
m = onnx.load(os.path.join(HERE, 'models/mobilenetv2-12.onnx'))
m.graph.output.append(onnx.helper.make_tensor_value_info('472', onnx.TensorProto.FLOAT, None))
sess = ort.InferenceSession(m.SerializeToString(), providers=['CPUExecutionProvider'])
cards = json.load(open(os.path.join(ROOT, 'cards.json')))
mean = np.array([0.485, 0.456, 0.406], np.float32); std = np.array([0.229, 0.224, 0.225], np.float32)
CROP = float(os.environ.get('CROP', '1'))  # 只看畫面中央的比例
D = int(os.environ.get('DIMS', '32'))
F = []
for c in cards:
    im = cv2.imread(os.path.join(ROOT, 'cards', c['id'] + '.png'))
    k = int(im.shape[0] * (1 - CROP) / 2); crop = im[k:im.shape[0] - k, k:im.shape[1] - k]
    x = cv2.cvtColor(cv2.resize(crop, (224, 224), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    x = ((x - mean) / std).transpose(2, 0, 1)[None]
    F.append(sess.run(['472'], {'input': x})[0].reshape(-1))
    ok, buf = cv2.imencode('.jpg', cv2.resize(im, (168, 168), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 80])
    c['img'] = 'data:image/jpeg;base64,' + base64.b64encode(buf).decode()
F = np.array(F); vis = np.array([c['pool'] != 'exam' for c in cards])
mu = F[vis].mean(0); U, S, Vt = np.linalg.svd(F[vis] - mu, full_matrices=False)
Z = (F - mu) @ Vt[:D].T; Z /= np.linalg.norm(Z, axis=1, keepdims=True)
for c, z in zip(cards, Z): c['vec'] = [round(float(v), 4) for v in z]
json.dump(cards, open(os.path.join(ROOT, 'cards.data.json'), 'w'), ensure_ascii=False)
print('embedded', len(cards), 'explained', round(float((S[:D] ** 2).sum() / (S ** 2).sum()), 3))
