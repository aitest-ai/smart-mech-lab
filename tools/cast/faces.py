from shot import shoot
F='granny.glb';y=1.31
shoot([dict(f=F,a='Idle',az=a,el=3,y=y,D=1.05) for a in(0,35,90)]+[dict(f=F,a='Idle',az=-60,el=5,y=1.31,D=1.05)]+[dict(f=F,a='Idle',az=15,el=2,y=1.31,D=.95,mood=m) for m in({'mouthSmile':1,'browInnerUp':.35},{'browInnerUp':1,'mouthFrown':.8})]+[dict(f=F,a='Idle',az=180,el=10,y=1.31,D=1.3),dict(f=F,a='Idle',az=20,el=50,y=1.33,D=1.1)],'out/f.jpg',4,1600,1100)
