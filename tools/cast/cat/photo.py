import sys,os,io,base64,json;sys.path.insert(0,'/home/claude/cast');os.chdir('/home/claude/cast')
from shot import *
from PIL import Image
import numpy as np
O='/home/claude/smart-mech-lab/public/img/cat/';os.makedirs(O,exist_ok=True);sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start();info={}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page();g.on('pageerror',lambda e:print('ERR',e));g.goto(f'http://127.0.0.1:{sv.server_port}/cat/photo.html');g.wait_for_function('window.OK',timeout=100000)
    for n,a,y,e in(('sit1','sit',.35,.25),('stand1','stand',.75,.22),('sleep1','sleep',.15,.45),('sit2','sit',-.55,.18),('sit3','sit',-.05,.35),('stand2','stand',-.85,.25),('stand3','stand',-.25,.2),('sleep2','sleep',.75,.35),('sleep3','sleep',-.6,.5)):
        u,size=g.evaluate('a=>snap(...a)',[a,y,e]);im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1])));bb=im.getchannel('A').getbbox();im=im.crop(bb);info[n]=[round(im.width/900*size,4),round(im.height/900*size,4)]
        k=640/max(im.size);im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS);im.save(O+n+'.webp',quality=84);w=Image.new('RGBA',im.size,'#8f8a82');w.alpha_composite(im);w.convert('RGB').save(f'/home/claude/cast/cat/ph_{n}.jpg')
    b.close()
json.dump(info,open(O+'photos.json','w'));print(info)
