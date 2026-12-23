# 阿公：獨立雕塑（grandpa.c）＋自己的臉色、頭髮、衣服；只共用 engine.py（權重）、poser.py（姿勢）、export.py（輸出）
import numpy as np, ctypes, json, struct, sys, io, os
from skimage.measure import marching_cubes
from scipy.spatial.transform import Rotation as Rot
from scipy.sparse import coo_matrix
import fast_simplification as fs
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(HERE);OUT='grandpa';Q=1
L=ctypes.CDLL('./grandpa.so');fp=np.ctypeslib.ndpointer(np.float32,flags='C')
L.egrid.argtypes=[ctypes.c_int,fp,ctypes.c_float]+[ctypes.c_int]*3+[fp];L.eat.argtypes=[ctypes.c_int,fp,ctypes.c_int,fp]
def at(k,p): p=np.ascontiguousarray(p,np.float32);o=np.zeros(len(p),np.float32);L.eat(k,p,len(p),o);return o
def grad(k,p,e=.0010): g=np.stack([at(k,p+np.eye(3)[i]*e)-at(k,p-np.eye(3)[i]*e) for i in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)]);lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
HY=1.414;HO=np.array([0,HY,.004]);d7=np.array([.70710678,-.70710678,0]);S0=np.array([.168,1.158,-.014]);UA,FA,HS=.255,.228,1.42;LAP=.112
J=dict(root=[0,0,0],hips=[0,.835,-.006],spine=[0,.915,-.004],spine2=[0,1.005,-.008],chest=[0,1.095,-.016],neck=[0,1.200,-.022],head=[0,1.306,-.010],clav=[.030,1.168,-.012],arm=S0,fore=S0+d7*UA,hand=S0+d7*(UA+FA)+[0,0,.010],thigh=[.086,.800,-.004],shin=[.088,.440,.005],foot=[.094,.084,-.014],toe=[.110,.020,.094])
J={k:np.array(x,float) for k,x in J.items()}
J['f1']=J['hand']+d7*.066*HS;J['f2']=J['hand']+d7*.086*HS;J['th1']=J['hand']+d7*.020*HS+[0,0,.022*HS]
E=HO+[.0335,.0065,.0655];ER=np.array([.0150,.0150,.0180]);UPL,LOL=17,-27
CEN=['root','hips','spine','spine2','chest','neck','head'];names=list(CEN);par=[-1,0,1,2,3,4,5];pos=[J[n] for n in CEN]
SIDE=[('clav','chest','clav'),('sh','clav','arm'),('arm0','clav','arm'),('arm','clav','arm'),('el','arm','fore'),('fa','arm','fore'),('fb','arm','fore'),('fore','arm','fore'),('hand','fore','hand'),('f1','hand','f1'),('f2','f1','f2'),('th1','hand','th1'),('hp','hips','thigh'),('thigh','hips','thigh'),('kn','thigh','shin'),('shin','thigh','shin'),('foot','shin','foot'),('toe','foot','toe')]
for s,q in(('_l',1),('_r',-1)):
    m=np.array([q,1,1])
    for n,p,j in SIDE: par.append(names.index(p+s) if p+s in names else names.index(p));names.append(n+s);pos.append(J[j]*m)
    par.append(names.index('head'));names.append('lid'+s);pos.append(E*m)
pos=np.array(pos);NB=len(names);bi={n:i for i,n in enumerate(names)};prim={};RAW={};HK=np.ones(3)
exec(open('engine.py').read())
def ao(v,n,only=None):
    f=(lambda p:at(-1,p)) if only is None else (lambda p:np.min([at(i,p) for i in only],0));o=np.ones(len(v))
    for d,k in((.008,.5),(.02,.45),(.045,.35)): o-=k*np.clip((d-f(v+n*d))/d,0,1)*.60
    return np.clip(o,.32,1)
