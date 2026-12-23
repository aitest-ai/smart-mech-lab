# 自製長者角色：雕塑（elder.c）→ 網格 → 權重 → 真人動作 → GLB。用法: python3 elder.py [細緻度]
import numpy as np, ctypes, json, struct, sys, io, os
from skimage.measure import marching_cubes
from scipy.spatial.transform import Rotation as Rot
from scipy.sparse import coo_matrix
import fast_simplification as fs
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(HERE)
Q=float(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1][0].isdigit() else 1; OUT='granny'
L=ctypes.CDLL('./elder.so');fp=np.ctypeslib.ndpointer(np.float32,flags='C')
L.egrid.argtypes=[ctypes.c_int,fp,ctypes.c_float]+[ctypes.c_int]*3+[fp];L.eat.argtypes=[ctypes.c_int,fp,ctypes.c_int,fp];L.set_curls.argtypes=[fp,ctypes.c_int]
def at(k,p): p=np.ascontiguousarray(p,np.float32);o=np.zeros(len(p),np.float32);L.eat(k,p,len(p),o);return o
def grad(k,p,e=.0012): g=np.stack([at(k,p+np.eye(3)[i]*e)-at(k,p-np.eye(3)[i]*e) for i in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)]);lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
OY=.185;d7=np.array([.70710678,-.70710678,0]);S0=np.array([.146,1.098,-.012]);UA,FA,HS=.232,.212,1.30
# ---------- 骨架（站直、手臂往下 45 度） ----------
J=dict(root=[0,0,0],hips=[0,.79,-.006],spine=[0,.865,-.006],spine2=[0,.95,-.010],chest=[0,1.04,-.016],neck=[0,1.145,-.018],head=[0,1.238,-.008],clav=[.028,1.108,-.010],arm=S0,
 fore=S0+d7*UA,hand=S0+d7*(UA+FA)+[0,0,.010],thigh=[.080,.755,-.004],shin=[.078,.415,.004],foot=[.085,.082,-.012],toe=[.098,.022,.085])
J={k:np.array(x,float) for k,x in J.items()}
J['f1']=J['hand']+d7*.066*HS;J['f2']=J['hand']+d7*.086*HS;J['th1']=J['hand']+d7*.020*HS+[0,0,.022*HS]
E=np.array([.0410,1.1490+OY,.0895]);ER=np.array([.0185,.0190,.0215])
CEN=['root','hips','spine','spine2','chest','neck','head'];names=list(CEN);par=[-1,0,1,2,3,4,5];pos=[J[n] for n in CEN]
SIDE=[('clav','chest','clav'),('sh','clav','arm'),('arm0','clav','arm'),('arm','clav','arm'),('el','arm','fore'),('fa','arm','fore'),('fb','arm','fore'),('fore','arm','fore'),('hand','fore','hand'),('f1','hand','f1'),('f2','f1','f2'),('th1','hand','th1'),('hp','hips','thigh'),('thigh','hips','thigh'),('kn','thigh','shin'),('shin','thigh','shin'),('foot','shin','foot'),('toe','foot','toe')]
for s,q in(('_l',1),('_r',-1)):
    m=np.array([q,1,1])
    for n,p,j in SIDE: par.append(names.index(p+s) if p+s in names else names.index(p));names.append(n+s);pos.append(J[j]*m)
    par.append(names.index('head'));names.append('lid'+s);pos.append(E*m)
pos=np.array(pos);NB=len(names);bi={n:i for i,n in enumerate(names)}
# ---------- 燙捲短髮 ----------
HC=np.array([0,1.186+OY,-.014]);HR=np.array([.1200,.1185,.1280]);TL=Rot.from_euler('xz',[.16,-.22])   # 髮旋偏前、偏左＝側分
drift=lambda a:-.80*np.exp(-((a+.05)/.80)**2)+.40*np.exp(-((a-1.35)/.45)**2)
def yend(a):  # 瀏海到眉毛上方、蓋住耳朵上半、後面到後頸
    return np.interp(np.abs(a),[0,.45,.80,1.10,1.40,1.80,2.4,3.15],[1.228,1.220,1.196,1.150,1.128,1.112,1.076,1.072])+OY
def shell(q):
    """方向 → 頭髮外殼上的點；赤道以下幾乎垂直往下（才蓋得住耳朵上緣）"""
    q=np.asarray(q,float);n=np.linalg.norm(q)
    if q[1]>=0:return q/n
    h=np.hypot(q[0],q[2]);z=1+.05*q[1];return np.array([q[0]/h*z,q[1],q[2]/h*z])
