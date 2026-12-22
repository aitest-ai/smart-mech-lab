import sys
from shot import shoot
F=sys.argv[1];y=float(sys.argv[2])
shoot([dict(f=F,a='Idle',az=a,el=3,y=y,D=1.0) for a in(0,35,90)]+[dict(f=F,a='Idle',az=20,el=40,y=y+.02,D=1.0)]+[dict(f=F,a='Idle',az=a,el=3,y=.80,D=4) for a in(0,40,90,180)]+[dict(f=F,a='Idle',az=0,el=3,y=y,D=1.0,mood={'mouthSmile':1,'browInnerUp':.35}),dict(f=F,a='Idle',az=0,el=3,y=y,D=1.0,mood={'mouthFrown':.8,'browInnerUp':1}),dict(f=F,a='Idle',az=60,el=5,y=.78,x=.22,z=.05,D=1.3),dict(f=F,a='Idle',az=35,el=30,y=.08,x=.0,z=.06,D=1.1)],'out/l.jpg',4,1600,1700)
