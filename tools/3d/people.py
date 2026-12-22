# 門口的人（題目 3）：用和阿嬤同一個 MakeHuman CC0 底模，換體型目標做出不同的人，烘成固定姿勢的網格。
# 用法：python3 people.py 名字  → out/people/名字.glb。零件分開命名「姿勢__零件」，網頁決定顯示哪些、什麼顏色。
import bpy, bmesh, math, os, sys, gzip, json
import numpy as np, cv2
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out/people'); os.makedirs(OUT, exist_ok=True)
MT = os.path.join(HERE, 'mpfb2/src/mpfb/data/targets/macrodetails')
def tgt(name):
    d = np.zeros((13380, 3))
    for l in gzip.open(os.path.join(MT, name + '.target.gz'), 'rt'):
        p = l.split()
        if len(p) == 4 and p[0].isdigit() and int(p[0]) < 13380: d[int(p[0])] = [float(x) for x in p[1:]]
    return d
def shape(g, age, muscle='averagemuscle', weight='averageweight', tall=0.0):
    """age：0=年輕、1=年長，中間是中年"""
    out = 0
    for a, w in (('young', 1 - age), ('old', age)):
        if w <= 0: continue
        out = out + w * (tgt(f'universal-{g}-{a}-{muscle}-{weight}') + tgt(f'asian-{g}-{a}'))
        if tall: out = out + w * abs(tall) * tgt(f'height/{g}-{a}-{muscle}-{weight}-{"max" if tall > 0 else "min"}height')
    return out
P = {
    'son':     dict(g='male', age=0.12, tall=0.12, skin=0.99, hair=(0.10, 0.08, 0.07), smile=0.75, poses=('wave', 'stand')),
    'dau':     dict(g='female', age=0.08, tall=0.0, skin=1.04, hair=(0.17, 0.10, 0.07), smile=0.8, tail=True, poses=('wave', 'stand')),
    'courier': dict(g='male', age=0.25, muscle='maxmuscle', tall=0.05, skin=0.92, hair=(0.08, 0.07, 0.07), smile=0.45, poses=('hold',)),
    'man':     dict(g='male', age=0.6, weight='maxweight', tall=0.0, skin=0.97, hair=(0.24, 0.23, 0.23), smile=0.12, poses=('stand', 'hold')),
    'woman':   dict(g='female', age=0.5, tall=-0.05, skin=1.0, hair=(0.12, 0.09, 0.08), smile=0.12, bob=True, poses=('stand',)),
}
WHO = sys.argv[1]; C = P[WHO]
G = open(os.path.join(HERE, 'grandma.py')).read()
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'src/taiwan-oldman-review.blend'))
sc = bpy.context.scene; A = bpy.data.objects['RootRig_oldman']; BODY = bpy.data.objects['TrueMPFBBody_oldman']
for o in list(bpy.data.objects):
    if 'Phone' in o.name or o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o, do_unlink=True)
A.data.pose_position = 'REST'; bpy.context.view_layer.update()
d = shape(C['g'], C['age'], C.get('muscle', 'averagemuscle'), C.get('weight', 'averageweight'), C.get('tall', 0)) - shape('male', 1)
delta = np.stack([d[:, 0], -d[:, 2], d[:, 1]], 1) * 0.1
exec(G[G.index('def coords(me):'):G.index('# 腳底貼地：')], globals())  # 套用體型：身體、衣服、頭髮、鞋子
exec(G[G.index("bpy.context.view_layer.objects.active = A; A.select_set(True)"):G.index('# ---------- 3. 衣服')], globals())  # 骨頭跟著移動
shirt = next(o for o in bpy.data.objects if 'basic_tuc' in o.name); pants = next(o for o in bpy.data.objects if 'wool_pants' in o.name)
hair = bpy.data.objects['HairFitted_oldman']; shoes = next(o for o in bpy.data.objects if 'shoes03' in o.name)
exec(G[G.index("A.data.pose_position = 'POSE'"):G.index('def pose_sit():')], globals())  # 擺姿勢的工具
if A.animation_data: A.animation_data.action = None; [A.animation_data.nla_tracks.remove(t) for t in list(A.animation_data.nla_tracks)]