SIDE_L=[]   # 每一束屬於分線的哪一邊（0＝後面）
def make_hair():
    rs=np.random.RandomState(6);A=[];SIDE_L.clear()
    def add(P,r0,cut,prof=(.5,.85,1,.90,.62,.30)):
        P=np.array(P);u=np.linspace(0,len(P)-1,19);P=np.stack([np.interp(u,range(len(P)),P[:,k]) for k in range(3)],1);f=np.linspace(0,1,19);ax=(P-HC)*[1,0,1];ax/=np.linalg.norm(ax,axis=1,keepdims=True)+1e-6
        P=P-ax*(cut*ss(.72,1,f))[:,None];A.append(np.c_[P,r0*np.interp(f,[0,.12,.45,.80,.93,1],prof)*rs.uniform(.93,1.07)])
    for lay,(n,r0,off) in enumerate([(36,.0150,-.0035),(25,.0135,.0030)]):   # 後腦、耳後：從髮旋往下
        for i in range(n):
            a0=(i+.5*lay)/n*2*np.pi-np.pi+rs.uniform(-.04,.04);P=[];sh=0 if lay==0 else rs.uniform(.004,.026);w0=rs.uniform(-.3,.3)
            for ph in np.linspace(.06,3.0,150):
                az=a0+drift(a0)*ss(.1,1.6,ph)+.055*np.sin(4.2*ph+w0)*ss(.4,1.2,ph)
                hz=np.sin(ph) if ph<np.pi/2 else 1-.05*(ph-np.pi/2);y=np.cos(ph) if ph<np.pi/2 else -(ph-np.pi/2)
                d=np.array([hz*np.sin(az),y,hz*np.cos(az)]);k=np.exp(-(ph/.7)**2);d=(1-k)*d+k*TL.apply(d);nn=d*[1,.6 if ph>1.3 else 1,1];nn/=np.linalg.norm(nn)
                p=HC+d*HR+nn*(off+.0035*np.sin(4.2*ph+w0+1.2)*ss(.5,1.2,ph)+.006*np.exp(-((ph-.75)/.5)**2));aa=np.arctan2(p[0],p[2]+.014);P.append([*p])
                if p[1]<yend(aa)+sh:break
            if abs(aa)<1.76:continue
            add(P,r0,.0075);SIDE_L.append(0)
    D=lambda az,y:np.array([np.sin(az)*np.sqrt(max(0,1-max(y,0)**2)),y,np.cos(az)*np.sqrt(max(0,1-max(y,0)**2))])
    for sd,n,lay in((-1,17,0),(-1,12,1),(1,13,0),(1,9,1)):                     # 前面：從左側分線往兩邊撥
        for i in range(n):
            u=np.clip((i+.5*lay)/(n-1),0,1);th=.47+1.38*u;S=np.array([.27+sd*.012,np.sin(th),np.cos(th)*.96])
            if sd<0: M=D(-.58-.68*u,.36+.48*u);E_=D(-1.64-.30*u,-.215-.36*u**1.5)
            else: M=D(.84+.50*u,.27+.50*u);E_=D(1.64+.30*u,-.215-.36*u**1.5)
            if lay:E_=E_+[0,rs.uniform(.02,.14),0]
            w0=rs.uniform(-.4,.4);P=[]
            for f in np.linspace(0,1,60):
                q=shell((1-f)**2*S+2*f*(1-f)*M*1.12+f*f*E_);nn=q/np.linalg.norm(q);lift=(.0085 if sd<0 else .006)*np.sin(np.pi*min(1,f*1.25))**1.0*(1-.35*u)
                P.append(HC+q*HR+nn*((-.0045 if lay==0 else .0005)+lift*(f<.8)+.0022*np.sin(7*f+w0))+np.array([0,.0030*np.sin(6*f+w0),0]))
            add(P,.0125 if lay==0 else .0105,.0060,(.45,.85,1,.88,.58,.25));SIDE_L.append(sd)
    def skin_x(y,z):   # 臉側皮膚的位置（由外往內找）
        x=np.linspace(.135,.06,151);d=at(0,np.c_[x,np.full(151,y),np.full(151,z)]);i=np.argmax(d<0);return x[i]
    for sd in(1,-1):   # 鬢角：從瀏海底下往耳前垂的細髮，越靠臉越短、越往下越薄
        for i in range(6):
            u=i/5;z0=.037-.019*u;z1=.0270-.0150*u;y0=1.180-.010*u;y1=1.150-.028*u+[.002,-.003,.003,-.002,.003,-.001][i];P=[]
            for f in np.linspace(0,1,19):
                y=y0+(y1-y0)*f+OY;z=z0+(z1-z0)*f**.8+.0012*np.sin(5*f+i)+.006;x=skin_x(y,z);P.append([sd*(x-.0008+.0012*(1-f)),y,z])
            add(P,.0031,0,(1,1,.95,.75,.45,.15));SIDE_L.append(sd)
    return np.array(A,np.float32)
