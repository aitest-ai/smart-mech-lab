HY,HZ,K=1.530,.004,1.07;UA,FA,HS=.278,.243,1.48;LAP=.11
J=dict(hips=[0,.915,-.004],spine=[0,1.000,.002],spine2=[0,1.095,-.004],chest=[0,1.198,-.014],neck=[0,1.315,-.024],head=[0,1.418,-.010],clav=[.030,1.292,-.014],arm=[.178,1.278,-.016],thigh=[.089,.878,-.002],shin=[.087,.475,.005],foot=[.094,.084,-.014],toe=[.110,.022,.090])
EYE,ER=[.0328,.0050,.0655],np.array([.0142,.0142,.0174]);THUMB=([.018,.0075,.024],[.099,.015,.066],.0142);HAIR=('#45423f',.50)
# === 模型 ===
SK='#e9bd98'
def skin(v):
    C=np.tile(rgb(SK),(len(v),1));h=hloc(v);h[:,0]=np.abs(h[:,0]);bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2)
    C=mix(C,'#d98a6c',0.21*bl([.049,-0.031,.066],[0.0276,0.0270,.03])+.26*bl([0,-.030,.110],[.013]*3)+.26*bl([.087,-.004,-.015],[.02,.034,.03]));C=mix(C,'#c0906f',.24*bl([.034,.004,.080],[.026,.018,.03]))
    pass
    return mix(C,'#7d736b',.40*np.clip(1-at(1,v)/.005,0,1)*(h[:,1]>-.02))
def armc(v): t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=np.tile(rgb(SK),(len(v),1));return mix(C,'#dc9676',.26*ss(.110,.185,t)+.20*np.exp(-((t-.094)/.013)**2))
def shell(q):
    q=np.array(q,float);q/=np.linalg.norm(q);R=np.array([.0880,.0985,.1045]);p=np.array([0,.026,-.018])+q*R;n=q/R;return p,n/np.linalg.norm(n)
def hair():
    rs=np.random.RandomState(8);A=[]
    for lay,(m,r,lf,dz) in enumerate(((27,.0118,.0040,0),(19,.0110,.0070,0))):   # 沿著髮際線一路往後梳，頭頂到鬢角連成一片
        for i in range(m):
            f=(-1+2*i/(m-1))*(1 if lay==0 else .62);g=abs(f);sg=np.sign(f);a=np.interp(g,[0,.45,.7,1],[0,.86,1.12,1.34]);y=np.interp(g,[0,.45,.7,1],[.84,.66,.36,-.04])
            S=np.array([sg*np.sin(a)*np.sqrt(1-min(y,.95)**2*.9),y,np.cos(a)*.66+dz]);M=[S[0]*1.05,y+.42*(1-g)**.7,-.10];E_=[S[0]*.72,.66*(1-g*g)-.22*g,-.74];A.append(bez(S,M,E_,r,shell,lift=lf*(1-.75*g),wav=(.0010*(1-g),5,rs.uniform(0,6)),prof=(.30,.85,1,.95,.75,.45)))
    for i in range(13): a=np.pi*(.66+.68*i/12);A.append(bez([.80*np.sin(a),.55,.80*np.cos(a)],[.98*np.sin(a),.20,1.0*np.cos(a)],[.90*np.sin(a),-.26,.90*np.cos(a)],.0110,shell,lift=.002))
    return A
