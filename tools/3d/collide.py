# 檢查阿嬤每個姿勢有沒有穿進家具（用 Blender 原始檔：家具是一件一件的物件）
# python3 collide.py [only=Seat_Sofa,Bed_Top]   結果：/tmp/collide.json
import bpy, json, math, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from collections import defaultdict
import os
OUT = os.environ.get('OUT3D', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'))
bpy.ops.wm.open_mainfile(filepath=f'{OUT}/grandma.blend')
with bpy.data.libraries.load(f'{OUT}/grandma_house_parts.blend') as (src, dst): dst.objects = list(src.objects)
house = [o for o in dst.objects if o and o.type == 'MESH']
rig = bpy.data.objects['Grandma_Rig']
body = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == rig]
anchors = json.load(open(f'{OUT}/grandma_house.json'))['anchors']
SKIP = ('Floor', 'Rug', 'Wall', 'Ceil', 'Base', 'Skirt', 'Trim', 'Window', 'Glass', 'Light', 'Lamp')
trees = []
for o in house:
    if any(s in o.name for s in SKIP) and not o.name.startswith('Sofa'): continue
    me = o.data; M = o.matrix_world
    vs = [M @ v.co for v in me.vertices]; fs = [tuple(p.vertices) for p in me.polygons]
    if not fs: continue
    mn = Vector([min(v[i] for v in vs) for i in range(3)]); mx = Vector([max(v[i] for v in vs) for i in range(3)])
    trees.append((o.name, BVHTree.FromPolygons(vs, fs), mn, mx))
print('FURNITURE', len(trees))
def group_of(o, v):
    best, w = '?', 0
    for g in v.groups:
        if g.weight > w: w, best = g.weight, o.vertex_groups[g.group].name
    return best
CASES = [('Sit', 'Seat_Dining'), ('Sit', 'Seat_Sofa'), ('Lie', 'Bed_Top'),
         ('Fallen', 'Floor_living'), ('FallenSit', 'Floor_living'), ('Fallen', 'Floor_kitchen'), ('FallenSit', 'Floor_kitchen'),
         ('Fallen', 'Floor_bedroom'), ('FallenSit', 'Floor_bedroom'), ('Fallen', 'Floor_entrance'), ('FallenSit', 'Floor_entrance'), ('Idle', 'Door_Out'),
         ('Idle', 'Floor_living'), ('Idle', 'Floor_kitchen'), ('Idle', 'Floor_bedroom'), ('Idle', 'Floor_entrance')]
arg = [a for a in sys.argv if a.startswith('only=')]
if arg: CASES = [c for c in CASES if c[1] in arg[0][5:].split(',')]
BASE = rig.matrix_world.copy()
# 跟網頁一樣：外面包一層節點放在定位點，骨架自己的動作（含整體位移）在裡面
HOLD = bpy.data.objects.new('Hold', None); bpy.context.scene.collection.objects.link(HOLD)
rig.parent = HOLD; rig.matrix_parent_inverse.identity(); rig.matrix_basis = BASE
ad = rig.animation_data or rig.animation_data_create()
for t in ad.nla_tracks: t.mute = True
def measure(pose, at, fwd=0.0, side=0.0, dz=0.0, frames=None):
    act = bpy.data.actions[pose]; ad.action = act
    if getattr(act, 'slots', None) and len(act.slots): ad.action_slot = act.slots[0]
    a = anchors[at]; th = a['face']
    # 阿嬤面向 -Y（臉朝前）；fwd 沿著她面向的方向，side 往她的左邊
    off = Matrix.Rotation(th, 4, 'Z') @ Vector((side, -fwd, 0, 0))
    HOLD.matrix_world = Matrix.Translation((a['x'] + off.x, a['y'] + off.y, a['z'] + dz)) @ Matrix.Rotation(th, 4, 'Z')
    worst = defaultdict(lambda: (0, '')); near = defaultdict(lambda: 9.0)
    fr = act.frame_range
    for f in (frames or sorted({int(fr[0]), int((fr[0] + fr[1]) / 2), int(fr[1])})):
        bpy.context.scene.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for o in body:
            oe = o.evaluated_get(dg); me = oe.to_mesh(); M = oe.matrix_world
            for v0, v in zip(o.data.vertices, me.vertices):
                p = M @ v.co
                if p.z < -0.005 and -p.z > worst['(地板)'][0]: worst['(地板)'] = (-p.z, group_of(o, v0))
                for name, t, mn, mx in trees:
                    if not (mn.x - 0.03 < p.x < mx.x + 0.03 and mn.y - 0.03 < p.y < mx.y + 0.03 and mn.z - 0.03 < p.z < mx.z + 0.03): continue
                    loc, n, i, dist = t.find_nearest(p)
                    if loc is None: continue
                    if (p - loc).dot(n) < 0:
                        if dist > worst[name][0]: worst[name] = (dist, group_of(o, v0))
                        near[name] = 0.0
                    else: near[name] = min(near[name], dist)
            oe.to_mesh_clear()
    return worst, near
report = {}
SEARCH = [x for x in sys.argv if x.startswith('search=')]
if SEARCH:
    # search=Pose@Anchor:座面物件前綴（容許陷 1.5 cm、但要碰到）
    pose, rest = SEARCH[0][7:].split('@'); at, seat = (rest.split(':') + [''])[:2]
    res = []
    for fwd in [x / 100 for x in range(-15, 19, 3)]:
        for side in (0.0, -0.06, 0.06):
            for dz in (0.0, 0.015, 0.03):
                w, nr = measure(pose, at, fwd, side, dz, frames=[1])
                pen = max([v[0] for k, v in w.items() if not (seat and k.startswith(seat))] + [0])
                sp = max([v[0] for k, v in w.items() if seat and k.startswith(seat)] + [0])
                touch = (sp > 0) or min([d for k, d in nr.items() if seat and k.startswith(seat)] + [9]) < 0.015
                cost = pen * 100 + max(0, sp - 0.015) * 100 + (0 if (touch or not seat) else 5) + abs(fwd) * 2 + abs(side) * 4 + dz * 3
                res.append((round(cost, 2), fwd, side, dz, round(pen * 100, 1), round(sp * 100, 1), touch))
    res.sort()
    for r in res[:6]: print('BEST', r)
    sys.exit(0)
for pose, at in CASES:
    w, nr = measure(pose, at)
    bad = {k: (round(v[0] * 100, 1), v[1]) for k, v in w.items() if v[0] > 0.008}
    report[f'{pose}@{at}'] = bad
    print('CASE', pose, at, 'OK' if not bad else bad)
json.dump(report, open('/tmp/collide.json', 'w'), ensure_ascii=False, indent=1)
