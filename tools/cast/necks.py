# 看頭和脖子的接縫：python3 necks.py 輸出.jpg [資料夾]。右側、斜後、正後、斜前仰看
import sys,json,subprocess
from shot import *
src=open('/home/claude/smart-mech-lab/public/js/scenes.js').read();i=src.index('export const LOOKS = {');js=src[i+20:src.index('};',i)+1];LK=json.loads(subprocess.run(['node','-e','console.log(JSON.stringify('+js+'))'],capture_output=True,text=True).stdout)
d=sys.argv[2] if len(sys.argv)>2 else ''
P=[('son','son_a'),('dau','dau_a'),('courier','cou_a'),('man','man_b'),('woman','wom_a')];HYS=dict(son=1.50,dau=1.40,courier=1.50,man=1.50,woman=1.40)
c=[]
for az,el in((88,0),(130,4),(180,6),(38,-6)):
    for w,l in P:
        L=dict(LK[l]);L['on']=[x for x in L['on'] if x in('Sleeves',)];c.append(dict(f=(d or 'people/')+w+'.glb',look=L,az=az,el=el,y=HYS[w]-.02,D=.95,t=.01,nofloor=1))
    for f,y in(('granny.glb',1.25),('grandpa.glb',1.36)):c.append(dict(f=(d or '')+f,a='Idle',t=0,az=az,el=el,y=y,D=.95,nofloor=1))
shoot(c,sys.argv[1],7,2450,1400)