def footloc(v): x=np.abs(v[:,0])-.095;z=v[:,2]+.012;c,s=np.cos(.15),np.sin(.15);return np.c_[c*x-s*z,v[:,1],s*x+c*z]
def part_w(k,v,f):
    n=len(v)
    if k==0: W=np.zeros((n,NB));a=ss(1.258,1.318,v[:,1]+.35*v[:,2]);b=ss(1.160,1.206,v[:,1])*(1-a);W[:,bi['head']]=a;W[:,bi['neck']]=b;W[:,bi['chest']]=1-a-b;return W
    if k in(1,10): return one('head',n)
    if k==2:
        W=np.zeros((n,NB));arm_w(v,W,np.ones(n));p=np.abs(v)*[1,1,0]+v*[0,0,1]-J['hand'];b=p@np.array([-.7071,-.7071,0]);q=np.c_[p@d7,b,p[:,2]];A=np.array([.018,.007,.023]);B=np.array([.099,.0145,.0645]);d=B-A;t=np.clip((q-A)@d/(d@d),0,1);w=ss(.008,-.001,np.linalg.norm(q-A-t[:,None]*d,axis=1)-.0145)*ss(.10,.45,t)*ss(.032,.043,q[:,2]+.05*(q[:,0]-.08)*-1);o=np.zeros((n,NB))
        for s,qq in(('_l',1),('_r',-1)): o[:,bi['th1'+s]]=v[:,0]*qq>0
        W/=W.sum(1,keepdims=True);return smooth(W*(1-w[:,None])+o*w[:,None],f,2)
    if k in(4,9): return smooth(cloth_w(v,.110,.072),f,5 if k==4 else 3)
    if k==5: return smooth(body_w(v,False),f,5)
    if k==11: return one('fore_l',n)
    W=body_w(v) if k==6 else np.zeros((n,NB));z=footloc(v)[:,2]
    for s,qq in(('_l',1),('_r',-1)):
        m=v[:,0]*qq>0;t=ss(.082,.120,z)
        if k!=6: W[m,bi['foot'+s]]=1
        g=W[m,bi['foot'+s]].copy();W[m,bi['foot'+s]]=g*(1-t[m]);W[m,bi['toe'+s]]+=g*t[m]
    return W/W.sum(1,keepdims=True)
