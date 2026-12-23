HY,HZ,K=1.575,.004,1.07;UA,FA,HS=.285,.250,1.45;LAP=.11
J=dict(hips=[0,.945,-.006],spine=[0,1.035,-.004],spine2=[0,1.135,-.008],chest=[0,1.240,-.016],neck=[0,1.355,-.022],head=[0,1.462,-.010],clav=[.030,1.330,-.012],arm=[.178,1.318,-.014],thigh=[.088,.905,-.004],shin=[.088,.490,.005],foot=[.097,.088,-.014],toe=[.112,.022,.090])
EYE,ER=[.0330,.0060,.0655],np.array([.0152,.0152,.0180]);THUMB=([.018,.007,.022],[.102,.014,.0635],.0135);HAIR=('#2a211c',.58)
# === 模型 ===
SK='#f0c3a0'
def skin(v):
    C=np.tile(rgb(SK),(len(v),1));h=hloc(v);h[:,0]=np.abs(h[:,0]);bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2)
    C=mix(C,'#e58f73',0.22*bl([.050,-0.027,.068],[0.0253,0.0230,.03])+.22*bl([0,-.026,.112],[.012]*3)+.28*bl([.088,-.006,-.012],[.02,.03,.03]));C=mix(C,'#cf977a',.18*bl([.034,.007,.080],[.024,.018,.03]))
    pass
    C=mix(C,'#b9a090',.16*ss(-.040,-.060,h[:,1])*ss(-.125,-.105,h[:,1])*ss(0,.03,h[:,2]));return mix(C,'#5b4a42',.12*np.clip(1-at(1,v)/.005,0,1)*(h[:,1]>.0))
def armc(v): t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=np.tile(rgb(SK),(len(v),1));return mix(C,'#e39a7e',.28*ss(.110,.185,t)+.20*np.exp(-((t-.095)/.013)**2))
def shell(q):   # 頭髮外殼：頭頂蓬、兩側貼
    q=np.array(q,float);q/=np.linalg.norm(q);R=np.array([.0880,.0960,.1040]);p=np.array([0,.024,-.018])+q*R;n=q/R;return p,n/np.linalg.norm(n)
def hair():
    rs=np.random.RandomState(2);A=[];X=.36                      # 分線在他的左邊
    for i in range(15):                                          # 上面：從分線往右、往前撥
        u=i/14;th=.62+1.75*u;S=[X,np.sin(th),np.cos(th)];A.append(bez(S,[-.38-.15*u,1.10*np.sin(th)+.22,np.cos(th)+.30*(1-u)],[-.97,.34-.10*u,.40*np.cos(th)+.06*(1-u)],.0135,shell,lift=.0150*(1-.6*u),wav=(.0015,6,rs.uniform(0,6))))
    for i in range(9):
        u=i/8;th=.62+1.7*u;S=[X-.10,np.sin(th)+.05,np.cos(th)];A.append(bez(S,[-.15,1.1*np.sin(th)+.2,np.cos(th)+.35*(1-u)],[-.72,.72-.15*u,.50*np.cos(th)+.12*(1-u)],.0115,shell,lift=.0185*(1-.5*u),wav=(.0015,5,rs.uniform(0,6))))
    for i in range(10):                                          # 分線左側：往下貼
        u=i/9;th=.60+1.75*u;S=[X+.02,np.sin(th),np.cos(th)];A.append(bez(S,[.75,.85*np.sin(th)+.10,.85*np.cos(th)],[.98,.22,.58*np.cos(th)],.0110,shell,lift=.003))
    for i in range(20):                                          # 後腦：從髮旋往下
        a=np.pi*(.42+1.16*i/19);A.append(bez([.10+.10*np.sin(a),1,-.30+.1*np.cos(a)],[.75*np.sin(a),.75,-.15+.85*np.cos(a)],[.93*np.sin(a),.02,.93*np.cos(a)],.0140,shell,lift=.003))
    return A
