import re
# 阿嬤角色：從 3dcodeverse-lab 的 taiwan-oldman-review 0.3.0（MakeHuman CC0 長者）改成女性長者。
# 用法：python3 grandma.py  → out/grandma.blend、out/grandma.glb、out/grandma.json
# 素材：MakeHuman / MPFB2 的 CC0 體型目標（universal 與 asian、female-old 對 male-old 的差）。
import bpy, bmesh, math, json, os, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'src/taiwan-oldman-review.blend'))
sc = bpy.context.scene
A = bpy.data.objects['RootRig_oldman']
BODY = bpy.data.objects['TrueMPFBBody_oldman']

# ---------- 1. 拿掉帽子、手機、燈光、相機 ----------
for o in list(bpy.data.objects):
    if o.name.startswith('V27_oldman_') or o.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(o, do_unlink=True)
A.data.pose_position = 'REST'; bpy.context.view_layer.update()

# ---------- 2. 身體改成女性長者 ----------
_src = open(os.path.join(HERE, 'people.py')).read(); import gzip; MT = os.path.join(HERE, 'mpfb2/src/mpfb/data/targets/macrodetails')
exec(_src[_src.index('def tgt(name):'):_src.index('P = {')], globals())
dl_mh = 0.75 * shape('male', 0.95) + 0.25 * shape('male', 0.95, weight='maxweight') - shape('male', 1)  # 阿公：男性長者、體型比較壯           # MakeHuman 座標（Y 朝上，單位 dm）
delta = np.stack([dl_mh[:, 0], -dl_mh[:, 2], dl_mh[:, 1]], 1) * 0.1  # Blender：Z 朝上，單位 m
def coords(me):
    a = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def add_all_keys(me, d):
    """把位移加到 basis 和每一個 shape key（表情鍵存的是絕對座標）"""
    if me.shape_keys:
        for kb in me.shape_keys.key_blocks:
            a = np.zeros(len(kb.data) * 3); kb.data.foreach_get('co', a); kb.data.foreach_set('co', (a.reshape(-1, 3) + d).ravel())
    a = coords(me); me.vertices.foreach_set('co', (a + d).ravel()); me.update()
body0 = coords(BODY.data)
assert len(body0) == 13380, len(body0)
h0 = body0[:, 2].max() - body0[:, 2].min()
tree = cKDTree(body0)

# 其他依附在身上的網格：用最近的身體頂點平均位移來跟著變形；眼睛、牙齒、舌頭整塊平移
deps = {}
for o in bpy.data.objects:
    if o.type != 'MESH' or o == BODY: continue
    c = coords(o.data)
    if any(k in o.name for k in ('high-poly', 'teeth', 'tongue')):
        _, idx = tree.query(c.mean(0), k=24); deps[o.name] = np.repeat(delta[idx].mean(0)[None], len(c), 0)
    else:
        dist, idx = tree.query(c, k=8); w = 1 / (dist + 1e-4); w /= w.sum(1, keepdims=True)
        deps[o.name] = (delta[idx] * w[..., None]).sum(1)
add_all_keys(BODY.data, delta)
for n, d in deps.items(): add_all_keys(bpy.data.objects[n].data, d)
body1 = coords(BODY.data)
h1 = body1[:, 2].max() - body1[:, 2].min()
# 腳底貼地：整體下移讓最低點維持 0
dz = body0[:, 2].min() - body1[:, 2].min()

# 骨頭的位置也跟著身體移動（關節附近頂點的平均位移）
bpy.context.view_layer.objects.active = A; A.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for eb in A.data.edit_bones:
    for end in ('head', 'tail'):
        p = np.array(getattr(eb, end)); _, idx = tree.query(p, k=30)
        setattr(eb, end, Vector(p + delta[idx].mean(0)))
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- 3. 衣服、頭髮、拖鞋 ----------
def mat(name, rgb, rough=0.7, img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough
    if img:
        tx = m.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = img
        m.node_tree.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    else: bs.inputs['Base Color'].default_value = (*rgb, 1)
    return m
def floral(size=512):
    """阿公的格子襯衫：淺藍底、深藍和白色格線"""
    import cairocffi as cairo
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, size, size); c = cairo.Context(s); c.set_source_rgb(0.62, 0.74, 0.84); c.paint()
    for k in range(4):
        for col, off, w in (((0.16, 0.28, 0.46), 0, 26), ((0.95, 0.96, 0.96), 60, 10)):
            c.set_source_rgba(*col, 0.62); c.rectangle(k * 128 + off, 0, w, size); c.fill(); c.rectangle(0, k * 128 + off, size, w); c.fill()
    p = os.path.join(OUT, 'grandpa_shirt.png'); s.write_to_png(p); img = bpy.data.images.load(p); img.pack(); return img
shirt = next(o for o in bpy.data.objects if 'basic_tuc' in o.name)
pants = next(o for o in bpy.data.objects if 'wool_pants' in o.name)
hair = bpy.data.objects['HairFitted_oldman']
shoes = next(o for o in bpy.data.objects if 'shoes03' in o.name)
# 鞋子裡面的腳掌皮膚刪掉：不然擺姿勢時皮膚會從鞋面穿出來（破圖）
def hide_feet_in_shoes():
    import bmesh as _bm
    gi = {g.index for g in BODY.vertex_groups if g.name.split('_')[0] in ('foot', 'ball') or g.name.startswith(('toe', 'big_toe', 'thumb_toe'))}
    top = max(v.co.z for v in shoes.data.vertices) - 0.02  # 鞋口下面一點
    bm = _bm.new(); bm.from_mesh(BODY.data); dl = bm.verts.layers.deform.active; kill = []
    for v in bm.verts:
        w = sum(x for k, x in v[dl].items() if k in gi)
        if w > 0.5 and v.co.z < top: kill.append(v)
    _bm.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(BODY.data); bm.free(); print('FEET removed', len(kill))
