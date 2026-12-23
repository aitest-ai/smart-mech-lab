# 由雕塑 → 網格 → 權重 → 骨架動作 → GLB。用法: python3 build.py [kid|bear] [細緻度]
import numpy as np, ctypes, json, struct, sys, io
from skimage.measure import marching_cubes
from scipy.spatial.transform import Rotation as Rot
from scipy.sparse import coo_matrix
import fast_simplification as fs
from PIL import Image
L=ctypes.CDLL('./sdf.so'); fp=np.ctypeslib.ndpointer(np.float32,flags='C'); ip=np.ctypeslib.ndpointer(np.int32,flags='C')
L.grid.argtypes=[ctypes.c_int,ctypes.c_int,fp,ctypes.c_float]+[ctypes.c_int]*3+[fp]; L.at.argtypes=[ctypes.c_int,ctypes.c_int,fp,ctypes.c_int,fp]; L.set_locks.argtypes=[fp,ip,ctypes.c_int]
def at(c,part,p): p=np.ascontiguousarray(p,np.float32); o=np.zeros(len(p),np.float32); L.at(c,part,p,len(p),o); return o
def grad(c,part,p,e=.0012):
    g=np.stack([at(c,part,p+np.eye(3)[i]*e)-at(c,part,p-np.eye(3)[i]*e) for i in range(3)],1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)]); lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def kid_locks():
    A=[];G=[];g=0;rs=np.random.RandomState(4);C=np.array([0,1.184,-.016]);R=np.array([.129,.125,.132])
    def yend(az):  # 髮際線：前額高、耳上中、後頸低
        a=abs((az+np.pi)%(2*np.pi)-np.pi); return np.interp(a,[0,.5,.95,1.25,1.6,2.0,2.5,3.15],[1.222,1.216,1.196,1.150,1.150,1.105,1.082,1.076])
    for layer,(n,rad,off) in enumerate([(22,.0225,.000),(17,.0215,.0085)]):
        for i in range(n):
            az0=(i+.5*layer)/n*2*np.pi+rs.uniform(-.07,.07); a=abs((az0+np.pi)%(2*np.pi)-np.pi); front=np.exp(-(a/.85)**2)
            drift=.30+.55*front; pts=[]; ye=yend(az0+drift)+(.020 if layer else 0)+rs.uniform(-.007,.007)
            for ph in np.linspace(.10,2.6,40):
                az=az0+drift*ss(.1,1.5,ph); d=np.array([np.sin(ph)*np.sin(az),np.cos(ph),np.sin(ph)*np.cos(az)]); d=Rot.from_euler('x',-.30*np.exp(-ph)).apply(d)
                p=C+d*(R+off+.010*np.sin(min(ph/1.3,1)*np.pi)); pts.append(p)
                if p[1]<ye: break
            pts=np.array(pts); m=6; idx=np.linspace(0,len(pts)-1,m+1); P=np.stack([np.interp(idx,range(len(pts)),pts[:,k]) for k in range(3)],1)
            out=(P[-1]-C); out/=np.linalg.norm(out); P[-1]+=out*.006
            r=rad*np.array([.55,.85,1,1,.86,.56,.14])*rs.uniform(.92,1.08)
            for k in range(m): A.append([*P[k],*P[k+1],r[k],r[k+1]]);G.append(g)
            g+=1
    # 額前翹起的一撮
    for dx,h in [(.0,.030),(.022,.022),(-.018,.020)]:
        q=[np.array([dx,1.300,.030]),np.array([dx*1.4+.010,1.318+h*.4,.040]),np.array([dx*1.8+.026,1.318+h,.036])]
        for k in range(2): A.append([*q[k],*q[k+1],[.015,.010][k],[.010,.0025][k]]);G.append(g)
        g+=1
    return np.array(A,np.float32),np.array(G,np.int32)
CH=sys.argv[1]; Q=float(sys.argv[2]) if len(sys.argv)>2 else 1; c=0 if CH=='kid' else 1
if c==0: a,g=kid_locks(); L.set_locks(a,g,len(g))
d7=np.array([.7071,-.7071,0])
if c==0:
    J=dict(root=[0,0,0],hips=[0,.62,0],spine=[0,.74,0],chest=[0,.855,0],neck=[0,.985,-.012],head=[0,1.06,-.008],clav=[.03,.94,-.004],arm=[.112,.935,-.004],fore=[.112+.7071*.18,.935-.7071*.18,-.006],hand=[.112+.7071*.338,.935-.7071*.338,.008],thigh=[.070,.600,0],shin=[.074,.335,.006],foot=[.077,.080,-.008],toe=[.086,.020,.070])
    HB=.1; hl=[.062,.022]; E=np.array([.0455,1.1485,.0800]); ER=np.array([.0275,.0335,.0335]); H=1.33
    P={0:('skin','#f2bf9b',.0023,9000),1:('hair','#3d2a22',.0021,11000),2:('skin','#f2bf9b',.0019,7000),3:('skin','#f2bf9b',.003,2200),4:('cloth','#ffc93f',.0028,7000),5:('cloth','#35538a',.0028,4500),6:('cloth','#f7f4ec',.0022,2200),7:('shoe','#d8463a',.0022,3600),8:('shoe','#f5f1e6',.0024,1800),9:('cloth','#e4573d',.0016,2600),10:('hair','#3d2a22',.0012,700),11:('shoe','#f7f4ec',.0016,3400)}
