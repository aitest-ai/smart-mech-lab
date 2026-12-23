import sys,json,asyncio,threading,http.server,functools,os
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def translate_path(s,p):
        p=p.split('?')[0]
        return '/home/claude/smart-mech-lab/public/vendor/'+p[3:] if p.startswith('/v/') else '/home/claude/smart-mech-lab/public'+p[2:] if p.startswith('/p/') else '/home/claude/cast'+p
def shoot(cells,out,cols=4,W=1600,HH=1000):
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport=dict(width=W,height=HH));g.set_default_timeout(200000)
        g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:m.type=='error' and print(m.text))
        g.goto(f'http://127.0.0.1:{sv.server_port}/view.html');g.wait_for_function('window.OK');g.evaluate('a=>shoot(...a)',[cells,cols,W,HH]);g.screenshot(path=out,type='jpeg',quality=92);b.close()
    sv.shutdown()
if __name__=='__main__': shoot(json.loads(sys.argv[1]),sys.argv[2],*map(int,sys.argv[3:]))