hide_feet_in_shoes()
def tuck_shoes():
    """褲管蓋住的鞋口往腳踝收，才不會從褲管後面穿出來"""
    pz = min((pants.matrix_world @ v.co).z for v in pants.data.vertices); W = shoes.matrix_world; I = W.inverted()
    for s in 'lr':
        c = A.matrix_world @ A.data.bones['foot_' + s].head_local
        for v in shoes.data.vertices:
            p = W @ v.co
            if (p.x > 0) == (s == 'l') and p.z > pz - 0.005: k = min(0.6, 0.2 + (p.z - pz) * 9); v.co = I @ Vector((p.x + (c.x - p.x) * k, p.y + (c.y - p.y) * k, p.z))
tuck_shoes()
shirt.data.materials.clear(); shirt.data.materials.append(mat('Grandma_Blouse', None, 0.8, floral()))
# 碎花縮小一點：把衣服的 UV 放大 3.4 倍（貼圖是無縫的）
for l in shirt.data.uv_layers.active.data: l.uv = l.uv * 3.4
pants.data.materials.clear(); pants.data.materials.append(mat('Grandma_Pants', (0.42, 0.36, 0.27), 0.85))

# 頭髮：灰白短燙髮，從頭頂往外略為蓬鬆
hc = Vector(coords(hair.data).mean(0))
for kb in ([*hair.data.shape_keys.key_blocks] if hair.data.shape_keys else []):
    for v in kb.data: v.co = hc + (v.co - hc) * Vector((1.0, 1.0, 1.0))
for v in hair.data.vertices: v.co = hc + (v.co - hc) * Vector((1.0, 1.0, 1.0))
hm = hair.material_slots[0].material
try: hm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.65
except Exception: pass

# 老花眼鏡：細金屬圓框，掛在頭骨
def glasses():
    bm = bmesh.new()
    head = A.data.bones['head']; hz = head.head_local.z
    eyes = bpy.data.objects[next(n for n in deps if 'high-poly' in n)]
    ec = Vector(coords(eyes.data).mean(0)); ex = abs(coords(eyes.data)[:, 0]).max() * 0.55
    for sx in (-1, 1):
        r = bmesh.ops.create_circle(bm, cap_ends=False, radius=0.021, segments=28)
        for v in r['verts']: v.co = Vector((v.co.x + sx * ex, ec.y - 0.016, ec.z + v.co.y))
    bridge = [bm.verts.new((-ex + 0.021, ec.y - 0.016, ec.z + 0.004)), bm.verts.new((ex - 0.021, ec.y - 0.016, ec.z + 0.004))]
    bm.edges.new(bridge)
    for sx in (-1, 1):
        a = bm.verts.new((sx * (ex + 0.021), ec.y - 0.016, ec.z + 0.006)); b = bm.verts.new((sx * (ex + 0.03), ec.y + 0.07, ec.z + 0.01)); bm.edges.new((a, b))
    me = bpy.data.meshes.new('Grandma_Glasses'); bm.to_mesh(me)
    o = bpy.data.objects.new('Grandma_Glasses', me); sc.collection.objects.link(o)
    sk = o.modifiers.new('skin', 'SKIN')
    for v in o.data.skin_vertices[0].data: v.radius = (0.0012, 0.0012)
    o.data.materials.append(mat('Glasses_Gold', (0.75, 0.62, 0.38), 0.3))
    bpy.context.view_layer.objects.active = o
    with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='skin')
    o.parent = A; o.parent_type = 'BONE'; o.parent_bone = 'head'
    o.matrix_parent_inverse = (A.matrix_world @ Matrix.Translation(A.data.bones['head'].tail_local)).inverted()
    return o

# ---------- 4. 姿勢與動作 ----------
# ---------- 手臂分段扭轉：手肘只負責彎，手掌翻面的角度從手肘到手腕慢慢分散（上臂同理） ----------
TWN = 3
def add_twist_bones():
    bpy.context.view_layer.objects.active = A; pp = A.data.pose_position
    with bpy.context.temp_override(object=A, active_object=A, selected_objects=[A]):
        bpy.ops.object.mode_set(mode='EDIT')
        for s in 'lr':
            for seg in ('upperarm', 'lowerarm'):
                b = A.data.edit_bones[f'{seg}_{s}']; h, t = b.head.copy(), b.tail.copy(); ro = b.roll
                if seg == 'lowerarm': t = A.data.edit_bones['hand_' + s].head.copy()
                else: t = A.data.edit_bones['lowerarm_' + s].head.copy()
                for i in range(seg == 'lowerarm', TWN + 1):  # 上臂多一節 tw0，讓肩膀那端不跟著轉
                    e = A.data.edit_bones.new(f'{seg}_tw{i}_{s}'); e.head = h.lerp(t, i / TWN * 0.9); e.tail = e.head + (t - h).normalized() * 0.04; e.roll = ro; e.parent = b; e.use_connect = False
        bpy.ops.object.mode_set(mode='OBJECT')
    for o in (BODY, shirt):
        T = A.matrix_world.inverted() @ o.matrix_world
        for s in 'lr':
            for seg, nxt in (('upperarm', 'lowerarm_'), ('lowerarm', 'hand_')):
                g = o.vertex_groups.get(f'{seg}_{s}')
                if not g: continue
                h = A.data.bones[f'{seg}_{s}'].head_local; d = A.data.bones[nxt + s].head_local - h; L = d.length; d = d.normalized()
                G = ([g] if seg == 'lowerarm' else []) + [o.vertex_groups.new(name=f'{seg}_tw{i}_{s}') for i in range(seg == 'lowerarm', TWN + 1)]
                for v in o.data.vertices:
                    w = next((x.weight for x in v.groups if x.group == g.index), 0)
                    if w <= 0: continue
                    f = max(0, min(1, ((T @ v.co) - h).dot(d) / L)); f = f * TWN; i = min(TWN - 1, int(f)); r = f - i
                    g.remove([v.index])
                    if 1 - r > 1e-3: G[i].add([v.index], w * (1 - r), 'REPLACE')
                    if r > 1e-3: G[i + 1].add([v.index], w * r, 'REPLACE')