else:
    J=dict(root=[0,0,0],hips=[0,.50,0],spine=[0,.63,0],chest=[0,.78,0],neck=[0,.94,0],head=[0,1.03,0],clav=[.05,.90,0],arm=[.168,.885,0],fore=[.168+.7071*.165,.885-.7071*.165,0],hand=[.168+.7071*.30,.885-.7071*.30,.010],thigh=[.098,.47,0],shin=[.104,.27,.004],foot=[.108,.085,-.004],toe=[.125,.03,.090])
    hl=[.070,.030]; E=np.array([.0700,1.2030,.1335]); ER=np.array([.0235,.0275,.0275]); H=1.40
    P={0:('fur','#a86a3c',.0032,12000),1:('fur','#f0d3a8',.0026,3600),2:('fur','#a86a3c',.0028,6000),3:('fur','#a86a3c',.0032,4500),4:('cloth','#fbf3e2',.0032,7000),5:('cloth','#5a4a42',.0034,4200),6:('cloth','#2f6b57',.0030,5000),7:('cloth','#24523f',.0026,6000),8:('dark','#33211b',.0018,900),10:('dark','#5b341d',.0016,700),11:('cloth','#e4573d',.0020,1200)}
J={k:np.array(x,float) for k,x in J.items()}
J['fing']=J['hand']+d7*hl[0]; J['thumb']=J['hand']+d7*(hl[1]*.6)+np.array([0,0,.022 if c==0 else .036])
names=['root','hips','spine','chest','neck','head'];par=[-1,0,1,2,3,4];pos=[J[n] for n in names]
for s,sg in (('_l',1),('_r',-1)):
    m=np.array([sg,1,1])
    for n,p in [('clav','chest'),('arm','clav'),('fore','arm'),('hand','fore'),('fing','hand'),('thumb','hand'),('thigh','hips'),('shin','thigh'),('foot','shin'),('toe','foot')]:
        par.append(names.index(p+s) if p+s in names else names.index(p)); names.append(n+s); pos.append(J[n]*m)
    par.append(5);names.append('lid'+s);pos.append(E*m)
pos=np.array(pos);NB=len(names);bi={n:i for i,n in enumerate(names)}
# 每根骨頭的影響範圍
def prims(ns):
    r=[]
    for n in ns:
        b=n[:-2] if n[-2:] in('_l','_r') else n; sg=-1 if n.endswith('_r') else 1; q=lambda k:J[k]*np.array([sg,1,1])
        k=1 if c==0 else 1.55
        S={'hips':(np.array([-.05*k,J['hips'][1],0]),np.array([.05*k,J['hips'][1],0]),.075*k),'spine':(np.array([-.04*k,J['spine'][1]+.03,0]),np.array([.04*k,J['spine'][1]+.03,0]),.075*k),'chest':(np.array([-.045*k,J['chest'][1]+.03,0]),np.array([.045*k,J['chest'][1]+.03,0]),.075*k),
           'clav':(q('clav'),q('arm')*.75+q('clav')*.25,.040*k),'arm':(q('arm'),q('fore'),.040*k),'fore':(q('fore'),q('hand'),.030*k),'hand':(q('hand'),q('fing'),.020*k),'fing':(q('fing'),q('fing')+d7*np.array([sg,1,1])*.06,.016*k),'thumb':(q('thumb'),q('thumb')+(d7*.036+np.array([0,0,.022]))*np.array([sg,1,1]),.011*k),
           'thigh':(q('thigh'),q('shin'),.055*k),'shin':(q('shin'),q('foot'),.045*k),'foot':(q('foot'),q('foot')*.5+q('toe')*.5,.035*k),'toe':(q('toe'),q('toe')+np.array([0,0,.05]),.030*k)}[b]
        r.append((bi[n],)+S)
    return r
def weights(v,ns,s):
    W=np.zeros((len(v),NB)); D=[]
    pr=prims(ns)
    for b,a0,b0,r in pr:
        d=b0-a0;t=np.clip(((v-a0)@d)/(d@d),0,1);D.append(np.linalg.norm(v-a0-t[:,None]*d,axis=1)-r)
    D=np.array(D).T;D-=D.min(1,keepdims=True);w=np.exp(-D/s)
    for i,(b,*_) in enumerate(pr): W[:,b]=w[:,i]
    return W/W.sum(1,keepdims=True)
def smooth(W,f,n):
    if n==0:return W
    i=np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]];j=np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]];A=coo_matrix((np.ones(len(i)),(i,j)),shape=(len(W),)*2).tocsr();A.data[:]=1;dg=np.asarray(A.sum(1)).ravel();dg[dg==0]=1
    for _ in range(n): W=.4*W+.6*(A@W)/dg[:,None]
    return W/W.sum(1,keepdims=True)
