# 看耳朵：python3 ears.py 輸出.jpg granny,grandpa,son…
import sys,json,subprocess
from shot import *
src=open('/home/claude/smart-mech-lab/public/js/scenes.js').read();i=src.index('export const LOOKS = {');js=src[i+20:src.index('};',i)+1];LK=json.loads(subprocess.run(['node','-e','console.log(JSON.stringify('+js+'))'],capture_output=True,text=True).stdout)
Y=dict(granny=1.31,grandpa=1.41,son=1.535,dau=1.435,courier=1.535,man=1.51,woman=1.41);l0=dict(son='son_a',dau='dau_a',courier='cou_a',man='man_b',woman='wom_a')
W=sys.argv[2].split(',');c=[]
for w in W:
    for az,el,x in((90,0,0),(60,0,.05),(30,0,.07),(135,5,.05)):
        q=dict(az=az,el=el,x=x,y=Y[w],D=.30,nofloor=1)
        if w in l0:L=dict(LK[l0[w]]);L['on']=[];q.update(f=f'people/{w}.glb',look=L,t=.01)
        else:q.update(f=w+'.glb',a='Idle',t=0)
        c.append(q)
shoot(c,sys.argv[1],4,2400,600*len(W))
