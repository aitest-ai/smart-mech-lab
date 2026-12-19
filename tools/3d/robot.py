# 居家機甲（原創）：圓潤的輪式居家機器人。各部位是分開的節點，動作在網頁用程式控制。
# 用法：python3 robot.py  → out/home_robot.glb、out/home_robot.blend
# 節點名稱（網頁會用到）：Robot（根）、Body、Head、FaceScreen（表情螢幕，UV 0～1）、
#   ArmL/ArmR（肩）、ForearmL/ForearmR（肘）、HandL/HandR、WheelL/WheelR、Tray（右手托盤，預設隱藏）、
#   Lights（側耳燈，可換顏色）
import bpy, bmesh, math, os
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, rgb, rough=0.4, metal=0.0, emit=None, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 2.0
    return m
SHELL = mat('Shell_White', (0.92, 0.91, 0.88), 0.32, coat=0.4)
TEAL = mat('Accent_Teal', (0.10, 0.42, 0.40), 0.4)
DARK = mat('Joint_Graphite', (0.10, 0.11, 0.12), 0.55)
RUBBER = mat('Tire_Rubber', (0.05, 0.05, 0.05), 0.85)
SCREEN = mat('Face_Screen', (0.02, 0.05, 0.06), 0.12, coat=1.0)
GLOW = mat('Ear_Glow', (0.3, 0.95, 0.88), 0.3, emit=(0.3, 0.95, 0.88))
TRAY = mat('Tray_Wood', (0.62, 0.43, 0.26), 0.55)

def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); e.empty_display_size = 0.05
    e.parent = parent; e.location = loc; return e
