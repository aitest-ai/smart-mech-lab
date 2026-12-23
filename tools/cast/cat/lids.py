import sys
src=open('/home/claude/cast/cat/view.py').read().split("F=sys.argv[2]")[0];exec(src)
N='/cat/cat_raw.glb';O=sys.argv[1] if len(sys.argv)>1 else N
s=dict(a='sleep',az=-24,el=24,x=.062,y=.050,z=.10,D=.30)
go([dict(s,f=O),dict(s,f=N),dict(f=N,a='sit',az=0,el=2,y=.31,z=.08,D=.34),dict(f=N,a='sit',az=0,el=2,y=.31,z=.08,D=.34,lid=1)],'/tmp/lids.jpg',2,1600,1600)
