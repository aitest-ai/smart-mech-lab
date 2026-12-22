from shot import shoot
F='granny.glb';y=1.31
shoot([dict(f=F,a='Idle',az=a,el=3,y=y,D=1.05) for a in(0,35,90)]+[dict(f=F,a='Idle',az=0,el=4,y=.76,D=4.1)]+[dict(f=F,a='Idle',az=15,el=2,y=1.31,D=.95,mood=m) for m in({'mouthSmile':1,'browInnerUp':.35},{'browInnerUp':1,'mouthFrown':.8})]+[dict(f=F,a='Idle',az=180,el=10,y=1.31,D=1.3),dict(f=F,a='Idle',az=150,el=4,y=.76,D=4.1)],'out/f.jpg',4,1600,1100)
