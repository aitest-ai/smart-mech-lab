HY,HZ,K=1.568,.004,1.07;UA,FA,HS=.284,.250,1.55;LAP=.11
J=dict(hips=[0,.940,-.004],spine=[0,1.030,-.002],spine2=[0,1.128,-.006],chest=[0,1.232,-.014],neck=[0,1.348,-.022],head=[0,1.455,-.010],clav=[.034,1.325,-.012],arm=[.190,1.312,-.014],thigh=[.093,.900,-.002],shin=[.092,.488,.006],foot=[.101,.088,-.014],toe=[.116,.024,.092])
EYE,ER=[.0345,.0060,.0665],np.array([.0146,.0146,.0176]);THUMB=([.018,.008,.025],[.104,.016,.0695],.0148);HAIR=('#1d1a1a',.75)
# === 模型 ===
SK='#d39a6c'
def skin(v):
    C=np.tile(rgb(SK),(len(v),1));h=hloc(v);h[:,0]=np.abs(h[:,0]);bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2)
    C=mix(C,'#c4704a',.36*bl([.052,-.022,.068],[.024,.018,.03])+.26*bl([0,-.026,.112],[.013]*3)+.26*bl([.091,-.004,-.014],[.02,.034,.03]));C=mix(C,'#a86d49',.20*bl([.035,.010,.082],[.026,.018,.03]))
    y=h[:,1]-.0055*(h[:,0]/.026)**2;lip=np.exp(-(((y+.0555)/.0030)**2+(h[:,0]/.0225)**4))*(y>-.0610)+np.exp(-(((y+.0670)/.0045)**2+(h[:,0]/.0210)**4))*(y<=-.0610);C=mix(C,'#a95a47',.50*lip*ss(.055,.07,h[:,2]))
    C=mix(C,'#8d7462',.24*ss(-.038,-.062,h[:,1])*ss(-.130,-.105,h[:,1])*ss(0,.03,h[:,2]));return mix(C,'#2e2622',.50*np.clip(1-at(1,v)/.0035,0,1)*(h[:,1]>-.02))
def armc(v): t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=np.tile(rgb(SK),(len(v),1));return mix(C,'#c07a52',.26*ss(.115,.195,t)+.22*np.exp(-((t-.098)/.014)**2))
hw=lambda v,f:one('head',len(v));cw=lambda v,f:smooth(cloth_w(v,.120,.080),f,4);solid=lambda c:(lambda v:np.tile(rgb(c),(len(v),1)))
def hairc(v): return np.tile(rgb(HAIR[0]),(len(v),1))*(1+.10*noise(v,120))[:,None]
HB=([-.13,1.25,-.16],[.13,1.76,.17]);AB=([.18,.60,-.10],[.82,1.31,.10])
def headw(v,f): W=head_w(v);C=cloth_w(v,.120,.080);k=ss(1.375,1.330,v[:,1])[:,None];return W*(1-k)+C*k
add('AgedSkin',0,.0014,22000,HB,headw,skin,(1,4),skin=True);add('hair',1,.0018,8000,HB,hw,hairc,(0,),aok=.35);add('hair',17,.0022,4000,HB,hw,hairc,(0,),aok=.35,part='HairCap')
add('AgedSkin',2,.0017,14000,AB,arm_part_w,armc,(4,),True,skin=True)
add('blouse',4,.0026,13000,([-.42,.83,-.19],[.42,1.45,.19]),cw,None,(5,));add('sleeves',14,.0028,15000,([-.64,.83,-.19],[.64,1.45,.19]),cw,None,(5,))
for m_ in('blouse','sleeves'):add(m_,20,.0014,5000,([-.13,1.33,-.13],[.13,1.47,.14]),cw,None,(0,4),aok=.5)
add('pants',5,.0032,8000,([-.22,.02,-.17],[.22,.98,.18]),lambda v,f:smooth(body_w(v,False),f,5),None,(4,7))
add('shoes',7,.0022,5000,([0,-.01,-.10],[.22,.16,.21]),lambda v,f:shoe_w(v),solid('#4a4038'),(8,5),True);add('shoes',8,.0026,1800,([0,-.01,-.11],[.22,.05,.21]),lambda v,f:shoe_w(v),solid('#26231f'),(),True)
add('brow',10,.0012,1500,([-.09,1.56,.03],[.09,1.64,.13]),hw,solid('#1d1918'))
add('cap',15,.0024,6000,([-.14,1.57,-.17],[.14,1.76,.22]),hw,None,(1,));add('helmet',18,.0026,7000,([-.15,1.48,-.19],[.15,1.75,.19]),hw,None,(1,))
add('vest',12,.0030,7000,([-.24,.86,-.20],[.24,1.42,.20]),cw,None,(4,));add('band',19,.0026,5000,([-.24,.86,-.20],[.24,1.42,.20]),cw,solid('#e4e6e8'),(),aok=.2)
t=np.linspace(0,np.pi,25);tube(np.c_[-.0865*np.cos(t),-.0300-.0900*np.sin(t)**.8,-.004+.026*np.sin(t)]*K+HO,.0034,'#2b2b2e','head','strap',8)
eyes([(0,'#0b0706'),(14,'#0b0706'),(14.01,'#2e1b12'),(22,'#4a2d1c'),(29,'#3a2216'),(29.01,'#1b100c'),(32.5,'#1b100c'),(32.51,'#f8f1e6'),(60,'#f0e6d8'),(100,'#cfc0b0')],'#c0855a',(17,-22),('#1d120e',.0012),-.0006)
mouthline(.0295,-.0615,.0122,.0014,'#6b2f28')
for y in(1.300,1.220,1.140,1.060,.980):button(0,y,4,.0052,'#d8d8d4')
# === 姿勢 ===
hp=hold(.196,-.200,.300)
def boxitem(p):
    """紙箱：兩手從兩側抱著"""
    c=(p.j('hand_l')+p.j('hand_r'))/2+(p.R['hand_l'].apply(d7*.075)+p.R['hand_r'].apply(d7*[-1,1,1]*.075))/2;c[1]+=.030;h=np.array([.164,.110,.120])
    def col(v): C=np.tile(rgb('#c89b67'),(len(v),1));tape=(np.abs(v[:,0])<.026)&((np.abs(v[:,1])>.100)|((np.abs(v[:,2])>.110)&(v[:,1]>.055)));C[tape]=rgb('#dcc39a');return C
    o=[slab('box',c,h,None,colf=col,r=.004)];o.append(slab('box',c+[.075,.010,h[2]+.0006],[.050,.036,.0012],None,'#f4f2ec',.0008));o+=[slab('box',c+[.075,.026-.014*i,h[2]+.0016],[.038-.010*(i==2),.0030,.0010],None,'#7b7f86',.0006) for i in range(3)];return o
ITEMS['Box']=boxitem
KINDS=dict(hold=(hp,['Body','Hair','Shirt','Pants','Shoes','Brow','Lash','Eyes','Sleeves','Vest','Cap','HairCap','Helmet','Box']))