# ---------- 膚色：比阿嬤深一點、日曬感 ----------
SK='#f0c4a3'
def skincol(k,v):
    C=np.tile(rgb(SK),(len(v),1));h=np.c_[np.abs(v[:,0]),v[:,1:]]-HO;mx=lambda C,c,w:C+(rgb(c)-C)*np.clip(w,0,1)[:,None];bl=lambda p,r:np.exp(-(np.linalg.norm((h-p)/r,axis=1))**2);a=np.array
    def seg(P,r): return np.max([np.exp(-(np.linalg.norm(h-A-np.clip((h-A)@(B-A)/((B-A)@(B-A)),0,1)[:,None]*(B-A),axis=1)/r)**2) for A,B in zip(map(a,P),map(a,P[1:]))],0)
    if k==0:
        C=mx(C,'#d8815f',.20*bl([.050,-.025,.066],[.028,.024,.03])+.30*bl([0,-.026,.115],[.013]*3)+.18*bl([.092,-.010,-.012],[.02,.03,.03]))
        C=mx(C,'#bd8360',.40*bl([.036,-.016,.078],[.018,.004,.03])+.22*bl([.034,.007,.080],[.024,.018,.03]))
        C=mx(C,'#b27a62',.20*ss(-.030,-.055,h[:,1])*ss(-.125,-.100,h[:,1])*ss(.0,.03,h[:,2])*ss(.074,.055,h[:,0]))       # 刮過鬍子的淡淡青影
        C=mx(C,'#a86a4c',.38*seg([[.0200,-.0225,.0930],[.0310,-.0400,.0850],[.0370,-.0590,.0760],[.0375,-.0720,.0690]],.0026)+.30*seg([[.0062,.0260,.0900],[.0070,.0380,.0860]],.0014))
        for y1,z1 in((.017,.048),(.006,.046),(-.005,.048)): C=mx(C,'#ad7350',.36*seg([[.0560,.007+(y1-.006)*.35,.0650],[.069,y1,z1]],.0012))
        for i in range(3): yy=.0480+i*.0090-.0035*np.cos(v[:,0]*70*np.sign(v[:,0])+i);C=mx(C,'#b0764f',.36*np.exp(-((h[:,1]-yy)/.0015)**2)*ss(.050,.026,h[:,0])*(h[:,2]>.05))
        y=h[:,1]-.0050*(h[:,0]/.026)**2;lip=np.exp(-(((y+.0525)/.0026)**2+(h[:,0]/.0235)**4))*(y>-.0575)+np.exp(-(((y+.0635)/.0040)**2+(h[:,0]/.0215)**4))*(y<=-.0575);C=mx(C,'#b9705c',0*lip*ss(.055,.07,h[:,2]))
        rs=np.random.RandomState(9)
        for _ in range(9): az=rs.uniform(.5,1.25);p=[.082*np.sin(az),rs.uniform(-.04,.06),.09*np.cos(az)];C=mx(C,'#ab7349',.32*bl(p,[rs.uniform(.002,.0040)]*3)*(v[:,0]*rs.choice([-1,1])>0))
        # 頭髮推薄的地方，皮膚慢慢透成灰色
        g=np.clip(1-at(1,v)/.006,0,1);C=mx(C,'#a59d95',.55*g)
    elif k==2: t=(np.c_[np.abs(v[:,0]),v[:,1:]]-J['hand'])@d7;C=mx(C,'#d58766',.30*ss(.105,.180,t)+.20*np.exp(-((t-.094)/.013)**2));C=mx(C,'#cf8c68',.25*np.exp(-((t+FA)/.028)**2)*ss(.01,-.02,v[:,2]-J['fore'][2]))
    else: z=footloc(v)[:,2];C=mx(C,'#d38a69',.35*ss(.12,.15,z)+.25*ss(-.045,-.062,z))
    return C
P={0:('AgedSkin',SK,.0012,36000,([-.13,1.13,-.15],[.13,1.60,.15])),1:('hair','#bdb9b4',.0016,14000,([-.12,1.34,-.15],[.12,1.60,.12])),2:('AgedSkin',SK,.0015,18000,([.16,.58,-.09],[.70,1.14,.10])),4:('blouse','#ffffff',.0030,12000,([-.38,.74,-.19],[.38,1.27,.20])),5:('pants','#75684f',.0032,8000,([-.21,.05,-.18],[.21,.88,.18])),6:('AgedSkinFeet',SK,.0016,9000,([0,-.01,-.10],[.19,.19,.19])),
 7:('shoes','#2f6fb3',.0018,3600,([0,-.01,-.10],[.20,.14,.20])),8:('shoes','#f1efe8',.0026,1600,([0,-.01,-.10],[.20,.04,.20])),9:('trim','#2f4a66',.0014,6000,([-.16,1.04,-.15],[.16,1.30,.16])),10:('brow','#8f8a84',.0010,1600,([-.08,1.44,.03],[.08,1.49,.12])),11:('watch','#3a2c24',.0011,2600,([.42,.78,-.06],[.56,.92,.06]))}
