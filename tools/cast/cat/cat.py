# 真貓產生器：python3 cat.py → cat_raw.glb。每個姿勢各雕一次（sit 坐、sleep 睡、stand 站、eat 低頭吃、mad 生氣），共用同一張臉
import numpy as np, ctypes, json, struct, sys, os, subprocess, io
from skimage.measure import marching_cubes
from scipy.spatial.transform import Rotation as Rot
from scipy.ndimage import distance_transform_edt
import fast_simplification as fs, xatlas
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
subprocess.run('gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC cat.c -o cat.so -lm',shell=True,check=True)
L=ctypes.CDLL('./cat.so');fp=np.ctypeslib.ndpointer(np.float32,flags='C');ci=ctypes.c_int;cf=ctypes.c_float
L.egrid.argtypes=[ci,fp,cf,ci,ci,ci,fp];L.eat.argtypes=[ci,fp,ci,fp];L.set_pose.argtypes=[fp,ci];L.headloc.argtypes=[fp,ci,fp];L.eyeloc.argtypes=[fp,ci,fp];L.fur.argtypes=[fp,fp,ci,cf,cf,ci,fp]
A32=lambda a:np.ascontiguousarray(a,np.float32)
def at(k,p):o=np.zeros(len(p),np.float32);L.eat(k,A32(p),len(p),o);return o
def grad(k,p,e=.0006):g=np.stack([at(k,p+np.eye(3)[i]*e)-at(k,p-np.eye(3)[i]*e) for i in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def hloc(p):o=np.zeros((len(p),3),np.float32);L.headloc(A32(p),len(p),o);return o.astype(float)
def eloc(h):o=np.zeros((len(h),3),np.float32);L.eyeloc(A32(h),len(h),o);return o.astype(float)
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)]);lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def mix(C,c,w):return C+((rgb(c) if isinstance(c,str) else c)-C)*np.clip(w,0,1)[:,None]
exec(open('poses.py').read())
SZ=int(os.environ.get('SZ',1024));TRI=int(os.environ.get('TRI',26000))
def seg(p,A,B):
    d=B-A;t=np.clip((p-A)@d/max(d@d,1e-9),0,1);q=p-A-t[:,None]*d;return np.linalg.norm(q,axis=1),t,q
def chain(p,P,R):
    """最近的骨段：回傳（到表面的距離, 沿線長度, 方向, 離軸向量, 骨段編號, t）"""
    n=len(p);best=np.full(n,9.);U=np.zeros(n);T=np.zeros((n,3));Q=np.zeros((n,3));I=np.zeros(n,int);TT=np.zeros(n);s=0
    for i in range(len(P)-1):
        d,t,q=seg(p,P[i],P[i+1]);l=np.linalg.norm(P[i+1]-P[i]);e=d-(R[i]+(R[i+1]-R[i])*t);m=e<best;best[m]=e[m];U[m]=s+t[m]*l;T[m]=(P[i+1]-P[i])/l;Q[m]=q[m];I[m]=i;TT[m]=t[m];s+=l
    return best,U,T,Q,I,TT
def info(p,S):
    """每個點屬於哪裡：脊椎、四隻腳、尾巴、頭"""
    sp=chain(p,S['sp'][:,:3],S['sp'][:,3]);lg=[chain(p,l[:,:3],l[:,3]) for l in S['legs']];tl=chain(p,S['tail'][:,:3],S['tail'][:,3]);h=hloc(p);hd=at(1,p)
    return sp,lg,tl,h,hd
