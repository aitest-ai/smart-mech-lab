# 產生模擬學生的照片特徵 → /tmp/strat.json
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TASK = sys.argv[1] if len(sys.argv) > 1 else 't1'; PAGE = 'strat.html' if TASK == 't1' else 'strat_new.html' if TASK in ('t6', 't7', 't8', 't9') else f'strat_{TASK}.html'
tmp = tempfile.mkdtemp(); web = os.path.join(tmp, 'web'); shutil.copytree(os.path.join(ROOT, 'public'), web)
shutil.copy(os.path.join(ROOT, 'tools/exam3d', PAGE), os.path.join(web, PAGE))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8816', '-d', web], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 800, 'height': 500})
        await pg.add_init_script(f"window.TASK='{TASK}'")
        await pg.goto('http://localhost:8816/' + PAGE); await pg.wait_for_function('window.ready', timeout=120000)
        r = await pg.evaluate('sets()'); await b.close(); return r
try: json.dump(asyncio.run(main()), open('/tmp/strat.json' if TASK == 't1' else f'/tmp/strat_{TASK}.json', 'w'))
finally: srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
print('ok')