add_twist_bones()
# 上背原本是一整根骨頭，彎不起來：切成兩節（spine_03 下半、spine_04 上半），鎖骨和脖子接在上面那節
def add_upper_back():
    bpy.context.view_layer.objects.active = A
    with bpy.context.temp_override(object=A, active_object=A, selected_objects=[A]):
        bpy.ops.object.mode_set(mode='EDIT'); E = A.data.edit_bones; b = E['spine_03']; h = b.head.copy(); t = E['neck_01'].head.copy()
        e = E.new('spine_04'); e.head = h.lerp(t, 0.45); e.tail = t; e.roll = b.roll; e.parent = b; e.use_connect = False
        for c in list(b.children):
            if c.name != 'spine_04': c.use_connect = False; c.parent = e
        bpy.ops.object.mode_set(mode='OBJECT')
    z0, z1 = h.z + (t.z - h.z) * 0.2, h.z + (t.z - h.z) * 0.72
    for o in (BODY, shirt):
        g = o.vertex_groups.get('spine_03'); T = A.matrix_world.inverted() @ o.matrix_world; n = o.vertex_groups.new(name='spine_04')
        for v in o.data.vertices:
            w = next((x.weight for x in v.groups if x.group == g.index), 0)
            if w <= 0: continue
            f = max(0, min(1, ((T @ v.co).z - z0) / (z1 - z0))); f = f * f * (3 - 2 * f)
            if f < 1: g.add([v.index], w * (1 - f), 'REPLACE')
            else: g.remove([v.index])
            if f > 0: n.add([v.index], w * f, 'REPLACE')
add_upper_back()
A.data.pose_position = 'POSE'
bpy.context.view_layer.objects.active = A
# 原本模型自帶「三七步」站姿動畫會偷偷混進每個姿勢（骨盆歪 13 度），一定要先關掉
if A.animation_data:
    A.animation_data.action = None
    for _t in list(A.animation_data.nla_tracks): A.animation_data.nla_tracks.remove(_t)
PB = A.pose.bones
def reset():
    for pb in PB: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()
def rot(name, axis, deg, about='head'):
    """以骨架座標的軸（X 向左、Y 向後、Z 向上）轉動一根骨頭，子骨頭一起動"""
    pb = PB[name]; M = pb.matrix.copy(); p = M.to_translation() if about == 'head' else about
    R = Matrix.Rotation(math.radians(deg), 4, Vector(axis).normalized())
    pb.matrix = Matrix.Translation(p) @ R @ Matrix.Translation(-p) @ M
    bpy.context.view_layer.update()
def move(name, d):
    pb = PB[name]; M = pb.matrix.copy(); M.translation += Vector(d); pb.matrix = M; bpy.context.view_layer.update()
def lowest():
    dg = bpy.context.evaluated_depsgraph_get(); z = 9
    for o in (BODY, shoes, pants):
        e = o.evaluated_get(dg); m = e.to_mesh(); W = e.matrix_world
        z = min(z, min((W @ v.co).z for v in m.vertices)); e.to_mesh_clear()
    return z
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
# 符號：四肢朝下的骨頭繞 X 轉負角度＝往前抬；脊椎繞 X 轉正角度＝往前彎
DROP = 15
def tilt(deg):
    """骨盆往後坐正（腰才不會往前凹、屁股往後翹）；要在擺腿之前做"""
    global PITCH
    PITCH = -deg; rot('pelvis', X, -deg)
def back(curl=1.0, look=4, fwd=14, drop=None):
    """長者的背：從腰到上背慢慢圓起來；肩膀放鬆往下、往前；頭抬回來看前方（look＝低頭幾度）"""
    s = PITCH
    for b, d in (('spine_01', 2), ('spine_02', 4), ('spine_03', 8), ('spine_04', 11)): rot(b, X, d * curl); s += d * curl
    rot('neck_01', X, -s * 0.35); s *= 0.65; rot('head', X, look - s)
    for q, sx in (('l', 1), ('r', -1)): rot('clavicle_' + q, Y, sx * (DROP if drop is None else drop)); rot('clavicle_' + q, Z, -sx * fwd)
FINGERS = ('index', 'middle', 'ring', 'pinky')
def bdir(name):
    pb = PB[name]; return (pb.tail - pb.head).normalized()
def aim(name, target, k=1.0):
    """把骨頭轉向某個方向（骨架座標），k<1 只轉一部分"""
    d = bdir(name); q = d.rotation_difference(Vector(target).normalized())
    if k < 1: q = Quaternion().slerp(q, k)
    ax, ang = q.to_axis_angle()
    if abs(ang) > 1e-4: rot(name, ax, math.degrees(ang))
def relax_hand(side, curl=0.22):
    """手指放鬆：每一節手指大致順著上一節（原本的模型是握拳）"""
    for f in FINGERS:
        for seg, par in (('01', 'hand_'), ('02', f + '_01_'), ('03', f + '_02_')):
            nm = f'{f}_{seg}_{side}'; pn = par + side if par == 'hand_' else par + side
            dp = bdir(pn); d = bdir(nm)
            aim(nm, dp.lerp(d, curl))
    for seg in ('02', '03'):
        aim(f'thumb_{seg}_{side}', bdir(f'thumb_{"01" if seg == "02" else "02"}_{side}').lerp(bdir(f'thumb_{seg}_{side}'), 0.3))
