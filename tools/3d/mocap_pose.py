# 把真人動作捕捉（CMU）的某一格套到角色上。由 grandma.py / grandpa.py 以 exec 載入，使用它們的 PB、A、rot、aim…
import sys; sys.path.insert(0, HERE)
import bvh
_mc = {}
M3 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # BVH（Y 上、Z 前）→ 骨架（Z 上、-Y 前）
MAP = [('pelvis', 'Hips'), ('spine_01', 'LowerBack'), ('spine_02', 'Spine'), ('spine_03', 'Spine1'), ('spine_04', 'Spine1'), ('neck_01', 'Neck1'), ('head', 'Head')]
for _s, _S in (('l', 'Left'), ('r', 'Right')):
    MAP += [(f'clavicle_{_s}', f'{_S}Shoulder'), (f'upperarm_{_s}', f'{_S}Arm'), (f'lowerarm_{_s}', f'{_S}ForeArm'), (f'hand_{_s}', f'{_S}Hand'), (f'thigh_{_s}', f'{_S}UpLeg'), (f'calf_{_s}', f'{_S}Leg'), (f'foot_{_s}', f'{_S}Foot')]
bvh.load(os.path.join(HERE, 'mocap/114_05.bvh'), 200)
def tpose():
    """角色擺成跟 BVH 原始骨架完全一樣的方向（腿、手臂、腳掌都對齊）：之後每根骨頭只要乘上真人的旋轉"""
    reset(); d = lambda j: M3 @ Vector(bvh.load.off[j])
    for s, S, sx in (('l', 'Left', 1), ('r', 'Right', -1)):
        f = bdir('foot_' + s); t = d(S + 'ToeBase')
        aim('thigh_' + s, d(S + 'Leg')); aim('calf_' + s, d(S + 'Foot')); aim('foot_' + s, (t.x, t.y, 0.0)); rot('foot_' + s, (1, 0, 0), math.degrees(math.atan2(-f.z, -f.y)))
        aim('upperarm_' + s, d(S + 'ForeArm')); aim('lowerarm_' + s, d(S + 'Hand')); aim('hand_' + s, d(S + 'Hand')); twist_palm(s, (0, 0, -1))
    return {n: PB[n].matrix.to_3x3().copy() for n, _ in MAP}
_T = tpose(); reset()
def mocap(clip, frame, yaw=True, wrist=0.45, mirror=False, avg=6, rz=None):
    """套用 clip 的第 frame 格（前後 avg 格平均，去掉抖動）。yaw=True：身體轉到面向前方（-Y）"""
    if clip not in _mc: _mc[clip] = bvh.load(os.path.join(HERE, 'mocap', clip + '.bvh'))
    names, par, R, P, ft = _mc[clip]
    def g(j):
        q0 = None; acc = Quaternion((0, 0, 0, 0))
        for f in range(max(1, frame - avg), min(len(R) - 1, frame + avg) + 1):
            q = Matrix(R[f, names.index(j)].tolist()).to_quaternion()
            if q0 and q.dot(q0) < 0: q.negate()
            q0 = q0 or q.copy(); acc = Quaternion([a + b for a, b in zip(acc, q)])
        return M3 @ acc.normalized().to_matrix() @ M3.transposed()
    W = {n: g(j) for n, j in MAP}
    if mirror:
        F = Matrix(((-1, 0, 0), (0, 1, 0), (0, 0, 1))); sw = lambda n: n[:-2] + ('_r' if n.endswith('_l') else '_l') if n[-2:] in ('_l', '_r') else n
        W = {n: F @ W[sw(n)] @ F for n in W}
    if yaw:
        v = W['pelvis'] @ Vector((0, -1, 0)) if abs((W['pelvis'] @ Vector((0, 0, 1))).z) > 0.5 else W['pelvis'] @ Vector((0, 0, 1))
        a = math.atan2(v.y, v.x) + (math.pi / 2 if abs((W['pelvis'] @ Vector((0, 0, 1))).z) > 0.5 else 0)
        Rz = Matrix.Rotation(-a, 3, 'Z'); W = {n: Rz @ m for n, m in W.items()}
    if rz is not None: Rz = Matrix.Rotation(rz, 3, 'Z'); W = {n: Rz @ m for n, m in W.items()}
    mocap.last = W['pelvis'].copy()
    for s in 'lr': W['hand_' + s] = (W['lowerarm_' + s].to_quaternion().slerp(W['hand_' + s].to_quaternion(), wrist)).to_matrix()
    mid = W['spine_02'].to_quaternion().slerp(W['spine_04'].to_quaternion(), 0.55).to_matrix(); W['spine_03'] = mid
    reset()
    for n, _ in MAP:
        h = PB[n].matrix.to_translation(); m = (W[n] @ _T[n]).to_4x4(); m.translation = h; PB[n].matrix = m; bpy.context.view_layer.update()
    for s in 'lr': relax_hand(s, 0.3)