cu=make_hair();L.set_curls(np.ascontiguousarray(cu.reshape(-1)),len(cu));print('curls',len(cu))
def hair_uv(v,f):
    """每一束頭髮各自貼髮絲：找出每個三角形屬於哪一束，髮絲就順著那一束走"""
    from scipy.spatial import cKDTree
    m=len(cu);sub=12;t=np.linspace(0,18,18*sub+1);C=np.stack([[np.interp(t,range(19),c[:,k]) for k in range(4)] for c in cu]).transpose(0,2,1);Pt=C.reshape(-1,4);T=np.gradient(C[:,:,:3],axis=1);T/=np.linalg.norm(T,axis=2,keepdims=True)+1e-9
    ce=v[f].mean(1);dd,ii=cKDTree(Pt[:,:3]).query(ce,k=160);sl=np.array(SIDE_L)[ii//len(t)];hz=ce[:,2]-.006;px=np.sign(ce[:,0]-.0325-.0012*np.sin(hz*95))*(hz>-.02)*(ce[:,1]>1.2+OY);bad=(sl*px[:,None]<0);own=ii[np.arange(len(ce)),(dd-Pt[ii,3]+bad*1.).argmin(1)]//len(t)
    from scipy.sparse import csr_matrix
    nf=len(f);same=px;B=csr_matrix((np.ones(nf*3),(np.repeat(np.arange(nf),3),f.ravel())),shape=(nf,len(v)))
    for _ in range(14):own=np.asarray((B@(B.T@csr_matrix((np.ones(nf),(np.arange(nf),own)),shape=(nf,m)))).argmax(1)).ravel()   # 鄰居投票，去掉碎點
    ow2=ii[np.arange(len(ce)),(dd-Pt[ii,3]+bad*1.).argmin(1)]//len(t);wr=np.array(SIDE_L)[own]*px<0;own[wr]=ow2[wr]
    key=f.astype(np.int64)*m+own[:,None];uq,inv=np.unique(key.ravel(),return_inverse=True);vi=uq//m;lk=uq%m;uv=np.zeros((len(uq),2));L_=np.linalg.norm(np.diff(C[:,:,:3],axis=1),axis=2).cumsum(1)
    for l in range(m):
        q=np.where(lk==l)[0]
        if len(q)==0:continue
        p=v[vi[q]];k=cKDTree(C[l,:,:3]).query(p)[1];o=p-C[l,k,:3];nn=(C[l,k,:3]-HC)/HR**2;nn/=np.linalg.norm(nn,axis=1,keepdims=True);b=np.cross(T[l,k],nn);uv[q]=np.c_[l*.381966+np.einsum('ij,ij->i',o,b)/.13,np.r_[0,L_[l]][k]/.22]
    return vi,uv,inv.reshape(-1,3)
# ---------- 權重：照位置決定，衣服和身體用同一套公式，疊在一起也不會互穿 ----------
def ramp(t,knots):
    """knots: [(位置, 骨頭)]，相鄰兩點之間平滑過渡"""
    out={};k=np.array([a for a,_ in knots])
    for i,(a,b) in enumerate(knots):
        w=np.ones(len(t))
        if i>0:w=w*ss(k[i-1],k[i],t)
        if i<len(k)-1:w=w*(1-ss(k[i],k[i+1],t))
        out[b]=out.get(b,0)+w
    return out
ARM=[(-.045,'clav'),(.0,'sh'),(.050,'arm0'),(UA-.045,'arm'),(UA,'el'),(UA+.042,'fa'),(UA+.115,'fb'),(UA+FA-.03,'fore'),(UA+FA+.014,'hand'),(UA+FA+.052*HS,'hand'),(UA+FA+.066*HS+.004,'f1'),(UA+FA+.080*HS,'f1'),(UA+FA+.092*HS,'f2')]
def put(W,d,s,k):
    for b,w in d.items(): W[:,bi[b+s] if b+s in bi else bi[b]]+=w*k
def arm_w(v,W,k):
    for s,q in(('_l',1),('_r',-1)):
        m=k*(v[:,0]*q>=(0 if q>0 else 1e-12));p=v*[q,1,1]-S0;t=p@d7;put(W,ramp(t,ARM),s,m)
def body_w(v,feet=True):
    """軀幹＋腿"""
    W=np.zeros((len(v),NB));y=v[:,1]-.10*v[:,2]*0;l=ss(-.035,.035,v[:,0])
    tor=ramp(-y,[(-1.255,'head'),(-1.19,'neck'),(-1.09,'chest'),(-.995,'spine2'),(-.905,'spine'),(-.825,'hips')])
    lk=[(-.815,'hips'),(-.755,'hp'),(-.690,'thigh'),(-.470,'thigh'),(-.415,'kn'),(-.360,'shin')]+([(-.135,'shin'),(-.070,'foot')] if feet else [])
    leg=ramp(-y,lk);u=ss(.80,.84,y)
    put(W,tor,'',u)
    for s,k in(('_l',l),('_r',1-l)): put(W,leg,s,(1-u)*k)
    return W
def smooth(W,f,n):
    i=np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]];j=np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]];A=coo_matrix((np.ones(len(i)),(i,j)),shape=(len(W),)*2).tocsr();A.data[:]=1;dg=np.asarray(A.sum(1)).ravel();dg[dg==0]=1
    for _ in range(n): W=.4*W+.6*(A@W)/dg[:,None]
    return W/W.sum(1,keepdims=True)
