from shot import shoot
F='granny.glb'
shoot([dict(f=F,a='Idle',az=a,el=3,y=.74,D=3.7) for a in(0,40,90,180)]+[dict(f=F,a='Idle',az=0,el=62,y=1.36,D=.95),dict(f=F,a='Idle',az=0,el=6,y=1.31,D=.95),dict(f=F,a='Idle',az=70,el=5,y=.72,x=.2,z=.05,D=1.35),dict(f=F,a='Sit',az=25,el=30,y=.5,D=1.5,z=.2)],'out/b.jpg',4,1600,1400)
