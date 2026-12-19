# 算出 MakeHuman 體型目標的差：(女性長者 - 男性長者) + (亞洲女性長者 - 亞洲男性長者)，存成 delta_female.npy
# 用法：python3 make_delta.py <mpfb2 的 src/mpfb/data/targets/macrodetails 資料夾>
import gzip, sys, os, numpy as np
T = sys.argv[1]
def load(n):
    d = np.zeros((19158, 3))
    for ln in gzip.open(os.path.join(T, n + '.target.gz'), 'rt'):
        p = ln.split()
        if len(p) == 4 and not ln.startswith('#'): d[int(p[0])] += [float(x) for x in p[1:]]
    return d
dl = (load('universal-female-old-averagemuscle-averageweight') - load('universal-male-old-averagemuscle-averageweight')
      + load('asian-female-old') - load('asian-male-old'))[:13380]
np.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'delta_female.npy'), dl)
print('saved', dl.shape)
