# 產生題目 1「吃藥時間」的暫用圖卡（P0 用，之後會換成正式圖卡）
# 用法：python3 tools/cards/gen_cards_t1.py  → content/t1/cards/*.png + content/t1/cards.json
import cairocffi as cairo, math, random, json, os

S = 256
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'content', 't1')
OUT = os.path.join(ROOT, 'cards')

def rrect(c, x, y, w, h, r):
    c.new_sub_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    c.close_path()

def ell(c, x, y, rx, ry):
    c.save(); c.translate(x, y); c.scale(rx, ry); c.arc(0, 0, 1, 0, 2 * math.pi); c.restore()

# ---------- 背景 ----------
def bg_white(c, R):
    g = cairo.LinearGradient(0, 0, S, S); g.add_color_stop_rgb(0, .97, .96, .94); g.add_color_stop_rgb(1, .88, .87, .85)
    c.set_source(g); c.paint()

def bg_wood(c, R):
    c.set_source_rgb(.62, .44, .27); c.paint()
    for i in range(9):
        y = i * 30 + R.uniform(-4, 4)
        c.set_source_rgba(.42, .28, .15, .55); c.set_line_width(2); c.move_to(0, y); c.line_to(S, y + R.uniform(-3, 3)); c.stroke()
        for _ in range(5):
            x = R.uniform(0, S); yy = y + R.uniform(4, 26)
            c.set_source_rgba(.48, .33, .19, .35); c.set_line_width(1.2)
            c.move_to(x, yy); c.curve_to(x + 20, yy - 3, x + 40, yy + 3, x + R.uniform(50, 90), yy); c.stroke()

def bg_floral(c, R):
    c.set_source_rgb(.86, .42, .42); c.paint()
    off = R.uniform(0, 40)
    for gy in range(-1, 8):
        for gx in range(-1, 8):
            x = gx * 42 + (21 if gy % 2 else 0) + off; y = gy * 40 + off * .5
            for k in range(5):
                a = k * 2 * math.pi / 5
                c.set_source_rgba(.98, .93, .86, .7); ell(c, x + 6 * math.cos(a), y + 6 * math.sin(a), 4.2, 4.2); c.fill()
            c.set_source_rgb(.96, .76, .20); ell(c, x, y, 3.6, 3.6); c.fill()