set_hair(hair());_sc=strand_col(HAIR[0],.10,.05)
def hairc(v): h=hloc(v);return mix(_sc(v),'#a9a49d',.62*ss(.050,-.005,h[:,1])*ss(.035,.070,np.abs(h[:,0])))   # 鬢角花白
hw=lambda v,f:one('head',len(v));cw=lambda v,f:smooth(cloth_w(v,.112,.074),f,4);solid=lambda c:(lambda v:np.tile(rgb(c),(len(v),1)))
HB=([-.13,1.22,-.16],[.13,1.72,.17]);AB=([.17,.59,-.10],[.79,1.28,.10])
def headw(v,f): W=head_w(v);C=cloth_w(v,.112,.074);k=ss(1.340,1.296,v[:,1])[:,None];return W*(1-k)+C*k
add('AgedSkin',0,.0014,22000,HB,headw,skin,(1,4),skin=True);add('hair',1,.0018,13000,HB,hw,hairc,(0,),aok=.4)
add('AgedSkin',2,.0017,14000,AB,arm_part_w,armc,(4,),True,skin=True)
add('blouse',4,.0026,13000,([-.40,.79,-.18],[.40,1.42,.19]),cw,None,(5,));add('sleeves',14,.0028,15000,([-.62,.79,-.18],[.62,1.42,.19]),cw,None,(5,))
for m_ in('blouse','sleeves'):add(m_,20,.0014,5000,([-.13,1.30,-.13],[.13,1.44,.14]),cw,None,(0,4),aok=.5)
add('pants',5,.0030,8000,([-.21,.01,-.17],[.21,.95,.18]),lambda v,f:smooth(body_w(v,False),f,5),None,(4,7))
add('shoes',7,.0020,5000,([0,-.01,-.10],[.22,.11,.21]),lambda v,f:shoe_w(v),solid('#2a2320'),(8,5),True);add('shoes',8,.0022,2000,([0,-.01,-.10],[.22,.04,.21]),lambda v,f:shoe_w(v),solid('#171412'),(),True)
add('brow',10,.0012,1500,([-.09,1.53,.03],[.09,1.60,.13]),hw,solid('#4a443f'))
eyes([(0,'#0b0706'),(14,'#0b0706'),(14.01,'#33211a'),(22,'#523628'),(29,'#402a1f'),(29.01,'#1e1410'),(32.5,'#1e1410'),(32.51,'#f7f0e6'),(60,'#efe5d8'),(100,'#cfc1b2')],'#d3a27f',(16,-24),('#2a1b15',.0011),-.0012)
lips(0.0262,HY-.0675*K,0.0020,0.0039,0.0063,0.0024,0.0034,'#a5685a',0.48,k=K,skinf=skin,aof=lambda v,n:ao(v,n,(0,1),.6))
for y in(1.262,1.185,1.105,1.025,.945,.870):button(0,y,4,.0048,'#e9e7e1')
# === 姿勢 ===
def carton(p):
    c=(p.j('hand_l')+p.j('hand_r'))/2+(p.R['hand_l'].apply(d7*.075)+p.R['hand_r'].apply(d7*[-1,1,1]*.075))/2;c[1]+=.045;h=np.array([.153,.130,.105])
    def col(v): C=np.tile(rgb('#a9815a'),(len(v),1));C[np.abs(np.abs(v[:,1])-.130)<.002]=rgb('#b48b62');return C
    return [slab('box',c,h,None,colf=col),slab('box',c+[0,.131,0],[.154,.0012,.020],None,'#cdb48c',.0008)]
def file_(p):
    """文件夾：夾在左手和胸口之間"""
    h=p.j('hand_l')+p.R['hand_l'].apply(d7*.070);c=h+np.array([.012,.045,-.030]);R=Rot.from_euler('xz',[-10,-8],degrees=True)
    return [slab('folder',c,[.112,.152,.0070],R,'#3d6a9e',.003),slab('folder',c+R.apply([0,.006,0]),[.107,.152,.0045],R,'#f3f1ea',.001)]
ITEMS['Box']=carton;ITEMS['Folder']=file_
BASE=['Body','Hair','Pants','Shoes','Brow','Lash','Eyes','Sleeves'];KINDS=dict(stand=(alive(stand(.078,.050,1),7.,look=((4.2,1.0,-12),),blinks=(1.4,4.0,6.1)),BASE),hold=(alive(hold(.186,-.190,.315),6.,.8,arms=0,look=((3.2,.9,-9),)),BASE+['Box']),folder=(alive(folder(stand(.078,.050,-1)),6.6,.9,arms=0,look=((3.8,.9,11),)),BASE+['Folder']))
