import shot,threading,http.server,sys
from playwright.sync_api import sync_playwright
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),shot.H);threading.Thread(target=sv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page();g.set_default_timeout(200000);g.goto(f'http://127.0.0.1:{sv.server_port}/view.html');g.wait_for_function('window.OK')
    for f,n in ((sys.argv[1],sys.argv[2]),):
        for k,v in g.evaluate('a=>pos(...a)',[f,n]).items():print(k,v)