LR=lambda l:[x+s for s in('_l','_r') for x in l]
def part_w(k,v,f):
    y=v[:,1]
    if c==0:
        if k==0: W=np.zeros((len(v),NB)); a=ss(1.03,1.075,y);b=ss(.95,.99,y)*(1-a);W[:,5]=a;W[:,4]=b;W[:,3]=1-a-b;return W
        if k in(1,10): W=np.zeros((len(v),NB));W[:,5]=1;return W
        if k==9:
            W=weights(v,['chest']+LR(['clav','arm']),.010);m=np.abs(v[:,0])<.09;W[m]=0;W[m,3]=.65;W[m,4]=.35;return smooth(W,f,3)
        return {2:lambda:smooth(weights(v,LR(['arm','fore','hand','fing','thumb']),.0045),f,3),3:lambda:smooth(weights(v,LR(['thigh','shin','foot']),.010),f,6),4:lambda:smooth(weights(v,['hips','spine','chest']+LR(['clav','arm']),.014),f,14),5:lambda:smooth(weights(v,['hips']+LR(['thigh','shin']),.016),f,12),6:lambda:smooth(weights(v,LR(['shin','foot']),.008),f,4)}.get(k,lambda:smooth(weights(v,LR(['foot','toe']),.010),f,5))()
    if k in(1,8,10): W=np.zeros((len(v),NB));W[:,5]=1;return W
    if k==0: W=np.zeros((len(v),NB)); a=ss(.98,1.06,y);W[:,5]=a;W[:,4]=(1-a)*.6;W[:,3]=(1-a)*.4;return W
    if k==11: W=np.zeros((len(v),NB));W[:,3]=.7;W[:,4]=.3;return W
    if k in(6,7):
        W=weights(v,['hips','spine','chest']+LR(['clav']),.03); t=ss(.60,.38,y)*.45; l=ss(-.07,.07,v[:,0]); W*=1-t[:,None];W[:,bi['thigh_l']]+=t*l;W[:,bi['thigh_r']]+=t*(1-l);return smooth(W,f,8)
    return {2:lambda:smooth(weights(v,LR(['arm','fore','hand','fing','thumb']),.009),f,5),3:lambda:smooth(weights(v,LR(['shin','foot','toe']),.014),f,8),4:lambda:smooth(weights(v,['hips','spine','chest']+LR(['clav','arm']),.022),f,16),5:lambda:smooth(weights(v,['hips']+LR(['thigh','shin']),.022),f,14)}[k]()
def ao(v,n):
    o=np.ones(len(v))
    for d,k in((.008,.5),(.02,.45),(.045,.35)): o-=k*np.clip((d-at(c,-1,v+n*d))/d,0,1)*.62
    return np.clip(o,.30,1)
rs=np.random.RandomState(1)
def noise(v,f): return (np.sin(v@np.array([f,f*.7,f*1.3])+2*np.sin(v@np.array([f*.6,f*1.1,-f*.5])))+np.sin(v@np.array([-f*1.4,f*.9,f*.8])))/2
prim={}  # 材質 → 清單
def push(m,v,n,uv,col,W,f): prim.setdefault(m,[]).append((v,n,uv,col,W,f))
def triuv(v,n,f,s):  # 依朝向投影貼圖座標，並把邊界頂點拆開
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ax=np.abs(fn).argmax(1);key=f*3+ax[:,None];u,inv=np.unique(key.ravel(),return_inverse=True);vi=u//3;a=u%3;p=v[vi]
    uv=np.where((a==0)[:,None],p[:,[2,1]],np.where((a==1)[:,None],p[:,[0,2]],p[:,[0,1]]))/s;return vi,uv,inv.reshape(-1,3)
bb=lambda k:(np.array([-.30,-.02,-.20]),np.array([.30,1.40,.22])) if c==0 else (np.array([-.40,-.02,-.27]),np.array([.40,1.48,.30]))
stat={}
for k,(mt,col,h,tri) in P.items():
    lo,hi=bb(k)
    # 先粗掃找範圍，再細算
    hh=.012;n=np.ceil((hi-lo)/hh).astype(int)+1;o=np.zeros(n,np.float32);L.grid(c,k,lo.astype(np.float32),hh,*map(int,n),o);q=np.argwhere(o<hh*1.2);a=lo+(q.min(0)-1)*hh;b=lo+(q.max(0)+1)*hh
    n=np.ceil((b-a)/h).astype(int)+1;o=np.zeros(n,np.float32);L.grid(c,k,a.astype(np.float32),h,*map(int,n),o);v,f,_,_=marching_cubes(o,0);v=v*h+a;f=f[:,::-1]
    t=int(tri*Q);v,f=(fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=max(0,1-t/len(f)),agg=4) if t<len(f) else (v,f));v=v.astype(float)
    if np.einsum('ij,ij->',np.cross(v[f[:,0]],v[f[:,1]]),v[f[:,2]])<0: f=f[:,::-1]
    N=grad(c,k,v);A=ao(v,N);C=np.tile(rgb(col),(len(v),1));x=np.abs(v[:,0])
    if mt=='skin' and k==0:
        blush=lambda p,r:np.exp(-(np.linalg.norm(np.c_[x,v[:,1:]]-p,axis=1)/r)**2)[:,None]
        C=C+(rgb('#ee8d78')-C)*np.clip(.62*blush([.066,1.103,.080],.026)+.35*blush([0,1.120,.134],.013)+.42*blush([.118,1.128,-.008],.022),0,1)
    if mt=='skin' and k==2: C=C+(rgb('#ea9a80')-C)*(.30*ss(.055,.10,(np.c_[x,v[:,1:]]-J['hand'])@d7))[:,None]
    if mt=='skin' and k==3: C=C+(rgb('#ea9a80')-C)*(.30*np.exp(-((v[:,1]-.338)/.022)**2)*ss(.01,.03,v[:,2]))[:,None]
    if mt=='hair': C=C*(1+.22*noise(v,55)[:,None]*(k==1))
    if mt=='fur':
        C=C*(1+.09*noise(v,38)+.06*noise(v,90))[:,None]
        if k==0: C=C+(rgb('#c98a55')-C)*(.6*ss(.05,.15,v[:,2])*ss(1.02,1.10,v[:,1])*ss(.17,.06,x))[:,None]; b2=np.exp(-(np.linalg.norm(np.c_[x,v[:,1:]]-[.122,1.125,.115],axis=1)/.030)**2);C=C+(rgb('#e8836a')-C)*(.55*b2)[:,None]
        if k==1: C=np.where((v[:,1]>1.25)[:,None],rgb('#e9a58c'),C)
        if k in(2,3): C=C+(rgb('#7d4a28')-C)*(.55*(ss(.05,.10,(np.c_[x,v[:,1:]]-J['hand'])@d7) if k==2 else ss(.075,.02,v[:,1])))[:,None]
    C=lin(np.clip(C,0,1))*(A[:,None]**np.array([.85,1.05,1.1]) if mt in('skin','fur') else A[:,None])
    W=part_w(k,v,f);vi,uv,nf=triuv(v,N,f,{'cloth':.055,'fur':.16}.get(mt,.1));push(mt,v[vi],N[vi],uv,C[vi],W[vi],nf);stat[k]=len(f)
