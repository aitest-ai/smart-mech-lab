import cv2,numpy as np,sys
from playwright.sync_api import sync_playwright
WHO=sys.argv[1] if len(sys.argv)>1 else 'ma'
C=[('Face','Floor_living'),('Idle','Floor_living'),('Sit','Seat_Sofa'),('Lie','Bed_Top'),('Fallen','Floor_living'),('FallenSit','Floor_kitchen'),('BedSit','Bed_Top')]
if WHO=='pa':C+=[('Side','Floor_living'),('FloorSit','Floor_living')]
D={'Idle':((.75,.75,1.75),(.12,.74,0)),'Sit':((.8,.72,1.45),(0,.62,.15)),'Lie':((1.25,1.0,.55),(0,.12,-.05)),'Fallen':((.35,1.15,1.35),(0,.08,.2)),'FallenSit':((.5,1.0,1.7),(0,.28,.2)),'BedSit':((1.3,.9,1.0),(0,.3,.1)),'Side':((.5,1.0,1.5),(0,.1,.1)),'FloorSit':((.4,.8,1.5),(.05,.2,.1)),'Face':((.28,1.22,.95),(0,1.22,0))}
def run(new,W=620,H=640):
    out=[]
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport=dict(width=W,height=H));g.set_default_timeout(300000);g.on('pageerror',lambda e:print('ERR',e))
        if new:g.route('**/grandma.glb',lambda r:r.fulfill(path='/home/claude/cast/granny_q.glb',content_type='model/gltf-binary'))
        g.route('**/grandpa.glb',lambda r:r.fulfill(path='/home/claude/cast/grandpa_q.glb',content_type='model/gltf-binary'));g.goto('http://localhost:8812/_e.html');g.wait_for_function('window.ready');WHO!='ma' and g.evaluate('()=>ST.loadGrandpa()')
        for a,at in C:
            g.evaluate('a=>ST.grandma(...a)',['Idle' if a=='Face' else a,at,WHO]);a=='Face' and g.evaluate("()=>ST.mood&&ST.mood('smile',0)");g.wait_for_timeout(600)
            q=g.evaluate('()=>ST.anchor?0:0');o=g.evaluate("a=>fetch('/models/grandma_house.json').then(r=>r.json())",0)
            c,t=D[a];pos=g.evaluate("a=>ST.elderPos()",0);f=lambda v:[pos[0]+v[0]*np.cos(pos[3])+v[2]*np.sin(pos[3]),pos[1]+v[1],pos[2]-v[0]*np.sin(pos[3])+v[2]*np.cos(pos[3])]
            g.evaluate('a=>ST.setCine(a[0],a[1],45)',[f(c),f(t)]);g.wait_for_timeout(1500);im=cv2.imdecode(np.frombuffer(g.screenshot(),np.uint8),1);out.append(im)
        b.close()
    return out
def sh():
    pass
if __name__=='__main__':
    n=run(1);cv2.imwrite(f'out/new_{WHO}.jpg',np.vstack([np.hstack(n[i:i+3]) for i in range(0,len(n)//3*3,3)]))
    if len(sys.argv)>2:
        o=run(0);cv2.imwrite('out/old.jpg',np.hstack(o))