def shirt_uv(v,n,f):
    """條紋衫：身體的條紋是水平的一圈，袖子的條紋沿著手臂；接縫在背後和袖襱"""
    c=v[f].mean(1);p=np.abs(c)*[1,1,0]+c*[0,0,1]-S0;t=p@d7;r=np.linalg.norm(p-t[:,None]*d7,axis=1);sl=(t>.040)&(r<.086);side=np.where(sl,np.where(c[:,0]>0,1,2),0);ang=np.arctan2(v[:,0],v[:,2]);a=ang[f];wrap=(a.max(1)-a.min(1)>np.pi)&(side==0);key=f*4+np.where(side>0,side,np.where(wrap,3,0))[:,None];u,inv=np.unique(key.ravel(),return_inverse=True);vi=u//4;k=u%4;V=v[vi];an=np.arctan2(V[:,0],V[:,2]);an=np.where((k==3)&(an<0),an+2*np.pi,an);uv=np.c_[an*.14/.5,(1.26-V[:,1])/.5]
    for q,sg in((1,1),(2,-1)): m=k==q;w=V[m]*[sg,1,1]-S0;aa=np.arctan2(w[:,2],w@np.array([.7071,.7071,0]));uv[m]=np.c_[aa*.066/.5,(w@d7+.060)/.5]
    return vi,uv,inv.reshape(-1,3)
def triuv(v,n,f,s):
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ax=np.abs(fn).argmax(1);u,inv=np.unique((f*3+ax[:,None]).ravel(),return_inverse=True);vi=u//3;a=u%3;p=v[vi];return vi,np.where((a==0)[:,None],p[:,[2,1]],np.where((a==1)[:,None],p[:,[0,2]],p[:,[0,1]]))/s,inv.reshape(-1,3)
exec(open('even.py').read())
for k,(mt,col,h,tri,(lo,hi)) in P.items():
    lo,hi=np.array(lo,float),np.array(hi,float);hh=.010;n=np.ceil((hi-lo)/hh).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(k,lo.astype(np.float32),hh,*map(int,n),o);q=np.argwhere(o<hh*1.4);a=lo+(q.min(0)-1)*hh;b=lo+(q.max(0)+1)*hh
    n=np.ceil((b-a)/h).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(k,a.astype(np.float32),h,*map(int,n),o);v,f,_,_=marching_cubes(o,0);v=v*h+a;f=f[:,::-1];pair=k in(2,6,7,8);tri=int(tri*.62);t=tri//2 if pair else tri
    EC_=np.array(HO+[.085,-.004,-.012])
    f0_=f
    if k==0 and t<len(f):v=earw(v,1.8,EC_)
    if t<len(f): v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=1-t/len(f),agg=3)
    if k==0 and t<len(f0_):v=earw(v,1/1.8,EC_)
    v=v.astype(float)
    if k in(0,2):v,f=even(k,v,f,.0090 if k==0 else .0180)
    if pair: f=np.r_[f,f[:,::-1]+len(v)];v=np.r_[v,v*[-1,1,1]]
    if np.einsum('ij,ij->',np.cross(v[f[:,0]],v[f[:,1]]),v[f[:,2]])<0:f=f[:,::-1]
    N=grad(k,v);A=ao(v,N,(0,) if k==1 else None);C=skincol(k,v) if 'Skin' in mt else np.tile(rgb(col),(len(v),1))
    if k==1: A=np.clip(1-(1-A)*.5,.6,1);thin=np.clip(1-(-at(0,v)+0)/1,0,1);d=at(0,v);C=C+(rgb('#b99a83')-C)*(.55*ss(.0046,.0008,d)*ss(HY+.100,HY+.085,v[:,1]))[:,None]
    if k==11: w=v-(S0+d7*(UA+FA-.026)+[0,0,.008]);nn=-(w[:,0]+w[:,1])*.7071;r=np.hypot(w@d7,w[:,2]);C=np.where((nn<-.0215)[:,None],np.where((r<.0118)[:,None],rgb('#f4f1e8'),rgb('#c9ccd0')),C)
    if k==9: pass
    C=lin(np.clip(C,0,1))*(A[:,None]**np.array([.80,1.05,1.12]) if 'Skin' in mt else A[:,None]);W=part_w(k,v,f)
    if k==4:vi,uv,nf=shirt_uv(v,N,f)
    elif k==1:vi,uv,nf=triuv(v,N,f,.055)
    else:vi,uv,nf=np.arange(len(v)),v[:,:2]/.055,f
    push(mt,v[vi],N[vi],uv,C[vi],W[vi],nf)