# ---------- 表情 ----------
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.shape_keys:
        if o.data.shape_keys.animation_data: o.data.shape_keys.animation_data_clear()
        for k in o.data.shape_keys.key_blocks[1:]: k.value = {'mouthSmile': C['smile'], 'browInnerUp': 0.35 if C['smile'] > 0.3 else 0.15}.get(k.name, 0)

# ---------- 材質 ----------
def mat(name, rgb=(.8, .8, .8), rough=0.75, img=None, alpha=False, two=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs['Color'], bs.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha'])
    else: bs.inputs['Base Color'].default_value = (*rgb, 1)
    m.use_backface_culling = not two; return m
def px(name):
    i = bpy.data.images[name]; a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], 4)
def newimg(name, a):
    i = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=True); i.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); i.pack(); return i
sk = px('old_lightskinned_male_diffuse2.png').copy(); rgb = (np.clip(sk[..., :3], 0, 1) * 255).astype(np.uint8)
young = 1 - C['age']; sm = rgb.copy()
for _ in range(int(2 + 5 * young)): sm = cv2.bilateralFilter(sm, 9, 22 + 26 * young, 7)  # 撫平皺紋，五官的界線留著
f = sm.astype(np.float32) / 255; mean = f.reshape(-1, 3).mean(0); f = mean + (f - mean) * (1 - 0.15 * young)
f = (f ** 0.74) * C['skin'] * np.array([1.0, 1.0, 1.0]) ; sk[..., :3] = f; sk[..., 3] = 1
M_SKIN = mat('P_Skin', rough=0.62, img=newimg('skin_' + WHO, sk))
hm = hair.material_slots[0].material; hi = px('oldman_cc0_hair_gray').copy(); L = hi[..., :3].mean(-1, keepdims=True); L = L / max(1e-3, L.max())
hi[..., :3] = np.array(C['hair']) * (0.45 + 1.5 * L); M_HAIR = mat('P_Hair', rough=0.5, img=newimg('hair_' + WHO, hi), two=True); M_EYE = mat('P_Eye', rough=0.25, img=bpy.data.images['brown_eye.png'], alpha=True); M_HAIR2 = mat('P_HairPlain', tuple(x ** 2.2 * 1.4 for x in C['hair']), 0.5, two=True)
M = {k: mat('P_' + k, c, r, two=k in ('Shirt', 'Pants', 'Sleeves', 'Vest', 'Mask', 'Bag', 'Cap')) for k, c, r in [('Shirt', (.8, .8, .8), .85), ('Pants', (.1, .12, .2), .85), ('Sleeves', (.8, .8, .8), .85), ('Vest', (.9, .4, .1), .7), ('Stripe', (.85, .87, .8), .3), ('Cap', (.9, .4, .1), .7), ('Helmet', (.9, .9, .9), .2), ('Visor', (.06, .07, .08), .15), ('Mask', (.55, .75, .85), .8), ('Card', (.62, .43, .25), .85), ('Tape', (.78, .64, .4), .4), ('Label', (.95, .95, .93), .6), ('Bag', (.85, .75, .55), .85), ('Folder', (.1, .22, .45), .5), ('Paper', (.95, .95, .93), .8), ('Belt', (.05, .05, .05), .5)]}

# ---------- 姿勢 ----------
def pose_people(kind):
    reset(); legs_straight(0.05)
    if C['age'] > 0.4: stoop(0.2)
    for s, sx in (('l', 1), ('r', -1)):
        if kind == 'hold':
            aim('upperarm_' + s, (sx * 0.16, 0.0, -1)); aim('lowerarm_' + s, (-sx * 0.06, -1, -0.08)); fa = bdir('lowerarm_' + s); aim('hand_' + s, fa)
            twist_palm(s, (-sx, 0, 0.25)); relax_hand(s, 0.12)
        elif kind == 'wave' and s == 'r':
            aim('upperarm_r', (-0.75, -0.25, -0.72)); aim('lowerarm_r', (-0.32, -0.28, 1)); aim('hand_r', (-0.12, -0.15, 1)); twist_palm('r', (0, -1, 0)); relax_hand('r', 0.06)
        else:
            aim('upperarm_' + s, (sx * 0.15, 0.03, -1)); aim('lowerarm_' + s, (sx * 0.04, -0.14, -1)); fa = bdir('lowerarm_' + s); aim('hand_' + s, (fa.x - sx * 0.04, fa.y, fa.z)); twist_palm(s, (-sx, 0.2, 0)); relax_hand(s, 0.3)
    move('pelvis', (0, 0, -lowest())); bpy.context.view_layer.update()
