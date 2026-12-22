# 訪客產生器：python3 person.py 名字。每個人的雕塑在 people/名字.c，臉色、頭髮、姿勢在 people/名字.py
import numpy as np, ctypes, json, struct, sys, io, os, subprocess
from skimage.measure import marching_cubes
from scipy.spatial.transform import Rotation as Rot
from scipy.sparse import coo_matrix
import fast_simplification as fs
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(HERE);WHO=sys.argv[1];OUT=WHO
subprocess.run(f'gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC people/{WHO}.c -o people/{WHO}.so -lm',shell=True,check=True)
L=ctypes.CDLL(f'people/{WHO}.so');fp=np.ctypeslib.ndpointer(np.float32,flags='C');L.egrid.argtypes=[ctypes.c_int,fp,ctypes.c_float]+[ctypes.c_int]*3+[fp];L.eat.argtypes=[ctypes.c_int,fp,ctypes.c_int,fp];L.set_curls.argtypes=[fp,ctypes.c_int]
def at(k,p): p=np.ascontiguousarray(p,np.float32);o=np.zeros(len(p),np.float32);L.eat(k,p,len(p),o);return o
def grad(k,p,e=.0010): g=np.stack([at(k,p+np.eye(3)[i]*e)-at(k,p-np.eye(3)[i]*e) for i in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)]);lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1));d7=np.array([.70710678,-.70710678,0])
mix=lambda C,c,w:C+(rgb(c)-C)*np.clip(w,0,1)[:,None]
PCODE=open(f'people/{WHO}.py').read();exec(PCODE.split('# === 模型 ===')[0])   # 骨架尺寸
J={k:np.array(x,float) for k,x in J.items()};S0=J['arm'];K=globals().get('K',1.);EYE=np.array(EYE)*K;ER=ER*K;J['root']=np.zeros(3);J['fore']=S0+d7*UA;J['hand']=S0+d7*(UA+FA)+[0,0,.010];J['f1']=J['hand']+d7*.066*HS;J['f2']=J['hand']+d7*.086*HS;J['th1']=J['hand']+d7*.020*HS+[0,0,.022*HS];HO=np.array([0,HY,HZ]);E=HO+EYE
CEN=['root','hips','spine','spine2','chest','neck','head'];names=list(CEN);par=[-1,0,1,2,3,4,5];pos=[J[n] for n in CEN]
SIDE=[('clav','chest','clav'),('sh','clav','arm'),('arm0','clav','arm'),('arm','clav','arm'),('el','arm','fore'),('fa','arm','fore'),('fb','arm','fore'),('fore','arm','fore'),('hand','fore','hand'),('f1','hand','f1'),('f2','f1','f2'),('th1','hand','th1'),('hp','hips','thigh'),('thigh','hips','thigh'),('kn','thigh','shin'),('shin','thigh','shin'),('foot','shin','foot'),('toe','foot','toe')]
for s,q in(('_l',1),('_r',-1)):
    m=np.array([q,1,1])
    for n,p,j in SIDE: par.append(names.index(p+s) if p+s in names else names.index(p));names.append(n+s);pos.append(J[j]*m)
    par.append(names.index('head'));names.append('lid'+s);pos.append(E*m)
pos=np.array(pos);NB=len(names);bi={n:i for i,n in enumerate(names)};prim={};PARTN={}
exec(open('engine.py').read())
_push=push
def push(m,v,n,uv,col,W,f,part=None): _push(m,v,n,uv,col,W,f);PARTN.setdefault(m,[]).append(part or PARTOF[m])
PARTOF=dict(AgedSkin='Body',hair='Hair',hairx='HairX',blouse='Shirt',sleeves='Sleeves',pants='Pants',belt='Belt',shoes='Shoes',brow='Brow',dark='Lash',eye='Eyes',glow='Eyes',glass='Eyes',mouth='Body',mask='Mask',cap='Cap',helmet='Helmet',vest='Vest',band='Vest',strap='Helmet')
def ao(v,n,only,k0=.6):
    f=lambda p:np.min([at(i,p) for i in only],0);o=np.ones(len(v))
    for d,k in((.008,.5),(.02,.45),(.045,.35)):o-=k*np.clip((d-f(v+n*d))/d,0,1)*k0
    return np.clip(o,.34,1)
