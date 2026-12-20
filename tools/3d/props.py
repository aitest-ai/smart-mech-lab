# 題目 1 的道具（原創）：阿嬤的血壓藥、維他命罐、水果糖罐、蘇打餅乾盒、電視遙控器、馬克杯
# 用法：python3 props.py → out/props.glb（每個道具一個根節點 Prop_<id>，原點在底面中心，真實尺寸、單位公尺）
# 貼圖：out/tex/<檔名>.png（Gemini 畫的包裝圖，再由 label_text.py 排上中文字）；沒有貼圖時用純色代替
import bpy, bmesh, math, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); TEX = os.path.join(OUT, 'tex')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, rgb=(0.8, 0.8, 0.8), rough=0.45, tex=None, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    p = tex and os.path.join(TEX, tex)
    if p and os.path.exists(p):
        im = bpy.data.images.load(p); im.pack()
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.extension = 'REPEAT'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
def smooth(o, on=True):
    for p in o.data.polygons: p.use_smooth = on
def obj(name, bm, m, parent, smooth_on=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.parent = parent
    for mm in (m if isinstance(m, list) else [m]): o.data.materials.append(mm)
    smooth(o, smooth_on); return o
def root(name):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); return e

def lathe(name, prof, m, parent, seg=48, uv_band=None, z0=0.0):
    """旋轉體：prof = [(r, z), ...] 由下往上。uv_band=(z_lo, z_hi)：這段高度的 UV 繞一圈 0～1（貼標籤）"""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z + z0)) for i in range(seg)] if r > 1e-6 else [bm.verts.new((0, 0, z + z0))])
    faces = []
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            if len(a) == 1: f = bm.faces.new((a[0], b[i], b[(i + 1) % seg]))
            elif len(b) == 1: f = bm.faces.new((a[i], a[(i + 1) % seg], b[0]))
            else: f = bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
            faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lay = bm.loops.layers.uv.new('UVMap')
    zlo, zhi = uv_band if uv_band else (min(z for _, z in prof) + z0, max(z for _, z in prof) + z0)
    for f in bm.faces:
        us = []
        for l in f.loops:
            x, y, z = l.vert.co
            us.append((math.atan2(y, x) / (2 * math.pi)) % 1.0)
        # 接縫處別讓 UV 從 0.98 跳回 0.02
        if max(us) - min(us) > 0.5: us = [u + 1 if u < 0.5 else u for u in us]
        for l, u in zip(f.loops, us):
            v = (l.vert.co.z - zlo) / (zhi - zlo)
            l[lay].uv = (1 - u, min(max(v, 0), 1))  # 1-u：從外面看圖不會左右相反
    return obj(name, bm, m, parent)

