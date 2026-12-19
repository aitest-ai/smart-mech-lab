# 居家機甲 v2（原創）：曲面一體成形的居家照護機器人。
# 外形：寬底座 → 細腰柱 → 圓潤的胸腔 → 圓角膠囊頭（整片黑色玻璃面罩），比例偏可愛但不是氣球人。
# 用法：python3 robot.py → out/home_robot.glb、out/home_robot.blend
# 網頁會用到的節點（名稱不能改）：Robot、Body、Head、FaceScreen（表情，UV 0～1）、Lights（耳燈）、
#   ArmL/ArmR（肩）、ForearmL/ForearmR（肘）、HandL/HandR、WheelL/WheelR、Tray（右手托盤，預設隱藏）
# 會被換色的材質：Shell_White（機身）、Accent_Teal（徽章）、Joint_Graphite（底盤）
import bpy, bmesh, math, os
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, rgb, rough=0.4, metal=0.0, emit=None, coat=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.05
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 3.0
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    return m
SHELL = mat('Shell_White', (0.86, 0.85, 0.82), 0.28, coat=0.6)
ACCENT = mat('Accent_Teal', (0.07, 0.36, 0.34), 0.35, coat=0.3)
JOINT = mat('Joint_Graphite', (0.07, 0.075, 0.085), 0.45, metal=0.2)
RUBBER = mat('Tire_Rubber', (0.03, 0.03, 0.03), 0.85)
SCREEN = mat('Face_Screen', (0.01, 0.02, 0.025), 0.1, coat=1.0)
GLASS = mat('Visor_Glass', (0.6, 0.75, 0.8), 0.04, alpha=0.12)
GLOW = mat('Ear_Glow', (0.35, 0.95, 0.88), 0.3, emit=(0.35, 0.95, 0.88))
WOOD = mat('Tray_Wood', (0.58, 0.39, 0.22), 0.5)
PILLBOX = mat('Pillbox_White', (0.95, 0.95, 0.93), 0.35)

def spow(c, p): return math.copysign(abs(c) ** p, c)
def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
def link(o, m, parent=None):
    sc.collection.objects.link(o)
    if m: o.data.materials.append(m)
    o.parent = parent; smooth(o); return o
def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); e.empty_display_size = 0.04
    e.parent = parent; e.location = loc; return e