def footloc(v,x0,z0,yaw): x=np.abs(v[:,0])-x0;z=v[:,2]-z0;c,s=np.cos(yaw),np.sin(yaw);return np.c_[c*x-s*z,v[:,1],s*x+c*z]
def head_w(v): W=np.zeros((len(v),NB));y=v[:,1]+.35*v[:,2];h=J['head'][1];a=ss(h-.048,h+.012,y);n=J['neck'][1];b=ss(n-.038,n+.008,v[:,1])*(1-a);W[:,bi['head']]=a;W[:,bi['neck']]=b;W[:,bi['chest']]=1-a-b;return W
def arm_part_w(v,f):
    n=len(v);W=np.zeros((n,NB));arm_w(v,W,np.ones(n));p=np.abs(v)*[1,1,0]+v*[0,0,1]-J['hand'];q=np.c_[p@d7,p@np.array([-.7071,-.7071,0]),p[:,2]];A,B=np.array(THUMB[0]),np.array(THUMB[1]);d=B-A;t=np.clip((q-A)@d/(d@d),0,1);w=ss(.008,-.001,np.linalg.norm(q-A-t[:,None]*d,axis=1)-THUMB[2])*ss(.10,.45,t)*ss(A[2]*1.35,A[2]*1.85,q[:,2]-.05*(q[:,0]-.08));o=np.zeros((n,NB))
    for s,qq in(('_l',1),('_r',-1)):o[:,bi['th1'+s]]=v[:,0]*qq>0
    W/=np.maximum(W.sum(1,keepdims=True),1e-9);return smooth(W*(1-w[:,None])+o*w[:,None],f,2)
def shoe_w(v):
    W=np.zeros((len(v),NB));z=v[:,2]-J['toe'][2];t=ss(-.012,.022,z)*.8
    for s,qq in(('_l',1),('_r',-1)):m=v[:,0]*qq>0;W[m,bi['foot'+s]]=1-t[m];W[m,bi['toe'+s]]=t[m]
    return W
def sculpt(k,h,tri,box,pair=False):
    lo,hi=np.array(box[0],float),np.array(box[1],float);hh=.010;n=np.ceil((hi-lo)/hh).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(k,lo.astype(np.float32),hh,*map(int,n),o);q=np.argwhere(o<hh*1.5);a=lo+(q.min(0)-1)*hh;b=lo+(q.max(0)+1)*hh
    n=np.ceil((b-a)/h).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(k,a.astype(np.float32),h,*map(int,n),o);v,f,_,_=marching_cubes(o,0);v=v*h+a;f=f[:,::-1];t=tri//2 if pair else tri
    if t<len(f):v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=1-t/len(f),agg=3)
    v=v.astype(float)
    if pair:f=np.r_[f,f[:,::-1]+len(v)];v=np.r_[v,v*[-1,1,1]]
    if np.einsum('ij,ij->',np.cross(v[f[:,0]],v[f[:,1]]),v[f[:,2]])<0:f=f[:,::-1]
    return v,f,grad(k,v)
def add(m,k,h,tri,box,wfn,col=None,occ=(),pair=False,aok=.6,skin=False,part=None):
    """雕一個零件：col(v)→顏色（沒給就是白色，讓網站上色）；occ：算陰影時會擋光的零件"""
    v,f,N=sculpt(k,h,tri,box,pair);A=ao(v,N,(k,)+tuple(occ),aok);C=col(v) if col else np.ones((len(v),3));C=lin(np.clip(C,0,1))*(A[:,None]**np.array([.80,1.05,1.12]) if skin else A[:,None]);W=wfn(v,f);W=W/np.maximum(W.sum(1,keepdims=True),1e-9);push(m,v,N,np.zeros((len(v),2)),C,W,f,part);return v,f