def rbox(name, sx, sy, sz, m, parent, z0=0.0, bevel=0.004, faces_uv=None):
    """圓角盒子，faces_uv: 每個面用哪個材質索引（0 正面 -Y、1 上、2 側）"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= sx; v.co.y *= sy; v.co.z = v.co.z * sz + sz / 2 + z0
    lay = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n = f.normal
        if abs(n.y) > 0.5: ax = (0, 2, sx, sz); f.material_index = 0
        elif abs(n.z) > 0.5: ax = (0, 1, sx, sy); f.material_index = 1
        else: ax = (1, 2, sy, sz); f.material_index = 2
        for l in f.loops:
            c = l.vert.co; u = c[ax[0]] / ax[2] + 0.5; v = (c[ax[1]] - (z0 if ax[1] == 2 else 0)) / ax[3] + (0 if ax[1] == 2 else 0.5)
            if n.y > 0.5 or n.x < -0.5: u = 1 - u
            l[lay].uv = (u, v)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect='EDGES')
    return obj(name, bm, m, parent)

PROPS = {}
def prop(pid, cls, name):
    r = root('Prop_' + pid); PROPS[pid] = dict(cls=cls, name=name); return r

# ---------- 阿嬤的血壓藥：白色藥罐、藍色蓋子、處方標籤 ----------
R = prop('med', 'pill', '阿嬤的血壓藥')
bottle = [(0, 0), (0.026, 0), (0.0295, 0.004), (0.03, 0.01), (0.03, 0.062), (0.028, 0.068), (0.02, 0.074), (0.019, 0.08)]
lathe('MedBottle', bottle, mat('Med_Plastic', (0.93, 0.93, 0.91), 0.35), R)
lathe('MedLabel', [(0.0303, 0.014), (0.0303, 0.058)], mat('Med_Label', (0.95, 0.96, 0.98), 0.5, 'med_label_final.png'), R, uv_band=(0.014, 0.058))
lathe('MedCap', [(0, 0.098), (0.021, 0.098), (0.0225, 0.095), (0.0225, 0.076), (0.0205, 0.074)], mat('Med_Cap', (0.08, 0.27, 0.68), 0.4), R)
# ---------- 維他命罐：外型跟藥罐很像，橘色蓋子 ----------
R = prop('vitamin', 'other', '綜合維他命')
bottle = [(0, 0), (0.027, 0), (0.031, 0.004), (0.032, 0.01), (0.032, 0.068), (0.03, 0.074), (0.021, 0.08), (0.02, 0.086)]
lathe('VitBottle', bottle, mat('Vit_Plastic', (0.95, 0.94, 0.9), 0.35), R)
lathe('VitLabel', [(0.0323, 0.014), (0.0323, 0.064)], mat('Vit_Label', (0.98, 0.85, 0.55), 0.5, 'vitamin_label_final.png'), R, uv_band=(0.014, 0.064))
lathe('VitCap', [(0, 0.106), (0.023, 0.106), (0.0245, 0.103), (0.0245, 0.082), (0.0215, 0.08)], mat('Vit_Cap', (0.95, 0.45, 0.08), 0.4), R)
# ---------- 水果糖鐵罐 ----------
R = prop('candy', 'snack', '水果糖')
lathe('CandyTin', [(0, 0), (0.05, 0), (0.052, 0.003), (0.052, 0.072)], [mat('Candy_Wrap', (0.95, 0.6, 0.75), 0.3, 'candy_wrap_final.png', metal=0.3)], R, uv_band=(0.003, 0.072))
lathe('CandyLidRim', [(0.0535, 0.068), (0.0535, 0.082), (0.051, 0.084)], mat('Candy_Rim', (0.85, 0.85, 0.88), 0.25, metal=0.8), R)
lid = lathe('CandyLid', [(0.051, 0.084), (0, 0.0845)], mat('Candy_Lid', (0.95, 0.6, 0.75), 0.3, 'candy_lid.png', metal=0.3), R)
lay = lid.data.uv_layers[0]  # 蓋子頂面用平面投影
for p in lid.data.polygons:
    for li in p.loop_indices:
        v = lid.data.vertices[lid.data.loops[li].vertex_index].co; lay.data[li].uv = (v.x / 0.102 + 0.5, v.y / 0.102 + 0.5)
# ---------- 蘇打餅乾盒（20 × 6 × 14 公分） ----------
R = prop('cookie', 'snack', '蘇打餅乾')
rbox('CookieBox', 0.2, 0.06, 0.14, [mat('Cookie_Front', (0.98, 0.88, 0.55), 0.6, 'cookie_front_final.png'), mat('Cookie_Top', (0.9, 0.25, 0.2), 0.6, 'cookie_top.png'), mat('Cookie_Side', (0.98, 0.85, 0.5), 0.6, 'cookie_side.png')], R)
# ---------- 電視遙控器 ----------
R = prop('remote', 'other', '電視遙控器')
rbox('RemoteBody', 0.05, 0.2, 0.022, [mat('Remote_Body', (0.06, 0.06, 0.07), 0.5), mat('Remote_Face', (0.12, 0.12, 0.13), 0.45, 'remote_face.png'), mat('Remote_Side', (0.06, 0.06, 0.07), 0.5)], R, bevel=0.007)
# ---------- 馬克杯 ----------
R = prop('mug', 'other', '馬克杯')
lathe('MugBody', [(0, 0), (0.036, 0), (0.04, 0.004), (0.041, 0.01), (0.041, 0.095), (0.0395, 0.097), (0.037, 0.095), (0.037, 0.012), (0, 0.012)], mat('Mug_Body', (0.93, 0.9, 0.84), 0.3, 'mug_wrap.png', coat=0.5), R, uv_band=(0.004, 0.097))
bm = bmesh.new(); bmesh.ops.create_circle(bm, segments=24, radius=0.007)
handle = obj('MugHandle_tmp', bm, mat('Mug_Handle', (0.93, 0.9, 0.84), 0.3, coat=0.5), R)
bpy.data.objects.remove(handle)
c = bpy.data.curves.new('MugHandle', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 0.0065; c.bevel_resolution = 4
s = c.splines.new('BEZIER'); s.bezier_points.add(2)
for bp, co in zip(s.bezier_points, ((0.039, 0, 0.08), (0.066, 0, 0.052), (0.039, 0, 0.024))):
    bp.co = co; bp.handle_left_type = bp.handle_right_type = 'AUTO'
h = bpy.data.objects.new('MugHandle', c); sc.collection.objects.link(h); h.parent = R; c.materials.append(bpy.data.materials['Mug_Handle'])

# 排成一列方便預覽（網頁會自己擺位置）
for i, pid in enumerate(PROPS): bpy.data.objects['Prop_' + pid].location.x = (i - 2.5) * 0.25
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'props.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'props.glb'), export_format='GLB', export_yup=True, export_apply=True, export_image_format='JPEG', export_jpeg_quality=88)
json.dump(PROPS, open(os.path.join(OUT, 'props.json'), 'w'), ensure_ascii=False, indent=1)
print('PROPS', list(PROPS))