# ---- 眼睛、眼皮、嘴、圖案 ----
def one(b,n): W=np.zeros((n,NB));W[:,b]=1;return W
def gridf(a,b,flip=False):
    i,j=np.meshgrid(range(a-1),range(b-1),indexing='ij');i=i.ravel();j=j.ravel();q=np.c_[i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j,(i+1)*b+j+1,i*b+j+1].reshape(-1,3);return q[:,::-1] if flip else q
def fixf(v,n,f): fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);s=np.einsum('ij,ij->i',fn,n[f[:,0]])<0;f=f.copy();f[s]=f[s][:,::-1];return f
def tube(P,r,col,b,mt='dark',m=8):
    P=np.array(P,float);r=np.broadcast_to(r,len(P)).astype(float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);up=np.array([0,0,1.]);v=[];n=[]
    for p,t,q in zip(P,T,r):
        a=np.cross(t,up);a/=np.linalg.norm(a)+1e-9;e=np.cross(t,a)
        for k in range(m+1): w=k/m*2*np.pi;d=np.cos(w)*a+np.sin(w)*e;v.append(p+d*q);n.append(d)
    v=np.array(v);n=np.array(n);f=fixf(v,n,gridf(len(P),m+1));push(mt,v,n,np.zeros((len(v),2)),np.tile(lin(rgb(col)),(len(v),1)),one(b,len(v)) if np.isscalar(b) else b(v),f)
def eye(sg):
    ce=E*[sg,1,1]
    if c==0: ring=[(0,'#160d0a'),(17,'#160d0a'),(17.01,'#4a2a17'),(25,'#8a5328'),(33,'#6d3f1f'),(33.01,'#2b1810'),(37,'#2b1810'),(37.01,'#fffdf8'),(60,'#fbf7f0'),(100,'#d9cfc6')]
    else: ring=[(0,'#0c0807'),(40,'#0c0807'),(40.01,'#3a1f12'),(56,'#4b2816'),(56.01,'#0c0807'),(100,'#0c0807')]
    an=[];cl_=[]
    for (a,x),(b,y) in zip(ring,ring[1:]):
        for t in np.linspace(0,1,2 if b-a<1 else 5,endpoint=False): an.append(a+(b-a)*t);cl_.append(rgb(x)+(rgb(y)-rgb(x))*t)
    an.append(ring[-1][0]);cl_.append(rgb(ring[-1][1]));m=40;an=np.radians(an);w=np.linspace(0,2*np.pi,m+1)
    d=np.stack([np.sin(an)[:,None]*np.cos(w),np.sin(an)[:,None]*np.sin(w),np.repeat(np.cos(an)[:,None],m+1,1)],-1).reshape(-1,3);tw=Rot.from_euler('y',sg*(3 if c==0 else 8),degrees=True);d=tw.apply(d)
    v=ce+d*ER;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);C=np.repeat(np.array(cl_),m+1,0);up=d[:,1];C=C*(1-.38*ss(.25,.85,up))[:,None]
    push('eye',v,n,np.zeros((len(v),2)),lin(C),one(5,len(v)),fixf(v,n,gridf(len(an),m+1)))
    for (hx,hy,r) in [(-.30,.36,.0062 if c==0 else .0068),(.26,-.30,.0030 if c==0 else .0034)]:
        dd=np.array([hx,hy,1]);dd/=np.linalg.norm(dd);a,b=np.meshgrid(np.linspace(0,np.pi,9),np.linspace(0,2*np.pi,15),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)*.35],-1).reshape(-1,3);v=ce+dd*ER*1.0+q*r;push('glow',v,q,np.zeros((len(v),2)),np.ones((len(v),3)),one(5,len(v)),fixf(v,q,gridf(9,15)))
    skin=rgb('#efb591') if c==0 else rgb('#9a5e34')
    a0=47 if c==0 else 62
    for lo_,hi_,b in ((a0,a0+80,bi['lid'+('_l' if sg>0 else '_r')]),(-125,-52 if c==0 else -66,5)):
        al=np.radians(np.linspace(lo_,hi_,14));be=np.linspace(.02,np.pi-.02,26);A,B=np.meshgrid(al,be,indexing='ij');d=np.stack([np.cos(B),np.sin(B)*np.sin(A),np.sin(B)*np.cos(A)],-1).reshape(-1,3);v=ce+d*ER*[1.05,1.055,1.055];n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);push('skin' if c==0 else 'fur',v,n,v[:,:2]/.16,np.tile(lin(skin),(len(v),1)),one(b,len(v)),fixf(v,n,gridf(14,26)))
        if b!=5:
            be=np.linspace(.16,np.pi-.16,22);al=np.radians(lo_);d=np.stack([np.cos(be),np.sin(be)*np.sin(al),np.sin(be)*np.cos(al)],-1);out=(np.cos(be)*sg);P_=ce+d*ER*1.075;P_[:,0]+=sg*.004*ss(.55,1,out);P_[:,1]+=.004*ss(.55,1,out);tube(P_,(.0024 if c==0 else .0020)*(.35+.65*np.sin(be)**.6),'#23150f',b)