one=lambda b,n:np.eye(NB)[np.full(n,bi[b])]
def footloc(v):
    x=np.abs(v[:,0])-.086;z=v[:,2]+.010;c,s=np.cos(.12),np.sin(.12);return np.c_[c*x-s*z,v[:,1],s*x+c*z]
def part_w(k,v,f):
    x=np.abs(v[:,0]);n=len(v)
    if k==0:
        W=np.zeros((n,NB));a=ss(1.195,1.255,v[:,1]+.35*v[:,2]);b=ss(1.105,1.150,v[:,1])*(1-a);W[:,bi['head']]=a;W[:,bi['neck']]=b;W[:,bi['chest']]=1-a-b;return W
    if k in(1,10): return one('head',n)
    if k==9: return smooth(cloth_w(v),f,3)
    if k==2:
        W=np.zeros((n,NB));arm_w(v,W,np.ones(n));p=v.copy();p[:,0]=x;p-=J['hand'];a=p@d7/HS;c=p[:,2]/HS;b=(p@np.array([-.7071,-.7071,0]))/HS
        A=np.array([.014,.005,.017]);B=np.array([.070,.0098,.0440]);q=np.c_[a,b,c];d=B-A;t=np.clip((q-A)@d/(d@d),0,1);dt=np.linalg.norm(q-A-t[:,None]*d,axis=1)-.0105;w=ss(.006,-.001,dt)*ss(.10,.45,t)*(a>0)*ss(.0225,.030,c+.10*(a-.06)*-1)
        o=np.zeros((n,NB))
        for s,qq in(('_l',1),('_r',-1)): o[:,bi['th1'+s]]=(v[:,0]*qq>0)
        W=W/W.sum(1,keepdims=True);W=W*(1-w[:,None])+o*w[:,None];return smooth(W,f,2)
    if k==4: return smooth(cloth_w(v),f,5)
    if k==5: return smooth(body_w(v,False),f,5)
    if k==11: W=np.zeros((n,NB));W[:,bi['fore_l']]=1;return W
    W=body_w(v) if k==6 else np.zeros((n,NB));z=footloc(v)[:,2]
    for s,qq in(('_l',1),('_r',-1)):
        m=v[:,0]*qq>0;t=ss(.075,.112,z)
        if k!=6: W[m,bi['foot'+s]]=1
        g=W[m,bi['foot'+s]].copy();W[m,bi['foot'+s]]=g*(1-t[m]);W[m,bi['toe'+s]]+=g*t[m]
    return W/W.sum(1,keepdims=True)
def cloth_w(v):
    W=body_w(v,False);p=np.abs(v)*[1,1,0]+v*[0,0,1]-S0;t=p@d7;r=np.linalg.norm(p-t[:,None]*d7,axis=1)
    k=ss(.098,.064,r)*ss(-.055,.02,t);A=np.zeros_like(W);arm_w(v,A,np.ones(len(v)));A/=np.maximum(A.sum(1,keepdims=True),1e-9);k=k*(A.sum(1)>.5);W=W*(1-k[:,None])+A*k[:,None]
    c=ss(.045,.115,np.abs(v[:,0]))*ss(1.03,1.10,v[:,1])*(1-k)*.8
    C=np.zeros_like(W);C[:,bi['clav_l']]=v[:,0]>0;C[:,bi['clav_r']]=v[:,0]<=0;return W*(1-c[:,None])+C*c[:,None]
