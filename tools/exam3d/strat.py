# 產生模擬學生的照片特徵 → /tmp/strat.json
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
tmp = tempfile.mkdtemp(); web = os.path.join(tmp, 'web'); shutil.copytree(os.path.join(ROOT, 'public'), web)
shutil.copy(os.path.join(ROOT, 'tools/exam3d/strat.html'), os.path.join(web, 'strat.html'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8816', '-d', web], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 500, 'height': 500})
        await pg.goto('http://localhost:8816/strat.html'); await pg.wait_for_function('window.ready', timeout=120000)
        r = await pg.evaluate('sets()'); await b.close(); return r
try: json.dump(asyncio.run(main()), open('/tmp/strat.json', 'w'))
finally: srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
print('ok')