eye(1);eye(-1)
def ray(x,y,part,z0=.32):  # 從正面投射到表面
    p=np.c_[x,y,np.full(len(x),z0)].astype(float)
    for _ in range(70): p[:,2]-=np.clip(at(c,part,p),-.02,.02)*.8
    return p
if c==0:
    nu,nv=33,13;U,Vv=np.meshgrid(np.linspace(-1,1,nu),np.linspace(0,1,nv),indexing='ij');u=U.ravel();w=Vv.ravel();top=1.0835+.0065*u**2;bot=top-.0185*np.clip(1-u**2,0,1)**.62-.0003;p=ray(u*.0265,top+(bot-top)*w,0);n=grad(0,0,p);v=p+n*.0009
    C=np.tile(rgb('#7c2426'),(len(v),1));C[(w<.30)]=rgb('#fffaf2');to=((u/.62)**2+((w-1.02)/.42)**2)<1;C[to]=rgb('#ea7b78')
    push('skin',v,n,np.zeros((len(v),2)),lin(C),one(5,len(v)),fixf(v,n,gridf(nu,nv)))
    u=np.linspace(-1.12,1.12,27);p=ray(u*.0265,1.0842+.0065*u**2,0);tube(p+grad(0,0,p)*.0006,.0013*(1.15-np.abs(u)**3*.55),'#a5523f',5)
    ph=np.linspace(-1,1,21);p=ray(ph*.0255,1.0835+.0065*ph**2-.0190*np.clip(1-ph**2,0,1)**.62,0);tube(p+grad(0,0,p)*.0004,.0011,'#c26f58',5)
    px,py,pw,pt=0,.812,.118,4
else:
    p=ray(np.zeros(9),np.linspace(1.137,1.106,9),1);tube(p+grad(1,1,p)*.0006,.0022,'#4a2c1e',5)
    for sg in(1,-1): t=np.linspace(0,1,15);p=ray(sg*(.044*t),1.106-.0150*np.sin(np.pi*t*.92)+.010*t**2,1);tube(p+grad(1,1,p)*.0006,.0022*(1-.35*t),'#4a2c1e',5)
    px,py,pw,pt=0,.800,.108,6
g=22;U,Vv=np.meshgrid(np.linspace(0,1,g),np.linspace(0,1,g),indexing='ij');p=ray(px+(U.ravel()-.5)*pw,py+(Vv.ravel()-.5)*pw,pt);n=grad(c,pt,p);ff=gridf(g,g);push('print',p+n*.0016,n,np.c_[U.ravel(),1-Vv.ravel()],np.ones((g*g,3)),part_w(pt,p,ff),fixf(p,n,ff))
if c==0:
    pass
# ---- 動作 ----
FPS=30;foot=J['foot'];ay=foot[1];zh=(-.055 if c==0 else -.05);zb=(J['toe'][2]-foot[2])
sg_=lambda s:1 if s=='_l' else -1
e=lambda o,a:Rot.from_euler(o,a,degrees=True)
def base():
    p={n:Rot.identity() for n in names};dn=36 if c==0 else 24
    for s in('_l','_r'):
        q=sg_(s);p['clav'+s]=e('z',-q*4);p['arm'+s]=e('z',-q*(dn-4));p['fore'+s]=e('yz',[-q*14,-q*2]);p['fing'+s]=curl(q,16)
    return p
def curl(q,a):  # 手指往掌心彎：軸為 z，左右相反
    return e('z',-q*a)
