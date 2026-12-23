import sys
from shot import shoot
F=sys.argv[1] if len(sys.argv)>1 else 'granny_q.glb'
c=[dict(f=F,a='FallenSit',az=z,el=22 if i<3 else 85,y=.32,z=.15,D=2.9) for i,z in enumerate((-20,60,200,0))]+[dict(f=F,a='BedSit',az=z,el=18,y=.3,z=.25,D=3.4) for z in(0,50,90,200)]+[dict(f=F,a='SitUp',t=t,az=75,el=14,y=.3,z=.1,D=3.6) for t in(.3,1.1,2.2,2.98)]+[dict(f=F,a='Sit',az=a,el=l,y=.5,D=1.5,z=.15) for a,l in((0,35),(60,25),(110,5),(-150,15))]
shoot(c,'out/p5.jpg',4,1600,1500)
