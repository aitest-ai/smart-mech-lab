# 五位訪客動作影片：python3 people/film.py → out/visitors.mp4
import sys,re,json,subprocess,base64;sys.path.insert(0,'/home/claude/cast')
from shot import *
src=open('/home/claude/smart-mech-lab/public/js/scenes.js').read();i=src.index('export const LOOKS = {');LK=json.loads(subprocess.run(['node','-e','console.log(JSON.stringify('+src[i+20:src.index('};',i)+1]+'))'],capture_output=True,text=True).stdout)
WHO=[('son','son_a',.92,0),('dau','dau_a',.86,0),('courier','cou_a',.90,0),('man','man_a',.88,0),('woman','wom_a',.82,0)];W,HH,F=1600,720,24;N=int(12.8*F)
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=sv.serve_forever,daemon=True).start()
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r',str(F),'-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-movflags','+faststart','out/visitors.mp4'],stdin=subprocess.PIPE)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport=dict(width=W,height=HH));g.set_default_timeout(200000);g.on('pageerror',lambda e:print('ERR',e));g.goto(f'http://127.0.0.1:{sv.server_port}/view.html');g.wait_for_function('window.OK')
    L=dict(son=6.4,dau=6.0,courier=5.6,man=6.6,woman=6.6)
    for k in range(N):
        t=k/F;az=0 if t<6.4 else 32;c=[dict(f=f'people/{w}.glb',look=LK[l],t=t%L[w],az=az,el=3,y=y,D=4.75,x=-.17 if w=='son' else -.12 if w=='dau' else 0,nofloor=False) for w,l,y,_ in WHO]
        ff.stdin.write(base64.b64decode(g.evaluate("async a=>{await shoot(...a);return document.getElementById('c').toDataURL('image/jpeg',.93).split(',')[1]}",[c,5,W,HH])))
    b.close()
ff.stdin.close();ff.wait()