# ---------- 真人動作 → 各個姿勢 ----------
def whole(axis, deg): rot('pelvis', axis, deg, about=PB['pelvis'].matrix.to_translation())
def wpos(n): return A.matrix_world @ PB[n].head
def near_low(n, r): c = wpos(n); return low_all(lambda q: (q - c).length < r)
def lev(bone, part, s, ref, lim=30, r=0.13):
    """轉 bone 讓手／腳／頭剛好放在高度 ref；轉軸自動取水平、垂直於肢體的方向"""
    d = wpos(part + s) - wpos(bone); ax = Vector((d.y, -d.x, 0)); ax = ax.normalized() if ax.length > 0.05 else Vector((1, 0, 0))
    return level(bone, part, s, tuple(ax), ref, lim, r)
def flat_trunk(up='spine_04', r1=0.17, r2=0.17, extra=0.0):
    """躺著：骨盆和上背一樣貼地"""
    for _ in range(25):
        a, b = near_low('pelvis', r1), near_low(up, r2); e = b - a - extra
        if abs(e) < 0.004: break
        d = wpos(up) - wpos('pelvis'); L = math.hypot(d.x, d.y); whole((d.y / L, -d.x / L, 0), max(-6, min(6, -math.degrees(math.atan2(e, L)))))  # 上背太高就往下轉
    return min(near_low('pelvis', r1), near_low(up, r2))
def face(clip, frame, head, **k):
    """躺姿：頭轉到指定方向（'X' 或 'Y'）"""
    mocap(clip, frame, **k); d = PB['head'].head - PB['pelvis'].head; whole((0, 0, 1), {'X': 0, 'Y': 90}[head] - math.degrees(math.atan2(d.y, d.x)))
def look_up(deg, nk=0.4): rot('neck_01', X, -deg * nk); rot('head', X, -deg * (1 - nk))
def pose_sit():
    global REST_ANKLE, REST_FOOT
    reset(); REST_FOOT = {s: bdir('foot_' + s) for s in 'lr'}
    mocap('114_05', 1500); whole(X, 11); look_up(23)
    for s, sx, fwd in (('l', 1, 3), ('r', -1, 9)):
        aim('thigh_' + s, (sx * 0.07, -1, 0.0)); a = math.radians(fwd); aim('calf_' + s, (sx * 0.02, -math.sin(a), -math.cos(a))); aim('foot_' + s, REST_FOOT[s])
    rest_hands(0.55)
    for s in 'lr': press_hand(s)
def pose_lie():
    face('113_08', 900, 'Y'); ref = flat_trunk()
    for s in 'lr': lev('thigh_' + s, 'foot_', s, ref); lev('upperarm_' + s, 'hand_', s, ref)
    lev('spine_04', 'head', '', ref + 0.05, 9, 0.16); lev('neck_01', 'head', '', ref + 0.09, 26, 0.16)  # 頭在枕頭上
def on_side(clip, frame, mirror, pillow, hands='lr'):
    face(clip, frame, 'X', mirror=mirror); ref = flat_trunk()
    lo = min('lr', key=lambda s: wpos('foot_' + s).z)  # 靠地的那隻腳貼地；上面那隻腳只在陷進地板時才抬起來
    for s in 'lr':
        if s == lo or near_low('foot_' + s, 0.13) < ref: lev('thigh_' + s, 'foot_', s, ref)
        if s in hands or near_low('hand_' + s, 0.13) < ref: lev('upperarm_' + s, 'hand_', s, ref, 40)
    lev('neck_01', 'head', '', ref + pillow, 30, 0.16)
def pose_fallen(): on_side('140_03', 112, True, 0.012)
def pose_side(): on_side('114_02', 200, True, 0.11, '')
def butt_low(): c = wpos('pelvis'); return low_all(lambda q: (q - c).length < 0.24)
def lift_hand(s, ok=0.008):
    """手陷進腿或衣服時往上抬到剛好放在上面"""
    b = cloth(); d = wpos('hand_' + s) - wpos('upperarm_' + s); ax = Vector((d.y, -d.x, 0)).normalized()
    z = wpos('hand_' + s).z; rot('upperarm_' + s, tuple(ax), 1.5); sg = 1 if wpos('hand_' + s).z > z else -1; rot('upperarm_' + s, tuple(ax), -1.5); t = 0
    while pen(s, b) > ok and t < 24: rot('upperarm_' + s, tuple(ax), sg * 1.5); t += 1.5
    print('LIFT', s, t, round(pen(s, b), 4))
