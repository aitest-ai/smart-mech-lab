import sys
from shot import shoot
F=sys.argv[1] if len(sys.argv)>1 else 'granny.glb'
c=[]
for a,ca,k in(('Sit',(0,45,90,180),dict(y=.62,D=3.1,el=8,z=.1)),('Lie',(20,90,200,0),dict(y=.1,D=4.6,el=28)),('Fallen',(0,60,180,0),dict(y=.1,D=4.6,el=25))):
    for i,z in enumerate(ca):
        q=dict(f=F,a=a,az=z,**k)
        if a!='Sit' and i==3:q['el']=88
        c.append(q)
shoot(c,'out/p.jpg',4,1600,1300)

shoot([dict(f=F,a='Fallen',az=a,el=l,y=.12,D=2.0,x=x,z=.0) for a,l,x in((60,20,-.55),(0,60,-.55),(0,30,.45),(180,30,.45))]+[dict(f=F,a='Sit',az=a,el=l,y=.5,D=1.5,z=.15) for a,l in((0,35),(60,25),(110,5),(-150,15))],'out/q.jpg',4,1600,1000)