def reach(side, target, bones=(('upperarm_', X), ('upperarm_', Y), ('lowerarm_', X)), iters=60):
    """轉動上臂、前臂，讓手腕到達目標位置（座標下降法）"""
    tgt = Vector(target); err = lambda: (PB['hand_' + side].head - tgt).length
    step = 8.0
    for _ in range(iters):
        best = err(); moved = False
        for bn, ax in bones:
            for sgn in (1, -1):
                rot(bn + side, ax, sgn * step); e = err()
                if e < best - 1e-4: best = e; moved = True; break
                rot(bn + side, ax, -sgn * step)
        if not moved:
            step /= 2
            if step < 0.25: break
    return err()
def palm_n(side):
    """掌心朝的方向（原本模型 A 字站姿掌心朝下，用手指方向×食指到小指算出來）"""
    h = PB['hand_' + side].head; f = (PB['middle_01_' + side].head - h).normalized()
    a = (PB['index_01_' + side].head - PB['pinky_01_' + side].head).normalized()
    return f.cross(a).normalized() * (1 if side == 'l' else -1)
def twist_palm(side, want):
    """轉前臂（像轉門把那樣），讓掌心盡量朝 want 的方向；手肘位置、前臂方向不變"""
    w = Vector(want).normalized(); ax = bdir('lowerarm_' + side)
    def score():
        n = palm_n(side); n2 = n - ax * n.dot(ax); w2 = w - ax * w.dot(ax)
        return n2.normalized().dot(w2.normalized()) if n2.length > 1e-4 and w2.length > 1e-4 else 0
    best, ba, tot = score(), 0, 0
    for ang in range(15, 360, 15):
        rot('lowerarm_' + side, ax, 15); tot += 15; sc = score()
        if sc > best: best, ba = sc, tot
    rot('lowerarm_' + side, ax, ba - tot)
    for st in (8, 4, 2, 1):
        for sg in (1, -1):
            rot('lowerarm_' + side, ax, sg * st); sc = score()
            if sc > best: best = sc
            else: rot('lowerarm_' + side, ax, -sg * st)
    return best
def surf_top(x, y, r=0.035):
    """褲子（腿）在 (x, y) 附近的最高點"""
    dg = bpy.context.evaluated_depsgraph_get(); e = pants.evaluated_get(dg); m = e.to_mesh(); W = e.matrix_world; hi = -9
    for v in m.vertices:
        p = W @ v.co
        if abs(p.x - x) < r and abs(p.y - y) < r and p.z > hi: hi = p.z
    e.to_mesh_clear(); return hi
def low_all(pred):
    """身體＋衣服＋鞋子裡，符合條件的點的最低高度"""
    dg = bpy.context.evaluated_depsgraph_get(); lo = 9
    for o in [x for x in bpy.data.objects if x.type == 'MESH' and x.parent == A]:
        e = o.evaluated_get(dg); m = e.to_mesh(); W = e.matrix_world
        for v in m.vertices:
            p = W @ v.co
            if pred(p) and p.z < lo: lo = p.z
        e.to_mesh_clear()
    return lo
def legs_straight(spread=0.05):
    """兩腿先擺直、併攏（原本的模型站姿兩腿張開，直接拿來擺姿勢會變外八、褲襠拉破）"""
    foot = {s: bdir('foot_' + s) for s in 'lr'}
    for s, sx in (('l', 1), ('r', -1)):
        aim('thigh_' + s, (sx * spread, 0.0, -1)); aim('calf_' + s, (sx * spread * 0.5, 0.03, -1)); aim('foot_' + s, foot[s])
from mathutils.bvhtree import BVHTree
_dom = {}
def dom(o):
    """每個頂點主要跟著哪根骨頭"""
    if o.name not in _dom:
        nm = {g.index: g.name for g in o.vertex_groups}
        _dom[o.name] = [nm[max(v.groups, key=lambda g: g.weight).group] if v.groups else '' for v in o.data.vertices]
    return _dom[o.name]
def cloth():
    """上衣（不含袖子）和褲子的表面"""
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in (shirt, pants):
        d = dom(o); e = o.evaluated_get(dg); m = e.to_mesh(); W = e.matrix_world; b = len(V); V += [W @ v.co for v in m.vertices]
        F += [[b + i for i in p.vertices] for p in m.polygons if not any(re.search('arm|hand|clav', d[i]) for i in p.vertices)]
        e.to_mesh_clear()
    return BVHTree.FromPolygons(V, F)
def pen(side, bvh, detail=False):
    """手臂（手肘以下，加上手肘附近的上臂）陷進衣服最深幾公尺"""
    dg = bpy.context.evaluated_depsgraph_get(); e = BODY.evaluated_get(dg); m = e.to_mesh(); W = e.matrix_world; d = dom(BODY); el = A.matrix_world @ PB['lowerarm_' + side].head
    worst = 0; at = ''
    for i, v in enumerate(m.vertices):
        g = d[i]
        if not g.endswith('_' + side) or not re.match('lowerarm|hand|index|middle|ring|pinky|thumb|upperarm', g): continue
        p = W @ v.co
        if g.startswith('upperarm') and (p - el).length > 0.09: continue
        c, n, _, dist = bvh.find_nearest(p, 0.05)
        if c is not None and dist > worst and (p - c).dot(n) < -0.75 * dist: worst = dist; at = g  # 只算真的在布料正後方的點（下襬、袖口邊緣不算）
    e.to_mesh_clear(); return (worst, at) if detail else worst