def bg_checker(c, R):
    c.set_source_rgb(.95, .96, .98); c.paint()
    n = 22; off = R.uniform(0, n)
    for i in range(-1, S // n + 2):
        c.set_source_rgba(.20, .42, .78, .32)
        if i % 2 == 0:
            c.rectangle(i * n + off, 0, n, S); c.fill(); c.rectangle(0, i * n + off, S, n); c.fill()

def bg_dark(c, R):
    g = cairo.LinearGradient(0, 0, S, S); g.add_color_stop_rgb(0, .22, .24, .28); g.add_color_stop_rgb(1, .12, .13, .16)
    c.set_source(g); c.paint()
    for _ in range(120):
        c.set_source_rgba(1, 1, 1, R.uniform(.02, .06)); ell(c, R.uniform(0, S), R.uniform(0, S), R.uniform(.6, 1.6), R.uniform(.6, 1.6)); c.fill()

BGS = dict(white=bg_white, wood=bg_wood, floral=bg_floral, checker=bg_checker, dark=bg_dark)

def shadow(c, w, h):
    c.set_source_rgba(0, 0, 0, .22); ell(c, 6, h * .5 + 6, w * .52, max(10, h * .18)); c.fill()

PASTEL = [(.93, .45, .45), (.96, .68, .36), (.96, .86, .40), (.52, .80, .50), (.42, .70, .90), (.55, .52, .88), (.86, .56, .82)]
CANDY = [(.92, .20, .25), (.98, .62, .12), (.98, .86, .18), (.25, .72, .35), (.20, .55, .92), (.62, .32, .82), (.98, .45, .68)]

# ---------- 藥 ----------
def organizer(c, R):
    w, h = 190, 62; shadow(c, w, h)
    c.set_source_rgb(.93, .95, .97); rrect(c, -w / 2, -h / 2, w, h, 9); c.fill_preserve(); c.set_source_rgb(.62, .68, .75); c.set_line_width(2.2); c.stroke()
    cw = (w - 12) / 7; mono = R.random() < .35
    for i in range(7):
        x = -w / 2 + 6 + i * cw
        col = (.55, .75, .92) if mono else PASTEL[i]
        opened = R.random() < .3
        c.set_source_rgba(*col, .28 if opened else .78); rrect(c, x + 2, -h / 2 + 6, cw - 4, h - 12, 5); c.fill_preserve()
        c.set_source_rgb(col[0] * .7, col[1] * .7, col[2] * .7); c.set_line_width(1.4); c.stroke()
        for k in range(R.randint(1, 3)):
            px = x + cw / 2 + R.uniform(-5, 5); py = R.uniform(-12, 14)
            c.set_source_rgba(1, 1, 1, .95 if opened else .6); c.save(); c.translate(px, py); c.rotate(R.uniform(0, 3)); ell(c, 0, 0, 5.5, 3); c.fill(); c.restore()

def bottle(c, R):
    w, h = 62, 104; shadow(c, w + 20, h * .6)
    c.set_source_rgba(.93, .52, .12, .92); rrect(c, -w / 2, -h / 2 + 22, w, h - 22, 9); c.fill_preserve(); c.set_source_rgb(.70, .36, .06); c.set_line_width(2); c.stroke()
    c.set_source_rgb(.97, .97, .97); rrect(c, -w / 2 - 3, -h / 2, w + 6, 26, 5); c.fill_preserve(); c.set_source_rgb(.7, .7, .72); c.stroke()
    for i in range(7):
        c.set_source_rgba(.6, .6, .62, .7); c.set_line_width(1); x = -w / 2 + i * (w + 6) / 7; c.move_to(x, -h / 2 + 3); c.line_to(x, -h / 2 + 23); c.stroke()
    c.set_source_rgb(.98, .98, .96); c.rectangle(-w / 2 + 4, -h / 2 + 44, w - 8, 40); c.fill()
    for i in range(4):
        c.set_source_rgb(.35, .38, .45); c.set_line_width(2.2 if i == 0 else 1.3); y = -h / 2 + 52 + i * 8; c.move_to(-w / 2 + 9, y); c.line_to(w / 2 - (9 if i < 2 else 22), y); c.stroke()

def blister(c, R):
    w, h = 132, 70; shadow(c, w, h)
    g = cairo.LinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.add_color_stop_rgb(0, .86, .88, .90); g.add_color_stop_rgb(.5, .72, .75, .78); g.add_color_stop_rgb(1, .88, .90, .92)
    c.set_source(g); rrect(c, -w / 2, -h / 2, w, h, 7); c.fill_preserve(); c.set_source_rgb(.55, .58, .62); c.set_line_width(1.6); c.stroke()
    col = R.choice([(1, 1, 1), (.98, .80, .84), (.99, .93, .70)])
    for r in range(2):
        for k in range(5):
            x = -w / 2 + 16 + k * 25; y = -h / 2 + 19 + r * 32
            c.set_source_rgba(0, 0, 0, .15); ell(c, x + 1.5, y + 2, 10, 7.5); c.fill()
            c.set_source_rgb(*col); ell(c, x, y, 9.5, 7); c.fill_preserve(); c.set_source_rgba(.4, .4, .45, .6); c.set_line_width(1); c.stroke()

# ---------- 零食 ----------
def jar(c, R):
    w, h = 84, 112; shadow(c, w + 16, h * .6)
    c.set_source_rgba(.86, .93, .97, .75); rrect(c, -w / 2, -h / 2 + 16, w, h - 16, 16); c.fill_preserve(); c.set_source_rgb(.55, .68, .76); c.set_line_width(2.2); c.stroke()
    for _ in range(46):
        col = R.choice(CANDY); x = R.uniform(-w / 2 + 11, w / 2 - 11); y = R.uniform(-h / 2 + 34, h / 2 - 10)
        c.set_source_rgb(*col); ell(c, x, y, 7, 7); c.fill(); c.set_source_rgba(1, 1, 1, .55); ell(c, x - 2, y - 2, 2, 2); c.fill()
    c.set_source_rgb(.85, .18, .20); rrect(c, -w / 2 - 4, -h / 2, w + 8, 22, 6); c.fill_preserve(); c.set_source_rgb(.55, .08, .10); c.stroke()

def tin(c, R):
    r = 62; shadow(c, r * 2, r * 1.5)
    c.set_source_rgb(.16, .32, .62); ell(c, 0, 0, r, r); c.fill()
    c.set_source_rgb(.90, .80, .52); ell(c, 0, 0, r - 9, r - 9); c.fill()
    for k in range(7):
        a = k * 2 * math.pi / 6; d = 0 if k == 6 else 34; x, y = d * math.cos(a), d * math.sin(a)
        c.set_source_rgb(.80, .58, .30); ell(c, x, y, 15, 15); c.fill_preserve(); c.set_source_rgb(.55, .36, .16); c.set_line_width(1.4); c.stroke()
        for _ in range(4):
            c.set_source_rgb(.30, .17, .08); ell(c, x + R.uniform(-8, 8), y + R.uniform(-8, 8), 2.3, 2.3); c.fill()

def bag(c, R):
    w, h = 96, 122; shadow(c, w + 10, h * .6)
    col = R.choice([(.98, .80, .10), (.95, .30, .18), (.20, .70, .45)])
    c.set_source_rgb(*col); c.move_to(-w / 2 + 8, -h / 2); c.line_to(w / 2 - 8, -h / 2); c.curve_to(w / 2 + 6, -10, w / 2 + 6, 10, w / 2 - 4, h / 2); c.line_to(-w / 2 + 4, h / 2); c.curve_to(-w / 2 - 6, 10, -w / 2 - 6, -10, -w / 2 + 8, -h / 2); c.fill_preserve()
    c.set_source_rgba(0, 0, 0, .35); c.set_line_width(2); c.stroke()
    c.set_source_rgba(1, 1, 1, .9); ell(c, 0, -6, 30, 22); c.fill()
    c.set_source_rgb(.85, .15, .18); ell(c, 0, -6, 20, 13); c.fill()
    for i in range(9):
        x = -w / 2 + 10 + i * 9.5; c.set_source_rgba(0, 0, 0, .3); c.set_line_width(1.3); c.move_to(x, -h / 2); c.line_to(x, -h / 2 + 9); c.stroke(); c.move_to(x, h / 2); c.line_to(x, h / 2 - 9); c.stroke()
    for _ in range(3):
        c.set_source_rgb(.95, .78, .30); ell(c, R.uniform(-70, -58), R.uniform(30, 60), 9, 6); c.fill()

def candybox(c, R):  # 分格糖果盒：長得像藥盒
    w, h = 176, 66; shadow(c, w, h)
    c.set_source_rgb(.55, .33, .18); rrect(c, -w / 2, -h / 2, w, h, 9); c.fill_preserve(); c.set_source_rgb(.36, .20, .10); c.set_line_width(3); c.stroke()
    cw = (w - 12) / 6
    for i in range(6):
        x = -w / 2 + 6 + i * cw
        c.set_source_rgb(.93, .82, .62); rrect(c, x + 2, -h / 2 + 6, cw - 4, h - 12, 5); c.fill()
        for k in range(4):
            col = R.choice(CANDY); c.set_source_rgb(*col); ell(c, x + cw / 2 + R.uniform(-6, 6), R.uniform(-16, 16), 7.2, 7.2); c.fill()

# ---------- 其他 ----------
def mug(c, R):
    w, h = 76, 84; shadow(c, w + 30, h * .6)
    col = R.choice([(.25, .55, .60), (.92, .92, .90), (.85, .40, .30)])
    c.set_source_rgb(*col); c.set_line_width(11); c.arc(w / 2 + 4, 4, 20, -1.3, 1.3); c.stroke()
    rrect(c, -w / 2, -h / 2, w, h, 10); c.fill_preserve(); c.set_source_rgba(0, 0, 0, .35); c.set_line_width(2); c.stroke()
    c.set_source_rgb(.30, .18, .10); ell(c, 0, -h / 2 + 9, w / 2 - 7, 6); c.fill()

def remote(c, R):
    w, h = 52, 150; shadow(c, w + 10, h * .5)
    c.set_source_rgb(.14, .15, .17); rrect(c, -w / 2, -h / 2, w, h, 12); c.fill_preserve(); c.set_source_rgb(.4, .4, .43); c.set_line_width(1.6); c.stroke()
    c.set_source_rgb(.85, .15, .15); ell(c, 0, -h / 2 + 16, 6, 6); c.fill()
    for r in range(6):
        for k in range(3):
            c.set_source_rgb(.62, .64, .68); ell(c, -14 + k * 14, -h / 2 + 40 + r * 17, 4.6, 4.6); c.fill()

def glasses(c, R):
    shadow(c, 150, 40)
    c.set_source_rgb(.15, .12, .10); c.set_line_width(6)
    ell(c, -36, 0, 29, 23); c.stroke(); ell(c, 36, 0, 29, 23); c.stroke()
    c.move_to(-8, -3); c.curve_to(-3, -9, 3, -9, 8, -3); c.stroke()
    c.move_to(-64, -5); c.line_to(-82, -22); c.stroke(); c.move_to(64, -5); c.line_to(82, -22); c.stroke()
    c.set_source_rgba(.75, .88, .95, .45); ell(c, -36, 0, 26, 20); c.fill(); ell(c, 36, 0, 26, 20); c.fill()

def keys(c, R):
    shadow(c, 110, 60)
    c.set_source_rgb(.60, .62, .66); c.set_line_width(4); ell(c, 0, -26, 22, 22); c.stroke()
    for a, col in ((-.5, (.80, .66, .25)), (.45, (.70, .72, .76))):
        c.save(); c.translate(0, -8); c.rotate(a)
        c.set_source_rgb(*col); ell(c, 0, 14, 13, 13); c.fill(); c.rectangle(-4, 22, 8, 46); c.fill()
        for i in range(3): c.rectangle(4, 44 + i * 8, 6, 4); c.fill()
        c.set_source_rgba(0, 0, 0, .35); ell(c, 0, 12, 4, 4); c.fill(); c.restore()

BIG = dict(organizer=1.12, candybox=1.2, blister=1.75, remote=1.25, glasses=1.25)
OBJ = dict(organizer=organizer, bottle=bottle, blister=blister, jar=jar, tin=tin, bag=bag, candybox=candybox, mug=mug, remote=remote, glasses=glasses, keys=keys)
CLS = dict(organizer='pill', bottle='pill', blister='pill', jar='snack', tin='snack', bag='snack', candybox='snack', mug='other', remote='other', glasses='other', keys='other')

def draw(kind, bg, seed, path):
    R = random.Random(seed)
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S); c = cairo.Context(surf)
    BGS[bg](c, R)
    c.save(); c.translate(S / 2 + R.uniform(-10, 10), S / 2 + R.uniform(-10, 10)); c.rotate(R.uniform(-.4, .4)); s = R.uniform(.92, 1.08) * BIG.get(kind, 1.5); c.scale(s, s)
    OBJ[kind](c, R); c.restore()
    # 光線：一側偏亮、一側偏暗
    a = R.uniform(0, 2 * math.pi); g = cairo.LinearGradient(S / 2 - 180 * math.cos(a), S / 2 - 180 * math.sin(a), S / 2 + 180 * math.cos(a), S / 2 + 180 * math.sin(a))
    k = R.uniform(.05, .22); g.add_color_stop_rgba(0, 1, 1, 1, k); g.add_color_stop_rgba(1, 0, 0, 0, k + .05)
    c.set_source(g); c.paint()
    surf.write_to_png(path)