def paint(p,N,S):
    """毛色（橘虎斑加白）和毛流方向"""
    sp,lg,tl,h,hd=info(p,S);n=len(p);wob=.0035*np.sin(p@[140,90,60])+.0025*np.sin(p@[-90,210,130]);OR='#d9a063';DK='#a9693a';CR='#f1d9b4';WH='#fbf5ea'
    # 身體
    D=S['dors'][sp[4]]*(1-sp[5])[:,None]+S['dors'][sp[4]+1]*sp[5][:,None];q=sp[3]/np.maximum(np.linalg.norm(sp[3],axis=1,keepdims=True),1e-9);D=D-(D*sp[2]).sum(1,keepdims=True)*sp[2];D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9);ang=np.degrees(np.arccos(np.clip((q*D).sum(1),-1,1)))
    side=np.sign((np.cross(sp[2],D)*q).sum(1))
    base=np.tile(rgb(OR),(n,1));base=mix(base,CR,ss(95,135,ang)*.85)
    st=np.sin((sp[1]+wob+.010*np.cos(np.radians(ang)*1.6)+side*.003)/.0245*2*np.pi);st=ss(.10,.62,st)*(.45+.55*ss(-.3,.5,np.sin(sp[1]*61+side*2+ang*.05)))*(1-ss(92,128,ang))*ss(6,20,ang)
    B=mix(base,DK,np.maximum(st*.80,(1-ss(8,17,ang+wob*260))*.62))
    B=mix(B,WH,ss(128,148,ang+wob*1500)*ss(.05,.13,sp[1])+ss(.80,1.0,sp[1]/S['splen'])*ss(96,134,ang+wob*2200))
    F=-sp[2]
    C=B.copy();T=F.copy();wt=np.exp(-np.maximum(sp[0],-.004)/.0045)
    Cs=[(C,T,wt)]
    for i,l in enumerate(lg):
        tot=S['leglen'][i];b=np.tile(rgb(OR),(n,1));u=l[1];r=np.sin((u+wob*.8)/.0215*2*np.pi+i);out=np.abs(l[3][:,0])*0+1
        b=mix(b,DK,ss(.25,.75,r)*.62*ss(.02,.05,u));b=mix(b,WH,ss(.050+.010*(i%2),.036+.010*(i%2),tot-u+wob*1.4));b=mix(b,CR,.0*out)
        Cs.append((b,l[2],np.exp(-np.maximum(l[0],-.004)/.0045)*ss(-.002,.030,u)))
    u=tl[1];b=np.tile(rgb(OR),(n,1));b=mix(b,DK,ss(.0,.55,np.sin((u+wob*.5)/.030*2*np.pi))*.72);b=mix(b,DK,ss(S['tlen']-.040,S['tlen']-.025,u)*.85);tw=np.exp(-np.maximum(tl[0],-.004)/.0022)*ss(.0,.03,u)*2;Cs.append((b,tl[2],tw))
    # 頭
    ax=np.abs(h[:,0]);x,y,z=h.T;b=np.tile(rgb(OR),(n,1));w2=wob*.35
    b=mix(b,CR,ss(.004,-.014,y)*.55*ss(-.01,.02,z))
    for c0,w0,y0 in((0,.0019,.014),(.0072,.0019,.0165),(.0150,.0020,.0175)):b=mix(b,DK,np.exp(-((ax-c0-.10*(y-y0)*(c0>0)+w2)/w0)**2)*ss(y0-.001,y0+.004,y)*ss(.046,.038,z)*ss(-.040,-.020,z)*.85)
    b=mix(b,DK,np.exp(-((y-.0065-.18*(ax-.020)+w2)/.0017)**2)*ss(.0300,.0340,ax)*ss(.05,-.0,z)*ss(-.022,-.008,z)*.8);b=mix(b,DK,np.exp(-((y+.0070+.05*(ax-.02)+w2)/.0017)**2)*ss(.0290,.0350,ax)*ss(.030,.020,z)*ss(-.020,-.008,z)*.7)
    b=mix(b,DK,ss(.3,.8,np.sin((z+wob)/.016*6.28))*ss(-.006,-.020,z)*ss(-.018,.0,y)*.55)
    mz=ss(.0225,.0165,np.hypot(ax*.98,(y+.0170)*1.05)+w2)*ss(.018,.030,z);b=mix(b,WH,mz);b=mix(b,WH,ss(.0052,.0024,ax+w2+.10*np.maximum(y,0))*ss(.018,.004,y)*ss(.03,.036,z));b=mix(b,WH,ss(-.016,-.026,y+w2)*ss(-.012,.012,z)*.95)
    e=eloc(h);er=np.hypot(e[:,0]/1.18,e[:,1]);b=mix(b,'#f6e6cb',ss(.0165,.0125,er)*ss(.0,.004,e[:,2])*.75)
    up=.0073-45*e[:,0]**2;lo=-.0068+44*e[:,0]**2;op=np.maximum(e[:,1]-up,lo-e[:,1])
    cl_=S['closed'];rim=(np.exp(-((e[:,1]-(-.0038+30*e[:,0]**2))/.0008)**2)*ss(.0120,.0095,np.abs(e[:,0]))) if cl_ else ss(.0021,.0009,op)
    b=mix(b,'#4a2c1c',rim*ss(.0,.003,e[:,2]));
    ear=ss(.0300,.0360,y)*ss(.008,.014,ax);eN=hdir(N,S);inner=ear*ss(.0008,.0026,S['earin'](h));b=mix(b,'#efc3ae',inner*.95);b=mix(b,'#fbf3e6',inner*ss(.012,.004,ax-.012-.35*np.maximum(y-.03,0))*.6);b=mix(b,DK,ear*(1-inner)*ss(.055,.075,y)*.45)
    ns_=ss(.0068,.0052,np.hypot(ax*1.02,(y+.0066)*1.5))*ss(.0535,.0548,z);b=mix(b,'#d58478',ns_)
    ml=ss(.040,.044,z)*(np.exp(-((y-(-.0182-.0040*np.sin(np.clip(ax/.0135,0,1)*3)+.0010))/.0007)**2)*ss(.0125,.0085,ax)+np.exp(-(ax/.0006)**2)*ss(-.0088,-.0100,y)*ss(-.0205,-.018,y));b=mix(b,'#8a5648',ml*.8)
    fr=np.array([0,-.004,.050]);td=h-fr;td/=np.maximum(np.linalg.norm(td,axis=1,keepdims=True),1e-9);td=S['Hr'].apply(td);Cs.append((b,td,np.exp(-np.maximum(hd,-.004)/.0040)*3))
    W=np.stack([c[2] for c in Cs],1)+1e-12;W/=W.sum(1,keepdims=True);C=sum(c[0]*W[:,i:i+1] for i,c in enumerate(Cs));T=sum(c[1]*W[:,i:i+1] for i,c in enumerate(Cs));T-=(T*N).sum(1,keepdims=True)*N;T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9)
    bald=np.clip(ns_+rim*.7+ml*.6+inner*.5,0,1)*W[:,-1];return C,T,bald