def ao(v,n,only=None):
    at_=at if only is None else (lambda k,p:np.min([at(i,p) for i in only],0))
    o=np.ones(len(v))
    for d,k in((.008,.5),(.02,.45),(.045,.35)): o-=k*np.clip((d-at_(-1,v+n*d))/d,0,1)*.62
    return np.clip(o,.30,1)
def noise(v,f): return (np.sin(v@np.array([f,f*.7,f*1.3])+2*np.sin(v@np.array([f*.6,f*1.1,-f*.5])))+np.sin(v@np.array([-f*1.4,f*.9,f*.8])))/2
# ---------- 零件 ----------
SK='#f4c9a9'
P={0:('AgedSkin',SK,.0012,38000,([-.15,1.07,-.16],[.15,1.52,.17])),1:('hair','#d9d6d2',.0018,24000,([-.17,1.2,-.18],[.17,1.54,.15])),2:('AgedSkin',SK,.0015,17000,([.15,.6,-.08],[.66,1.08,.09])),
 4:('blouse','#ffffff',.0030,11000,([-.34,.68,-.18],[.34,1.2,.18])),5:('pants','#4b4a60',.0032,7500,([-.2,.08,-.18],[.2,.82,.16])),6:('sock','#e9e4da',.0025,2600,([0,-.01,-.10],[.16,.19,.17])),7:('shoes','#a8575c',.0021,3600,([0,-.01,-.10],[.17,.14,.18])),8:('shoes','#6d4a44',.0026,1600,([0,-.01,-.10],[.17,.03,.19])),
 9:('trim','#f3e6d8',.0014,5000,([-.15,1.0,-.15],[.15,1.2,.15])),10:('brow','#a9a29d',.0011,900,([-.09,1.35,.04],[.09,1.39,.13])),11:('jade','#5fa987',.0014,1400,([.38,.76,-.06],[.5,.89,.06]))}
prim={};
def push(m,v,n,uv,col,W,f): prim.setdefault(m,[]).append((v,n,uv,col,W,f))
def fixf(v,n,f): fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);s=np.einsum('ij,ij->i',fn,n[f[:,0]])<0;f=f.copy();f[s]=f[s][:,::-1];return f
TILE=.23
def garment_uv(v,n,f):
    """上衣：身體用圍一圈的方式貼布，袖子沿著手臂貼；接縫在背後和袖襱，跟真的衣服一樣"""
    c=v[f].mean(1);p=np.abs(c)*[1,1,0]+c*[0,0,1]-S0;t=p@d7;r=np.linalg.norm(p-t[:,None]*d7,axis=1);sl=(t>.035)&(r<.082);side=np.where(sl,np.where(c[:,0]>0,1,2),0)
    ang=np.arctan2(v[:,0],v[:,2]);a=ang[f];wrap=(a.max(1)-a.min(1)>np.pi)&(side==0);key=(f*4+np.where(side>0,side,np.where(wrap[:,None][:,0],3,0))[:,None])
    u,inv=np.unique(key.ravel(),return_inverse=True);vi=u//4;k=u%4;V=v[vi];an=np.arctan2(V[:,0],V[:,2]);an=np.where((k==3)&(an<0),an+2*np.pi,an);uv=np.c_[an*.139,V[:,1]-.8*np.hypot(V[:,0],1.35*V[:,2])]
    for q,sg in((1,1),(2,-1)):
        m=k==q;w=V[m]*[sg,1,1]-S0;tt=w@d7;nn=w@np.array([.7071,.7071,0]);aa=np.arctan2(w[:,2],nn);aa=np.where(aa<-2.4,aa+2*np.pi,aa);uv[m]=np.c_[aa*.062+.07*q,-tt+.05]
    return vi,uv/TILE,inv.reshape(-1,3)
