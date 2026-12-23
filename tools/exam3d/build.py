# 產生題目 1 的 3D 檢定資料 → worker/data-t1-3d.js（只放在伺服器）
# 用法：python3 tools/exam3d/build.py [每間房間幾題=36] [種子=20261220] [題目=t1]
#   題目 t2：第一個數字是總共幾題（阿嬤在家裡各處的樣子）→ worker/data-t2-3d.js
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
N = int(sys.argv[1]) if len(sys.argv) > 1 else 36; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 20261220; TASK = sys.argv[3] if len(sys.argv) > 3 else 't1'
tmp = tempfile.mkdtemp(); web = os.path.join(tmp, 'web')
shutil.copytree(os.path.join(ROOT, 'public'), web, symlinks=True); shutil.copy(os.path.join(ROOT, 'tools/exam3d/gen.html'), os.path.join(web, 'gen.html'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8815', '-d', web], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 800, 'height': 450}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8815/gen.html'); await pg.wait_for_function('window.ready', timeout=120000)
        rows = await pg.evaluate(f'gen({SEED}, {N})' if TASK == 't1' else f'gen{TASK.upper()}({SEED}, {N})'); await b.close()
        if errs: print('errors', errs)
        return rows
try: rows = asyncio.run(main())
finally: srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
if TASK != 't1':
    out = os.path.join(ROOT, f'worker/data-{TASK}-3d.js')
    with open(out, 'w') as f:
        f.write(f'// 題目 {TASK[1:]} 的檢定資料（由 tools/exam3d/build.py 產生，請勿手改）：場景和機甲相機看到的特徵\n')
        f.write(f'export const EXAM_{TASK.upper()} = ' + json.dumps([{'scene': r['scene'], 'room': r['room'], 'truth': r['truth'], **({'q': r['q']} if 'q' in r else {'vec': r['vec']})} for r in rows], separators=(',', ':')) + ';\n')
    print('wrote', out, os.path.getsize(out), 'truth', {c: sum(r['truth'] == c for r in rows) for c in sorted({r['truth'] for r in rows})})
    sys.exit(0)
pool = {}
for r in rows: pool.setdefault(r['item']['room'], []).append({'item': r['item'], 'truth': r['truth'], 'vec': r['vec']})
out = os.path.join(ROOT, 'worker/data-t1-3d.js')
with open(out, 'w') as f:
    f.write('// 題目 1 的 3D 檢定畫面（由 tools/exam3d/build.py 產生，請勿手改）：每間房間的狀況、正確答案、機甲相機看到的特徵\n')
    f.write('export const EXAM3D = ' + json.dumps(pool, separators=(',', ':')) + ';\n')
print('wrote', out, os.path.getsize(out), {k: len(v) for k, v in pool.items()}, 'truth', {c: sum(r['truth'] == c for r in rows) for c in ('pill', 'snack', 'other')})
