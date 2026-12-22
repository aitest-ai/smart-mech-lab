"""讀 CMU 動作捕捉的 BVH（cgspeed 版，可自由使用）。回傳每一格每個關節的世界旋轉和位置（Y 朝上，公分級單位）"""
import numpy as np
def load(path, step=1):
    L = open(path).read().split('\n'); names, par, off, ch = [], [], [], []; st = []; i = 0; end = False
    while not L[i].startswith('MOTION'):
        t = L[i].split(); i += 1
        if not t: continue
        if t[0] in ('ROOT', 'JOINT'): names.append(t[1]); par.append(st[-1] if st else -1); st.append(len(names) - 1); off.append(None); ch.append([]); end = False
        elif t[0] == 'End': st.append(-9)
        elif t[0] == 'OFFSET':
            if st[-1] != -9: off[st[-1]] = [float(x) for x in t[1:]]
        elif t[0] == 'CHANNELS': ch[st[-1]] = t[2:]
        elif t[0] == '}': st.pop()
    n = int(L[i + 1].split()[1]); ft = float(L[i + 2].split()[2]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:i + 3 + n]])[::step]
    F = len(D); off = np.array(off); R = np.zeros((F, len(names), 3, 3)); P = np.zeros((F, len(names), 3)); k = 0
    def ax(a, d):
        r = np.radians(d); c, s = np.cos(r), np.sin(r); o, z = np.ones_like(c), np.zeros_like(c)
        return np.stack({'X': [o, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, o, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, o]}[a], -1).reshape(-1, 3, 3)
    for j in range(len(names)):
        M = np.tile(np.eye(3), (F, 1, 1)); T = np.tile(off[j], (F, 1))
        for c in ch[j]:
            v = D[:, k]; k += 1
            if c.endswith('position'): T[:, 'XYZ'.index(c[0])] = v if c[0] != '' else 0
            else: M = M @ ax(c[0], v)
        if par[j] < 0: R[:, j], P[:, j] = M, T
        else: R[:, j] = R[:, par[j]] @ M; P[:, j] = P[:, par[j]] + np.einsum('fij,fj->fi', R[:, par[j]], T)
    load.off = dict(zip(names, off)); return names, par, R, P, ft * step
