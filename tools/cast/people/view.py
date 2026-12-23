# 看圖：python3 people/view.py 名字 '打扮1,打扮2' 頭高
import sys,os,re,json;sys.path.insert(0,'/home/claude/cast')
from shot import *
who,looks,y=sys.argv[1],sys.argv[2].split(','),float(sys.argv[3])
src=open('/home/claude/smart-mech-lab/public/js/scenes.js').read();i=src.index('export const LOOKS = {');js=src[i+20:src.index('};',i)+1];LK=json.loads(__import__('subprocess').run(['node','-e','console.log(JSON.stringify('+js+'))'],capture_output=True,text=True).stdout)
c=[]
for n in looks:c+=[dict(f=f'people/{who}.glb',look=LK[n],az=a,el=3,y=yy,D=d,z=.0) for a,yy,d in((0,.86,4.6),(35,.86,4.6),(0,y,1.25),(40,y,1.25),(180,.86,4.6))]
ONLY=['Body','Hair','HairX','Shirt','Pants','Shoes','Brow','Lash','Eyes','Belt']
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);W,HH=2000,560*len(looks);g=b.new_page(viewport=dict(width=W,height=HH));g.set_default_timeout(200000);g.on('pageerror',lambda e:print('ERR',e));g.goto(f'http://127.0.0.1:{sv.server_port}/view.html');g.wait_for_function('window.OK');g.evaluate('a=>shoot(...a)',[c,5,W,HH]);g.screenshot(path=f'/home/claude/cast/out/{who}.jpg',type='jpeg',quality=90);b.close()
