from playwright.sync_api import sync_playwright
import cv2,numpy as np
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport=dict(width=620,height=500));g.set_default_timeout(300000)
    g.route('**/grandma.glb',lambda r:r.fulfill(path='granny_q.glb'));g.route('**/grandpa.glb',lambda r:r.fulfill(path='grandpa_q.glb'));g.goto('http://localhost:8812/_e.html');g.wait_for_function('window.ready');g.evaluate('()=>ST.loadGrandpa()');o=[]
    for w,a,at,c,t in (('pa','Side','Floor_living',(.62,.45,.75),(.52,.2,.05)),('ma','Lie','Bed_Top',(-.35,.75,.0),(0,.2,-.5)),('ma','Fallen','Floor_living',(.5,.6,.7),(.45,.1,-.05)),('pa','FloorSit','Floor_living',(.4,.45,.95),(.45,.36,.05)),('pa','Idle','Floor_living',(.1,1.45,.75),(0,1.38,0)),('ma','Idle','Floor_living',(.1,1.38,.75),(0,1.3,0))):
        g.evaluate('a=>ST.grandma(...a)',[a,at,w]);q=g.evaluate('ST.elderPos()');f=lambda v:[q[0]+v[0]*np.cos(q[3])+v[2]*np.sin(q[3]),q[1]+v[1],q[2]-v[0]*np.sin(q[3])+v[2]*np.cos(q[3])];g.evaluate('a=>ST.setCine(a[0],a[1],45)',[f(c),f(t)]);g.wait_for_timeout(1500);o.append(cv2.imdecode(np.frombuffer(g.screenshot(),np.uint8),1))
    cv2.imwrite('out/eyes.jpg',np.vstack([np.hstack(o[:3]),np.hstack(o[3:])]))