def skincol(k,v):
    C=np.tile(rgb(SK),(len(v),1));h=np.c_[np.abs(v[:,0]),v[:,1]-OY,v[:,2]-.006];mx=lambda C,c,w:C+(rgb(c)-C)*np.clip(w,0,1)[:,None];bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2)
    if k==0:
        C=mx(C,'#e08a74',.28*bl([.056,1.101,.078],[.030,.028,.03])+.28*bl([0,1.117,.133],[.014]*3)+.20*bl([.112,1.112,-.008],[.02,.03,.03]))
        C=mx(C,'#c98f72',.42*bl([.046,1.1215,.100],[.022,.0045,.03])+.20*bl([.044,1.150,.098],[.03,.024,.03]))      # 眼袋、眼窩
        seg=lambda A,B,r:(lambda d,t:np.exp(-(np.linalg.norm(h-A-t[:,None]*d,axis=1)/r)**2))(B-A,np.clip((h-A)@(B-A)/((B-A)@(B-A)),0,1));a=np.array
        C=mx(C,'#b8775c',.42*np.maximum(seg(a([.0215,1.118,.108]),a([.0365,1.090,.096]),.0028),seg(a([.0365,1.090,.096]),a([.0385,1.079,.092]),.0022)))
        for i,(dy,l) in enumerate([(.010,.014),(.001,.016),(-.008,.013)]): C=mx(C,'#bd7f63',.40*seg(a([.0735,1.150+dy*.45,.083]),a([.0735+l*.8,1.150+dy*1.5,.083-l*1.2]),.0013))   # 魚尾紋
        for i in range(3): yy=1.2010+i*.0085+.40*h[:,0]**2*(i-1)+.0008*np.sin(v[:,0]*120+i*2);C=mx(C,'#c08468',.34*np.exp(-((h[:,1]-yy)/.0016)**2)*ss(.046,.026,h[:,0])*(h[:,2]>.05))
        h=h-np.c_[0*v[:,0],.0076*(h[:,0]/.0265)**2*(h[:,0]<.03),0*v[:,0]];lip=np.exp(-(((h[:,1]-1.0875)/.0032)**2+(h[:,0]/.0245)**4))*(h[:,1]>1.0835)+np.exp(-(((h[:,1]-1.0785)/.0046)**2+(h[:,0]/.0225)**4))*(h[:,1]<=1.0835);C=mx(C,'#c4706a',0*lip*ss(.08,.095,h[:,2]))
        rs=np.random.RandomState(5)
        for _ in range(7): az=rs.uniform(.5,1.2);p=[.105*np.sin(az),rs.uniform(1.09,1.19),.11*np.cos(az)];C=mx(C,'#c48a66',.30*bl(p,[rs.uniform(.002,.0042)]*3)*(v[:,0]*rs.choice([-1,1])>0))
    else:
        t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=mx(C,'#de9078',.34*ss(.095,.165,t)+.18*np.exp(-((t-.086)/.012)**2));C=mx(C,'#dd9a7c',.25*np.exp(-((t+FA)/.028)**2)*ss(.01,-.02,v[:,2]-J['fore'][2]))
    return C
exec(open('even.py').read())
for k,(mt,col,h,tri,(lo,hi)) in P.items():
    lo,hi=np.array(lo,float),np.array(hi,float);hh=.010;n=np.ceil((hi-lo)/hh).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(k,lo.astype(np.float32),hh,*map(int,n),o);q=np.argwhere(o<hh*1.3);a=lo+(q.min(0)-1)*hh;b=lo+(q.max(0)+1)*hh
    n=np.ceil((b-a)/h).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(k,a.astype(np.float32),h,*map(int,n),o);v,f,_,_=marching_cubes(o,0);v=v*h+a;f=f[:,::-1];t=int(tri*Q*.62)
    pair=k in(2,6,7,8); t=t//2 if pair else t
    EC_=np.array([.1045,1.121+OY,-.006])
    f0_=f
    if k==0 and t<len(f):v=earw(v,1.8,EC_)
    if t<len(f): v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=1-t/len(f),agg=3)
    if k==0 and t<len(f0_):v=earw(v,1/1.8,EC_)
    v=v.astype(float)
    if k in(0,2):v,f=even(k,v,f,.0090 if k==0 else .0180)
    if pair: f=np.r_[f,f[:,::-1]+len(v)];v=np.r_[v,v*[-1,1,1]]     # 左右完全對稱
    if np.einsum('ij,ij->',np.cross(v[f[:,0]],v[f[:,1]]),v[f[:,2]])<0:f=f[:,::-1]
    N=grad(k,v);A=ao(v,N,(5,6) if k==6 else None);C=np.tile(rgb(col),(len(v),1))
    if mt=='AgedSkin':C=skincol(k,v)
    if mt=='hair':
        A=np.clip(1-(1-A)*.75,.45,1);hz=v[:,2]-.006;pl=np.exp(-((v[:,0]-.0325-.0012*np.sin(hz*95))/.0022)**2)*ss(-.03,.0,hz)*(v[:,1]>1.215+OY);C=C+(rgb('#d9ab90')-C)*(.38*pl)[:,None];A=A+(1-A)*.6*pl   # 分線：細細一條淡淡的頭皮色
    if mt=='pants':C=C*(1+.03*noise(v,30)[:,None])
    C=lin(np.clip(C,0,1))*(A[:,None]**np.array([.80,1.05,1.12]) if mt=='AgedSkin' else A[:,None]);W=part_w(k,v,f)
    if mt=='blouse':vi,uv,nf=garment_uv(v,N,f)
    elif mt=='hair':vi,uv,nf=hair_uv(v,f)
    else:vi,uv,nf=np.arange(len(v)),v[:,:2]/.055,f
    push(mt,v[vi],N[vi],uv,C[vi],W[vi],nf)
