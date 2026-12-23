HY,HZ,K=1.470,.004,1.05;UA,FA,HS=.262,.230,1.30;LAP=.10
J=dict(hips=[0,.895,-.006],spine=[0,.975,-.006],spine2=[0,1.060,-.010],chest=[0,1.150,-.016],neck=[0,1.258,-.020],head=[0,1.362,-.012],clav=[.026,1.238,-.010],arm=[.148,1.228,-.012],thigh=[.081,.862,-.004],shin=[.080,.462,.005],foot=[.087,.080,-.014],toe=[.098,.018,.080])
EYE,ER=[.0325,.0040,.0640],np.array([.0163,.0163,.0180]);THUMB=([.016,.006,.019],[.091,.0118,.054],.0114);HAIR=('#4b3022',.48)
# === 模型 ===
SK='#f6cdb0'
def skin(v):
    C=np.tile(rgb(SK),(len(v),1));h=hloc(v);h[:,0]=np.abs(h[:,0]);bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2)
    C=mix(C,'#f0957f',0.30*bl([.047,-0.029,.068],[0.0242,0.0216,.03])+.16*bl([0,-.026,.107],[.010]*3)+.22*bl([.086,-.006,-.012],[.02,.03,.03]));C=mix(C,'#d9a08a',.20*bl([.033,.012,.080],[.024,.012,.03]))
    return C
def armc(v): t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=np.tile(rgb(SK),(len(v),1));C=mix(C,'#eaa28c',.28*ss(.100,.168,t)+.14*np.exp(-((t-.086)/.012)**2));return C
def shell(q,R=np.array([.0865,.0945,.1015])):
    q=np.array(q,float);q/=np.linalg.norm(q);p=np.array([0,.024,-.018])+q*R;n=q/R;return p,n/np.linalg.norm(n)
KNOT=np.array([0,.062,-.128])                                   # 馬尾綁的位置
def hair():
    rs=np.random.RandomState(5);A=[];kn=np.array([0,.40,-1.05])
    for sg in(1,-1):                                             # 兩側往後梳到馬尾
        for i in range(17):
            u=i/16;a=.10+u*1.42;y0=.62-.42*ss(.45,1.,u);S=[sg*np.sin(a)*1.0,y0+.10*(1-u),np.cos(a)];M=[sg*(.55+.55*u),.98-.62*u,-.10-.25*u];A.append(bez(S,M,kn+[sg*.05,.10*(1-u)-.10*u,0],.0112,shell,lift=.0045,prof=(.55,.9,1,.95,.75,.5)))
    for i in range(9): x=-.28+.07*i;A.append(bez([x,1.0,.10],[x*.9,1.2,-.45],kn+[x*.15,.16,0],.0115,shell,lift=.006,prof=(.55,.9,1,.95,.75,.5)))
    for i in range(13): a=np.pi*(.62+.76*i/12);A.append(bez([.98*np.sin(a),-.34,.98*np.cos(a)],[.7*np.sin(a),.05,1.02*np.cos(a)],kn+[.1*np.sin(a),-.12,0],.0100,shell,prof=(.35,.7,1,.95,.75,.5)))
    X=.24                                                        # 側分：兩邊往旁邊梳到耳後
    for sg,m in((-1,13),(1,10)):
        for i in range(m):
            u=i/(m-1);th=.80+.95*u;A.append(bez([X+sg*.02,np.sin(th),np.cos(th)],[sg*(.78-.10*u),.92*np.sin(th)+.06,.74*np.cos(th)+.16*(1-u)],[sg*.99,.20+.12*u,-.10-.35*u],.0098,shell,lift=.0062*(1-.4*u),prof=(.55,.9,1,.95,.8,.55)))
    for sg in(1,-1):                                             # 臉旁兩小束
        for k,(dz,r,yb) in enumerate(((0,.0050,-.062),(-.007,.0056,-.048),(.005,.0034,-.036))):A.append(lock([[sg*.058,.082,.030+dz],[sg*.0790,.052,.036+dz],[sg*.0850,.026,.036+dz],[sg*.0868,-.004,.034+dz],[sg*.0815,-.034,.036+dz],[sg*(.0745),yb-.004,.042+dz*.6]],r,(.3,.9,1,.85,.45,.15)))
    def tail(o,r,ph):                                            # 馬尾
        t=np.linspace(0,1,15);x=o[0]*np.sin(np.pi*np.minimum(1,t*1.1+.05))*1.15+.006*np.sin(5*t+ph);z=KNOT[2]-.050*np.sin(np.pi*np.minimum(t*1.5,1)*.62)-.004+.016*t+o[1]*np.sin(np.pi*np.minimum(1,t*1.1+.05));y=KNOT[1]+.016*np.sin(np.pi*np.minimum(1,t*3))-.255*t**1.25;return np.c_[x,y,z,r*np.interp(t,[0,.08,.35,.75,.92,1],[.6,.75,1,.9,.55,.15])]
    for ring,(m,rad,r) in enumerate(((1,0,.017),(6,.014,.0125),(9,.0235,.0098))):
        for i in range(m): b=2*np.pi*i/m+ring;A.append(tail((rad*np.cos(b),rad*np.sin(b)),r,rs.uniform(0,6)))
    return A