def arm_ik(s, T, out):
    """手腕放到 T；手肘朝下、朝後，再往外張開 out 度"""
    sx = 1 if s == 'l' else -1; S = PB['upperarm_' + s].head.copy(); T = Vector(T); L1 = (PB['lowerarm_' + s].head - S).length; L2 = (PB['hand_' + s].head - PB['lowerarm_' + s].head).length
    u = T - S; D = min(u.length, (L1 + L2) * 0.995); u.normalize(); a = (L1 * L1 - L2 * L2 + D * D) / (2 * D); h = math.sqrt(max(0, L1 * L1 - a * a)); r = math.radians(out)
    q = Vector((sx * math.sin(r), 0.35 * math.cos(r), -math.cos(r))); q = (q - u * q.dot(u)).normalized(); E = S + u * a + q * h
    aim('upperarm_' + s, E - S); aim('lowerarm_' + s, S + u * D - PB['lowerarm_' + s].head)
def rest_hands(k, sides='lr'):
    """雙手輕輕放在大腿上，左右一樣：手肘自然垂在身側、不往後拉、不穿過衣服"""
    import itertools
    b = cloth(); best = None
    def put(s, o, dx, dk):
        sx = 1 if s == 'l' else -1; th = PB['thigh_' + s]; p = th.head.lerp(th.tail, k + dk); x = p.x + sx * dx; arm_ik(s, (x, p.y, surf_top(x, p.y) + 0.018), o)
        td = (th.tail - th.head).normalized(); aim('hand_' + s, (td.x - sx * 0.12, td.y, td.z - 0.1)); twist_palm(s, (-sx * 0.3, 0, -1)); relax_hand(s, 0.3)
        u, l = bdir('upperarm_' + s), bdir('lowerarm_' + s)
        return 1000 * max(0, pen(s, b) - 0.007) + abs(o - 15) / 30 + dx * 8 + abs(math.degrees(u.angle(l)) - 65) / 25 + max(0, u.y) * 6 + max(0, -u.y - 0.45) * 5
    for q in itertools.product((8, 15, 25, 35), (0, 0.02, 0.04), (0, 0.12, 0.24, 0.36)):
        c = sum(put(s, *q) for s in sides)
        if best is None or c < best[0]: best = (c, q)
    for s in sides: put(s, *best[1])
    print('REST', sides, best)
def free_arm(s, ok=0.004, lim=6):
    """手臂垂著或躺著的姿勢：往外轉到不碰衣服"""
    b = cloth(); t = 0; sg = -1 if s == 'l' else 1
    while pen(s, b) > ok and t < lim: rot('upperarm_' + s, (0, 1, 0), sg * 1.5); t += 1.5
    print('FREE', s, 'pen', round(pen(s, b), 4), 'deg', t)
def pose_stand():  # 站著：兩腳併攏、手臂自然垂下、身體微微前傾
    reset(); tilt(10); legs_straight(0.045); back(0.8)
    for s, sx in (('l', 1), ('r', -1)):
        aim('upperarm_' + s, (sx * 0.12, 0.04, -1)); aim('lowerarm_' + s, (sx * 0.02, -0.16, -1))
        fa = bdir('lowerarm_' + s); aim('hand_' + s, (fa.x - sx * 0.05, fa.y, fa.z))
        twist_palm(s, (-sx, 0.2, 0)); relax_hand(s, 0.35)
    for s in 'lr': free_arm(s)
def pose_sit():  # 坐在椅子或沙發上：骨盆擺正、兩腿對稱、腳底平放在地上，雙手放鬆擱在大腿上
    reset(); bpy.context.view_layer.update()
    global REST_ANKLE, REST_FOOT
    REST_ANKLE = max((A.matrix_world @ PB['foot_' + s].head).z for s in 'lr')  # 站著時腳踝的高度＝腳底踩地
    REST_FOOT = {s: bdir('foot_' + s) for s in 'lr'}
    tilt(15); legs_straight()
    hl, hr = PB['thigh_l'].head, PB['thigh_r'].head
    rot('pelvis', Z, -math.degrees(math.atan2(hl.y - hr.y, hl.x - hr.x)))  # 原本的模型骨盆有點斜，先擺正
    back(1.0)
    def legs(tilt, fwd):
        for s, sx in (('l', 1), ('r', -1)):
            aim('thigh_' + s, (sx * 0.03, -1, -tilt))  # 膝蓋不要張太開
            aim('calf_' + s, (sx * 0.04, -math.sin(math.radians(fwd)), -math.cos(math.radians(fwd))))
            aim('foot_' + s, REST_FOOT[s])
    legs(0.06, 6)  # 大腿微微往膝蓋低一點、小腿稍微往前；之後 bake 會把整個人往下放到腳底貼地
    rest_hands(0.55)
def pose_lie():  # 躺在床上休息：平躺、膝蓋微彎、手臂貼著身體、手放在肚子旁邊
    reset(); tilt(0); legs_straight(0.06); back(0.15, 0, 3)
    for s, sx in (('l', 1), ('r', -1)):
        aim('upperarm_' + s, (sx * 0.2, 0.06, -1)); aim('lowerarm_' + s, (sx * 0.14, 0.02, -1))
        fa = bdir('lowerarm_' + s); aim('hand_' + s, fa)
        twist_palm(s, (-sx * 0.4, 1, 0)); relax_hand(s, 0.3)  # 躺平後掌心朝床
    for s in 'lr': free_arm(s)
    p = PB['pelvis'].matrix.to_translation()
    rot('pelvis', X, -90, about=p)
    for s in ('l', 'r'): rot('thigh_' + s, X, -14); rot('calf_' + s, X, 26)
    rot('head', X, -8)
    c = A.matrix_world @ PB['pelvis'].head; bed = low_all(lambda q: (q - c).length < 0.25)  # 手放到床面上
    b = cloth()
    for s, sx in (('l', 1), ('r', -1)):
        level('upperarm_' + s, 'hand_', s, (1, 0, 0), bed); t = 0
        while pen(s, b) > 0.004 and t < 40:  # 平躺時往外張開
            x0 = sx * PB['hand_' + s].head.x; rot('upperarm_' + s, (0, 0, 1), 2); t += 2
            if sx * PB['hand_' + s].head.x < x0: rot('upperarm_' + s, (0, 0, 1), -4)
        level('upperarm_' + s, 'hand_', s, (1, 0, 0), bed); print('LIE', s, 'deg', t)