set_hair(hair());hairc=strand_col(HAIR[0],.30)
HB=([-.13,1.28,-.16],[.13,1.76,.17]);AB=([.17,.62,-.10],[.80,1.31,.10])
hw=lambda v,f:one('head',len(v));cw=lambda v,f:smooth(cloth_w(v,.112,.074),f,4)
add('AgedSkin',0,.0013,24000,HB,lambda v,f:head_w(v),skin,(1,4),skin=True);add('hair',1,.0017,14000,HB,hw,hairc,(0,),aok=.4)
add('AgedSkin',2,.0016,14000,AB,arm_part_w,armc,(4,),True,skin=True)
collar=lambda v:np.where((np.abs(np.hypot(v[:,0],v[:,2]-.003)-.0625-.10*np.maximum(v[:,2],0))<.0085)[:,None]&(v[:,1]>1.36)[:,None],.86,1.)*np.ones(3)
add('blouse',4,.0030,9000,([-.40,.85,-.18],[.40,1.42,.18]),cw,collar,(5,))
add('sleeves',14,.0030,13000,([-.62,.85,-.18],[.62,1.42,.18]),cw,collar,(5,))
add('hair',17,.0020,4000,HB,hw,lambda v:np.tile(rgb(HAIR[0]),(len(v),1)),(0,),aok=.4,part='HairCap')
def denim(v): a=np.abs(v[:,0]);return (np.ones((len(v),3))*(1-.10*np.exp(-((v[:,2]-.006)/.006)**2)*(a>.10))[:,None])*(1+.10*ss(.62,.72,v[:,1])*ss(.90,.78,v[:,1])*ss(.05,.09,v[:,2])+.08*np.exp(-((v[:,1]-.49)/.06)**2)*ss(.04,.07,v[:,2]))[:,None]
add('pants',5,.0032,8000,([-.21,.05,-.17],[.21,.99,.17]),lambda v,f:smooth(body_w(v,False),f,5),denim,(4,7))
def shoec(v): z=v[:,2];lace=(at(7,v)<.002);C=np.tile(rgb('#3b4450'),(len(v),1));top=(v[:,1]>.052)&(z>.022)&(z<.095)&(np.abs(np.abs(v[:,0])-.108)<.024);C[top]=rgb('#d9dce0');return C
add('shoes',7,.0020,6000,([0,-.01,-.10],[.21,.16,.20]),lambda v,f:shoe_w(v),shoec,(8,5),True);add('shoes',8,.0026,1800,([0,-.01,-.10],[.21,.05,.20]),lambda v,f:shoe_w(v),lambda v:np.tile(rgb('#eeece6'),(len(v),1)),(),True)
add('brow',10,.0011,1500,([-.09,1.57,.03],[.09,1.64,.13]),hw,lambda v:np.tile(rgb('#2a211d'),(len(v),1)))
add('cap',15,.0024,7000,([-.14,1.58,-.17],[.14,1.76,.22]),hw,None,(1,));add('mask',16,.0013,9000,([-.11,1.44,-.04],[.11,1.63,.14]),hw,None,(0,))
eyes([(0,'#0d0807'),(14,'#0d0807'),(14.01,'#3a2418'),(22,'#5e3b26'),(29,'#4a2d1d'),(29.01,'#22150f'),(32.5,'#22150f'),(32.51,'#fbf5ec'),(60,'#f4ece1'),(100,'#d5c8bb')],'#e0ac8a',(24,-29),('#241712',.0012),-.0004)
lips(0.0268,HY-.0600*K,0.0048,0.0051,0.0072,0.0030,0.0038,'#b0695a',0.5,k=K,skinf=skin,aof=lambda v,n:ao(v,n,(0,1),.6))
# 黑框眼鏡
def glasses():
    for sg in(1,-1):
        t=np.linspace(0,2*np.pi,41);x=.0345+.0205*np.sign(np.cos(t))*np.abs(np.cos(t))**.75;y=.0040+.0158*np.sign(np.sin(t))*np.abs(np.sin(t))**.75;z=.0955-.0060*((x-.0345)/.02)-.10*np.maximum(x-.035,0)*1.2
        P=np.c_[sg*x,y,z]*K+HO;tube(P,.0015,'#1d1b1c','head','glass',7)
        P=np.array([[sg*.0545,.0095,.0875],[sg*.0700,.0095,.0560],[sg*.0800,.0100,.0150],[sg*.0835,.0090,-.0060]])*K+HO;tube(P,[.0017,.0015,.0014,.0012],'#1d1b1c','head','glass',6)
    x=np.linspace(-.0142,.0142,9);tube(np.c_[x,.0075+.0030*(1-(x/.0142)**2),.0985+.0045*(1-(x/.0142)**2)]*K+HO,.0015,'#1d1b1c','head','glass',6)
glasses()
# === 姿勢 ===
BASE=['Body','Hair','Shirt','Pants','Shoes','Brow','Lash','Eyes'];KINDS=dict(wave=(wave_clip(stand(.060,.055,1),amp=1.05,arm=dict(up=(-.64,-.58,.50),tilt=-.10),look=()),BASE),stand=(alive(stand(.060,.055,-1),6.,look=((3.2,.9,-14),)),[q for q in BASE if q!='Shirt']+['Sleeves','Cap','Mask','HairCap']))