# ---------- 眼睛、眼皮、嘴、釦子 ----------
def gridf(a,b): i,j=np.meshgrid(range(a-1),range(b-1),indexing='ij');i=i.ravel();j=j.ravel();return np.c_[i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j,(i+1)*b+j+1,i*b+j+1].reshape(-1,3)
def tube(Pt,r,col,b,mt,m=8):
    Pt=np.array(Pt,float);r=np.broadcast_to(r,len(Pt)).astype(float);T=np.gradient(Pt,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);v=[];n=[]
    for p,t,q in zip(Pt,T,r):
        a=np.cross(t,[0,0,1.]);a/=np.linalg.norm(a)+1e-9;e=np.cross(t,a)
        for k in range(m+1):w=k/m*2*np.pi;d=np.cos(w)*a+np.sin(w)*e;v.append(p+d*q);n.append(d)
    v=np.array(v);n=np.array(n);push(mt,v,n,np.zeros((len(v),2)),np.tile(lin(rgb(col)),(len(v),1)),one(b,len(v)),fixf(v,n,gridf(len(Pt),m+1)))
UPL,LOL=21,-29   # 上、下眼皮打開的位置（度）
def eye(sg):
    s='_l' if sg>0 else '_r';ce=E*[sg,1,1];ring=[(0,'#120b08'),(15,'#120b08'),(15.01,'#3a2116'),(24,'#6b4128'),(30.5,'#54301d'),(30.51,'#2a1a14'),(34,'#2a1a14'),(34.01,'#fbf6ee'),(60,'#f6efe6'),(100,'#d6cac0')];an=[];cl=[]
    for (a,x),(b,y) in zip(ring,ring[1:]):
        for t in np.linspace(0,1,2 if b-a<1 else 5,endpoint=False):an.append(a+(b-a)*t);cl.append(rgb(x)+(rgb(y)-rgb(x))*t)
    an.append(100);cl.append(rgb(ring[-1][1]));m=36;an=np.radians(an);w=np.linspace(0,2*np.pi,m+1);d=np.stack([np.sin(an)[:,None]*np.cos(w),np.sin(an)[:,None]*np.sin(w),np.repeat(np.cos(an)[:,None],m+1,1)],-1).reshape(-1,3);d=Rot.from_euler('yx',[sg*3,2],degrees=True).apply(d)
    v=ce+d*ER;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);C=np.repeat(np.array(cl),m+1,0)*(1-.40*ss(.20,.75,d[:,1]))[:,None];push('eye',v,n,np.zeros((len(v),2)),lin(C),one('head',len(v)),fixf(v,n,gridf(len(an),m+1)))
    for hx,hy,r in((-.24,.28,.0048),(.22,-.24,.0022)):
        dd=np.array([hx,hy,1]);dd/=np.linalg.norm(dd);a,b=np.meshgrid(np.linspace(0,np.pi,8),np.linspace(0,2*np.pi,13),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)*.12],-1).reshape(-1,3);v=ce+dd*ER+q*r;push('glow',v,q,np.zeros((len(v),2)),np.ones((len(v),3)),one('head',len(v)),fixf(v,q,gridf(8,13)))
    for lo,hi,b in((UPL,UPL+88,'lid'+s),(-125,LOL,'head')):
        al=np.radians(np.linspace(lo,hi,14));be=np.linspace(.02,np.pi-.02,26);A,B=np.meshgrid(al,be,indexing='ij');d=np.stack([np.cos(B),np.sin(B)*np.sin(A),np.sin(B)*np.cos(A)],-1).reshape(-1,3);LR=ER*[1.06,1.065,1.065] if b=='head' else np.array([ER[0]*1.06,ER[2]*1.065,ER[2]*1.065]);v=ce+d*LR;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True)
        C=np.tile(rgb('#eab896'),(len(v),1));push('AgedSkin',v,n,v[:,:2]/.055,lin(C),one(b,len(v)),fixf(v,n,gridf(14,26)))
        be=np.linspace(.14,np.pi-.14,22);al=np.radians(lo if b!='head' else hi);d=np.stack([np.cos(be),np.sin(be)*np.sin(al),np.sin(be)*np.cos(al)],-1);out=np.cos(be)*sg;Pt=ce+d*(ER if b=='head' else np.array([ER[0],ER[2],ER[2]]))*1.08
        if b!='head':Pt[:,0]+=sg*.0022*ss(.6,1,out);Pt[:,1]-=.0012*ss(.6,1,out);tube(Pt,.0015*(.35+.65*np.sin(be)**.6),'#4a342c',b,'dark')
        else:tube(Pt,.0011*(.3+.7*np.sin(be)**.6),'#c58a70',b,'AgedSkin')