made = []
def obj(name, me, mats):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.clear()
    for m in mats: me.materials.append(m)
    made.append(o); return o
def baked(src):
    dg = bpy.context.evaluated_depsgraph_get(); e = src.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg); me.transform(e.matrix_world); me.update(); return me
def smooth(me):
    for p in me.polygons: p.use_smooth = True
def part_of(me, keep, off, name, mats, midx=None, relax=0):
    """從一個網格挑出一塊、往外推，做成袖子、背心、口罩"""
    bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); bm.verts.ensure_lookup_table(); bm.verts.index_update(); LN = bm.verts.layers.float_vector.new('n0')
    for v in bm.verts: v[LN] = v.normal
    sel = [keep(v) for v in bm.verts]; kill = [f for f in bm.faces if not all(sel[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context='FACES'); 
    for _ in range(relax): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts: v.co += (v.normal if relax else Vector(v[LN])) * off
    for f in bm.faces: f.material_index = midx(f) if midx else 0; f.smooth = True
    m2 = bpy.data.meshes.new(name); bm.to_mesh(m2); bm.free(); return obj(name, m2, mats)
def weights(src):
    names = {g.index: g.name for g in src.vertex_groups}; return [{names[g.group]: g.weight for g in v.groups if g.group in names} for v in src.data.vertices]
W_BODY = weights(BODY)
def cube(name, c, s, mats, rotm=None, bev=0.004):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); 
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES')
    if rotm: bmesh.ops.transform(bm, matrix=rotm, verts=bm.verts)
    for v in bm.verts: v.co += Vector(c)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return obj(name, me, mats)
def tube(name, pts, rads, m, seg=14):
    pts = [Vector(p) for p in pts]; bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); u = t.cross(Vector((1, 0, 0))).normalized(); w = t.cross(u)
        rings.append([bm.verts.new(p + (u * math.cos(6.2832 * k / seg) + w * math.sin(6.2832 * k / seg)) * rads[i]) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k])).smooth = True
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return obj(name, me, [m])
def join(name, objs):
    for o in objs: made.remove(o)
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs): bpy.ops.object.join()
    objs[0].name = name; made.append(objs[0]); return objs[0]

