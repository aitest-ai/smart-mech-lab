# 看阿公阿嬤的鬢邊：python3 temples.py 輸出.jpg
import sys
from shot import *
c=[]
for f,y in(('granny.glb',1.30),('grandpa.glb',1.455)):
    for az in(20,50,88,120):c.append(dict(f=f,a='Idle',t=0,az=az,el=2,y=y,D=.62,nofloor=1))
shoot(c,sys.argv[1],4,2400,1200)