# ---------- 眼睛、嘴、釦子 ----------
def eye(sg):
    s='_l' if sg>0 else '_r';ce=E*[sg,1,1];ring=[(0,'#0e0907'),(14,'#0e0907'),(14.01,'#33211a'),(22,'#573a28'),(29,'#43291b'),(29.01,'#241812'),(32.5,'#241812'),(32.51,'#f7efe4'),(60,'#f1e7da'),(100,'#cfc0b2')];an=[];cl=[]
    for (a,x),(b,y) in zip(ring,ring[1:]):
        for t in np.linspace(0,1,2 if b-a<1 else 5,endpoint=False):an.append(a+(b-a)*t);cl.append(rgb(x)+(rgb(y)-rgb(x))*t)
    an.append(100);cl.append(rgb(ring[-1][1]));m=36;an=np.radians(an);w=np.linspace(0,2*np.pi,m+1);d=np.stack([np.sin(an)[:,None]*np.cos(w),np.sin(an)[:,None]*np.sin(w),np.repeat(np.cos(an)[:,None],m+1,1)],-1).reshape(-1,3);d=Rot.from_euler('yx',[sg*3,2],degrees=True).apply(d);v=ce+d*ER;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);C=np.repeat(np.array(cl),m+1,0)*(1-.45*ss(.10,.60,d[:,1]))[:,None];push('eye',v,n,np.zeros((len(v),2)),lin(C),one('head',len(v)),fixf(v,n,gridf(len(an),m+1)))
    for hx,hy,r in((-.22,.22,.0032),(.20,-.22,.0015)):
        dd=np.array([hx,hy,1]);dd/=np.linalg.norm(dd);a,b=np.meshgrid(np.linspace(0,np.pi,8),np.linspace(0,2*np.pi,13),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)*.12],-1).reshape(-1,3);v=ce+dd*ER+q*r;push('glow',v,q,np.zeros((len(v),2)),np.ones((len(v),3)),one('head',len(v)),fixf(v,q,gridf(8,13)))
    for lo,hi,b in((UPL,UPL+92,'lid'+s),(-125,LOL,'head')):
        al=np.radians(np.linspace(lo,hi,14));be=np.linspace(.02,np.pi-.02,26);A,B=np.meshgrid(al,be,indexing='ij');d=np.stack([np.cos(B),np.sin(B)*np.sin(A),np.sin(B)*np.cos(A)],-1).reshape(-1,3);LR=ER*[1.07,1.075,1.07] if b=='head' else np.array([ER[0]*1.07,ER[2]*1.07,ER[2]*1.07]);v=ce+d*LR;n=d/ER;n/=np.linalg.norm(n,axis=1,keepdims=True);push('AgedSkin',v,n,v[:,:2]/.055,np.tile(lin(rgb('#e4b18f')),(len(v),1)),one(b,len(v)),fixf(v,n,gridf(14,26)))
        be=np.linspace(.14,np.pi-.14,22);al=np.radians(lo if b!='head' else hi);d=np.stack([np.cos(be),np.sin(be)*np.sin(al),np.sin(be)*np.cos(al)],-1);out=np.cos(be)*sg;Pt=ce+d*(ER if b=='head' else np.array([ER[0],ER[2],ER[2]]))*1.09
        if b!='head':Pt[:,1]-=.0026*ss(.35,1,out);tube(Pt,.0010*(.4+.6*np.sin(be)**.6),'#5a3d30',b,'dark')     # 眼尾往下垂
        else:tube(Pt,.0009*(.3+.7*np.sin(be)**.6),'#b57c5e',b,'AgedSkin')