hdir=lambda N,S:S['Hr'].inv().apply(N)
def furry(p,T,bald):
    a=np.zeros(len(p),np.float32);b=a.copy();L.fur(A32(p),A32(T),len(p),.00062,.0085,9,a);L.fur(A32(p+7),A32(T),len(p),.0021,.018,9,b)
    a=(a-a.mean())/a.std();b=(b-b.mean())/b.std();return 1+(.115*np.clip(a,-2.2,2.2)+.075*np.clip(b,-2.2,2.2))*(1-bald)
def ao(p,N):
    o=np.ones(len(p))
    for d,k in((.006,.45),(.016,.45),(.035,.35)):o-=k*.55*np.clip((d-at(0,p+N*d))/d,0,1)
    o*=.72+.28*ss(.0,.05,p[:,1]+N[:,1]*.03+.02);return np.clip(o,.35,1)
def sculpt(name):
    S=pose(name);L.set_pose(S['G'],len(S['G']));P=np.r_[S['sp'][:,:3],S['tail'][:,:3],S['legs'].reshape(-1,4)[:,:3],S['head'][None]];lo=P.min(0)-.095;hi=P.max(0)+.095;h=.00125;n=np.ceil((hi-lo)/h).astype(int)+1;o=np.zeros(n,np.float32);L.egrid(0,A32(lo),h,*map(int,n),o)
    v,f,_,_=marching_cubes(o,0);v=v*h+lo;f=f[:,::-1].astype(np.int32)
    hm=hloc(v);hw=np.linalg.norm(hm,axis=1)<.075   # 頭留多一點三角形
    def simp(f,t):
        u,i=np.unique(f,return_inverse=True);a,b=fs.simplify(v[u].astype(np.float32),i.reshape(-1,3).astype(np.int32),target_reduction=max(0,1-t/len(f)),agg=2,lossless=False);return a.astype(float),b
    a,b=fs.simplify(v.astype(np.float32),f,target_reduction=1-TRI/len(f),agg=3);v=a.astype(float);f=b
    v-=grad(0,v)*np.clip(at(0,v),-.002,.002)[:,None];N=grad(0,v)
    if np.einsum('ij,ij->i',np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),N[f[:,0]]).mean()<0:f=f[:,::-1]
    # 展開貼圖
    at_=xatlas.Atlas();at_.add_mesh(v.astype(np.float32),f.astype(np.uint32),N.astype(np.float32));co=xatlas.ChartOptions();co.max_iterations=2;po=xatlas.PackOptions();po.resolution=SZ;po.padding=4;po.bilinear=True;at_.generate(co,po);vm,fi,uv=at_[0];v=v[vm];N=N[vm];f=fi.astype(np.int64)
    if uv.max()>1.01:uv=uv/uv.max()
    pos_=np.zeros((SZ,SZ,3));msk=np.zeros((SZ,SZ),bool);px=uv*SZ-.5
    for tr in f:
        q=px[tr];x0,y0=np.maximum(np.floor(q.min(0)).astype(int),0);x1,y1=np.minimum(np.ceil(q.max(0)).astype(int),SZ-1);X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9:continue
        a=((q[1,0]-X)*(q[2,1]-Y)-(q[2,0]-X)*(q[1,1]-Y))/d;b=((q[2,0]-X)*(q[0,1]-Y)-(q[0,0]-X)*(q[2,1]-Y))/d;c=1-a-b;m=(a>-.02)&(b>-.02)&(c>-.02);pos_[Y[m],X[m]]=a[m][:,None]*v[tr[0]]+b[m][:,None]*v[tr[1]]+c[m][:,None]*v[tr[2]];msk[Y[m],X[m]]=True
    p=pos_[msk];g=grad(0,p);p=p-g*np.clip(at(0,p),-.0015,.0015)[:,None];C,T,bald=paint(p,g,S);fu=1+(furry(p,T,bald)-1)*(1-.62*ss(.70,.90,C.min(1)));C=np.clip(C*(fu*(1-.50*(1-ao(p,g))))[:,None],0,1)
    im=np.zeros((SZ,SZ,3));im[msk]=C;_,idx=distance_transform_edt(~msk,return_indices=True);im=im[idx[0],idx[1]]
    return S,v,N,uv,f,Image.fromarray((im*255+.5).astype('u1'))