CAPS = [o for o in bpy.data.objects if o.name.startswith('V27_oldman_Cap')]
for kind in C['poses']:
    pose_people(kind); n = lambda s: f'{kind}__{s}'
    bm_body = baked(BODY); shm, pam, som, ham = baked(shirt), baked(pants), baked(shoes), baked(hair)
    for x in (shm, pam, som, ham): smooth(x)
    # 衣服底下看不到的皮膚刪掉（檔案小一半，也不會穿模）
    trees = [BVHTree.FromPolygons([v.co for v in x.vertices], [p.vertices for p in x.polygons]) for x in (shm, pam, som)]
    zs = max(v.co.z for v in som.vertices)
    def hidden(v):
        w = W_BODY[v.index]
        if v.co.z < zs - 0.02: return True
        return any(t.ray_cast(v.co - v.normal * 0.012, v.normal, 0.06)[0] is not None for t in trees)
    hid = [hidden(v) for v in bm_body.vertices]
    b2 = bmesh.new(); b2.from_mesh(bm_body); bmesh.ops.delete(b2, geom=[f for f in b2.faces if all(hid[v.index] for v in f.verts)], context='FACES'); mb = bpy.data.meshes.new(n('Body')); b2.to_mesh(mb); b2.free(); smooth(mb); obj(n('Body'), mb, [M_SKIN])
    obj(n('Shirt'), shm, [M['Shirt']]); obj(n('Pants'), pam, [M['Pants']]); obj(n('Hair'), ham, [M_HAIR])
    keepm = lambda o: [s.material for s in o.material_slots]
    obj(n('Shoes'), som, keepm(shoes))
    for o in list(bpy.data.objects):
        if o.name.startswith('TrueMPFBBody_oldman.') and any(k in o.name for k in ('eyebrow', 'eyelash', 'high-poly')): x = baked(o); smooth(x); obj(n({'eyebr': 'Brow', 'eyela': 'Lash', 'high-': 'Eyes'}[o.name.split('.')[1][:5]]), x, [M_EYE] if 'high-poly' in o.name else keepm(o))
    arm = lambda s: (lambda v: (lambda w: w.get('upperarm_' + s, 0) + w.get('lowerarm_' + s, 0) > 0.5)(W_BODY[v.index]))
    join(n('Sleeves'), [part_of(bm_body, arm(s), 0.011, n('sl' + s), [M['Sleeves']]) for s in 'lr'])
    # 背心：上衣去掉袖子、往外推，下面兩圈反光條
    ws = weights(shirt); zz = [v.co.z for v in shm.vertices]; z0, z1 = min(zz), max(zz)
    band = lambda f: 1 if any(abs((f.calc_center_median().z - z0) / (z1 - z0) - q) < 0.045 for q in (0.3, 0.52)) else 0
    part_of(shm, lambda v: sum(x for k, x in ws[v.index].items() if 'arm' in k) < 0.42, 0.016, n('Vest'), [M['Vest'], M['Stripe']], band)
    # 口罩
    hb = PB['head'].head; hm_ = A.matrix_world @ hb; hv = [v for v in bm_body.vertices if W_BODY[v.index].get('head', 0) > 0.6]; top = max(v.co.z for v in hv); front = min(v.co.y for v in hv); chin = min(v.co.z for v in hv if v.co.y < front + 0.05); H = top - chin; cx = sum(v.co.x for v in hv) / len(hv)
    part_of(bm_body, lambda v: W_BODY[v.index].get('head', 0) > 0.5 and chin + 0.02 * H < v.co.z < chin + 0.40 * H and v.co.y < front + 0.075 and abs(v.co.x - cx) < 0.062, 0.013, n('Mask'), [M['Mask']], relax=16)
    # 帽子、安全帽
    join(n('Cap'), [(lambda x, o: (smooth(x), obj(n(o.name[-9:]), x, [M['Belt'] if 'Seam' in o.name or 'Band' in o.name else M['Cap']]))[1])(baked(o), o) for o in CAPS])
    hc = Vector((cx, (front + max(v.co.y for v in hv)) / 2 + 0.004, top - 0.075)); bmh = bmesh.new(); bmesh.ops.create_uvsphere(bmh, u_segments=36, v_segments=20, radius=1)
    bmesh.ops.delete(bmh, geom=[v for v in bmh.verts if v.co.z < -0.12 + 0.28 * max(0, -v.co.y)], context='VERTS')
    for v in bmh.verts: v.co = Vector((v.co.x * 0.105, v.co.y * 0.128, v.co.z * 0.118)) + hc
    for q in bmh.faces: q.smooth = True
    mh = bpy.data.meshes.new('h'); bmh.to_mesh(mh); bmh.free(); h1 = obj(n('h1'), mh, [M['Helmet']]); h1m = h1.modifiers.new('s', 'SOLIDIFY'); h1m.thickness = 0.008; me = baked(h1); made.remove(h1); bpy.data.objects.remove(h1); smooth(me); h1 = obj(n('h1'), me, [M['Helmet']])
    join(n('Helmet'), [h1, cube(n('h2'), hc + Vector((0, -0.135, 0.028)), (0.13, 0.05, 0.008), [M['Visor']], Matrix.Rotation(0.25, 4, 'X'))])
    ho = next(o for o in made if o.name == n('Hair')); bh = bmesh.new(); bh.from_mesh(ho.data)
    bmesh.ops.delete(bh, geom=[f_ for f_ in bh.faces if f_.calc_center_median().z < top - 0.092 and f_.calc_center_median().y < hc.y + 0.004], context='FACES'); bh.to_mesh(ho.data); bh.free()
    pt = max(v.co.z for v in pam.vertices); part_of(pam, lambda v: v.co.z > pt - 0.055, 0.014, n('Belt'), [M['Belt']])
    if C.get('tail'):
        bk = max(v.co.y for v in hv); tube(n('HairX'), [(cx, bk - 0.02, top - 0.055), (cx, bk + 0.035, top - 0.05), (cx, bk + 0.06, top - 0.10), (cx, bk + 0.055, top - 0.19), (cx, bk + 0.035, top - 0.28), (cx, bk + 0.03, top - 0.33)], [0.02, 0.024, 0.034, 0.034, 0.022, 0.005], M_HAIR2)
    if C.get('bob'):
        bmb = bmesh.new(); bmesh.ops.create_uvsphere(bmb, u_segments=40, v_segments=24, radius=1)
        bmesh.ops.delete(bmb, geom=[v for v in bmb.verts if v.co.z < -0.98 or (v.co.y < -0.35 and v.co.z < 0.42) ], context='VERTS')
        cc = Vector((cx, (front + max(v.co.y for v in hv)) / 2 + 0.018, top - 0.098))
        for v in bmb.verts: zc = v.co.z; k = 1.0 if zc > 0 else 1 + 0.10 * min(1, -zc * 1.6); r = max(0.72, math.sqrt(max(0, 1 - zc * zc))) / max(1e-3, math.sqrt(max(1e-6, 1 - zc * zc))) if zc < 0 else 1; v.co = Vector((v.co.x * 0.094 * k * r, v.co.y * 0.112 * k * r, zc * 0.108 if zc > 0 else zc * 0.15)) + cc
        for q in bmb.faces: q.smooth = True
        mm = bpy.data.meshes.new('b'); bmb.to_mesh(mm); bmb.free(); obj(n('HairX'), mm, [M_HAIR2])
    hl, hr = [A.matrix_world @ PB['middle_01_' + s].head for s in 'lr']
    if kind == 'hold':
        c = (hl + hr) / 2; w = abs(hl.x - hr.x) - 0.035; c = Vector((c.x, c.y + 0.0, c.z + 0.02))
        join(n('Box'), [cube(n('b1'), c, (w, 0.24, 0.2), [M['Card']]), cube(n('b2'), c, (0.045, 0.2415, 0.2015), [M['Tape']], bev=0), cube(n('b3'), c + Vector((w * 0.26, -0.1205, 0.02)), (w * 0.3, 0.003, 0.08), [M['Label']], bev=0)])
    else:
        c = A.matrix_world @ PB['middle_02_l'].head
        join(n('Bag'), [cube(n('g1'), c + Vector((0.0, 0, -0.27)), (0.1, 0.27, 0.27), [M['Bag']], bev=0.012), tube(n('g2'), [c + Vector((0, 0.07 * math.cos(t), -0.14 + 0.15 * math.sin(t))) for t in np.linspace(0, math.pi, 12)], [0.006] * 12, M['Bag'], 8)])
        el = A.matrix_world @ PB['lowerarm_l'].head; join(n('Folder'), [cube(n('f1'), c + Vector((0.012, 0, -0.1)), (0.022, 0.33, 0.24), [M['Folder']]), cube(n('f2'), c + Vector((0.012, 0, -0.094)), (0.012, 0.322, 0.24), [M['Paper']], bev=0)])
for o in list(bpy.data.objects):
    if o not in made: bpy.data.objects.remove(o, do_unlink=True)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
for k, o in enumerate(made): o.data.name = f'm{k}'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, WHO + '.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, WHO + '.glb'), export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=85)
print('PERSON', WHO, 'height', round(max((v.co.z for o in made if o.name.endswith('Hair') for v in o.data.vertices)), 3), 'KB', os.path.getsize(os.path.join(OUT, WHO + '.glb')) // 1024, 'verts', sum(len(o.data.vertices) for o in made))
