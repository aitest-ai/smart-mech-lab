# 阿嬤的家（原創）：四個房間排成一列、前牆拿掉的剖面屋。
# 用法：python3 house.py → out/grandma_house.glb、out/grandma_house.blend、out/grandma_house.json
# 房間由左到右：玄關、客廳、廚房、臥室。每間寬 3.6 m、深 3.6 m、牆高 2.5 m。
# 座標：X 向右、Y 向後（Blender），前牆在 y=0（拿掉），後牆在 y=3.6。
# 匯出的定位點（空物件，網頁會讀）：Spot_<房間>（機甲停的位置）、Seat_Sofa、Seat_Dining、Bed_Top、Floor_<房間>（跌倒的位置）、Door_Out（訪客站的位置）、Table_<房間>（放東西的桌面）
import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
import cairocffi as cairo
RW, RD, WH, WT = 3.6, 3.6, 2.5, 0.12
SEAT = json.load(open(os.path.join(OUT, 'grandma.json')))['sitSeatHeight'] + 0.002  # 椅面高度＝坐姿時大腿下緣的高度
ROOMS = ['entrance', 'living', 'kitchen', 'bedroom']
X0 = lambda i: (i - 2) * RW          # 第 i 間房的左邊界
CX = lambda i: X0(i) + RW / 2

# ---------- 貼圖（cairo 畫，可無縫） ----------
def tex(name, size, draw):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, size, size); c = cairo.Context(s); draw(c, size)
    p = os.path.join(OUT, name + '.png'); s.write_to_png(p); im = bpy.data.images.load(p); im.pack(); return im
def wood(c, n):
    R = random.Random(3); c.set_source_rgb(0.55, 0.37, 0.22); c.paint(); h = n / 8
    for r in range(8):
        off = R.uniform(0, n)
        for k in range(3):
            x = (off + k * n / 2.2) % n; tone = R.uniform(-0.06, 0.06)
            c.set_source_rgb(0.56 + tone, 0.38 + tone * 0.8, 0.23 + tone * 0.5); c.rectangle(x, r * h, n / 2.2, h); c.fill()
            c.set_source_rgb(0.28, 0.18, 0.1); c.rectangle(x, r * h, 2, h); c.fill()
        c.set_source_rgb(0.3, 0.2, 0.11); c.rectangle(0, r * h, n, 2); c.fill()
        for _ in range(26):
            y = r * h + R.uniform(4, h - 4); c.set_source_rgba(0.35, 0.22, 0.12, 0.25); c.set_line_width(1.2)
            c.move_to(0, y); c.curve_to(n / 3, y + R.uniform(-3, 3), 2 * n / 3, y + R.uniform(-3, 3), n, y); c.stroke()
def tile(c, n, base=(0.86, 0.85, 0.82), grout=(0.62, 0.6, 0.57), k=6):
    c.set_source_rgb(*base); c.paint(); R = random.Random(5); t = n / k
    for i in range(k):
        for j in range(k):
            v = R.uniform(-0.03, 0.03); c.set_source_rgb(base[0] + v, base[1] + v, base[2] + v); c.rectangle(i * t + 2, j * t + 2, t - 4, t - 4); c.fill()
    c.set_source_rgb(*grout)
    for i in range(k + 1): c.rectangle(i * t - 2, 0, 4, n); c.fill(); c.rectangle(0, i * t - 2, n, 4); c.fill()
def plaster(c, n, rgb):
    c.set_source_rgb(*rgb); c.paint(); R = random.Random(9)
    for _ in range(1800):
        x, y = R.uniform(0, n), R.uniform(0, n); v = R.uniform(-0.025, 0.025)
        c.set_source_rgba(rgb[0] + v, rgb[1] + v, rgb[2] + v, 0.5); c.arc(x, y, R.uniform(1, 4), 0, 6.3); c.fill()
def fabric(c, n, rgb):
    c.set_source_rgb(*rgb); c.paint(); c.set_line_width(1)
    for i in range(0, n, 4):
        c.set_source_rgba(1, 1, 1, 0.05); c.move_to(i, 0); c.line_to(i, n); c.stroke()
        c.set_source_rgba(0, 0, 0, 0.05); c.move_to(0, i); c.line_to(n, i); c.stroke()