def eyes(rings,skin,up=(20,-27),lash=('#2a1a14',.0011),droop=.0,hl=((-.22,.22,.0032),(.20,-.22,.0015)),shade=.42):
    U,Lo=up
    for sg in(1,-1):
        ce=E*[sg,1,1];an=[];cl=[]
        for (a,x),(b,y) in zip(rings,rings[1:]):
            for t in np.linspace(0,1,2 if b-a<1 else 4,endpoint=False):an.append(a+(b-a)*t);cl.append(rgb(x)+(rgb(y)-rgb(x))*t)
        an.append(100);cl.append(rgb(rings[-1][1]));m=30;an=np.radians(an);w=np.linspace(0,2*np.pi,m+1);d=np.stack([np.sin(an)[:,None]*np.cos(w),np.sin(an)[:,None]*np.sin(w),np.repeat(np.cos(an)[:,None],m+1,1)],-1).reshape(-1,3);d=Rot.from_euler('yx',[sg*3,1],degrees=True).apply(d);v=ce+d*ER;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);C=np.repeat(np.array(cl),m+1,0)*(1-shade*ss(.12,.62,d[:,1]))[:,None];push('eye',v,n,np.zeros((len(v),2)),lin(C),one('head',len(v)),fixf(v,n,gridf(len(an),m+1)))
        for hx,hy,r in hl:
            dd=np.array([hx,hy,1]);dd/=np.linalg.norm(dd);a,b=np.meshgrid(np.linspace(0,np.pi,7),np.linspace(0,2*np.pi,11),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)*.12],-1).reshape(-1,3);v=ce+dd*ER+q*r;push('glow',v,q,np.zeros((len(v),2)),np.ones((len(v),3)),one('head',len(v)),fixf(v,q,gridf(7,11)))
        for lo,hi,b in((U,U+92,'up'),(-125,Lo,'lo')):
            al=np.radians(np.linspace(lo,hi,12));be=np.linspace(.02,np.pi-.02,22);A,B=np.meshgrid(al,be,indexing='ij');d=np.stack([np.cos(B),np.sin(B)*np.sin(A),np.sin(B)*np.cos(A)],-1).reshape(-1,3);v=ce+d*ER*1.07;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);push('AgedSkin',v,n,np.zeros((len(v),2)),np.tile(lin(rgb(skin)),(len(v),1)),one('head',len(v)),fixf(v,n,gridf(12,22)))
            be=np.linspace(.12,np.pi-.12,20);al=np.radians(lo if b=='up' else hi);d=np.stack([np.cos(be),np.sin(be)*np.sin(al),np.sin(be)*np.cos(al)],-1);o=np.cos(be)*sg;Pt=ce+d*ER*1.09
            if b=='up':Pt[:,1]+=droop*ss(.4,1,o);Pt[:,0]+=sg*abs(droop)*.6*ss(.6,1,o);tube(Pt,lash[1]*(.4+.6*np.sin(be)**.6),lash[0],'head','dark')
            else:tube(Pt,.0008*(.3+.7*np.sin(be)**.6),'#a8755c','head','AgedSkin')
def ray(x,y,k,z0=.34):
    p=np.c_[x,y,np.full(len(np.atleast_1d(x)),z0)].astype(float)
    for _ in range(90):p[:,2]-=np.clip(at(k,p),-.02,.02)*.8
    return p
def mouthline(w,y,curve,r=.0011,col='#7a3f38'): u=np.linspace(-1,1,25);p=ray(u*w*K,HY+(y+curve*u**2)*K,0);tube(p+grad(0,p)*.0002,r*(1.1-np.abs(u)**3*.6),col,'head','mouth')
def button(x,y,k,r,col,m='blouse'):
    p=ray(np.full(1,x),np.full(1,y),k)[0];n=grad(k,p[None])[0];a,b=np.meshgrid(np.linspace(0,np.pi,6),np.linspace(0,2*np.pi,13),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)],-1).reshape(-1,3);Rz=Rot.align_vectors([n],[[0,0,1]])[0];v=p+Rz.apply(q*[r,r,r*.42])+n*.001;vn=Rz.apply(q);push('dark',v,vn,np.zeros((len(v),2)),np.tile(lin(rgb(col)),(len(v),1)),np.repeat(cloth_w(p[None]),len(v),0),fixf(v,vn,gridf(6,13)),'Shirt')
hloc=lambda v:(v-HO)/K                       # 世界座標 → 頭部座標
def set_hair(A):
    """A：每束 15 點 (x,y,z,粗細)，頭部座標"""
    global CU
    CU=np.array(A,np.float32);CU[:,:,:3]=CU[:,:,:3]*K+HO;CU[:,:,3]*=K;L.set_curls(np.ascontiguousarray(CU.reshape(-1)),len(CU))
def bez(S,M,E_,rad,shell,n=15,lift=0.,prof=(.45,.85,1,.90,.60,.28),wav=(0,0,0)):
    """從 S 經 M 到 E_ 的一束頭髮；shell(方向)→外殼上的點和法線"""
    f=np.linspace(0,1,n);P=[]
    for t in f:
        q=(1-t)**2*np.array(S)+2*t*(1-t)*np.array(M)+t*t*np.array(E_);p,nn=shell(q);P.append(p+nn*(lift*np.sin(np.pi*min(1,t*1.2))+wav[0]*np.sin(wav[1]*t+wav[2])))
    return np.c_[np.array(P),rad*np.interp(f,[0,.12,.45,.80,.93,1],prof)]
def lock(Q,rad,prof=(.45,.85,1,.90,.60,.28),n=15):
    """直接用幾個點畫一束頭髮（頭部座標），不貼外殼"""
    from scipy.interpolate import CubicSpline
    Q=np.array(Q,float);u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))];f=np.linspace(0,1,n);return np.c_[CubicSpline(u/u[-1],Q)(f),rad*np.interp(f,[0,.12,.45,.80,.93,1],prof)]
