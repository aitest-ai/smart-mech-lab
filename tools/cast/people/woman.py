HY,HZ,K=1.443,.004,1.05;UA,FA,HS=.258,.226,1.30;LAP=.10
J=dict(hips=[0,.878,-.006],spine=[0,.955,-.002],spine2=[0,1.038,-.008],chest=[0,1.126,-.016],neck=[0,1.234,-.022],head=[0,1.336,-.012],clav=[.027,1.213,-.012],arm=[.152,1.203,-.014],thigh=[.084,.845,-.004],shin=[.083,.452,.005],foot=[.089,.080,-.014],toe=[.101,.018,.078])
EYE,ER=[.0315,.0040,.0640],np.array([.0150,.0150,.0176]);THUMB=([.016,.006,.0195],[.088,.0122,.0545],.0118);HAIR=('#252022',.55)
# === 模型 ===
SK='#f0c7a6'
def skin(v):
    C=np.tile(rgb(SK),(len(v),1));h=hloc(v);h[:,0]=np.abs(h[:,0]);bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2)
    C=mix(C,'#e59276',0.23*bl([.046,-0.027,.066],[0.0242,0.0216,.03])+.16*bl([0,-.028,.106],[.010]*3));C=mix(C,'#cf9a80',.20*bl([.032,.010,.079],[.024,.013,.03]))
    return C
def armc(v): t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=np.tile(rgb(SK),(len(v),1));return mix(C,'#e2a083',.26*ss(.098,.165,t)+.15*np.exp(-((t-.084)/.012)**2))
def hair():
    rs=np.random.RandomState(4);A=[];X=-.020                      # 分線在她的右邊一點
    def drape(a,r,z0,bot,puff=0.):                                 # 從分線披下來，到下巴往內收
        s=np.sin(a);c=np.cos(a);R=np.array([.0925+puff,.0955,.1040+puff]);C0=np.array([0,.026,-.020]);sg=1 if s>=0 else -1;P=[]
        top=np.array([X+sg*.004,0,z0]);top[1]=C0[1]+R[1]*np.sqrt(max(.05,1-(top[0]/R[0])**2-((z0-C0[2])/R[2])**2));P.append(top);d0=(top-C0)/R
        for k in(.30,.62,.88):q=(1-k)*d0+k*np.array([s,.02,c]);q/=np.linalg.norm(q);P.append(C0+q*R*(1+.02*np.sin(np.pi*k)))
        e=C0+np.array([s,-.16,c])*R*[1,1,1];P+=[e,[e[0]*.985,-.040,C0[2]+(e[2]-C0[2])*.985],[e[0]*.900,bot,C0[2]+(e[2]-C0[2])*.90]];return lock(P,r,(.45,.95,1,.95,.80,.45))
    for i in range(23):                                            # 兩側和後面
        a=.92+(2*np.pi-1.84)*i/22;A.append(drape(a,.0115,.045-.10*np.clip((1-np.cos(a))/2,0,1),-.080+rs.uniform(-.003,.003)))
    for i in range(16):a=1.02+(2*np.pi-2.04)*i/15;A.append(drape(a,.0085,.020-.08*np.clip((1-np.cos(a))/2,0,1),-.076+rs.uniform(-.004,.002),.0045))
    def sh(q,R=np.array([.0885,.0975,.1055])):q=np.array(q,float);q/=np.linalg.norm(q);n=q/R;return np.array([0,.026,-.018])+q*R,n/np.linalg.norm(n)
    for i in range(9):                                             # 往左撥的斜瀏海
        u=i/8;A.append(bez([-.22,.97,.30-.26*u],[.42+.25*u,.90+.10*u,.88-.36*u],[.98,-.10,.44-.26*u],.0088,sh,lift=.0040,prof=(.4,.9,1,.95,.85,.6)))
    for i in range(7):
        u=i/6;A.append(bez([-.26,.97,.30-.26*u],[-.66,.70+.12*u,.78-.28*u],[-.98,-.10,.44-.26*u],.0088,sh,lift=.0030,prof=(.4,.9,1,.95,.85,.6)))
    return A