def press_hand(s, ok=0.005):
    """手放下去，直到真的碰到大腿；再把手掌順著腿貼平"""
    b = cloth()
    for bone, part, mx in (('upperarm_', 'hand_', 16), ('hand_', 'middle_03_', 35)):
        d = wpos(part + s) - wpos(bone + s); ax = tuple(Vector((d.y, -d.x, 0)).normalized()); z = wpos(part + s).z
        rot(bone + s, ax, 1); sg = -1 if wpos(part + s).z > z else 1; rot(bone + s, ax, -1); t = 0
        while pen(s, b) < ok and t < mx: rot(bone + s, ax, sg); t += 1
        if t: rot(bone + s, ax, -sg)
        print('PRESS', bone + s, t, round(pen(s, b), 4))
_bed = pose_bed_sit
def pose_bed_sit(drop=0.0):
    _bed(drop)
    for s in 'lr': press_hand(s)
def pose_fallen_sit():
    mocap('139_18', 284); look_up(12); ref = butt_low()
    for s in 'lr': lev('thigh_' + s, 'foot_', s, ref, 40)
    s = max('lr', key=lambda q: abs(wpos('hand_' + q).x - wpos('pelvis').x)); lev('upperarm_' + s, 'hand_', s, ref, 40)
    o = 'l' if s == 'r' else 'r'
    if near_low('hand_' + o, 0.13) < ref: lev('upperarm_' + o, 'hand_', o, ref, 40)
    lift_hand(o)
def head_up(k=0.75):
    """不管身體怎麼歪，把頭轉正（臉大致看前方）"""
    for n, kk in (('neck_01', 0.5 * k), ('head', k)):
        up = (PB[n].matrix.to_3x3() @ A.data.bones[n].matrix_local.to_3x3().inverted()) @ Vector((0, 0, 1)); q = Quaternion().slerp(up.rotation_difference(Vector((0, -0.05, 1)).normalized()), kk); ax, an = q.to_axis_angle(); rot(n, tuple(ax), math.degrees(an))
def pose_floor_sit():
    """側躺在涼蓆上，手肘撐著看電視"""
    mocap('139_18', 200); rot('spine_04', X, -8); head_up(); ref = butt_low()
    for s in 'lr':
        if wpos('foot_' + s).z == min(wpos('foot_l').z, wpos('foot_r').z) or near_low('foot_' + s, 0.13) < ref: lev('thigh_' + s, 'foot_', s, ref, 40)
    s = max('lr', key=lambda q: abs(wpos('hand_' + q).y - wpos('pelvis').y)); o = 'l' if s == 'r' else 'r'
    lev('upperarm_' + s, 'lowerarm_', s, ref + 0.01, 30, 0.07); lev('lowerarm_' + s, 'hand_', s, ref, 40)  # 先放手肘、再放手掌
    lev('upperarm_' + o, 'hand_', o, ref, 40); lift_hand(o)

def snap_now(): return {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in PB}
def ground(z=0.0): move('pelvis', (0, 0, z - lowest()))
def bake_situp(name='SitUp', secs=3.0, fps=24):
    """躺著 → 手撐床坐起來：真人躺下的動作（114_11）倒著播，頭尾接到 Lie 和 BedSit"""
    act = bpy.data.actions.new(name); A.animation_data_create(); A.animation_data.action = act; K = []
    pose_lie(); finish_arms(); ground(); K.append((0.0, snap_now()))
    mocap('114_11', 500, yaw=False); v = mocap.last @ Vector((0, -1, 0)); rz = -math.pi / 2 - math.atan2(v.y, v.x)  # 坐好那一格面向前方，整段用同一個方向
    fr = [915, 885, 860, 835, 805, 770, 720, 650]
    for i, f in enumerate(fr):
        mocap('114_11', f, yaw=False, rz=rz); finish_arms(); ground(); K.append((0.24 + 0.5 * i / (len(fr) - 1), snap_now()))
    pose_bed_sit(); finish_arms(); ground(); K.append((1.0, snap_now()))
    prev = {}
    for t, S in K:
        for pb in PB:
            q = S[pb.name][1].copy()
            if pb.name in prev and q.dot(prev[pb.name]) < 0: q.negate()
            prev[pb.name] = q.copy(); pb.location = S[pb.name][0]; pb.rotation_quaternion = q; f = round(t * secs * fps)
            pb.keyframe_insert('location', frame=f); pb.keyframe_insert('rotation_quaternion', frame=f)
    A.animation_data.action = None; return act