def strand_col(base,amp=.22,rootdark=.12):
    """髮絲明暗：找最近的髮束，每束深淺不同、束內再有細紋"""
    from scipy.spatial import cKDTree
    m=len(CU);t=np.linspace(0,14,57);C=np.stack([[np.interp(t,range(15),c[:,k]) for k in range(4)] for c in CU]).transpose(0,2,1);Pt=C.reshape(-1,4);T=np.gradient(C[:,:,:3],axis=1).reshape(-1,3);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9;tr=cKDTree(Pt[:,:3]);rs=np.random.RandomState(3);tone=rs.uniform(-1,1,m)
    def f(v):
        d,i=tr.query(v,k=12);j=i[np.arange(len(v)),(d-Pt[i,3]).argmin(1)];o=v-Pt[j,:3];nn=(Pt[j,:3]-HO);nn/=np.linalg.norm(nn,axis=1,keepdims=True);b=np.einsum('ij,ij->i',o,np.cross(T[j],nn));l=j//57;return np.tile(rgb(base),(len(v),1))*(1+amp*.55*tone[l]+amp*.6*np.sin(b*900+l*2.4)-rootdark*np.clip(1-(j%57)/9,0,1))[:,None]
    return f
# ---------- 雕這個人 ----------
exec(PCODE.split('# === 模型 ===')[1].split('# === 姿勢 ===')[0])
UPL,LOL=20,-27;NOPOSES=1;exec(open('poser.py').read())
def stand(out=.060,fwd=.055,turn=0):
    p=Pose();p.rot('spine','x',1).rot('spine2','x',1).rot('chest','x',1.5).rot('neck','x',2).rot('head','x',-3)
    for s,q in(('_l',1),('_r',-1)):
        p.rot('clav'+s,'z',-q*4);p.rot('thigh'+s,'x',-2).rot('shin'+s,'x',5);p.R['foot'+s]=p.R['toe'+s]=I;a=p.j('arm'+s);arm_ik(p,s,a+[q*out,-.975*(UA+FA),fwd],[q*.45,0,-1],[-q*1,0,-.12],[q*.04,-1,.10],(16,20))
    return ground(p)
def wave():
    p=stand();p.rot('clav_r','z',-6);a=p.j('arm_r');arm_ik(p,'_r',a+[-.20,.135,.175],[-.6,-1,-.1],[.10,.05,1],[-.10,1,.02],(3,4));p.rot('head','z',3);return p
def hold(w=.150,y=-.20,z=.335):
    """兩手從兩側抱著箱子"""
    p=stand();c=p.j('chest')
    for s,q in(('_l',1),('_r',-1)):arm_ik(p,s,[q*w,c[1]+y,c[2]+z],[q*.55,-1,-.35],[-q*1,.12,0],[-q*.02,.12,1],(5,8))
    return p
def folder(p=None):
    """左手把文件夾抱在胸前"""
    p=p or stand();c=p.j('chest');arm_ik(p,'_l',[.085,c[1]-.155,c[2]+.215],[.75,-1,-.30],[-.15,.55,-1],[-1,.05,.10],(12,16));return p
ITEMS={}
def slab(mat,c,h,R=None,col=1.,r=.004,colf=None):
    """圓角方塊（紙箱、文件夾用）：c 中心、h 半邊長、R 方向"""
    m=9;g=np.linspace(-1,1,m);V=[];N=[];F_=[];h=np.array(h,float)
    for ax in range(3):
        for sg in(1,-1):
            a,b=np.meshgrid(g,g,indexing='ij');q=np.zeros((m*m,3));q[:,ax]=sg;q[:,(ax+1)%3]=a.ravel();q[:,(ax+2)%3]=b.ravel();q=q*h;i=np.clip(q,-(h-r),h-r);d=q-i;L_=np.linalg.norm(d,axis=1,keepdims=True);n=d/np.maximum(L_,1e-9);V.append(i+n*r);N.append(n);F_.append(gridf(m,m)+len(V[:-1])*m*m)
    v=np.concatenate(V);n=np.concatenate(N);f=fixf(v,n,np.concatenate(F_));C=lin(np.clip(np.tile(rgb(col) if isinstance(col,str) else np.full(3,col),(len(v),1)) if colf is None else colf(v),0,1))
    if R is not None:v=R.apply(v);n=R.apply(n)
    return (mat,v+c,n,C,f)
