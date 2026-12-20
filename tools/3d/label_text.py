# 把中文字排到 Gemini 畫的無字包裝圖上 → out/tex/*.png（props.py 會讀）
# 原圖放在 out/tex/src/（Gemini 2026-12-20 畫的 11 張）
import cairocffi as cairo, cv2, numpy as np, os
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'out/tex/src'); OUT = os.path.join(HERE, 'out/tex')
FONT = 'Noto Sans CJK TC'
def load(name, size=None):
    im = cv2.imread(os.path.join(SRC, name + '.jpg'))
    if size: im = cv2.resize(im, size, interpolation=cv2.INTER_AREA)
    return im
def text(im, items):
    h, w = im.shape[:2]
    rgba = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    rgba = np.ascontiguousarray(rgba); buf = bytearray(rgba.tobytes())
    s = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, w, h); c = cairo.Context(s)
    for t, x, y, size, rgb, weight, align in items:
        c.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, weight); c.set_font_size(size * h)
        ext = c.text_extents(t); px = x * w - (ext[4] / 2 if align == 'c' else 0)
        c.move_to(px, y * h); c.set_source_rgb(*[v / 255 for v in rgb]); c.show_text(t)
    s.flush(); out = np.frombuffer(bytes(buf), np.uint8).reshape(h, w, 4); return cv2.cvtColor(out, cv2.COLOR_BGRA2BGR)
B, N = cairo.FONT_WEIGHT_BOLD, cairo.FONT_WEIGHT_NORMAL
NAVY, ORANGE, BERRY, RED = (28, 62, 102), (214, 104, 18), (176, 60, 120), (190, 36, 40)
jobs = {
    'med_label_final': (load('med_label'), [
        ('安心藥局　處方用藥', 0.03, 0.155, 0.095, (255, 255, 255), B, 'l'),
        ('林秀英', 0.25, 0.56, 0.27, NAVY, B, 'l'), ('女士', 0.46, 0.56, 0.12, NAVY, N, 'l'),
        ('降血壓藥', 0.62, 0.52, 0.17, NAVY, B, 'l'),
        ('每日早餐、午餐後各一顆', 0.25, 0.83, 0.1, NAVY, N, 'l')]),
    'vitamin_label_final': (load('vitamin_label'), [
        ('綜合維他命', 0.5, 0.53, 0.19, ORANGE, B, 'c'), ('每日一錠　補充營養', 0.5, 0.71, 0.085, ORANGE, N, 'c')]),
    'candy_wrap_final': (load('candy_wrap'), [
        ('水果糖', 0.5, 0.57, 0.22, BERRY, B, 'c'), ('什錦口味', 0.5, 0.72, 0.085, BERRY, N, 'c')]),
    'candy_lid': (load('candy_lid', (1024, 1024)), [('水果糖', 0.5, 0.53, 0.075, BERRY, B, 'c')]),
    'cookie_front_final': (load('cookie_front', (1664, 1165)), [('蘇打餅乾', 0.5, 0.345, 0.135, RED, B, 'c')]),
    'cookie_top': (load('cookie_top', (2048, 512)), [('蘇打餅乾', 0.5, 0.63, 0.3, RED, B, 'c')]),
    'cookie_side': (load('cookie_side', (512, 1194)), []),
    'remote_face': (load('remote_face', (322, 1288)), []),
    'mug_wrap': (load('mug_wrap', (2048, 878)), []),
}
for name, (im, items) in jobs.items():
    cv2.imwrite(os.path.join(OUT, name + '.png'), text(im, items) if items else im)
print('ok', list(jobs))