def legs(p,hipT,Hr,tg):
    for s in('_l','_r'):
        q=sg_(s);m=np.array([q,1,1]);hp=(J['thigh']*m-J['hips']);h=J['hips']+hipT+Hr.apply(hp);az,ayy,th,tb=tg[s]
        T=J['shin']-J['thigh'];S=J['foot']-J['shin'];l1=np.hypot(T[1],T[2]);l2=np.hypot(S[1],S[2]);r1=np.arctan2(T[2],-T[1]);r2=np.arctan2(S[2],-S[1]);dy=ayy-h[1];dz=az-h[2];D=np.clip(np.hypot(dy,dz),.05,(l1+l2)*.9995);fd=np.arctan2(dz,-dy)
        k=np.arccos(np.clip((l1*l1+D*D-l2*l2)/(2*l1*D),-1,1));i=np.arccos(np.clip((l1*l1+l2*l2-D*D)/(2*l1*l2),-1,1));f1=fd+k;f2=f1-(np.pi-i);t1=-(f1-r1);t2=-(f2-r2);A=Rot.from_euler('x',t1);B=Rot.from_euler('x',t2);Fo=e('x',th)
        p['thigh'+s]=Hr.inv()*A;p['shin'+s]=A.inv()*B;p['foot'+s]=B.inv()*Fo;p['toe'+s]=e('x',tb)
def footpos(path,th,lift):  # 腳繞著腳跟或前掌轉，接觸點不滑
    R=e('x',th);hl_=np.array([0,-ay,zh]);bl=np.array([0,-ay,zb]);pv=hl_ if th<0 else bl;r=R.apply(pv);return foot[2]+path+pv[2]-r[2],-r[1]+lift
def gait(T,st,S,lift,bob,crouch,lean,swing,elb,toeup,push_,flight=0):
    n=int(round(T*FPS));fr=[]
    for i in range(n+1):
        t=i/n;p=base();tg={}
        for s,o in(('_l',0),('_r',.5)):
            x=(t+o)%1
            if x<st: k=x/st;path=S-2*S*k;th=-toeup*(1-ss(0,.22,k))+push_*ss(.62,1,k);li=0
            else: k=(x-st)/(1-st);path=-S+2*S*(k-np.sin(2*np.pi*k)/(2*np.pi));th=push_*(1-ss(0,.45,k))-toeup*ss(.55,1,k);li=lift*np.sin(np.pi*k)**1.0
            z,y=footpos(path,th,li);tg[s]=(z,y,th,-max(th,0)*.85*(1 if x<st else 1-ss(0,.3,(x-st)/(1-st))))
        w=2*np.pi*t;hT=np.array([ (-.010 if c==0 else -.022)*np.sin(w+ .35),-crouch+bob*np.cos(2*w+(0 if not flight else np.pi*.9)),0]);H_=e('yz',[ 7*np.cos(w)*-1,(2.2 if c==0 else 4.0)*np.sin(w+.35)])*e('x',lean*.4)
        legs(p,hT,H_,tg);p['hips']=H_;p['spine']=e('xyz',[lean*.4,4*np.cos(w),-(1.4 if c==0 else 2.6)*np.sin(w+.35)]);p['chest']=e('xyz',[lean*.3,8*np.cos(w),0]);p['neck']=e('xy',[-lean*.5,-3*np.cos(w)]);p['head']=e('xyz',[-lean*.45+1.5*np.cos(2*w),-2.5*np.cos(w),-(.4 if c==0 else 1.6)*np.sin(w+.35)])
        for s in('_l','_r'):
            q=sg_(s);a=np.cos(w)*q; # 左腳在前時左手在後
            p['arm'+s]=e('x',swing*a-4)*p['arm'+s];bend=elb*(1-.45*a);p['fore'+s]=e('x',-bend)*p['fore'+s];p['hand'+s]=e('x',-4+6*a);p['fing'+s]=curl(q,26 if elb<40 else 62);p['thumb'+s]=e('z',-q*(6 if elb<40 else 20))
        fr.append((hT,p))
    return fr,2*S/(st*T)
def still(T,fn):
    n=int(T*FPS);fr=[]
    for i in range(n+1):
        t=i/FPS;p=base();hT,H_,dy=fn(t,p);legs(p,hT,H_,{s:(foot[2]+0,ay+dy,0,0) if dy<=0 else (foot[2],ay+dy,18*min(1,dy/.05),0) for s in('_l','_r')});p['hips']=H_;fr.append((hT,p))
    return fr
def blink(t,at_): return sum(np.exp(-((t-a)/.055)**2) for a in at_)
def lid(p,b): 
    for s in('_l','_r'): p['lid'+s]=e('x',min(b,1)*(92 if c==0 else 118))
def idle(t,p):
    w=2*np.pi*t/4;b=np.sin(w*2-.6);p['chest']=e('x',-1.2*b);p['spine']=e('xz',[.6*b,.9*np.sin(w)]);p['neck']=e('y',3*np.sin(w));p['head']=e('xyz',[1.0*np.sin(w*2),6*np.sin(w),2.2*np.sin(w+.6)])
    for s in('_l','_r'): q=sg_(s);p['arm'+s]=e('z',q*1.2*b)*p['arm'+s]
    lid(p,blink(t,[.9,2.75,2.98]));return np.array([.006*np.sin(w),-.006+.0025*b,0]),e('z',-.8*np.sin(w)),0
UP=(150 if c==0 else 128)
def raise_(p,s,k,out,fwd,el):
    q=sg_(s);b=p['arm'+s];cl0=p['clav'+s];tot=UP*k
    p['clav'+s]=e('z',q*(-4+30*k));p['arm'+s]=e('x',-fwd*k)*e('z',q*(-(36 if c==0 else 24)+4+ (tot-34*k)*out));p['fore'+s]=e('z',q*el*k)*e('y',-q*14*(1-k));p['fing'+s]=curl(q,16*(1-k)-4*k)