set_hair(hair());hairc=strand_col(HAIR[0],.12,.0)
hw=lambda v,f:one('head',len(v));cw=lambda v,f:smooth(cloth_w(v,.098,.062),f,4);solid=lambda c:(lambda v:np.tile(rgb(c),(len(v),1)))
HB=([-.13,1.13,-.17],[.13,1.60,.16]);AB=([.14,.54,-.09],[.72,1.20,.09])
def headw(v,f): W=head_w(v);C=cloth_w(v,.098,.062);k=ss(1.262,1.222,v[:,1])[:,None];return W*(1-k)+C*k
add('AgedSkin',0,.0013,24000,HB,headw,skin,(1,4),skin=True);add('hair',1,.0018,20000,([-.13,1.33,-.17],[.13,1.60,.14]),hw,hairc,(0,),aok=.45)
add('AgedSkin',2,.0015,14000,AB,arm_part_w,armc,(4,),True,skin=True);add('AgedSkin',6,.0020,2500,([.03,-.01,-.08],[.15,.21,.13]),lambda v,f:shoe_w(v),solid('#4b4248'),(7,5),True)
add('blouse',4,.0025,12000,([-.36,.78,-.17],[.36,1.32,.17]),cw,None,(5,));add('sleeves',14,.0026,14000,([-.56,.78,-.17],[.56,1.32,.17]),cw,None,(5,))
for m_ in('blouse','sleeves'):add(m_,20,.0014,5000,([-.12,1.19,-.12],[.12,1.32,.13]),cw,None,(0,4),aok=.5)
add('pants',5,.0030,9000,([-.20,.03,-.16],[.20,.93,.16]),lambda v,f:smooth(body_w(v,False),f,5),None,(4,7))
add('shoes',7,.0018,6000,([.02,-.01,-.10],[.16,.09,.16]),lambda v,f:shoe_w(v),solid('#3c2a25'),(8,6),True);add('shoes',8,.0022,1500,([.02,-.01,-.10],[.16,.03,.16]),lambda v,f:shoe_w(v),solid('#1d1715'),(),True)
add('brow',10,.0010,1400,([-.08,1.43,.03],[.08,1.50,.12]),hw,solid('#2f2726'))
eyes([(0,'#0b0706'),(15,'#0b0706'),(15.01,'#352019'),(24,'#573829'),(31,'#422a1f'),(31.01,'#1d1310'),(34.5,'#1d1310'),(34.51,'#fbf5ed'),(60,'#f3eadf'),(100,'#d6c9bc')],'#dfae8d',(22,-27),('#1a100e',.0016),.0012,((-.23,.23,.0034),(.21,-.23,.0016)))
lips(0.0226,HY-.0620*K,0.0026,0.0054,0.0075,0.0032,0.0042,'#b8524f',0.76,k=K,skinf=skin,aof=lambda v,n:ao(v,n,(0,1),.6))
for y in(1.205,1.130,1.055,.980,.905):button(0,y,4,.0042,'#efece6')
# === 姿勢 ===
def ribbon(P,w,th,N_,mat,col):
    """一條帶子：P 路線、w 寬、N_ 每點朝外的方向"""
    P=np.array(P,float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);v=[];n=[]
    for q,t,o in zip(P,T,np.broadcast_to(N_,P.shape)):
        o=o-t*(o@t);o=o/(np.linalg.norm(o)+1e-9);s=np.cross(t,o)
        for k in range(13):a=k/12*2*np.pi;v.append(q+s*np.cos(a)*w+o*np.sin(a)*th);d=s*np.cos(a)*th+o*np.sin(a)*w;n.append(d/np.linalg.norm(d))
    v=np.array(v);n=np.array(n);return (mat,v,n,np.tile(lin(rgb(col)) if isinstance(col,str) else np.full(3,col),(len(v),1)),fixf(v,n,gridf(len(P),13)))
def purse(p):
    """側背包：背在左肩，靠在腰側"""
    a=p.j('arm_l');c=np.array([.232,.800,-.020]);R=Rot.from_euler('zy',[3,0],degrees=True);sh=a+np.array([-.050,.071,.004])
    o=[slab('bag',c,[.036,.098,.128],R,1.,.026),slab('bag',c+R.apply([.030,.030,0]),[.012,.070,.122],R,.86,.011),slab('bag',c+R.apply([.0435,-.022,0]),[.0030,.0085,.012],R,2.2,.0025)]
    from scipy.interpolate import CubicSpline
    for sg in(1,):
        Q=np.array([c+[0,.085,.112],[.196,1.02,.086],[.152,1.165,.092],sh,[.140,1.170,-.104],[.190,1.02,-.110],c+[0,.085,-.112]]);u=np.linspace(0,1,7);t=np.linspace(0,1,49);P=CubicSpline(u,Q)(t);d=P-np.array([0,0,-.012]);d[:,1]=.35*np.clip((P[:,1]-1.10)/.1,0,3);o.append(ribbon(P,.0095,.0022,d,'bag',.72))
    return o
def file_(p):
    h=p.j('hand_l')+p.R['hand_l'].apply(d7*.062);c=h+np.array([.006,.040,-.024]);R=Rot.from_euler('xz',[-10,-8],degrees=True)
    return [slab('folder',c,[.108,.148,.0065],R,'#c08a4a',.003),slab('folder',c+R.apply([0,.006,0]),[.103,.148,.0042],R,'#f3f1ea',.001)]
ITEMS['Bag']=purse;ITEMS['Folder']=file_
BASE=['Body','Hair','Shirt','Pants','Shoes','Brow','Lash','Eyes'];ITEMW=dict(Bag=lambda v:one('chest',len(v))*ss(.98,1.14,v[:,1])[:,None]+one('hips',len(v))*(1-ss(.98,1.14,v[:,1]))[:,None])
KINDS=dict(stand=(alive(stand(.082,.050,-1),6.6,.8,look=((3.4,.9,12),)),[q for q in BASE if q!='Shirt']+['Sleeves','Bag']),folder=(alive(folder(stand(.082,.050,1)),6.2,.9,arms=0,look=((3.9,.8,-10),)),BASE+['Folder']))