eye(1);eye(-1)
def ray(x,y,part,z0=.32,back=False):
    p=np.c_[x,y,np.full(len(np.atleast_1d(x)),z0)].astype(float)
    for _ in range(90):p[:,2]-=np.clip(at(part,p),-.02,.02)*.8
    return p
exec(open('lips.py').read());lips(.0272,1.0830+OY,.0056,.0044,.0062,.0028,.0036,'#b5605a',.58,skinf=lambda v:skincol(0,v),aof=lambda v,n:ao(v,n,None))
for y in(1.055,.990,.925,.860,.795):
    p=ray(np.zeros(1),np.full(1,y),4)[0];n=grad(4,p[None])[0];a,b=np.meshgrid(np.linspace(0,np.pi,7),np.linspace(0,2*np.pi,15),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)],-1).reshape(-1,3);Rz=Rot.align_vectors([n],[[0,0,1]])[0];v=p+Rz.apply(q*[.0058,.0058,.0026])+n*.0012;vn=Rz.apply(q);w=cloth_w(p[None]);push('trim',v,vn,np.zeros((len(v),2)),np.tile(lin(rgb('#f3e6d8')),(len(v),1)),np.repeat(w,len(v),0),fixf(v,vn,gridf(7,15)))
# ---------- 表情（變形）：同一個公式作用在臉上所有東西 ----------
def morphs(v):
    sg=np.sign(v[:,0]);h=np.c_[np.abs(v[:,0]),v[:,1]-OY,v[:,2]-.006];g=lambda p,r:np.exp(-(np.linalg.norm((h-p)/np.array(r),axis=1))**2)
    c=np.clip((h[:,0]/.0265)**2,0,1.3)*np.exp(-np.clip((h[:,0]-.024)/.013,0,9)**2-((h[:,1]-1.084)/.016)**2)*(h[:,2]>.05);k=g([.056,1.108,.075],[.026,.022,.04]);e_=g([.045,1.128,.108],[.026,.012,.03])*(h[:,1]<1.140)
    sm=np.c_[sg*(.0052*c+.0015*k),.0072*c+.0042*k+.0024*e_,-.0020*c+.0035*k+.0006*e_]
    mid=g([0,1.083,.108],[.014,.010,.03]);fr=np.c_[-sg*.0012*c,-.0068*c+.0022*mid,0*c]
    bi_=g([.022,1.180,.100],[.018,.014,.03]);bo=g([.068,1.176,.08],[.018,.012,.04]);br=np.c_[-sg*.0022*bi_,.0082*bi_-.0030*bo,.0008*bi_]
    return dict(mouthSmile=sm,mouthFrown=fr,browInnerUp=br)
# ---------- 頭縮小到接近真人比例（以脖子為中心，臉寬再收一點） ----------
HK=np.array([.835,.875,.865]);PV=np.array([0,1.205,-.010]);RAW={}
def shrink(v,w): return PV+(v-PV)*(1-(1-HK)*np.asarray(w)[...,None])
for m,l in prim.items():
    for i,q in enumerate(l):
        w=q[4][:,bi['head']]+q[4][:,bi['lid_l']]+q[4][:,bi['lid_r']]
        if w.max()>.01:
            RAW.setdefault(m,{})[i]=q[0].copy();w=ss(1.175,1.245,q[0][:,1]+.35*q[0][:,2]) if m=='AgedSkin' and i==0 else w;l[i]=(shrink(q[0],w),)+q[1:]
for n in('head','lid_l','lid_r'):pos[bi[n]]=shrink(pos[bi[n]],1.);
J['head']=pos[bi['head']]
exec(open('poser.py').read())
exec(open('export.py').read())