def wave(t,p):
    k=ss(0,.35,t)*(1-ss(1.65,2.0,t));w=np.sin((t-.3)*2*np.pi*2.2)*k;raise_(p,'_r',k,.62 if c==0 else .72,14,46+22*w);p['hand_r']=e('z',-10*w);p['chest']=e('yz',[4*k,3.5*k]);p['head']=e('xyz',[-3*k,-3*k,-7*k+1.5*w]);p['spine']=e('z',2*k);lid(p,blink(t,[1.1]));return np.array([.012*k,-.005,0]),e('z',-2*k),0
def cheer(t,p):
    k=ss(.12,.34,t)*(1-ss(1.2,1.5,t));cr=.05*np.exp(-((t-.13)/.07)**2)+.045*np.exp(-((t-.70)/.07)**2)+.02*np.exp(-((t-1.25)/.08)**2);j=0
    for a in(.2,.76): 
        if a<t<a+.44: x=(t-a)/.44;j+=4*x*(1-x)*.10
    for s in('_l','_r'): raise_(p,s,k,.92,8,16+8*np.sin(t*14));p['fing'+s]=curl(sg_(s),50*k)
    p['head']=e('x',-9*k);p['chest']=e('x',-4*k);p['neck']=e('x',-3*k);lid(p,.62*k);return np.array([0,-cr+j-.004,0]),Rot.identity(),j