exec(PCODE.split('# === 姿勢 ===')[1])
# ---------- 輸出：每個姿勢烘成固定的網格，節點叫「姿勢__零件」 ----------
CT={np.dtype('f4'):5126,np.dtype('u4'):5125,np.dtype('u2'):5123,np.dtype('u1'):5121};buf=bytearray();G=dict(asset=dict(version='2.0',generator='smart-mech-lab person.py'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],buffers=[])
def acc(a,ty,t,norm=False,mm=False):
    a=np.ascontiguousarray(a)
    while len(buf)%4:buf.append(0)
    G['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes,target=t));buf.extend(a.tobytes());d=dict(bufferView=len(G['bufferViews'])-1,componentType=CT[a.dtype],count=len(a),type=ty)
    if norm:d['normalized']=True
    if mm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
    G['accessors'].append(d);return len(G['accessors'])-1
MATN=dict(AgedSkin=('Skin',.60),mouth=('Mouth',.6),hair=('Hair',HAIR[1]),hairx=('Hair',HAIR[1]),blouse=('Shirt',.88),sleeves=('Sleeves',.88),pants=('Pants',.90),belt=('Belt',.7),shoes=('Shoes',.55),brow=('Brow',.8),dark=('Lash',.6),eye=('Eye',.07),glow=('Glow',.2),glass=('Glass',.3),mask=('Mask',.85),cap=('Cap',.85),helmet=('Helmet',.22),vest=('Vest',.75),band=('Band',.30),strap=('Strap',.7),box=('Card',.85),bag=('Bag',.7),folder=('Folder',.6));mi={}
def matid(k):
    n,r=MATN[k]
    if n not in mi:mi[n]=len(G['materials']);G['materials'].append(dict(name='P_'+n,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=r),**({'emissiveFactor':[.8,.8,.8]} if n=='Glow' else {}),**({'doubleSided':True} if k in('mask','bag','folder') else {})))
    return mi[n]
tris=0;hgt=0
for kind,(p,parts) in KINDS.items():
    R,P=p.bones();node={}
    for m,l in prim.items():
        for (v,n,uv,C,W,f),pt in zip(l,PARTN[m]):
            if pt not in parts:continue
            o=np.zeros_like(v);on=np.zeros_like(v)
            for i in range(NB):
                w=W[:,i]
                if w.max()>1e-4:o+=w[:,None]*(R[i].apply(v-pos[i])+P[i]);on+=w[:,None]*R[i].apply(n)
            node.setdefault(pt,{}).setdefault(matid(m),[]).append((o,on/np.maximum(np.linalg.norm(on,axis=1,keepdims=True),1e-9),C,f))
    for it in parts:
        if it in ITEMS:
            for m,o,n,C,f in ITEMS[it](p):node.setdefault(it,{}).setdefault(matid(m),[]).append((o,n,C,f))
    for pt,ms in node.items():
        ps=[]
        for mm_,l in ms.items():
            off=0;F_=[]
            for q in l:F_.append(q[3]+off);off+=len(q[0])
            o,n,C=[np.concatenate([q[i] for q in l]) for i in range(3)];f=np.concatenate(F_);tris+=len(f);hgt=max(hgt,o[:,1].max());ps.append(dict(attributes=dict(POSITION=acc(o.astype('f4'),'VEC3',34962,mm=True),NORMAL=acc(n.astype('f4'),'VEC3',34962),COLOR_0=acc(np.c_[np.round(np.clip(C,0,1)*255),np.full(len(C),255)].astype('u1'),'VEC4',34962,True)),indices=acc(f.ravel().astype('u4' if len(o)>65535 else 'u2'),'SCALAR',34963),material=mm_))
        nm=f'{kind}__{pt}';G['meshes'].append(dict(name=nm,primitives=ps));G['nodes'].append(dict(name=nm,mesh=len(G['meshes'])-1));G['scenes'][0]['nodes'].append(len(G['nodes'])-1)
G['buffers']=[dict(byteLength=len(buf))];js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4);fn=f'people/{WHO}_raw.glb'
open(fn,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+buf);subprocess.run(['/tmp/npm/node_modules/.bin/gltf-transform','quantize',fn,f'people/{WHO}.glb'],check=True,capture_output=True)
print(WHO,'三角面',tris,'高',round(hgt,3),'KB',os.path.getsize(f'people/{WHO}.glb')//1024)
for kind,(p,_) in KINDS.items():print(' ',kind,'最低mm',round(low(p,'all')*1000,1),'手陷入',[round(float(pen(p,s))*1000,1) for s in('_l','_r')],'前臂',[round(float(pen(p,s,'fore'))*1000,1) for s in('_l','_r')])