def spec():
    P, Sn, O = [], [], []
    # 練習牌（學生看得到）。每一類的前 6 張刻意偏向同一種背景
    deck_pill = [('organizer', 'white')] * 6 + [('organizer', 'wood'), ('bottle', 'white'), ('blister', 'white'), ('organizer', 'white'), ('bottle', 'floral'), ('blister', 'checker'), ('organizer', 'dark'), ('bottle', 'wood')]
    deck_snack = [('jar', 'floral'), ('tin', 'floral'), ('jar', 'floral'), ('bag', 'floral'), ('tin', 'floral'), ('jar', 'floral'), ('jar', 'checker'), ('tin', 'white'), ('bag', 'wood'), ('candybox', 'floral'), ('jar', 'white'), ('tin', 'checker'), ('bag', 'floral'), ('candybox', 'white')]
    deck_other = [('mug', 'wood'), ('remote', 'wood'), ('glasses', 'white'), ('keys', 'wood'), ('mug', 'floral'), ('remote', 'white'), ('glasses', 'checker'), ('keys', 'dark'), ('mug', 'white'), ('remote', 'floral'), ('glasses', 'wood'), ('keys', 'checker')]
    deck = []
    for i in range(14):
        for lst in (deck_pill, deck_snack, deck_other):
            if i < len(lst): deck.append(lst[i])
    practice = [('organizer', 'floral'), ('jar', 'white'), ('mug', 'floral'), ('bottle', 'checker'), ('tin', 'wood'), ('blister', 'wood'), ('candybox', 'white'), ('keys', 'white'), ('organizer', 'white'), ('bag', 'checker'), ('bottle', 'dark'), ('remote', 'dark')]
    exam = [('organizer', 'floral'), ('organizer', 'floral'), ('organizer', 'checker'), ('organizer', 'wood'), ('organizer', 'dark'), ('bottle', 'white'), ('bottle', 'floral'), ('bottle', 'checker'), ('blister', 'white'), ('blister', 'floral'), ('blister', 'dark'), ('organizer', 'white'),
            ('jar', 'white'), ('jar', 'white'), ('jar', 'wood'), ('tin', 'white'), ('tin', 'dark'), ('bag', 'white'), ('bag', 'checker'), ('candybox', 'white'), ('candybox', 'floral'), ('tin', 'checker'),
            ('mug', 'white'), ('mug', 'checker'), ('remote', 'floral'), ('remote', 'white'), ('glasses', 'floral'), ('glasses', 'dark'), ('keys', 'floral'), ('keys', 'wood')]
    return dict(deck=deck, practice=practice, exam=exam)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    cards = []; n = 0
    for pool, lst in spec().items():
        for i, (kind, bg) in enumerate(lst):
            n += 1; cid = f'{pool[0]}{i + 1:02d}'
            draw(kind, bg, 1000 + n * 7, os.path.join(OUT, cid + '.png'))
            cards.append(dict(id=cid, pool=pool, kind=kind, bg=bg, truth=CLS[kind]))
    json.dump(cards, open(os.path.join(ROOT, 'cards.json'), 'w'), ensure_ascii=False, indent=0)
    print(len(cards), 'cards')