def sq(name, m, parent, rx, ry, rz, nxy=2.0, nz=2.0, loc=(0, 0, 0), prof=None, U=64, V=40, vrange=(-math.pi / 2, math.pi / 2), keep=None, uv=False, offset=0.0):
    """超橢球（圓角方體到圓球都做得出來）。prof(t)：高度 t∈[0,1] 的寬度倍率，用來做上寬下窄的外形。
    keep(x,y,z)：只留下面的中心點符合條件的面（用來切出面罩）。offset：沿法線往外推。"""
    bm = bmesh.new(); grid = []
    for j in range(V + 1):
        v = vrange[0] + (vrange[1] - vrange[0]) * j / V; row = []
        for i in range(U):
            u = -math.pi + 2 * math.pi * i / U
            cv, sv = spow(math.cos(v), 2 / nz), spow(math.sin(v), 2 / nz)
            x, y, z = rx * cv * spow(math.cos(u), 2 / nxy), ry * cv * spow(math.sin(u), 2 / nxy), rz * sv
            k = prof((z / rz + 1) / 2) if prof else 1.0
            row.append(bm.verts.new((x * k, y * k, z)))
        grid.append(row)
    faces = []
    for j in range(V):
        for i in range(U):
            a, b, c, d = grid[j][i], grid[j][(i + 1) % U], grid[j + 1][(i + 1) % U], grid[j + 1][i]
            try: faces.append(bm.faces.new((a, b, c, d)))
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.normal_update()
    if keep:
        dead = [f for f in bm.faces if not keep(*f.calc_center_median())]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
    if offset:
        bm.normal_update()
        for vtx in bm.verts: vtx.co += vtx.normal * offset
    if uv:  # 正面投影的 UV（給表情螢幕）
        lay = bm.loops.layers.uv.new('UVMap')
        xs = [vv.co.x for vv in bm.verts]; zs = [vv.co.z for vv in bm.verts]
        x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
        for f in bm.faces:
            for l in f.loops: l[lay].uv = ((l.vert.co.x - x0) / (x1 - x0), (l.vert.co.z - z0) / (z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.location = loc; return link(o, m, parent)
def tube(name, m, parent, p0, p1, r0, r1=None, n=2.0, seg=40, ring=14, cap=True):
    """兩點之間的圓角管（上臂、前臂、手指）：兩端是半球，中段可以漸粗漸細"""
    r1 = r0 if r1 is None else r1
    p0, p1 = Vector(p0), Vector(p1); L = (p1 - p0).length; mid = (p0 + p1) / 2
    def prof(t): return (r0 + (r1 - r0) * t) / max(r0, r1)
    o = sq(name, m, parent, max(r0, r1), max(r0, r1), L / 2 + max(r0, r1) * 0.6, nxy=n, nz=2.4, prof=prof, U=seg, V=ring)
    o.location = mid; o.rotation_euler = (Vector((0, 0, 1)).rotation_difference(p1 - p0)).to_euler()
    return o

# 機器人面向 -Y，總高約 1.15 m
R = empty('Robot')
# ---------- 底座：深灰圓盤＋青綠色緩衝環＋底部燈帶 ----------
sq('Base', JOINT, R, 0.27, 0.27, 0.075, nxy=2.0, nz=3.2, loc=(0, 0, 0.105))
sq('Bumper', ACCENT, R, 0.282, 0.282, 0.022, nxy=2.0, nz=2.6, loc=(0, 0, 0.11))
sq('BaseTop', SHELL, R, 0.235, 0.235, 0.03, nxy=2.0, nz=3.0, loc=(0, 0, 0.17))
sq('UnderGlow', GLOW, R, 0.25, 0.25, 0.008, nxy=2.0, nz=2.0, loc=(0, 0, 0.035))
for nm, sx in (('WheelL', 1), ('WheelR', -1)):
    w = empty(nm, R, (sx * 0.17, 0, 0.07))
    o = sq(nm + '_Tire', RUBBER, w, 0.07, 0.07, 0.028, nxy=2, nz=3, U=40, V=10); o.rotation_euler = (0, math.pi / 2, 0)
    o = sq(nm + '_Hub', ACCENT, w, 0.035, 0.035, 0.03, nxy=2, nz=3, U=24, V=8); o.rotation_euler = (0, math.pi / 2, 0)
# ---------- 身體 ----------
B = empty('Body', R, (0, 0, 0.19))
# 腰柱：深灰、上粗下細，三道細環
sq('Waist', JOINT, B, 0.085, 0.075, 0.13, nxy=2.0, nz=6, loc=(0, 0, 0.11), prof=lambda t: 0.78 + 0.22 * t)
for z in (0.06, 0.11, 0.16): sq('WaistRib', JOINT, B, 0.088 + z * 0.12, 0.078 + z * 0.1, 0.006, nxy=2, nz=2, loc=(0, 0, z), U=40, V=6)
# 胸腔：上寬下窄的圓角體，正面微微前凸
torso_c = Vector((0, 0, 0.42))
def torso_prof(t): return 0.70 + 0.30 * math.sin(min(1.0, t * 1.25) * math.pi / 2)
sq('Torso', SHELL, B, 0.215, 0.165, 0.2, nxy=2.7, nz=2.3, loc=torso_c, prof=torso_prof)
# 腰線：胸腔下緣一圈深灰細縫（假的分件線）
sq('TorsoSeam', JOINT, B, 0.168, 0.13, 0.008, nxy=2.7, nz=2, loc=(0, 0, 0.29), U=48, V=6)
# 胸前徽章板（會被換色）＋狀態燈環
badge = sq('ChestBadge', ACCENT, B, 0.075, 0.03, 0.055, nxy=2.4, nz=2.4, loc=(0, -0.152, 0.44))
sq('ChestRing', GLOW, B, 0.026, 0.012, 0.026, nxy=2, nz=2, loc=(0, -0.181, 0.445), U=32, V=12)
sq('ChestDot', SHELL, B, 0.014, 0.012, 0.014, nxy=2, nz=2, loc=(0, -0.186, 0.445), U=24, V=10)
# 背後：白色電池蓋（和機身同色，背面看起來乾淨，不像第二張臉）＋一條直的狀態燈
sq('Backpack', SHELL, B, 0.13, 0.06, 0.13, nxy=2.6, nz=2.6, loc=(0, 0.13, 0.44))
sq('BackStrip', GLOW, B, 0.008, 0.01, 0.07, nxy=2, nz=3, loc=(0, 0.19, 0.44), U=16, V=10)
# 頸部
sq('Neck', JOINT, B, 0.055, 0.05, 0.05, nxy=2, nz=4, loc=(0, 0, 0.63))
for z in (0.605, 0.645): sq('NeckRib', JOINT, B, 0.06, 0.055, 0.005, nxy=2, nz=2, loc=(0, 0, z), U=32, V=6)
# ---------- 頭：白色頭殼＋整片黑色玻璃面罩 ----------
H = empty('Head', B, (0, 0, 0.66))
hc = Vector((0, 0, 0.15)); HR = (0.2, 0.16, 0.135); HN = (2.9, 2.6)
def panel(name, m, parent, w, h, push, uv=False, n=5.0, R=24, T=96):
    """貼著頭殼正面的圓角矩形曲面板（面罩）：同心圈網格，邊緣很平滑"""
    rx, ry, rz = HR; a, c = HN
    def surf_y(x, z):
        t = max(0.0, 1 - abs(z / rz) ** c) ** (a / c) - abs(x / rx) ** a
        return -ry * max(t, 1e-6) ** (1 / a)
    bm = bmesh.new(); rings = []
    ctr = bm.verts.new((0, surf_y(0, 0) - push, 0))
    for i in range(1, R + 1):
        r = i / R; row = []
        for j in range(T):
            th = 2 * math.pi * j / T
            cx, cz = spow(math.cos(th), 2 / n), spow(math.sin(th), 2 / n)
            x, z = r * cx * w / 2, r * cz * h / 2
            row.append(bm.verts.new((x, surf_y(x, z) - push, z)))
        rings.append(row)
    for j in range(T): bm.faces.new((ctr, rings[0][j], rings[0][(j + 1) % T]))
    for i in range(R - 1):
        for j in range(T):
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % T], rings[i][(j + 1) % T]))
    if uv:
        lay = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            for l in f.loops: l[lay].uv = (l.vert.co.x / w + 0.5, l.vert.co.z / h + 0.5)
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.location = hc; return link(o, m, parent)
sq('Skull', SHELL, H, *HR, nxy=HN[0], nz=HN[1], loc=hc)
# 面罩：深灰外框＋黑色螢幕（螢幕的 UV 是 0～1，網頁在上面畫表情）
panel('VisorRim', JOINT, H, 0.33, 0.2, 0.003)
panel('FaceScreen', SCREEN, H, 0.3, 0.17, 0.006, uv=True)
# 耳朵：白色圓盤＋發光環（Lights 會換顏色）
L = empty('Lights', H)
for sx in (-1, 1):
    o = sq('EarCap', SHELL, H, 0.05, 0.05, 0.022, nxy=2, nz=2.6, loc=(sx * 0.2, 0.0, 0.15), U=40, V=12); o.rotation_euler = (0, math.pi / 2, 0)
    o = sq('EarGlow', GLOW, L, 0.034, 0.034, 0.008, nxy=2, nz=2, loc=(sx * 0.222, 0.0, 0.15), U=32, V=8); o.rotation_euler = (0, math.pi / 2, 0)