set_hair(hair());hairc=strand_col(HAIR[0],.13,.05)
HB=([-.13,1.13,-.23],[.13,1.62,.16]);AB=([.14,.55,-.09],[.72,1.22,.09]);hw=lambda v,f:one('head',len(v));cw=lambda v,f:smooth(cloth_w(v,.094,.060),f,4)
def headw(v,f): W=head_w(v);C=cloth_w(v,.094,.060);k=ss(1.262,1.225,v[:,1])[:,None];return W*(1-k)+C*k
add('AgedSkin',0,.0013,26000,([-.17,1.13,-.16],[.17,1.60,.16]),headw,skin,(1,4),skin=True);add('hair',1,.0017,22000,([-.13,1.17,-.24],[.13,1.62,.16]),hw,hairc,(0,),aok=.45)
def tie():
    b=np.linspace(0,2*np.pi,25);P=(np.c_[.0185*np.cos(b),KNOT[1]+.004+.0185*np.sin(b)*.95,np.full(25,KNOT[2]-.010)+.006*np.sin(b)])*K+HO;tube(P,.0052,'#c94f63','head','dark',8)
tie()
add('AgedSkin',2,.0015,14000,AB,arm_part_w,armc,(4,),True,skin=True);add('AgedSkin',6,.0020,3000,([.03,-.01,-.08],[.15,.21,.13]),lambda v,f:smooth(body_w(v),f,2)*.0+shoe_w(v),lambda v:np.tile(rgb(SK),(len(v),1)),(7,5),True,skin=True)
add('blouse',4,.0027,10000,([-.34,.81,-.17],[.34,1.32,.17]),cw,None,(5,));add('sleeves',14,.0027,13000,([-.55,.81,-.17],[.55,1.32,.17]),cw,None,(5,))
add('pants',5,.0030,8000,([-.20,.07,-.16],[.20,.95,.16]),lambda v,f:smooth(body_w(v,False),f,5),None,(4,7))
add('shoes',7,.0018,6000,([.02,-.01,-.10],[.16,.09,.16]),lambda v,f:shoe_w(v),lambda v:np.tile(rgb('#8a3f46'),(len(v),1)),(8,6),True);add('shoes',8,.0022,1500,([.02,-.01,-.10],[.16,.03,.16]),lambda v,f:shoe_w(v),lambda v:np.tile(rgb('#4a3a34'),(len(v),1)),(),True)
add('brow',10,.0010,1400,([-.08,1.46,.03],[.08,1.53,.12]),hw,lambda v:np.tile(rgb('#5a3c2d'),(len(v),1)));add('mask',16,.0015,7000,([-.11,1.34,-.04],[.11,1.52,.14]),hw,None,(0,))
eyes([(0,'#0d0706'),(15,'#0d0706'),(15.01,'#4a2c1a'),(24,'#7a4d2e'),(31,'#5c3821'),(31.01,'#2a1910'),(34.5,'#2a1910'),(34.51,'#fffaf3'),(60,'#f8f0e6'),(100,'#dccfc3')],'#eab39a',(31,-31),('#1d110e',.0017),.0022,((-.24,.24,.0040),(.22,-.24,.0019)))
lips(0.0236,HY-.0585*K,0.0056,0.0059,0.0083,0.0034,0.0044,'#cc6468',0.78,k=K,skinf=skin,aof=lambda v,n:ao(v,n,(0,1),.6))
# === 姿勢 ===
def bagitem(p):
    """提在左手的帆布袋"""
    h=p.j('hand_l')+p.R['hand_l'].apply(d7*.092);out=[]
    c=h+[.012,-.290,.0];w,hh,d=.150,.150,.045
    a,b=np.meshgrid(np.linspace(0,2*np.pi,49),np.linspace(-1,1,17),indexing='ij');sx=np.sign(np.cos(a))*np.abs(np.cos(a))**.35;sy=np.sign(np.sin(a))*np.abs(np.sin(a))**.35;bel=1+.30*(1-b**2)*(b<.8);v=np.stack([d*sy*bel*(.72+.28*(1-b)/2+.0),hh*b+.004*np.sin(a*4)*(b>.9),w*sx*(1-.05*b)],-1).reshape(-1,3);v[:,0]+=.004*np.sin(v[:,2]*60+v[:,1]*30);f=gridf(49,17);bot=np.array([[0,-hh,0]]);
    n=np.zeros_like(v);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);[np.add.at(n,f[:,k],fn) for k in range(3)];n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    if (n*v).sum()<0:n=-n;f=f[:,::-1]
    C=np.ones((len(v),3))*(1-.30*ss(.0,-1,b.reshape(-1)))[:,None];out.append(('bag',v+c,n,lin(C),f));i0=np.arange(49)*17;vb=np.r_[v[i0],[[0,-hh-.004,0]]];fb=np.array([[k,(k+1)%49,49] for k in range(49)]);out.append(('bag',vb+c,np.tile([0,-1.,0],(50,1)),np.full((50,3),.35),np.r_[fb,fb[:,::-1]]))
    for sx_ in(-1,1):
        t=np.linspace(0,np.pi,21);P=np.c_[np.full(21,sx_*.030)*np.abs(np.cos(t))**.5+0,hh-.03+(h[1]-c[1]-hh+.034)*np.sin(t)**.55,.070*np.cos(t)]+c;P[:,0]+=(h[0]-c[0])*np.sin(t)
        prim_={};T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);v=[];n=[]
        for q,tt in zip(P,T):
            a1=np.cross(tt,[1,0,0.]);a1/=np.linalg.norm(a1)+1e-9;e1=np.cross(tt,a1)
            for k in range(9):w_=k/8*2*np.pi;dd=np.cos(w_)*a1+np.sin(w_)*e1;v.append(q+a1*np.cos(w_)*.0028+e1*np.sin(w_)*.0085);n.append(dd)
        v=np.array(v);n=np.array(n);out.append(('bag',v,n,np.full((len(v),3),.62),fixf(v,n,gridf(21,9))))
    return out
ITEMS['Bag']=bagitem
def beltitem(p): return []
BASE=['Body','Hair','Shirt','Pants','Shoes','Brow','Lash','Eyes'];KINDS=dict(wave=(wave_clip(stand(.074,.055,-1),T=6.0,per=.56,n=3.5,amp=.85,arm=dict(up=(-.50,-.68,.54),tilt=-.06,lean=.26),tiltz=5.,blinks=(1.2,3.4,4.9)),BASE),stand=(alive(stand(.074,.055,1),6.4,look=((3.6,.8,12),)),[q for q in BASE if q!='Shirt']+['Sleeves','Mask','Bag']))