def quilt(c, n):  # 紅白格子棉被
    c.set_source_rgb(0.93, 0.9, 0.84); c.paint(); t = n / 8
    for i in range(8):
        c.set_source_rgba(0.72, 0.2, 0.2, 0.55); c.rectangle(i * t + t * 0.35, 0, t * 0.3, n); c.fill(); c.rectangle(0, i * t + t * 0.35, n, t * 0.3); c.fill()

def mat(name, rgb=(0.8, 0.8, 0.8), rough=0.6, img=None, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if img:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*rgb, 1)
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1.5
    return m
M = dict(
    wood=mat('Floor_Wood', img=tex('t_wood', 512, wood), rough=0.55),
    tileF=mat('Floor_Tile', img=tex('t_tile', 512, lambda c, n: tile(c, n, (0.72, 0.7, 0.66), (0.5, 0.48, 0.45), 4)), rough=0.4),
    tileW=mat('Wall_Tile', img=tex('t_wtile', 512, lambda c, n: tile(c, n, (0.92, 0.94, 0.93), (0.7, 0.72, 0.72), 8)), rough=0.25),
    wallA=mat('Wall_Cream', img=tex('t_wallA', 256, lambda c, n: plaster(c, n, (0.93, 0.89, 0.80))), rough=0.9),
    wallB=mat('Wall_Mint', img=tex('t_wallB', 256, lambda c, n: plaster(c, n, (0.80, 0.88, 0.84))), rough=0.9),
    wallC=mat('Wall_Peach', img=tex('t_wallC', 256, lambda c, n: plaster(c, n, (0.95, 0.85, 0.76))), rough=0.9),
    trim=mat('Trim_Wood', (0.36, 0.22, 0.12), 0.5), teak=mat('Furniture_Teak', (0.45, 0.28, 0.15), 0.45),
    light=mat('Furniture_Light', (0.78, 0.66, 0.5), 0.55), white=mat('Cabinet_White', (0.9, 0.89, 0.86), 0.35),
    steel=mat('Steel', (0.75, 0.76, 0.78), 0.3, metal=0.8), dark=mat('Dark', (0.12, 0.12, 0.13), 0.5),
    sofa=mat('Sofa_Fabric', img=tex('t_sofa', 256, lambda c, n: fabric(c, n, (0.38, 0.5, 0.42))), rough=0.9),
    cushion=mat('Cushion', img=tex('t_cush', 256, lambda c, n: fabric(c, n, (0.86, 0.68, 0.36))), rough=0.9),
    quilt=mat('Quilt', img=tex('t_quilt', 256, quilt), rough=0.9), sheet=mat('Sheet', (0.93, 0.92, 0.88), 0.9),
    glass=mat('Window_Sky', (0.62, 0.82, 0.92), 0.1, emit=(0.55, 0.78, 0.9)), plant=mat('Leaf', (0.2, 0.45, 0.22), 0.6),
    pot=mat('Clay_Pot', (0.66, 0.35, 0.22), 0.7), rug=mat('Rug', img=tex('t_rug', 256, lambda c, n: fabric(c, n, (0.62, 0.3, 0.26))), rough=1.0),
    door=mat('Door_Red', (0.55, 0.12, 0.1), 0.45), brass=mat('Brass', (0.8, 0.62, 0.3), 0.3, metal=0.9),
    lamp=mat('Lamp_Shade', (0.98, 0.93, 0.8), 0.7, emit=(1.0, 0.85, 0.6)), screen=mat('TV_Screen', (0.03, 0.04, 0.05), 0.15),
)
def link(o, m, bevel=0.0, smooth=False, uvscale=None):
    sc.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('bv', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
def box(name, x0, y0, z0, x1, y1, z1, m, bevel=0.0, uv=None):
    """以兩個角落座標建立方塊；uv=每公尺重複幾次（給地板、牆面用世界座標 UV）"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    sx, sy, sz = x1 - x0, y1 - y0, z1 - z0
    for v in bm.verts: v.co = Vector(((v.co.x + 0.5) * sx + x0, (v.co.y + 0.5) * sy + y0, (v.co.z + 0.5) * sz + z0))
    if uv:
        lay = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            n = f.normal
            for l in f.loops:
                p = l.vert.co
                l[lay].uv = ((p.x, p.y) if abs(n.z) > 0.5 else (p.x, p.z) if abs(n.y) > 0.5 else (p.y, p.z))
                l[lay].uv = (l[lay].uv[0] * uv, l[lay].uv[1] * uv)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return link(bpy.data.objects.new(name, me), m, bevel)
def cyl(name, x, y, z0, r, h, m, seg=24, r2=None, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); o.location = (x, y, z0 + h / 2)
    return link(o, m, bevel, smooth=True)
def lathe(name, x, y, z0, prof, m, seg=40):
    """繞一圈的器皿：prof = [(半徑, 高度), ...]"""
    bm = bmesh.new(); rings = []
    for r, h in prof: rings.append([bm.verts.new((max(r, 1e-4) * math.cos(2 * math.pi * k / seg), max(r, 1e-4) * math.sin(2 * math.pi * k / seg), h)) for k in range(seg)])
    for a_, b_ in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a_[k], a_[(k + 1) % seg], b_[(k + 1) % seg], b_[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); o.location = (x, y, z0); return link(o, m, 0, smooth=True)
def tube(name, x, y, z0, pts, rad, m, seg=12):
    """順著一串點彎的管子（把手、壺嘴），rad 可以是一個數或每點一個"""
    P = [Vector(p) for p in pts]; bm = bmesh.new(); rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(Vector((0, 1, 0))); u = (u if u.length > 1e-3 else Vector((1, 0, 0))).normalized(); w = t.cross(u); r = rad[i] if isinstance(rad, (list, tuple)) else rad
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / seg) + w * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    for a_, b_ in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a_[k], a_[(k + 1) % seg], b_[(k + 1) % seg], b_[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); o.location = (x, y, z0); return link(o, m, 0, smooth=True)
def arc(cx_, cz, rx, rz, a0, a1, n=14): return [(cx_ + rx * math.cos(a0 + (a1 - a0) * i / n), 0, cz + rz * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
def teapot(x, y, z, m, k=1.0):
    lathe('Teapot', x, y, z, [(q * k, h * k) for q, h in [(0, .004), (.036, .004), (.038, 0), (.042, .004), (.058, .02), (.066, .045), (.062, .07), (.048, .088), (.036, .093), (.034, .097), (.03, .101), (.016, .108), (.006, .111), (.006, .115), (.01, .12), (.01, .126), (.004, .131), (0, .131)]], m)
    tube('TeapotSpout', x, y, z, [(q * k, 0, h * k) for q, h in [(.055, .035), (.078, .045), (.09, .066), (.104, .088)]], [.015 * k, .012 * k, .009 * k, .0075 * k], m)
    tube('TeapotHandle', x, y, z, [(-.056 * k + (p[0]) * k, 0, p[2] * k) for p in arc(0, .052, .042, .032, math.pi / 2, math.pi * 1.5)], .0055 * k, m)
def teacup(x, y, z, m):
    lathe('TeaCupSaucer', x, y, z, [(0, .003), (.028, .003), (.03, 0), (.036, .003), (.056, .01), (.057, .012), (.035, .007), (0, .006)], m)
    lathe('TeaCup', x, y, z + .006, [(0, 0), (.018, 0), (.02, .004), (.031, .02), (.036, .046), (.0345, .046), (.029, .021), (.017, .008), (0, .007)], m)
    tube('TeaCupHandle', x, y, z + .006, [(p[0], 0, p[2]) for p in arc(.034, .027, .017, .013, -math.pi / 2, math.pi / 2)], .003, m, 8)
def blob(name, loc, size, m, sub=2, bevel=0.08):
    """軟軟的方塊（坐墊、枕頭、棉被）：圓角＋細分"""
    o = box(name, loc[0] - size[0] / 2, loc[1] - size[1] / 2, loc[2] - size[2] / 2, loc[0] + size[0] / 2, loc[1] + size[1] / 2, loc[2] + size[2] / 2, m, bevel=bevel)
    s = o.modifiers.new('ss', 'SUBSURF'); s.levels = sub
    for p in o.data.polygons: p.use_smooth = True
    return o
anchors = {}
def anchor(name, x, y, z, face=0.0):
    e = bpy.data.objects.new(name, None); e.location = (x, y, z); e.rotation_euler = (0, 0, face); sc.collection.objects.link(e)
    anchors[name] = dict(x=round(x, 3), y=round(y, 3), z=round(z, 3), face=round(face, 3))

# ---------- 地板、牆 ----------
floors = ['tileF', 'wood', 'tileF', 'wood']; walls = ['wallA', 'wallC', 'wallB', 'wallA']
for i, r in enumerate(ROOMS):
    box('Floor_' + r, X0(i), 0, -0.1, X0(i) + RW, RD, 0, M[floors[i]], uv=0.5 if floors[i] == 'wood' else 0.9)
    # 後牆（玄關的後牆開門、其他有窗）
    if i == 0:  # 玄關：牆上留門洞
        for nm, a, z0_, b in (('a', X0(i), 0, CX(i) - 0.48), ('b', CX(i) + 0.48, 0, X0(i) + RW), ('c', CX(i) - 0.48, 2.1, CX(i) + 0.48)): box('WallBack_entrance_' + nm, a, RD, z0_, b, RD + WT, WH, M[walls[i]], uv=0.6)
        for a, b in ((X0(i), CX(i) - 0.5), (CX(i) + 0.5, X0(i) + RW)): box('Skirting_' + r, a, RD - 0.02, 0, b, RD, 0.1, M['trim'])
        continue
    box('WallBack_' + r, X0(i), RD, 0, X0(i) + RW, RD + WT, WH, M[walls[i]], uv=0.6)
    box('Skirting_' + r, X0(i), RD - 0.02, 0, X0(i) + RW, RD, 0.1, M['trim'])
# 兩端的側牆
box('WallSide_L', X0(0) - WT, 0, 0, X0(0), RD + WT, WH, M['wallA'], uv=0.6)
box('WallSide_R', X0(4), 0, 0, X0(4) + WT, RD + WT, WH, M['wallA'], uv=0.6)
# 房間之間的隔間牆：中間開 1.2 m 寬的門洞（機甲從這裡過）
for i in range(1, 4):
    x = X0(i); d0, d1 = 1.1, 2.3
    box(f'Partition{i}_a', x - WT / 2, 0, 0, x + WT / 2, d0, WH, M['wallA'], uv=0.6)
    box(f'Partition{i}_b', x - WT / 2, d1, 0, x + WT / 2, RD, WH, M['wallA'], uv=0.6)
    box(f'Partition{i}_top', x - WT / 2, d0, 2.05, x + WT / 2, d1, WH, M['wallA'], uv=0.6)
    box(f'DoorFrame{i}', x - WT / 2 - 0.02, d0 - 0.04, 2.02, x + WT / 2 + 0.02, d1 + 0.04, 2.08, M['trim'])
# 窗戶（客廳、廚房、臥室的後牆）：外框＋天空色玻璃＋十字窗櫺
def window(cx, w=1.4, h=1.1, z0=1.0):
    y = RD - 0.01
    box('WindowSky', cx - w / 2, y, z0, cx + w / 2, y + 0.005, z0 + h, M['glass'])
    for (a, b, c_, d) in ((cx - w / 2 - 0.06, z0 - 0.06, cx + w / 2 + 0.06, z0), (cx - w / 2 - 0.06, z0 + h, cx + w / 2 + 0.06, z0 + h + 0.06),
                          (cx - w / 2 - 0.06, z0, cx - w / 2, z0 + h), (cx + w / 2, z0, cx + w / 2 + 0.06, z0 + h), (cx - 0.025, z0, cx + 0.025, z0 + h), (cx - w / 2, z0 + h / 2 - 0.025, cx + w / 2, z0 + h / 2 + 0.025)):
        box('WindowFrame', a, y - 0.05, b, c_, y, d, M['white'], bevel=0.008)
    box('WindowSill', cx - w / 2 - 0.1, y - 0.14, z0 - 0.08, cx + w / 2 + 0.1, y, z0 - 0.04, M['white'], bevel=0.01)
for i in (1, 2, 3): window(CX(i) + (0.6 if i == 1 else 0))

# ---------- 玄關 ----------
i = 0; cx = CX(i)
# 大門（後牆）：門框＋紅色木門（往內開一半）＋門把
for a, z0_, b, z1_ in ((cx - 0.56, 0, cx - 0.48, 2.16), (cx + 0.48, 0, cx + 0.56, 2.16), (cx - 0.48, 2.09, cx + 0.48, 2.16)): box('DoorFrameOut', a, RD - 0.06, z0_, b, RD + WT + 0.02, z1_, M['trim'], bevel=0.005)
box('FrontDoor', cx - 0.48, RD - 0.11, 0.02, cx + 0.48, RD - 0.06, 2.08, M['door'], bevel=0.01)
for z in (0.5, 1.5): box('DoorPanel', cx - 0.36, RD - 0.115, z - 0.35, cx + 0.36, RD - 0.11, z + 0.35, M['trim'], bevel=0.005)
cyl('DoorKnob', cx + 0.36, RD - 0.15, 1.0, 0.035, 0.04, M['brass'])
box('Doormat', cx - 0.5, RD - 0.9, 0, cx + 0.5, RD - 0.2, 0.015, M['rug'], bevel=0.005)
box('ShoeCabinet', X0(i) + 0.1, 1.3, 0, X0(i) + 0.5, 2.9, 0.95, M['light'], bevel=0.015)
box('ShoeCabinetTop', X0(i) + 0.08, 1.28, 0.95, X0(i) + 0.52, 2.92, 0.99, M['teak'], bevel=0.01)
for k in range(4): box('ShoeCabinetGap', X0(i) + 0.495, 1.3 + k * 0.4 + 0.19, 0.05, X0(i) + 0.505, 1.3 + k * 0.4 + 0.21, 0.9, M['trim'])
cyl('UmbrellaStand', X0(i) + 0.35, 3.25, 0, 0.13, 0.5, M['steel'], seg=20)
for k, (dx, c_) in enumerate(((0.03, M['door']), (-0.04, M['plant']))):
    cyl('Umbrella', X0(i) + 0.35 + dx, 3.25, 0.2, 0.02, 0.75, c_, seg=8)
for k in range(3): cyl('CoatHook', X0(i) + 1.0 + k * 0.25, RD - 0.03, 1.65, 0.015, 0.06, M['brass'], seg=8)
anchor('Spot_entrance', cx, 1.7, 0, math.pi); anchor('Door_Out', cx, RD - 0.45, 0, math.pi); anchor('Floor_entrance', cx - 0.4, 1.9, 0, 0.4)

# ---------- 客廳 ----------
i = 1; cx = CX(i)
box('Rug_living', cx - 1.3, 0.8, 0, cx + 1.3, 2.8, 0.012, M['rug'], bevel=0.004)
# 沙發（靠後牆，面向前面）
sx0, sx1, sy0 = cx - 1.1, cx + 0.9, 2.72  # 座深約 0.45 m，配合阿嬤的大腿長度，坐進去膝蓋剛好在座墊前緣外
box('SofaBase', sx0 + 0.04, sy0 + 0.13, 0.08, sx1 - 0.04, RD - 0.12, 0.27, M['sofa'], bevel=0.04)  # 底座往內縮，坐著的小腿才有空間
for k in range(2): blob('SofaSeat', (sx0 + 0.5 + k * 1.0, sy0 + 0.29, SEAT - 0.062), (0.96, 0.42, 0.12), M['sofa'], bevel=0.05)
blob('SofaBack', ((sx0 + sx1) / 2, RD - 0.22, 0.72), (sx1 - sx0, 0.2, 0.62), M['sofa'], bevel=0.08)
for k in range(2): blob('SofaBackCushion', (sx0 + 0.5 + k * 1.0, RD - 0.4, 0.66), (0.92, 0.16, 0.42), M['sofa'], bevel=0.07)
for x in (sx0, sx1): blob('SofaArm', (x, (sy0 + RD - 0.12) / 2, 0.56), (0.18, RD - 0.12 - sy0, 0.36), M['sofa'], bevel=0.06)
blob('Cushion', (sx1 - 0.3, RD - 0.52, 0.66), (0.36, 0.12, 0.34), M['cushion'], bevel=0.05)
for x in (sx0 + 0.1, sx1 - 0.1):
    for y in (sy0 + 0.18, RD - 0.18): cyl('SofaLeg', x, y, 0, 0.025, 0.08, M['teak'], seg=8)
anchor('Seat_Sofa', sx0 + 0.5, sy0 + 0.27, 0.0, 0.0)  # 阿嬤坐的位置（骨盆正下方；背靠著靠墊）
# 茶几
box('CoffeeTableTop', cx - 0.65, 1.35, 0.4, cx + 0.45, 1.95, 0.45, M['teak'], bevel=0.015)
box('CoffeeTableShelf', cx - 0.6, 1.4, 0.12, cx + 0.4, 1.9, 0.14, M['teak'])
for x in (cx - 0.6, cx + 0.4):
    for y in (1.4, 1.9): box('CoffeeTableLeg', x - 0.025, y - 0.025, 0, x + 0.025, y + 0.025, 0.4, M['teak'])
anchor('Table_living', cx + 0.08, 1.65, 0.45)  # 任務物品放的位置（茶具在左邊）
# 茶几上的茶具、遙控器
teapot(cx - 0.5, 1.79, 0.45, M['white']); teacup(cx - 0.48, 1.52, 0.45, M['white'])
# 牆上的畫：沙發上方，窗戶左邊
for k, (px, pz, pw, ph, ca, cb) in enumerate([(cx - 0.98, 1.66, 0.36, 0.46, 'plant', 'sheet'), (cx - 0.52, 1.7, 0.3, 0.3, 'cushion', 'sheet')]):
    if ca not in M: ca = 'door'
    if cb not in M: cb = 'white'
    box(f'PicFrame{k}', px - pw / 2, RD - 0.03, pz - ph / 2, px + pw / 2, RD, pz + ph / 2, M['teak'] if 'teak' in M else M['light'], bevel=0.006)
    box(f'PicMat{k}', px - pw / 2 + .025, RD - 0.034, pz - ph / 2 + .025, px + pw / 2 - .025, RD - 0.02, pz + ph / 2 - .025, M[cb])
    box(f'PicHill{k}', px - pw / 2 + .06, RD - 0.037, pz - ph / 2 + .06, px + pw / 2 - .06, RD - 0.03, pz - ph * .02, M[ca])
    o_ = cyl(f'PicSun{k}', px + pw * .12, RD - 0.035, 0, pw * .1, 0.004, M['door']); o_.rotation_euler = (math.pi / 2, 0, 0); o_.location = (px + pw * .12, RD - 0.036, pz + ph * .16)
#  # 茶具靠左邊，右邊留給任務的物品
# 側邊的電視櫃（靠右側隔間牆，面向沙發左前方）
box('TVCabinet', X0(i + 1) - 0.5, 2.45, 0, X0(i + 1) - 0.08, 3.25, 0.5, M['light'], bevel=0.015)
box('TV', X0(i + 1) - 0.3, 2.5, 0.55, X0(i + 1) - 0.24, 3.2, 0.98, M['dark'], bevel=0.01)
box('TVScreen', X0(i + 1) - 0.31, 2.53, 0.58, X0(i + 1) - 0.305, 3.17, 0.95, M['screen'])
# 立燈、盆栽、掛鐘
cyl('LampBase', X0(i) + 0.35, 3.3, 0, 0.12, 0.03, M['dark']); cyl('LampPole', X0(i) + 0.35, 3.3, 0.03, 0.015, 1.4, M['dark'], seg=8)
cyl('LampShade', X0(i) + 0.35, 3.3, 1.43, 0.22, 0.3, M['lamp'], r2=0.14)
cyl('Pot_living', X0(i) + 0.33, 2.7, 0, 0.17, 0.32, M['pot'], r2=0.13)
for k in range(7):
    a = k * 0.9; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.16, location=(X0(i) + 0.33 + 0.12 * math.cos(a), 2.7 + 0.12 * math.sin(a), 0.5 + 0.12 * (k % 3)))
    o = bpy.context.active_object; o.name = 'Leaf'; o.scale = (1, 1, 1.3); o.data.materials.append(M['plant'])
    for p in o.data.polygons: p.use_smooth = True
cyl('ClockFace', cx + 0.6, RD - 0.02, 1.85, 0.18, 0.03, M['white']); bpy.data.objects['ClockFace'].rotation_euler = (math.pi / 2, 0, 0)
anchor('Spot_living', cx - 0.1, 0.95, 0, math.pi); anchor('Floor_living', cx - 0.2, 1.05, 0, 0.3)

# ---------- 廚房 ----------
i = 2; cx = CX(i)
# 流理台（靠後牆）：下櫃、檯面、水槽、瓦斯爐、吊櫃、磁磚牆
x0k, x1k = X0(i) + 0.1, X0(i + 1) - 0.8
box('WallTile', x0k, RD - 0.012, 0.9, x1k, RD, 1.55, M['tileW'], uv=2)
box('CounterBase', x0k, RD - 0.62, 0, x1k, RD - 0.02, 0.84, M['white'], bevel=0.01)
box('CounterTop', x0k - 0.02, RD - 0.65, 0.84, x1k + 0.02, RD - 0.01, 0.9, M['steel'], bevel=0.008)
for k in range(5): box('CabinetDoorLine', x0k + 0.45 * (k + 1) - 0.005, RD - 0.625, 0.05, x0k + 0.45 * (k + 1) + 0.005, RD - 0.62, 0.8, M['trim'])
box('Sink', x0k + 0.4, RD - 0.52, 0.8, x0k + 0.9, RD - 0.14, 0.905, M['dark'])
cyl('Faucet', x0k + 0.65, RD - 0.08, 0.9, 0.018, 0.3, M['steel'], seg=10)
box('Stove', x0k + 1.4, RD - 0.55, 0.9, x0k + 2.0, RD - 0.12, 0.93, M['dark'], bevel=0.006)
for dx in (0.15, 0.45): cyl('Burner', x0k + 1.4 + dx, RD - 0.33, 0.93, 0.09, 0.012, M['steel'])
teapot(x0k + 1.55, RD - 0.33, 0.94, M['steel'], 1.6)
box('UpperCabinet', x0k, RD - 0.36, 1.6, x1k, RD - 0.02, 2.25, M['white'], bevel=0.01)
# 冰箱（右後角）
box('Fridge', X0(i + 1) - 0.75, RD - 0.72, 0, X0(i + 1) - 0.1, RD - 0.05, 1.85, M['white'], bevel=0.03)
box('FridgeLine', X0(i + 1) - 0.75, RD - 0.725, 1.15, X0(i + 1) - 0.1, RD - 0.72, 1.17, M['dark'])
for z in (0.7, 1.4): box('FridgeHandle', X0(i + 1) - 0.7, RD - 0.76, z - 0.2, X0(i + 1) - 0.67, RD - 0.72, z + 0.2, M['steel'], bevel=0.005)
# 小餐桌＋兩張椅子
tx, ty = cx + 0.1, 1.55
box('DiningTop', tx - 0.55, ty - 0.4, 0.72, tx + 0.55, ty + 0.4, 0.76, M['light'], bevel=0.015)
for x in (tx - 0.48, tx + 0.48):
    for y in (ty - 0.33, ty + 0.33): box('DiningLeg', x - 0.03, y - 0.03, 0, x + 0.03, y + 0.03, 0.72, M['teak'])
anchor('Table_kitchen', tx, ty, 0.76)
for k, (x, face) in enumerate(((tx - 0.85, -math.pi / 2), (tx + 0.85, math.pi / 2))):
    fx = 1 if k == 0 else -1  # 椅子正面的方向（阿嬤坐左邊那張，面向 +x）
    box('ChairSeat', min(x - fx * 0.22, x + fx * 0.13), ty - 0.22, SEAT - 0.04, max(x - fx * 0.22, x + fx * 0.13), ty + 0.22, SEAT, M['teak'], bevel=0.015)
    bx = x - 0.2 if k == 0 else x + 0.2
    box('ChairBack', bx - 0.02, ty - 0.2, SEAT, bx + 0.02, ty + 0.2, 0.92, M['teak'], bevel=0.01)
    for dx in (-0.18, 0.18):
        lx = x + dx if dx * fx < 0 else x + dx * 0.4  # 前腳往內收，坐著的小腿碰不到
        for dy in (-0.18, 0.18): box('ChairLeg', lx - 0.02, ty + dy - 0.02, 0, lx + 0.02, ty + dy + 0.02, SEAT - 0.04, M['teak'])
anchor('Seat_Dining', tx - 0.9, ty, 0.0, math.pi / 2)
anchor('Spot_kitchen', tx - 0.1, 0.72, 0, math.pi); anchor('Floor_kitchen', cx + 0.95, 0.77, 0, -0.55)  # 餐桌前面的空地（不要在桌子底下）

# ---------- 臥室 ----------
i = 3; cx = CX(i)
bx0, bx1, by0 = cx - 0.8, cx + 0.8, RD - 2.1
box('BedFrame', bx0, by0, 0.1, bx1, RD - 0.08, 0.38, M['teak'], bevel=0.02)
box('Headboard', bx0 - 0.04, RD - 0.14, 0, bx1 + 0.04, RD - 0.06, 1.05, M['teak'], bevel=0.02)
blob('Mattress', ((bx0 + bx1) / 2, (by0 + RD - 0.1) / 2, 0.47), (1.55, 1.98, 0.2), M['sheet'], bevel=0.05)
blob('Quilt', ((bx0 + bx1) / 2, by0 + 0.1, 0.61), (1.62, 0.2, 0.1), M['quilt'], bevel=0.04)  # 棉被折好放在床尾
for dx in (-0.4, 0.4): blob('Pillow', (cx + dx, RD - 0.38, 0.62), (0.6, 0.36, 0.13), M['sheet'], bevel=0.06)
anchor('Bed_Top', cx, by0 + 1.0, 0.58, 0.0)  # 躺著：頭朝後牆
for x in (bx0, bx1): box('BedLeg', x - 0.03, by0, 0, x + 0.03, by0 + 0.06, 0.1, M['teak'])
box('Nightstand', bx1 + 0.12, RD - 0.55, 0, bx1 + 0.62, RD - 0.1, 0.55, M['light'], bevel=0.015)
cyl('NightLamp', bx1 + 0.5, RD - 0.2, 0.55, 0.07, 0.24, M['lamp'], r2=0.045)  # 小檯燈放後面角落
anchor('Table_bedroom', bx1 + 0.3, RD - 0.38, 0.55)  # 任務物品放床頭櫃前半
box('Wardrobe', X0(i) + 0.1, 1.9, 0, X0(i) + 0.7, 3.4, 2.0, M['light'], bevel=0.02)
box('WardrobeLine', X0(i) + 0.7, 2.645, 0.1, X0(i) + 0.705, 2.655, 1.9, M['trim'])
box('Rug_bed', cx - 1.0, by0 - 0.65, 0, cx + 1.0, by0 + 0.1, 0.012, M['rug'])
anchor('Spot_bedroom', bx1 + 0.37, RD - 1.0, 0, math.pi); anchor('Floor_bedroom', cx - 0.3, 0.95, 0, 0.6)
anchor('Robot_Home', CX(1) + 1.2, 0.55, 0, math.pi)

# 修改器套用、合併同材質（減少 draw call）
bpy.context.view_layer.update()
for o in list(sc.objects):
    if o.type == 'MESH':
        for p in o.data.polygons:
            if any(k in o.name for k in ('Seat', 'Back', 'Arm', 'Cushion', 'Pillow', 'Quilt', 'Mattress', 'Leaf', 'Teapot', 'Cup', 'Kettle', 'Lamp', 'Pot', 'Knob')): p.use_smooth = True
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'grandma_house_parts.blend'), compress=True)  # 家具還沒合併的版本（給穿模檢查用）
bpy.ops.object.select_all(action='DESELECT')
# 大門獨立成一個物件，轉軸在左邊的門框
leaf = [o for o in sc.objects if o.name.startswith(('FrontDoor', 'DoorPanel', 'DoorKnob'))]
with bpy.context.temp_override(active_object=leaf[0], selected_editable_objects=leaf, selected_objects=leaf): bpy.ops.object.join()
leaf = leaf[0]; leaf.name = 'DoorLeaf'; hinge = Vector((CX(0) - 0.48, RD - 0.06, 0)); mw = leaf.matrix_world.copy(); leaf.data.transform(Matrix.Translation(-hinge) @ mw); leaf.matrix_world = Matrix.Translation(hinge)
by_mat = {}
for o in sc.objects:
    if o.type == 'MESH' and o.data.materials and o != leaf: by_mat.setdefault(o.data.materials[0].name, []).append(o)
for name, objs in by_mat.items():
    if len(objs) < 2: continue
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs): bpy.ops.object.join()
    objs[0].name = 'House_' + name
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'grandma_house.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'grandma_house.glb'), export_format='GLB', export_yup=True, export_apply=True, export_image_format='JPEG', export_jpeg_quality=85)
json.dump(dict(seat=SEAT, frontY=0.7, doorY={'1': 2.1, '2': 2.1, '3': 1.45}, rooms=ROOMS, roomWidth=RW, roomDepth=RD, wallHeight=WH, roomCenterX={r: CX(i) for i, r in enumerate(ROOMS)}, anchors=anchors), open(os.path.join(OUT, 'grandma_house.json'), 'w'), ensure_ascii=False, indent=1)
print('HOUSE ok', len([o for o in sc.objects if o.type == 'MESH']), 'meshes', len(anchors), 'anchors')
