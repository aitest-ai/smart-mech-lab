import sys,os;sys.path.insert(0,'/home/claude/cast');os.chdir('/home/claude/cast')
import shot
from shot import *
def go(cells,out,cols,W,HH):
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport=dict(width=W,height=HH));g.set_default_timeout(200000);g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:m.type=='error' and print(m.text))
        g.goto(f'http://127.0.0.1:{sv.server_port}/cat/view.html');g.wait_for_function('window.OK');g.evaluate('a=>shoot(...a)',[cells,cols,W,HH]);g.screenshot(path=out,type='jpeg',quality=92);b.close()
F=sys.argv[2] if len(sys.argv)>2 else '/cat/cat_raw.glb'
VW=dict(sit=(.17,0,.303,.08),sleep=(.06,0,.05,.09),stand=(.15,-.10,.28,.21),eat=(.10,-.09,.10,.19),mad=(.22,0,.25,.18))
c=[]
for n in sys.argv[1].split(','):
    y,z,hy,hz=VW.get(n,(.15,0,.2,.05))
    c+=[dict(f=F,a=n,az=a,el=e,y=yy,z=zz,D=d) for a,e,yy,zz,d in((25,12,y,z,1.25),(90,8,y,z,1.35),(200,25,y,z,1.35),(0,3,hy,hz,.42),(40,8,hy,hz,.42))]
if os.environ.get('F'):c=[dict(f=F,a=n,az=a,el=e,y=VW[n][2]-.004,z=VW[n][3],D=.36) for n in sys.argv[1].split(',') for a,e in((0,2),(35,5),(90,2))];go(c,'/home/claude/cast/cat/f.jpg',3,2100,700*(len(c)//3));sys.exit()
n=len(c)//5;go(c,'/home/claude/cast/cat/v.jpg',5,2000,400*n)