def hand_low(side, part='hand_'):
    """手掌（或腳掌）附近頂點的最低高度（相對於目前的最低點）"""
    h = A.matrix_world @ PB[part + side].head
    return region_low(lambda p: (p - h).length < 0.12) - lowest()
def settle(bone, side, target=0.015, axis=(1, 0, 0), part='hand_'):
    """轉動上臂（或大腿）讓手掌（或腳掌）剛好碰到地面"""
    for _ in range(40):
        d = hand_low(side, part) - target
        if abs(d) < 0.008: break
        rot(bone, axis, 2); d2 = hand_low(side, part) - target
        if abs(d2) > abs(d): rot(bone, axis, -4)
def level(bone, part, side, axis, ref, lim=45, r=0.13):
    """轉動 bone，讓手／腳／頭附近的最低點（含衣服鞋子）落在高度 ref"""
    nm = part + side; tot = 0; st = 3.0
    err = lambda: low_all(lambda p, h=A.matrix_world @ PB[nm].head: (p - h).length < r) - ref
    e = err()
    while st > 0.2 and abs(e) > 0.004:
        for sg in (1, -1):
            if abs(tot + sg * st) > lim: continue
            rot(bone, axis, sg * st); e2 = err()
            if abs(e2) < abs(e): e = e2; tot += sg * st; break
            rot(bone, axis, -sg * st)
        else: st /= 2
    print('LEVEL', bone, round(e, 3), 'deg', round(tot, 1)); return e
def pose_fallen():  # 跌倒在地上：側躺、膝蓋彎、一隻手往前伸（先擺四肢，最後整個人倒向側邊）
    reset(); tilt(6); legs_straight(); back(0.9, 6)
    rot('thigh_l', X, -45); rot('calf_l', X, 70); rot('thigh_r', X, -20); rot('calf_r', X, 35)
    rot('upperarm_r', X, -80); rot('lowerarm_r', X, -15); rot('upperarm_l', X, -40); rot('lowerarm_l', X, -70)
    p = PB['pelvis'].matrix.to_translation(); rot('pelvis', Y, 93, about=p)
    trunk = lambda: low_all(lambda q, c=A.matrix_world @ PB['pelvis'].head: abs(q.x - c.x) < 0.16 and abs(q.y - c.y) < 0.2)  # 身體著地的高度，手腳都對齊它
    level('thigh_r', 'foot_', 'r', (0, 1, 0), trunk()); level('neck_01', 'head', '', (0, 1, 0), trunk() + 0.02, 24, 0.2)
    level('upperarm_r', 'hand_', 'r', (1, 0, 0), trunk(), 70); level('upperarm_l', 'hand_', 'l', (1, 0, 0), trunk(), 60)
    twist_palm('r', (0, 0, -1)); twist_palm('l', (0, 0.3, -1))  # 掌心朝地板
    level('upperarm_r', 'hand_', 'r', (1, 0, 0), trunk()); relax_hand('l', 0.35); relax_hand('r', 0.15); level('upperarm_r', 'hand_', 'r', (1, 0, 0), trunk()); level('upperarm_l', 'hand_', 'l', (1, 0, 0), trunk())
def region_low(pred):
    dg = bpy.context.evaluated_depsgraph_get(); e = BODY.evaluated_get(dg); m = e.to_mesh(); W = e.matrix_world
    pts = [W @ v.co for v in m.vertices]; e.to_mesh_clear()
    sel = [p.z for p in pts if pred(p)]; return min(sel) if sel else 9
def pose_fallen_sit():  # 跌坐在地上：臀部著地、腿往前伸、一手撐地、一手扶膝蓋
    reset(); tilt(15); legs_straight(0.08)
    for s, sx in (('l', 1), ('r', -1)):
        rot('thigh_' + s, X, -80); rot('calf_' + s, X, 14 if s == 'l' else 38); rot('thigh_' + s, Y, sx * 4)
    back(0.9, 8)
    # 右手往後側方撐地、手臂打直；左手放在左膝上
    aim('upperarm_r', (-0.32, 0.42, -0.85)); aim('lowerarm_r', (-0.36, 0.48, -0.8))
    aim('hand_r', (-0.45, 0.85, -0.1)); twist_palm('r', (0, 0, -1))
    pel = PB['pelvis'].matrix.to_translation()
    butt = lambda p: p.y > pel.y - 0.02 and abs(p.x) < 0.2
    move('pelvis', (0, 0, -region_low(butt) + 0.01))
    # 讓腳跟碰到地板：調整大腿抬起的角度
    for s in ('l', 'r'):
        for _ in range(30):
            heel = region_low(lambda p, s=s: (p.x > 0) == (s == 'l') and p.y < pel.y - 0.45)
            if abs(heel - 0.012) < 0.006: break
            rot('thigh_' + s, X, -1.5 if heel < 0.012 else 1.5)
    settle('upperarm_r', 'r'); twist_palm('r', (0, 0, -1))
    rest_hands(0.7, 'l')
    relax_hand('r', 0.12)
def pose_bed_sit(drop=0.0):  # 在床上坐起來：上半身直起來、腿往前伸、雙手放在大腿上
    reset(); tilt(15); legs_straight(0.06)
    for s in 'lr': rot('thigh_' + s, X, -84); rot('calf_' + s, X, 8)
    back(0.9)
    c = A.matrix_world @ PB['pelvis'].head; seat = low_all(lambda q: abs(q.x) < 0.2 and q.y > c.y - 0.12)  # 屁股貼著床，腳跟對齊（坐在墊子上時腳跟低 drop）
    for s in 'lr': level('thigh_' + s, 'foot_', s, X, seat - drop)
    rest_hands(0.55)
