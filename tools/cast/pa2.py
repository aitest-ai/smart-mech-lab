from shot import shoot
F='grandpa_q.glb'
shoot([dict(f=F,a=n,az=a,el=e,y=.18,D=d,z=.1,mood={}) for n in('Side','FloorSit') for a,e,d in((0,18,3.4),(180,20,3.4),(0,80,3.6),(50,18,2.6))]+[dict(f=F,a='FloorSit',az=a,el=8,y=.30,x=.50,z=.05,D=1.4) for a in(-20,40,90,180)]+[dict(f=F,a='Idle',az=a,el=e,y=1.41,D=.95) for a,e in((0,3),(35,3),(0,55),(180,10))],'out/s.jpg',4,1600,1500)