def finish(o, m, parent, bevel=0.0, subsurf=0, smooth=True):
    sc.collection.objects.link(o); o.data.materials.append(m); o.parent = parent
    if bevel: bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 4; bv.limit_method = 'ANGLE'
    if subsurf: s = o.modifiers.new('ss', 'SUBSURF'); s.levels = subsurf; s.render_levels = subsurf
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
def mesh_from(bm, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return bpy.data.objects.new(name, me)
def capsule(name, r, h, m, parent, loc=(0, 0, 0), seg=32, sx=1, sy=1):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    for v in bm.verts:
        v.co.z += (h / 2 - r) * (1 if v.co.z > 0 else -1); v.co.x *= sx; v.co.y *= sy
    o = mesh_from(bm, name); o.location = loc; return finish(o, m, parent)
def cyl(name, r, h, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), seg=40, bevel=0.01, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = mesh_from(bm, name); o.location = loc; o.rotation_euler = rot; return finish(o, m, parent, bevel=bevel)
def rbox(name, size, m, parent, loc=(0, 0, 0), bevel=0.04, subsurf=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = mesh_from(bm, name); o.location = loc; return finish(o, m, parent, bevel=bevel, subsurf=subsurf)

# 機器人面向 -Y（和阿嬤一樣），總高約 1.12 m，底盤直徑 0.56 m
R = empty('Robot')
# 底盤：深灰圓台＋青綠色飾環＋兩個側輪（前後各一個小萬向輪藏在底下）
base = cyl('Base', 0.27, 0.16, DARK, R, loc=(0, 0, 0.115), r2=0.24, bevel=0.02)
cyl('BaseRing', 0.275, 0.025, TEAL, R, loc=(0, 0, 0.17), bevel=0.006)
for nm, sx in (('WheelL', 1), ('WheelR', -1)):
    w = empty(nm, R, (sx * 0.25, 0, 0.085))
    cyl(nm + '_Tire', 0.085, 0.06, RUBBER, w, rot=(0, math.pi / 2, 0), bevel=0.012)
    cyl(nm + '_Hub', 0.05, 0.065, TEAL, w, rot=(0, math.pi / 2, 0), bevel=0.006)
for y in (-0.17, 0.17): cyl('Caster', 0.03, 0.03, RUBBER, R, loc=(0, y, 0.03), rot=(0, math.pi / 2, 0), bevel=0.006)
# 身體：上窄下寬的蛋形外殼，腰部一圈青綠色
B = empty('Body', R, (0, 0, 0.19))
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1)
for v in bm.verts:
    z = v.co.z; k = 0.21 + 0.03 * (1 - z) * 0.5
    v.co = Vector((v.co.x * k, v.co.y * k * 0.9, (z + 1) * 0.25))
body = finish(mesh_from(bm, 'Torso'), SHELL, B)
cyl('Belt', 0.232, 0.05, TEAL, B, loc=(0, 0, 0.2), r2=0.226, bevel=0.008)
# 胸口：圓形狀態燈
cyl('ChestLight', 0.035, 0.02, GLOW, B, loc=(0, -0.205, 0.33), rot=(math.pi / 2, 0, 0), bevel=0.004)
# 頸部
cyl('Neck', 0.07, 0.09, DARK, B, loc=(0, 0, 0.52), bevel=0.01)
# 頭：圓角方形，正面是深色玻璃螢幕（表情）
H = empty('Head', B, (0, 0, 0.56))
rbox('Skull', (0.40, 0.31, 0.29), SHELL, H, loc=(0, 0, 0.15), bevel=0.06, subsurf=2)
# 螢幕：微彎的面，UV 0～1 給網頁畫表情
bm = bmesh.new(); W, Hh, n = 0.32, 0.19, 24
uv = bm.loops.layers.uv.new('UVMap')
grid = [[bm.verts.new((-W / 2 + W * i / n, -0.158 - 0.02 * (1 - ((i / n - 0.5) * 2) ** 2), 0.15 - Hh / 2 + Hh * j / 8)) for j in range(9)] for i in range(n + 1)]
for i in range(n):
    for j in range(8):
        f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
        for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = (a / n, b / 8)
screen = finish(mesh_from(bm, 'FaceScreen'), SCREEN, H)
# 螢幕外框
rbox('Visor', (0.35, 0.02, 0.22), DARK, H, loc=(0, -0.152, 0.15), bevel=0.03, subsurf=1)
# 側耳燈（Lights），網頁會換顏色表示狀態
L = empty('Lights', H)
for sx in (-1, 1): cyl('Ear', 0.055, 0.03, GLOW, L, loc=(sx * 0.205, 0, 0.15), rot=(0, math.pi / 2, 0), bevel=0.006)
# 手臂：肩關節球＋上臂＋前臂＋圓手
for nm, sx in (('L', 1), ('R', -1)):
    S = empty('Arm' + nm, B, (sx * 0.235, 0, 0.40))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.055, segments=24, ring_count=12); sh = bpy.context.active_object
    sh.name = 'Shoulder' + nm; sh.data.materials.append(TEAL); sh.parent = S
    for p in sh.data.polygons: p.use_smooth = True
    capsule('Upper' + nm, 0.04, 0.22, SHELL, S, loc=(sx * 0.02, 0, -0.12))
    F = empty('Forearm' + nm, S, (sx * 0.02, 0, -0.23))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.038, segments=20, ring_count=10); el = bpy.context.active_object
    el.name = 'Elbow' + nm; el.data.materials.append(DARK); el.parent = F
    for p in el.data.polygons: p.use_smooth = True
    capsule('Lower' + nm, 0.037, 0.2, SHELL, F, loc=(0, 0, -0.1))
    Hd = empty('Hand' + nm, F, (0, 0, -0.21))
    capsule('Palm' + nm, 0.045, 0.1, TEAL, Hd, loc=(0, 0, -0.03), sy=0.7)
# 托盤：右手的木托盤（遞東西時才出現）
T = empty('Tray', bpy.data.objects['HandR'], (0, -0.12, -0.05))
rbox('TrayBoard', (0.24, 0.18, 0.015), TRAY, T, bevel=0.006)
for x, y, sx_, sy_ in ((0, 0.09, 0.24, 0.012), (0, -0.09, 0.24, 0.012), (0.12, 0, 0.012, 0.18), (-0.12, 0, 0.012, 0.18)):
    rbox('TrayRim', (sx_, sy_, 0.03), TRAY, T, loc=(x, y, 0.015), bevel=0.004)

# 修改器套用到網格（GLB 只要成品）
bpy.context.view_layer.update()
for o in list(sc.objects):
    if o.type == 'MESH' and o.modifiers:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'home_robot.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'home_robot.glb'), export_format='GLB', export_yup=True, export_apply=True)
tri = sum(len(o.data.polygons) for o in sc.objects if o.type == 'MESH')
print('ROBOT ok faces', tri)
