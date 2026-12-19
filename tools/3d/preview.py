# 用 Cycles（CPU）算一張預覽圖：python3 preview.py 檔案.blend 輸出.png [動作名] [影格] [鏡頭: full|face]
import bpy, sys, math, mathutils
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, out = args[0], args[1]; act = args[2] if len(args) > 2 else ''; frame = int(args[3]) if len(args) > 3 else 0; shot = args[4] if len(args) > 4 else 'full'
if src.endswith('.glb'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
else:
    bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
if arm and act and act in bpy.data.actions:
    arm.animation_data_create(); 
    for t in list(arm.animation_data.nla_tracks): t.mute = True
    arm.animation_data.action = bpy.data.actions[act]
sc.frame_set(frame)
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
# 取得可見範圍
pts = []
dg = bpy.context.evaluated_depsgraph_get()
for o in sc.objects:
    if o.type == 'MESH' and not o.hide_render:
        e = o.evaluated_get(dg); m = e.to_mesh()
        pts += [e.matrix_world @ v.co for i, v in enumerate(m.vertices) if i % 7 == 0]
        e.to_mesh_clear()
lo = mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); hi = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
c = (lo + hi) / 2; h = max(hi.z - lo.z, hi.x - lo.x)
if shot == 'face': c = mathutils.Vector((c.x, c.y, hi.z - 0.13)); h = 0.32
side = shot == 'side'
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
fl = bpy.context.active_object; fm = bpy.data.materials.new('floor'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.55, 0.45, 0.35, 1); fl.data.materials.append(fm)
if shot in ('full', 'side'): c = mathutils.Vector((c.x, c.y, max(c.z, 0.55))); h = max(h, 1.3)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 50
d = h * 2.1
cam.location = c + (mathutils.Vector((d, -0.15 * d, h * 0.12)) if side else mathutils.Vector((d * 0.55, -d, h * 0.12)))
cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
for loc, en in (((3, -3, 4), 600), ((-4, -2, 2), 250), ((0, 4, 3), 300)):
    L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 3; L.location = loc
    L.rotation_euler = (mathutils.Vector((0, 0, 1)) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(L)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.85, 0.82, 0.76, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = True
sc.render.resolution_x = 420; sc.render.resolution_y = 420 if shot == 'face' else 560
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
print('ok', out)