# 頭頂的小天線（可愛的點綴）
tube('Antenna', JOINT, H, (0.05, 0.02, 0.28), (0.075, 0.03, 0.36), 0.007, 0.006, seg=16, ring=8)
sq('AntennaTip', ACCENT, H, 0.022, 0.022, 0.022, nxy=2, nz=2, loc=(0.077, 0.031, 0.37), U=24, V=12)
# ---------- 手臂 ----------
for nm, sx in (('L', 1), ('R', -1)):
    S = empty('Arm' + nm, B, (sx * 0.225, 0, 0.53))
    sq('Shoulder' + nm, JOINT, S, 0.045, 0.045, 0.045, U=32, V=16)
    o = sq('ShoulderCap' + nm, SHELL, S, 0.07, 0.072, 0.065, nxy=2.4, nz=2.4, loc=(sx * 0.012, 0, 0.012), vrange=(-0.25, math.pi / 2))
    out = Vector((sx * 0.13, 0, -1)).normalized()  # 手臂略微張開，不會穿過身體
    e = out * 0.2
    tube('Upper' + nm, SHELL, S, out * 0.03, e - out * 0.015, 0.036, 0.032)
    F = empty('Forearm' + nm, S, e)
    sq('Elbow' + nm, JOINT, F, 0.034, 0.034, 0.034, U=28, V=14)
    w = out * 0.18
    tube('Lower' + nm, SHELL, F, out * 0.02, w - out * 0.01, 0.033, 0.042)
    sq('Cuff' + nm, ACCENT, F, 0.046, 0.046, 0.012, nxy=2, nz=2.4, loc=w - out * 0.012, U=32, V=8)
    Hd = empty('Hand' + nm, F, w)
    sq('Palm' + nm, JOINT, Hd, 0.038, 0.03, 0.04, nxy=2.6, nz=2.6, loc=(0, 0, -0.035), U=28, V=14)
    # 三根手指：兩根在前、一根拇指在內側，微彎
    for k, (fx, fy) in enumerate(((sx * 0.018, -0.016), (sx * -0.018, -0.016))):
        tube(f'Finger{nm}{k}', JOINT, Hd, (fx, fy, -0.065), (fx, fy - 0.012, -0.105), 0.011, 0.01, seg=16, ring=8)
        sq(f'FingerTip{nm}{k}', SHELL, Hd, 0.012, 0.012, 0.012, U=16, V=8, loc=(fx, fy - 0.016, -0.112))
    tube(f'Thumb{nm}', JOINT, Hd, (sx * -0.03, 0.012, -0.05), (sx * -0.04, 0.0, -0.085), 0.011, 0.01, seg=16, ring=8)
# ---------- 托盤（右手，遞東西時出現）：手臂往前舉起時托盤是水平的 ----------
T = empty('Tray', bpy.data.objects['HandR'], (0, -0.02, -0.11))
T.rotation_euler = (math.pi / 2, 0, 0)
sq('TrayBoard', WOOD, T, 0.13, 0.1, 0.008, nxy=3.5, nz=2, U=40, V=6)
sq('TrayRim', WOOD, T, 0.135, 0.105, 0.018, nxy=3.5, nz=8, loc=(0, 0, 0.012), keep=lambda x, y, z: abs(x) > 0.118 or abs(y) > 0.088, U=48, V=8)
# 托盤上的藥盒（白盒、青綠蓋）
sq('Pillbox', PILLBOX, T, 0.05, 0.035, 0.018, nxy=4, nz=4, loc=(0, 0, 0.028), U=32, V=8)
sq('PillboxLid', ACCENT, T, 0.052, 0.037, 0.006, nxy=4, nz=3, loc=(0, 0, 0.047), U=32, V=6)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'home_robot.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'home_robot.glb'), export_format='GLB', export_yup=True, export_apply=True)
print('ROBOT v2 faces', sum(len(o.data.polygons) for o in sc.objects if o.type == 'MESH'))