eye(1);eye(-1)
def ray(x,y,part,z0=.32):
    p=np.c_[x,y,np.full(len(np.atleast_1d(x)),z0)].astype(float)
    for _ in range(90):p[:,2]-=np.clip(at(part,p),-.02,.02)*.8
    return p
exec(open('lips.py').read());lips(.0275,HY-.0580,.0034,.0036,.0060,.0024,.0034,'#9f5f4e',.46,'#5e2f26',skinf=lambda v:skincol(0,v),aof=lambda v,n:ao(v,n,(0,1)))
for y in(1.150,1.108):
    p=ray(np.zeros(1),np.full(1,y),4)[0];n=grad(4,p[None])[0];a,b=np.meshgrid(np.linspace(0,np.pi,7),np.linspace(0,2*np.pi,15),indexing='ij');q=np.stack([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)],-1).reshape(-1,3);Rz=Rot.align_vectors([n],[[0,0,1]])[0];v=p+Rz.apply(q*[.0056,.0056,.0024])+n*.0012;vn=Rz.apply(q);w=cloth_w(p[None]);push('trim',v,vn,np.zeros((len(v),2)),np.tile(lin(rgb('#e9e4d6')),(len(v),1)),np.repeat(w,len(v),0),fixf(v,vn,gridf(7,15)))
def morphs(v):
    sg=np.sign(v[:,0]);h=np.c_[np.abs(v[:,0]),v[:,1:]]-HO;g=lambda p,r:np.exp(-(np.linalg.norm((h-p)/np.array(r),axis=1))**2)
    c=np.clip((h[:,0]/.0265)**2,0,1.3)*np.exp(-np.clip((h[:,0]-.024)/.012,0,9)**2-((h[:,1]+.0555)/.014)**2)*(h[:,2]>.04);k=g([.052,-.018,.062],[.022,.018,.035]);e_=g([.036,-.006,.084],[.022,.010,.03])*(h[:,1]<.002)
    mid=g([0,-.0575,.088],[.013,.009,.03]);bi_=g([.018,.028,.083],[.016,.012,.03]);bo=g([.054,.026,.066],[.016,.011,.04])
    return dict(mouthSmile=np.c_[sg*(.0042*c+.0012*k),.0060*c+.0035*k+.0018*e_,-.0016*c+.0028*k],mouthFrown=np.c_[-sg*.001*c,-.0058*c+.0018*mid,0*c],browInnerUp=np.c_[-sg*.0018*bi_,.0068*bi_-.0024*bo,.0007*bi_])
def make_fabric():
    """藍灰底、胸前兩道白條夾深藍的 POLO 衫"""
    S=1024;y=np.linspace(1.26,.76,S);R=np.random.RandomState(1);c=np.tile(rgb('#6d93ae'),(S,1))
    for a,b,q in((1.092,1.066,'#f0ebdf'),(1.066,1.058,'#2f4a66'),(1.046,1.020,'#f0ebdf'),(1.058,1.046,'#2f4a66')): c[(y<=a)&(y>b)]=rgb(q)
    im=np.repeat(c[:,None],256,1)*(1+.018*R.normal(0,1,(S,256,1)));b=io.BytesIO();Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(b,'JPEG',quality=92,subsampling=0);return b.getvalue(),'image/jpeg'
def make_strands():
    """短平頭：黑白參雜的細短髮"""
    from scipy.ndimage import gaussian_filter as gf
    R=np.random.RandomState(4);a=gf(R.normal(0,1,(256,256)),(2.4,.7),mode='wrap');a/=a.std();b=gf(R.normal(0,1,(256,256)),(5,4),mode='wrap');b/=b.std();c=np.clip(.84+.085*a+.02*b,.35,1);return png(Image.fromarray(np.stack([c*255,c*253,c*250],-1).astype(np.uint8))),png(nmap(a,.30))
exec(open('poser.py').read())
exec(open('export.py').read())