anim={'Idle':still(4,idle),'Wave':still(2,wave),'Cheer':still(1.5,cheer)};spd={}
if c==0: anim['Walk'],spd['Walk']=gait(.80,.60,.175,.045,.010,.022,3,26,16,18,34);anim['Run'],spd['Run']=gait(.56,.40,.215,.105,.020,.045,14,42,82,8,46,1)
else: anim['Walk'],spd['Walk']=gait(.92,.62,.135,.040,.009,.022,2,20,14,14,26);anim['Run'],spd['Run']=gait(.60,.44,.165,.075,.016,.038,9,30,62,6,34,1)
# ---- 輸出 GLB ----
def png(im): b=io.BytesIO();im.save(b,'PNG');return b.getvalue()
def nmap(h,k): gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.stack([-gx,gy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return Image.fromarray(((n*.5+.5)*255).astype(np.uint8))
X,Y=np.meshgrid(np.arange(256),np.arange(256));cloth=np.abs(np.sin(X*np.pi/8))*((X//8+Y//8)%2)+np.abs(np.sin(Y*np.pi/8))*((X//8+Y//8+1)%2)
r2=np.random.RandomState(3);fur=np.zeros((256,256))
for _ in range(5200):
    x,y=r2.uniform(0,256,2);a=np.pi/2+r2.normal(0,.35);l=r2.uniform(10,24);h=r2.uniform(.4,1)
    for t in np.linspace(0,1,int(l)): xi=int(x+np.cos(a)*l*t)%256;yi=int(y+np.sin(a)*l*t)%256;fur[yi,xi]=max(fur[yi,xi],h*(1-t*.8))
from scipy.ndimage import gaussian_filter
imgs={'cloth':png(nmap(cloth,.5)),'fur':png(nmap(gaussian_filter(fur,.8,mode='wrap'),1.5))}
if '--print' in sys.argv: pass
pi=Image.open('img/dot.png').convert('RGBA');sq=Image.new('RGBA',(256,256),(0,0,0,0))
if c==1:
    from PIL import ImageDraw;dr=ImageDraw.Draw(sq);dr.ellipse((8,8,248,248),fill=(255,243,214,255));pi.thumbnail((190,190))
else: pi.thumbnail((250,250))
sq.alpha_composite(pi,((256-pi.width)//2,(256-pi.height)//2));imgs['print']=png(sq)
buf=bytearray();G=dict(asset=dict(version='2.0',generator='小鎮原創角色 build.py'),scene=0,scenes=[dict(nodes=[NB])],nodes=[],meshes=[dict(primitives=[])],skins=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[dict(wrapS=10497,wrapT=10497,magFilter=9729,minFilter=9987)],animations=[])
def bv(b,t=None):
    while len(buf)%4: buf.append(0)
    G['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b),**({'target':t} if t else {})));buf.extend(b);return len(G['bufferViews'])-1
CT={np.dtype('f4'):5126,np.dtype('u4'):5125,np.dtype('u2'):5123,np.dtype('u1'):5121}
def acc(a,ty,t=None,norm=False,mm=False):
    a=np.ascontiguousarray(a);d=dict(bufferView=bv(a.tobytes(),t),componentType=CT[a.dtype],count=len(a),type=ty)
    if norm:d['normalized']=True
    if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
    G['accessors'].append(d);return len(G['accessors'])-1
ti={}
for k,b in imgs.items(): G['images'].append(dict(bufferView=bv(b),mimeType='image/png',name=k));G['textures'].append(dict(source=len(G['images'])-1,sampler=0));ti[k]=len(G['textures'])-1
MD=dict(skin=dict(roughnessFactor=.58),hair=dict(roughnessFactor=.42),cloth=dict(roughnessFactor=.92),fur=dict(roughnessFactor=.95),shoe=dict(roughnessFactor=.45),eye=dict(roughnessFactor=.06),dark=dict(roughnessFactor=.30),glow=dict(roughnessFactor=.2),print=dict(roughnessFactor=.85))
V_all=[];W_all=[];tris=0
for m,l in prim.items():
    off=0;F_=[]
    for q in l: F_.append(q[5]+off);off+=len(q[0])
    v,n,uv,C,W=[np.concatenate([q[i] for q in l]) for i in range(5)];f=np.concatenate(F_);tris+=len(f);V_all.append(v);W_all.append(W)
    o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w/=w.sum(1,keepdims=True);wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1);o=np.where(wq>0,o,0)
    md=dict(name=m,pbrMetallicRoughness=dict(metallicFactor=0,**MD[m]))
    if m in('cloth','fur'): md['normalTexture']=dict(index=ti[m],scale=.5 if m=='cloth' else .8)
    if m=='print': md['pbrMetallicRoughness']['baseColorTexture']=dict(index=ti['print']);md['alphaMode']='BLEND'
    if m=='glow': md['emissiveFactor']=[.8,.8,.8]
    G['materials'].append(md);at_=dict(POSITION=acc(v.astype('f4'),'VEC3',34962,mm=True),NORMAL=acc(n.astype('f4'),'VEC3',34962),JOINTS_0=acc(o.astype('u1'),'VEC4',34962),WEIGHTS_0=acc(wq.astype('u1'),'VEC4',34962,True))
    if m in('cloth','fur','print'): at_['TEXCOORD_0']=acc(uv.astype('f4'),'VEC2',34962)
    if m!='print': at_['COLOR_0']=acc(np.c_[np.round(np.clip(C,0,1)*255),np.full(len(C),255)].astype('u1'),'VEC4',34962,True)
    G['meshes'][0]['primitives'].append(dict(attributes=at_,indices=acc(f.ravel().astype('u4' if len(v)>65535 else 'u2'),'SCALAR',34963),material=len(G['materials'])-1))
for i,n in enumerate(names):
    t=pos[i]-(pos[par[i]] if par[i]>=0 else 0);d=dict(name=n,translation=t.tolist());ch=[k for k in range(NB) if par[k]==i]
    if ch:d['children']=ch
    G['nodes'].append(d)
G['nodes'].append(dict(name=CH,children=[0,NB+1]));G['nodes'].append(dict(name=CH+'_mesh',mesh=0,skin=0))
ib=np.tile(np.eye(4,dtype='f4'),(NB,1,1));ib[:,3,:3]=-pos;G['skins'].append(dict(joints=list(range(NB)),skeleton=0,inverseBindMatrices=acc(ib.reshape(NB,16),'MAT4')))
for an,fr in anim.items():
    tm=acc((np.arange(len(fr))/FPS).astype('f4'),'SCALAR',mm=True);A=dict(name=an,samplers=[],channels=[],extras=dict(speed=spd.get(an,0)))
    def ch(node,path,out): A['samplers'].append(dict(input=tm,output=out,interpolation='LINEAR'));A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=node,path=path)))
    ch(1,'translation',acc(np.array([J['hips']+h for h,_ in fr],'f4'),'VEC3'))
    for i,n in enumerate(names):
        if n=='root':continue
        q=np.array([p[n].as_quat() for _,p in fr]);
        for k in range(1,len(q)):
            if q[k]@q[k-1]<0:q[k]*=-1
        ch(i,'rotation',acc(q.astype('f4'),'VEC4'))
    G['animations'].append(A)
G['buffers']=[dict(byteLength=len(buf))];js=json.dumps(G,ensure_ascii=False,separators=(',',':')).encode();js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4)
open(f'{CH}.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+buf)
# ---- 量測：腳底高度與站立腳滑移 ----
V=np.concatenate(V_all);W=np.concatenate(W_all);foot_l=(W[:,bi['foot_l']]+W[:,bi['toe_l']]>.9)&(V[:,1]<.02)
def pose(h,p,idx):
    M=[None]*NB;out=np.zeros((len(idx),3));vv=V[idx]
    for i,n in enumerate(names):
        R=p[n];t=pos[i]-(pos[par[i]] if par[i]>=0 else 0)+(h if n=='hips' else 0)
        if par[i]>=0: Rp,tp=M[par[i]];M[i]=(Rp*R,tp+Rp.apply(t))
        else: M[i]=(R,t)
        w=W[idx,i]
        if w.max()>0: out+=w[:,None]*(M[i][0].apply(vv-pos[i])+M[i][1])
    return out
rep={}
low=np.where(V[:,1]<.13)[0];fl=np.where(foot_l)[0]
for an,fr in anim.items():
    mny=[pose(h,p,low)[:,1].min() for h,p in fr];r=dict(min=round(float(min(mny))*1000,1),max=round(float(max(mny))*1000,1))
    if an in spd:
        prev=None;sl=[]
        for h,p in fr:
            q=pose(h,p,fl);
            if prev is not None:
                m=(q[:,1]<.004)&(prev[:,1]<.004)
                if m.sum()>3: sl.append(abs((q[m,2]-prev[m,2]).mean()*FPS+spd[an])/FPS)
            prev=q
        r['slip_mm_per_frame']=round(float(np.mean(sl))*1000,2);r['speed']=round(spd[an],2)
    rep[an]=r
print(CH,'三角面',tris,'頂點',len(V),'檔案KB',(28+len(js)+len(buf))//1024,'高',round(V[:,1].max(),3));print(json.dumps(rep))
