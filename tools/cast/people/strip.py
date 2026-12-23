# 動作連續圖：python3 people/strip.py 名字 姿勢 t1,t2,…  輸出 out/strip_名字_姿勢.jpg（上排正面、下排側前方）
import sys;sys.path.insert(0,'/home/claude/cast')
from shot import shoot
w,p,T=sys.argv[1],sys.argv[2],[float(x) for x in sys.argv[3].split(',')];on=['Cap'] if w=='courier' else ['Sleeves','Bag'] if p=='stand' else ['Sleeves','Box','Folder'] if p in('hold','folder') else []
shoot([dict(f=f'people/{w}.glb',look=dict(pose=p,on=on,col=dict(Shirt='#3f78b8',Sleeves='#3f78b8',Pants='#3a3f4c',Cap='#ef7d22')),t=t,az=a,el=3,y=.88,D=5.2,x=-.16) for a in(0,45) for t in T],f'/home/claude/cast/out/strip_{w}_{p}.jpg',len(T),260*len(T),960)