def pose_floor_sit(): pose_bed_sit(0.085)  # 坐在地上的坐墊看電視：屁股在墊子上、腳放地板
def pose_side():  # 側睡：膝蓋微彎、下面的手墊在枕頭邊、上面的手放在身前
    reset(); tilt(8); legs_straight(); back(1.1, 8)
    rot('thigh_l', X, -52); rot('calf_l', X, 72); rot('thigh_r', X, -34); rot('calf_r', X, 52)
    aim('upperarm_r', (-0.05, -0.8, -0.6)); aim('lowerarm_r', (0.1, -0.12, 1)); fa = bdir('lowerarm_r'); aim('hand_r', fa)
    aim('upperarm_l', (0.0, -0.62, -0.78)); aim('lowerarm_l', (-0.32, -0.92, -0.12)); fa = bdir('lowerarm_l'); aim('hand_l', fa)
    p = PB['pelvis'].matrix.to_translation(); rot('pelvis', Y, 90, about=p)
    rot('head', Y, -9); twist_palm('r', (0, 0, 1)); relax_hand('l', 0.35); relax_hand('r', 0.25)
    c = A.matrix_world @ PB['pelvis'].head; mat_z = low_all(lambda q: (q - c).length < 0.25); fr = min('lr', key=lambda q: PB['hand_' + q].head.y)
    level('lowerarm_' + fr, 'hand_', fr, (1, 0, 0), mat_z, 60)
exec(open(os.path.join(HERE, 'mocap_pose.py')).read(), globals())
def frame(name):
    """骨頭從原始姿勢轉了多少（骨架座標）"""
    return PB[name].matrix.to_3x3() @ A.data.bones[name].matrix_local.to_3x3().inverted()
def rest_dir(a, b): return (A.data.bones[b].head_local - A.data.bones[a].head_local).normalized()
def finish_arms(label=''):
    """擺完姿勢後整理手臂：上臂轉到手肘彎的方向正確、前臂的扭轉分段"""
    for s, sg in (('l', 1), ('r', -1)):
        U, L, H = 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s
        u = (PB[L].head - PB[U].head).normalized(); l = (PB[H].head - PB[L].head).normalized(); bend = math.degrees(u.angle(l))
        ru, rl = rest_dir(U, L), rest_dir(L, H); n0 = (frame(U) @ ru.cross(rl)).normalized(); n0 = (n0 - u * n0.dot(u)).normalized(); n1 = u.cross(l).normalized()
        hinge = math.degrees(math.atan2(n0.cross(n1).dot(u), n0.dot(n1))) * max(0, min(1, (bend - 12) / 25))
        fm = {n: PB[n].matrix.copy() for n in (L,)}
        rot(U, u, hinge); PB[L].matrix = fm[L]; bpy.context.view_layer.update()
        rel = (frame(U).inverted() @ frame(L)).to_quaternion(); tw = 2 * math.degrees(math.atan2(Vector((rel.x, rel.y, rel.z)).dot(rl), rel.w)); tw = (tw + 180) % 360 - 180
        t = tw * sg; keep = max(-70, min(115, t if t > -140 else 115)) * sg  # 真人前臂能轉的範圍
        rot(L, l, -tw)          # 前臂本身不扭
        rot(H, l, keep)         # 手掌轉到該有的方向
        for i in range(1, TWN + 1): rot(f'lowerarm_tw{i}_{s}', l, keep * i / TWN)
        # 肩膀那一端不跟著上臂轉，越靠近手肘轉越多
        for i in range(TWN + 1): rot(f'upperarm_tw{i}_{s}', u, -hinge * (1 - i / TWN))
        print('ARM', label, s, 'bend %.0f' % bend, 'roll %.0f' % hinge, 'twist %.0f' % tw, '->', '%.0f' % keep)