def mesh_eye(S):
    """眼球（虹膜、直立的瞳孔、反光）和鬍鬚，頂點上色"""
    V=[];Nn=[];C=[];F=[];o=0
    def add(v,n,c,f):
        nonlocal o
        fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);s=np.einsum('ij,ij->i',fn,n[f[:,0]])<0;f=f.copy();f[s]=f[s][:,::-1];V.append(v);Nn.append(n);C.append(lin(np.clip(c,0,1)));F.append(f+o);o+=len(v)
    grid=lambda a,b:(lambda i,j:np.c_[i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j,(i+1)*b+j+1,i*b+j+1].reshape(-1,3))(*[q.ravel() for q in np.meshgrid(range(a-1),range(b-1),indexing='ij')])
    EC=np.array([.0197,.0040,.0292]);R=.0118
    if not S['closed']:
        for s in(1,-1):
            A,B=np.meshgrid(np.r_[np.linspace(0,1.25,46)],np.linspace(0,2*np.pi,61),indexing='ij');d=np.stack([np.sin(A)*np.cos(B),np.sin(A)*np.sin(B),np.cos(A)],-1).reshape(-1,3);r=np.degrees(A).ravel();x=d[:,0];y=d[:,1]
            c=np.tile(rgb('#b7a63e'),(len(d),1));c=mix(c,'#8d8b35',ss(20,44,r));c=mix(c,'#e2c45a',np.exp(-((r-24)/9)**2)*.55*(.7+.3*np.sin(B.ravel()*23)));c=mix(c,'#3a3016',ss(47,54,r));pu=np.hypot(x/.27,y/.56);c=mix(c,'#0a0806',ss(1.05,.94,pu));c=mix(c,'#ffffff',ss(.17,.12,np.hypot(x+.20*1,y-.30)));c=mix(c,'#ffffff',ss(.075,.045,np.hypot(x-.17,y+.20))*.6);c*=(1-.45*ss(.30,.75,y))[:,None]
            dr=Rot.from_euler('y',s*7,degrees=True).apply(d);v=EC*[s,1,1]+dr*R;add(S['Hr'].apply(v)+S['head'],S['Hr'].apply(dr),c,grid(46,61))
    rs=np.random.RandomState(4)
    def wh(a,b,sag,r):
        t=np.linspace(0,1,9);P=a+(b-a)*t[:,None]+np.array([0,-1,0])*(sag*t**2)[:,None];T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);v=[];n=[]
        for q,tt,k in zip(P,T,t):
            u=np.cross(tt,[0,1,.1]);u/=np.linalg.norm(u);w=np.cross(tt,u)
            for j in range(5):g=j/4*2*np.pi;dd=np.cos(g)*u+np.sin(g)*w;v.append(q+dd*r*(1-.85*k));n.append(dd)
        add(S['Hr'].apply(np.array(v))+S['head'],S['Hr'].apply(np.array(n)),np.tile(rgb('#f7f2e8'),(45,1)),grid(9,5))
    for s in(1,-1):
        for i in range(8):
            a=np.array([s*(.0125+.0022*(i%3)),-.0118-.0022*(i//3)-.0006*(i%3),.0475-.0014*(i%3)]);az=np.radians(18+i%3*12+rs.uniform(-4,4));el=np.radians(14-9*(i//3)+rs.uniform(-4,4));l=rs.uniform(.040,.052);add_=np.array([s*np.cos(az)*np.cos(el),np.sin(el),-np.sin(az)*np.cos(el)*.55+.15]);wh(a,a+add_*l,.006,.00030)
        for i in range(2):a=np.array([s*(.0165+.004*i),.0175,.0350]);wh(a,a+np.array([s*(.006+.007*i),.020,.006]),.0,.00022)
    return[np.concatenate(q) for q in(V,Nn,C,F)]
def lidmesh(S):
    """眨眼：蓋在眼睛上的一層眼皮（平常藏起來）"""
    EC=np.array([.0197,.0040,.0292]);out=[];
    for s in(1,-1):
        A,B=np.meshgrid(np.linspace(0,1.12,14),np.linspace(0,2*np.pi,33),indexing='ij');d=np.stack([np.sin(A)*np.cos(B),np.sin(A)*np.sin(B),np.cos(A)],-1).reshape(-1,3);dr=Rot.from_euler('y',s*19,degrees=True).apply(d);v=EC*[s,1,1]+dr*.01285
        c=np.tile(rgb('#e9bd86'),(len(d),1));c=mix(c,'#4a2c1c',np.exp(-((d[:,1]+.30-.33*d[:,0]**2)/.055)**2)*ss(.92,.8,np.abs(d[:,0])));i,j=[q.ravel() for q in np.meshgrid(range(13),range(32),indexing='ij')];f=np.c_[i*33+j,(i+1)*33+j,(i+1)*33+j+1,i*33+j,(i+1)*33+j+1,i*33+j+1].reshape(-1,3)
        out.append((S['Hr'].apply(v)+S['head'],S['Hr'].apply(dr),lin(c),f+len(out)*len(v)))
    return[np.concatenate(q) for q in zip(*out)]
if __name__=='__main__' and 'plush' not in sys.argv[0]:exec(open('cat_export.py').read())