def bake(name, poser, frames=120, breathe=1.0):
    """把姿勢做成一段會輕微呼吸的動作，最低點貼齊地面（z=0）"""
    act = bpy.data.actions.new(name); A.animation_data_create(); A.animation_data.action = act
    poser(); finish_arms(name); base_z = lowest()
    b = cloth(); print('PEN', name, [(round(w * 100, 1), t) for w, t in (pen(q, b, True) for q in 'lr')])
    move('pelvis', (0, 0, -base_z))
    snap = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in PB}
    for f in (0, frames // 2, frames):
        for pb in PB:
            pb.location, pb.rotation_quaternion = snap[pb.name][0].copy(), snap[pb.name][1].copy()
        if f == frames // 2 and breathe:
            pb = PB['spine_03']; pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion((1, 0, 0), math.radians(-1.6 * breathe))
        for pb in PB:
            pb.keyframe_insert('location', frame=f); pb.keyframe_insert('rotation_quaternion', frame=f)
    A.animation_data.action = None
    return act
info = {}
acts = {}
# 站著、走路：原本模型的動作是男性老人的外八站姿，換成自己擺的站姿（網頁目前沒有用到走路）
for a in [a for a in bpy.data.actions if a.name in ('Idle', 'Walk')]: bpy.data.actions.remove(a)
for nm, fn in (('Idle', pose_stand), ('Walk', pose_stand), ('Sit', pose_sit), ('Lie', pose_lie), ('Fallen', pose_fallen), ('FallenSit', pose_fallen_sit), ('BedSit', pose_bed_sit), ('Side', pose_side), ('FloorSit', pose_floor_sit)):
    acts[nm] = bake(nm, fn)
acts['SitUp'] = bake_situp()
# 坐姿時臀部的高度（網頁用來對齊椅子）
A.animation_data.action = acts['Sit']; sc.frame_set(0)
dg = bpy.context.evaluated_depsgraph_get()
pel = A.matrix_world @ PB['pelvis'].head
seat = []
for o in [x for x in bpy.data.objects if x.type == 'MESH' and x.parent == A]:  # 身體＋衣服（褲子比皮膚低）
    e = o.evaluated_get(dg); m = e.to_mesh()
    seat += [p for p in ((e.matrix_world @ v.co) for v in m.vertices) if abs(p.x) < 0.26 and p.y > pel.y - 0.16 and 0.25 < p.z < pel.z]
    e.to_mesh_clear()
info['sitSeatHeight'] = round(min(p.z for p in seat), 3)  # 臀部到大腿下緣的最低點（椅面就做在這個高度）
A.animation_data.action = None; reset()

# 站著、走路的動作原本是握拳：把手指的關鍵影格換成放鬆的手
reset(); relax_hand('l', 0.28); relax_hand('r', 0.28)
FQ = {pb.name: pb.rotation_quaternion.copy() for pb in PB if any(pb.name.startswith(f) for f in FINGERS + ('thumb',))}
reset()
from bpy_extras import anim_utils
def act_fcurves(act):
    if hasattr(act, 'fcurves'):
        try: return list(act.fcurves)
        except Exception: pass
    out = []
    for sl in act.slots:
        cb = anim_utils.action_get_channelbag_for_slot(act, sl)
        if cb: out += list(cb.fcurves)
    return out
for an in ('Idle', 'Walk'):
    act = bpy.data.actions.get(an)
    if not act: continue
    n = 0
    for fc in act_fcurves(act):
        if not fc.data_path.endswith('rotation_quaternion') or '"' not in fc.data_path: continue
        bn = fc.data_path.split('"')[1]
        if bn in FQ:
            for kp in fc.keyframe_points: kp.co.y = FQ[bn][fc.array_index]; kp.handle_left.y = kp.handle_right.y = kp.co.y
            n += 1
    print('RELAX', an, n)
# 只留需要的動作：站著、走路、坐、躺、跌倒
for a in list(bpy.data.actions):
    if a.name not in ('Idle', 'Walk', 'Sit', 'Lie', 'Fallen', 'FallenSit', 'BedSit', 'SitUp', 'Side', 'FloorSit'): bpy.data.actions.remove(a)
ad = A.animation_data
for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
for nm in ('Idle', 'Walk', 'Sit', 'Lie', 'Fallen', 'FallenSit', 'BedSit', 'SitUp', 'Side', 'FloorSit'):
    act = bpy.data.actions[nm]; t = ad.nla_tracks.new(); t.name = nm
    s = t.strips.new(nm, int(act.frame_range[0]), act); t.mute = True
ad.action = None
for o in bpy.data.objects: o.name = o.name.replace('oldman', 'grandma').replace('OpenSourceCloth_', 'Cloth_')
A.name = 'Grandma_Rig'

_e = bpy.data.materials.new('Elder_Eye'); _e.use_nodes = True; _t = _e.node_tree.nodes.new('ShaderNodeTexImage'); _t.image = bpy.data.images['brown_eye.png']; _b = _e.node_tree.nodes['Principled BSDF']; _b.inputs['Roughness'].default_value = 0.25
_e.node_tree.links.new(_t.outputs['Color'], _b.inputs['Base Color']); _e.node_tree.links.new(_t.outputs['Alpha'], _b.inputs['Alpha'])
for o in bpy.data.objects:
    if 'high-poly' in o.name: o.data.materials.clear(); o.data.materials.append(_e)
KEEP = ('mouthSmile', 'mouthFrown', 'browInnerUp', 'eyeBlinkLeft', 'eyeBlinkRight')
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.shape_keys:
        face = any(k in o.name for k in ('TrueMPFBBody_grandma', 'eyebrow', 'eyelash')) and 'shoes' not in o.name and 'teeth' not in o.name and 'tongue' not in o.name and 'high-poly' not in o.name
        if o.data.shape_keys.animation_data: o.data.shape_keys.animation_data_clear()
        for k in list(o.data.shape_keys.key_blocks)[1:]:
            k.value = 0
            if not face or k.name not in KEEP: o.shape_key_remove(k)
        if len(o.data.shape_keys.key_blocks) <= 1: o.shape_key_clear()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'grandpa.blend'), compress=True)
def hide_legs_in_pants():
    """褲子蓋住的腿和臀部皮膚刪掉，彎腰、躺下時才不會從褲襠冒出來（擺完姿勢才做，因為貼地要用到身體）"""
    import bmesh as _bm
    gi = {g.index for g in BODY.vertex_groups if g.name.startswith(('thigh', 'calf', 'pelvis'))}
    co = [v.co.z for v in pants.data.vertices]; top, bot = max(co) - 0.07, min(co) + 0.05
    bm = _bm.new(); bm.from_mesh(BODY.data); dl = bm.verts.layers.deform.active
    kill = [v for v in bm.verts if bot < v.co.z < top and sum(x for k, x in v[dl].items() if k in gi) > 0.6]
    _bm.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(BODY.data); bm.free(); print('LEGS removed', len(kill))
hide_legs_in_pants()
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'grandpa.glb'), export_format='GLB', export_yup=True, export_apply=False,
    export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_morph=True, export_morph_normal=False, export_try_sparse_sk=True, export_image_format='JPEG', export_jpeg_quality=85)
info.update(height_before=round(h0 * A.scale.z, 3), height_after=round(h1 * A.scale.z, 3), actions=['Idle', 'Walk', 'Sit', 'Lie', 'Fallen', 'FallenSit'])
json.dump(info, open(os.path.join(OUT, 'grandpa.json'), 'w'), ensure_ascii=False, indent=1)
print('GRANDPA', info, 'dz', dz)
