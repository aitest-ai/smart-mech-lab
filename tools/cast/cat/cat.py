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
L.egrid.argtypes=[ci,fp,cf,ci,ci,ci,fp];L.eat.argtypes=[ci,fp,ci,fp];L.set_pose.argtypes=[fp,ci];L.headloc.argtypes=[fp,ci,fp];L.eyeloc.argtypes=[fp,ci,fp];L.eyeopen.argtypes=[fp,ci,fp];L.fur.argtypes=[fp,fp,ci,cf,cf,ci,fp]
A32=lambda a:np.ascontiguousarray(a,np.float32)
def at(k,p):o=np.zeros(len(p),np.float32);L.eat(k,A32(p),len(p),o);return o
def grad(k,p,e=.0006):g=np.stack([at(k,p+np.eye(3)[i]*e)-at(k,p-np.eye(3)[i]*e) for i in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def hloc(p):o=np.zeros((len(p),3),np.float32);L.headloc(A32(p),len(p),o);return o.astype(float)
def eloc(h):o=np.zeros((len(h),3),np.float32);L.eyeloc(A32(h),len(h),o);return o.astype(float)
def eop(h):o=np.zeros(len(h),np.float32);L.eyeopen(A32(h),len(h),o);return o.astype(float)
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
    sp,lg,tl,h,hd=info(p,S);n=len(p);wob=.0035*np.sin(p@[140,90,60])+.0025*np.sin(p@[-90,210,130]);tv=np.tile([0.,1.,0.],(n,1));tv=tv-(tv*N).sum(1,keepdims=True)*N+[1e-6,0,0];tv/=np.linalg.norm(tv,axis=1,keepdims=True);jn=np.zeros(n,np.float32);L.fur(A32(p+3),A32(tv),n,.0011,.013,9,jn);jn=np.clip((jn-.5)/.11,-2.5,2.5);wob=wob+jn*.0011;OR='#d9a063';DK='#a9693a';CR='#f1d9b4';WH='#fbf5ea'
    # 身體
    D=S['dors'][sp[4]]*(1-sp[5])[:,None]+S['dors'][sp[4]+1]*sp[5][:,None];q=sp[3]/np.maximum(np.linalg.norm(sp[3],axis=1,keepdims=True),1e-9);D=D-(D*sp[2]).sum(1,keepdims=True)*sp[2];D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9);ang=np.degrees(np.arccos(np.clip((q*D).sum(1),-1,1)))
    side=np.sign((np.cross(sp[2],D)*q).sum(1))
    base=np.tile(rgb(OR),(n,1));base=mix(base,CR,ss(95,135,ang)*.85)
    st=np.sin((sp[1]+wob+.010*np.cos(np.radians(ang)*1.6)+side*.003)/.0245*2*np.pi);st=ss(.10,.62,st)*(.45+.55*ss(-.3,.5,np.sin(sp[1]*61+side*2+ang*.05)))*(1-ss(92,128,ang))*ss(6,20,ang)
    B=mix(base,DK,np.maximum(st*.80,(1-ss(8,17,ang+wob*260))*.62))
    B=mix(B,WH,ss(122,152,ang+jn*9)*ss(.05,.13,sp[1])+ss(.72,1.0,sp[1]/S['splen']+jn*.03)*ss(88,142,ang+jn*9))
    F=-sp[2]
    C=B.copy();T=F.copy();wt=np.exp(-np.maximum(sp[0],-.004)/.0045)
    Cs=[(C,T,wt)]
    for i,l in enumerate(lg):
        tot=S['leglen'][i];b=np.tile(rgb(OR),(n,1));u=l[1];r=np.sin((u+wob*.8)/.0215*2*np.pi+i);out=np.abs(l[3][:,0])*0+1
        b=mix(b,DK,ss(.25,.75,r)*.62*ss(.02,.05,u));b=mix(b,WH,ss(.050+.010*(i%2),.036+.010*(i%2),tot-u+wob*1.4));b=mix(b,CR,.0*out)
        Cs.append((b,l[2],np.exp(-np.maximum(l[0],-.004)/.0045)*ss(-.002,.030,u)))
    u=tl[1];b=np.tile(rgb(OR),(n,1));b=mix(b,DK,ss(.0,.55,np.sin((u+wob*.5)/.030*2*np.pi))*.72);b=mix(b,DK,ss(S['tlen']-.040,S['tlen']-.025,u)*.85);tw=np.exp(-np.maximum(tl[0],-.004)/.0022)*ss(.0,.03,u)*2;Cs.append((b,tl[2],tw))
    # 頭
    ax=np.abs(h[:,0]);x,y,z=h.T;b=np.tile(rgb(OR),(n,1));w2=(wob-jn*.0011)*.35+jn*.0007
    b=mix(b,CR,ss(.002,-.018,y)*.45*ss(-.015,.02,z))
    for c0,w0,y0 in((0,.0016,.0165),(.0062,.0017,.0145),(.0128,.0019,.0155)):b=mix(b,DK,np.exp(-((ax-c0-.12*(y-y0)*(c0>0)+w2)/w0)**2)*ss(y0-.001,y0+.004,y)*ss(.046,.036,z)*ss(-.040,-.020,z)*1.0)
    for y1,k1,z1 in((-.0030,.34,-.004),(-.0155,.10,.002)):b=mix(b,DK,np.exp(-((y-y1-k1*(ax-.034)+w2)/.0017)**2)*ss(.0300,.0335,ax)*ss(.034,.022,z)*ss(z1-.024,z1-.010,z)*.95)
    b=mix(b,DK,ss(.3,.8,np.sin((z+wob)/.016*6.28))*ss(-.008,-.022,z)*ss(-.018,.0,y)*.55)
    mz=ss(.0225,.0155,np.hypot(ax*1.0,(y+.0255)*1.12)+w2*1.6)*ss(.018,.036,z);b=mix(b,WH,mz);b=mix(b,WH,ss(-.021,-.030,y+w2*1.5)*ss(-.014,.012,z)*.95)
    e=eloc(h);op_=eop(h)+.0016*ss(.0,.008,e[:,0]);front=ss(.0,.003,e[:,2])   # 眼皮跟臉同色，淺色只有眼眶外窄窄一圈（閉眼時更淡）
    b=mix(b,'#efcfa0',np.exp(-((op_-.0022)/.0013)**2)*front*(.22 if S['closed'] else .50))
    if S['closed']:ly=e[:,1]-(-.0032+34*e[:,0]**2);b=mix(b,'#b87a42',np.exp(-(np.maximum(ly,-ly*2.2)/.0022)**2)*ss(.0095,.0060,np.abs(e[:,0]))*front*.45);b=mix(b,'#a9693a',np.exp(-((e[:,1]-(.0046-40*e[:,0]**2))/.0007)**2)*ss(.0080,.0045,np.abs(e[:,0]))*front*.35)
    b=mix(b,'#7a4424',np.exp(-((ax-(.0098-.05*(y+.001)))/.0012)**2)*ss(.0030,-.0015,y)*ss(-.0125,-.0070,y)*ss(.022,.030,z)*.5)
    op=eop(h)
    cl_=S['closed'];rim=(np.exp(-((e[:,1]-(-.0032+34*e[:,0]**2))/.00062)**2)*ss(.0088,.0066,np.abs(e[:,0]))) if cl_ else ss(.0014,.0006,op)
    b=mix(b,'#3f2618',rim*ss(.0,.003,e[:,2]));
    ear=ss(.0270,.0330,y)*ss(.008,.014,ax);inner=ear*ss(.0008,.0026,S['earin'](h));b=mix(b,'#ffd9c6',inner);b=mix(b,'#fffaf0',inner*ss(.014,.004,ax-.012-.35*np.maximum(y-.03,0))*.85);b=mix(b,DK,ear*(1-inner)*ss(.050,.068,y)*.45)
    ns_=ss(1.08,.94,np.hypot(ax/np.interp(y,[-.0197,-.0172,-.0117],[.0028,.0050,.0076]),(y+.0147)/.0054))*ss(.0485,.0502,z);b=mix(b,'#cf7d70',ns_)
    MY=-.0256-.0030*np.sin(np.clip(ax/.0120,0,1)*1.9)
    ml=ss(.036,.042,z)*(np.exp(-((y-MY)/.00055)**2)*ss(.0118,.0055,ax)+np.exp(-(ax/.0005)**2)*ss(-.0182,-.0194,y)*ss(-.0264,-.0246,y));b=mix(b,'#6e4238',ml*.85)
    for r0,xs in((-.0205,(.0088,.0115,.0142)),(-.0232,(.0076,.0106,.0136,.0164)),(-.0258,(.0094,.0124,.0150))):   # 鬍鬚根部的小點
        for x0 in xs:b=mix(b,'#8a5a3a',ss(.00085,.0004,np.hypot(ax-x0,y-r0))*ss(.022,.034,z)*.5)
    fr=np.array([0,-.012,.045]);td=h-fr;td/=np.maximum(np.linalg.norm(td,axis=1,keepdims=True),1e-9);td=S['Hr'].apply(td);Cs.append((b,td,np.exp(-np.maximum(hd,-.004)/.0040)*3))
    W=np.stack([c[2] for c in Cs],1)+1e-12;W/=W.sum(1,keepdims=True);C=sum(c[0]*W[:,i:i+1] for i,c in enumerate(Cs));T=sum(c[1]*W[:,i:i+1] for i,c in enumerate(Cs));T-=(T*N).sum(1,keepdims=True)*N;T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9)
    bald=np.clip(ns_+rim*.7+ml+inner*.5,0,1)*W[:,-1];return C,T,bald,inner*W[:,-1]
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
    hm=hloc(v);hw=0   # 頭留多一點三角形
    def simp(f,t):
        u,i=np.unique(f,return_inverse=True);a,b=fs.simplify(v[u].astype(np.float32),i.reshape(-1,3).astype(np.int32),target_reduction=max(0,1-t/len(f)),agg=2,lossless=False);return a.astype(float),b
    c0=S['head'];r=np.linalg.norm(v-c0,axis=1,keepdims=True);K_=2.0;R0=.066;vw=c0+(v-c0)*np.where(r<R0,K_,1+(K_-1)*R0/np.maximum(r,1e-6)) if name[:4]!='plus' else v  # 臉放大再減面：五官分到比較多三角形
    a,b=fs.simplify(vw.astype(np.float32),f,target_reduction=1-TRI/len(f),agg=3);v=a.astype(float);f=b
    if name[:4]!='plus':r=np.linalg.norm(v-c0,axis=1,keepdims=True);v=c0+(v-c0)*np.where(r<R0*K_,1/K_,1-(K_-1)*R0/np.maximum(r,1e-6))
    warp=(lambda q:(lambda r:c0+(q-c0)*np.where(r<R0,K_,1+(K_-1)*R0/np.maximum(r,1e-6)))(np.linalg.norm(q-c0,axis=1,keepdims=True))) if name[:4]!='plus' else (lambda q:q)
    v-=grad(0,v)*np.clip(at(0,v),-.002,.002)[:,None];N=grad(0,v)
    if np.einsum('ij,ij->i',np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),N[f[:,0]]).mean()<0:f=f[:,::-1]
    # 展開貼圖
    at_=xatlas.Atlas();at_.add_mesh(warp(v).astype(np.float32),f.astype(np.uint32),N.astype(np.float32));co=xatlas.ChartOptions();co.max_iterations=2;po=xatlas.PackOptions();po.resolution=SZ;po.padding=4;po.bilinear=True;at_.generate(co,po);vm,fi,uv=at_[0];v=v[vm];N=N[vm];f=fi.astype(np.int64)
    if uv.max()>1.01:uv=uv/uv.max()
    pos_=np.zeros((SZ,SZ,3));msk=np.zeros((SZ,SZ),bool);px=uv*SZ-.5
    for tr in f:
        q=px[tr];x0,y0=np.maximum(np.floor(q.min(0)).astype(int),0);x1,y1=np.minimum(np.ceil(q.max(0)).astype(int),SZ-1);X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9:continue
        a=((q[1,0]-X)*(q[2,1]-Y)-(q[2,0]-X)*(q[1,1]-Y))/d;b=((q[2,0]-X)*(q[0,1]-Y)-(q[0,0]-X)*(q[2,1]-Y))/d;c=1-a-b;m=(a>-.02)&(b>-.02)&(c>-.02);pos_[Y[m],X[m]]=a[m][:,None]*v[tr[0]]+b[m][:,None]*v[tr[1]]+c[m][:,None]*v[tr[2]];msk[Y[m],X[m]]=True
    p=pos_[msk];g=grad(0,p);p=p-g*np.clip(at(0,p),-.0015,.0015)[:,None];C,T,bald,*inn=paint(p,g,S);fu=1+(furry(p,T,bald)-1)*(1-.62*ss(.70,.90,C.min(1)));C=np.clip(C*(fu*(1-(.50-.48*(inn[0] if inn else 0))*(1-ao(p,g))))[:,None],0,1)
    im=np.zeros((SZ,SZ,3));im[msk]=C;_,idx=distance_transform_edt(~msk,return_indices=True);im=im[idx[0],idx[1]]
    return S,v,N,uv,f,Image.fromarray((im*255+.5).astype('u1'))
def mesh_eye(S):
    """眼球（虹膜、直立的瞳孔、反光）和鬍鬚，頂點上色"""
    V=[];Nn=[];C=[];F=[];o=0
    def add(v,n,c,f):
        nonlocal o
        fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);s=np.einsum('ij,ij->i',fn,n[f[:,0]])<0;f=f.copy();f[s]=f[s][:,::-1];V.append(v);Nn.append(n);C.append(lin(np.clip(c,0,1)));F.append(f+o);o+=len(v)
    grid=lambda a,b:(lambda i,j:np.c_[i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j,(i+1)*b+j+1,i*b+j+1].reshape(-1,3))(*[q.ravel() for q in np.meshgrid(range(a-1),range(b-1),indexing='ij')])
    EC=np.array([.0159,.0048,.0280]);R=.0103
    if not S['closed']:
        for s in(1,-1):
            A,B=np.meshgrid(np.r_[np.linspace(0,1.25,46)],np.linspace(0,2*np.pi,61),indexing='ij');d=np.stack([np.sin(A)*np.cos(B),np.sin(A)*np.sin(B),np.cos(A)],-1).reshape(-1,3);r=np.degrees(A).ravel()*1.0;x=d[:,0];y=d[:,1]
            c=np.tile(rgb('#b3ac62'),(len(d),1));c=mix(c,'#94975a',ss(26,50,r));c=mix(c,'#cdb268',np.exp(-((r-22)/9)**2)*.6*(.7+.3*np.sin(B.ravel()*23)));c=mix(c,'#2c2412',ss(54,60,r));pu=np.hypot(x/.27,y/.47);c=mix(c,'#0a0806',ss(1.05,.94,pu));c=mix(c,'#ffffff',ss(.17,.12,np.hypot(x+.16,y-.28)*1.08));c=mix(c,'#ffffff',ss(.075,.045,np.hypot(x-.15,y+.19)*1.05)*.6);c*=(1-.45*ss(.26,.68,y))[:,None]
            dr=Rot.from_euler('y',s*13,degrees=True).apply(d);v=EC*[s,1,1]+dr*R;add(S['Hr'].apply(v)+S['head'],S['Hr'].apply(dr),c,grid(46,61))
    rs=np.random.RandomState(4)
    def wh(a,b,sag,r):
        t=np.linspace(0,1,9);P=a+(b-a)*t[:,None]+np.array([0,-1,0])*(sag*t**2)[:,None];T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);v=[];n=[]
        for q,tt,k in zip(P,T,t):
            u=np.cross(tt,[0,1,.1]);u/=np.linalg.norm(u);w=np.cross(tt,u)
            for j in range(5):g=j/4*2*np.pi;dd=np.cos(g)*u+np.sin(g)*w;v.append(q+dd*r*(1-.85*k));n.append(dd)
        add(S['Hr'].apply(np.array(v))+S['head'],S['Hr'].apply(np.array(n)),np.tile(rgb('#f7f2e8'),(45,1)),grid(9,5))
    for s in(1,-1):
        for i in range(8):
            a=np.array([s*(.0105+.0028*(i%3)),-.0207-.0026*(i//3)-.0003*(i%3),.0480-.0036*(i%3)]);az=np.radians(18+i%3*12+rs.uniform(-4,4));el=np.radians(14-9*(i//3)+rs.uniform(-4,4));l=rs.uniform(.052,.070);add_=np.array([s*np.cos(az)*np.cos(el),np.sin(el),-np.sin(az)*np.cos(el)*.55+.15]);wh(a,a+add_*l,.006,.00030)
        for i in range(2):a=np.array([s*(.0190+.004*i),.0150,.0330]);wh(a,a+np.array([s*(.006+.007*i),.020,.006]),.0,.00022)
    for s in(1,-1):
        for i in range(16):
            u=i/15;a=np.array([s*(.0170+.0165*u),.0265+.0040*np.sin(u*3.1)+rs.uniform(-.001,.001),.0040-.0060*u]);wh(a,a+np.array([s*(.0050+.0055*u+rs.uniform(-.002,.002)),.0135+rs.uniform(-.003,.005),.0030]),-.001,.00032)
    return[np.concatenate(q) for q in(V,Nn,C,F)]
def hairs(S,v,f,n=None):
    n=n or (8000 if S['name'] in('eat','mad') else 15000)
    """一根一根的毛：每根一個細三角形，順著毛流稍微翹起來，輪廓才不會像塑膠"""
    rs=np.random.RandomState(9);A=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1);k=rs.choice(len(f),n,p=A/A.sum());a,b=rs.rand(2,n);m=a+b>1;a[m]=1-a[m];b[m]=1-b[m];t=f[k];p=v[t[:,0]]*(1-a-b)[:,None]+v[t[:,1]]*a[:,None]+v[t[:,2]]*b[:,None]
    N=grad(0,p);p=p-N*np.clip(at(0,p),-.001,.001)[:,None];C,T,bald,inn=paint(p,N,S);h=hloc(p);hd=at(1,p);head=ss(.012,.0,hd);nose=np.linalg.norm(h-[0,-.015,.050],axis=1);low=ss(.012,.03,p[:,1])
    ln=(.0120*(1-head)+.0058*head)*rs.uniform(.65,1.15,n)*np.clip(ss(.0,.045,nose)*.75+.25,0,1)*(.45+.55*low);ok=(bald<.12)&(eop(h)>.0016)&(nose>.012)&(inn<.2)&(p[:,1]>.006)
    p,N,C,T,ln=[q[ok] for q in(p,N,C,T,ln)];m=len(p);J=rs.normal(0,.13,(m,3));lift=rs.uniform(.10,.30,m);d=T+N*lift[:,None]+J;d/=np.linalg.norm(d,axis=1,keepdims=True);w=np.cross(d,N);w/=np.linalg.norm(w,axis=1,keepdims=True);wd=.00033
    V=np.stack([p-w*wd-N*.0003,p+w*wd-N*.0003,p+d*ln[:,None]],1).reshape(-1,3);sh=rs.uniform(.90,1.16,m)[:,None]*(1-.45*(1-ao(p,N)))[:,None];c=np.clip(C*sh,0,1);c=np.stack([c*.96,c*.96,np.clip(c*1.06,0,1)],1).reshape(-1,3);return V,np.repeat(N,3,0),lin(c),np.arange(3*m).reshape(-1,3)
def lidmesh(S):
    """眨眼：取閉眼時那塊臉皮（平常藏起來），毛色和毛流用同一套畫法，邊緣和臉接得起來"""
    S=dict(S,closed=1);L.set_pose(S['G'],len(S['G']));e0=eloc(np.zeros((1,3))+[1e-6,0,0])[0];A=(eloc(np.eye(3)*.01+[1e-6,0,0])-e0)/.01   # e=h@A+e0
    nx,ny=62,54;X,Y=np.meshgrid(np.linspace(-.0098,.0098,nx),np.linspace(-.0086,.0084,ny),indexing='ij');e=np.c_[X.ravel(),Y.ravel(),np.full(nx*ny,.0170)];inv=np.linalg.inv(A);g=np.arange(nx*ny).reshape(nx,ny)
    f=np.c_[g[:-1,:-1].ravel(),g[1:,:-1].ravel(),g[1:,1:].ravel(),g[:-1,:-1].ravel(),g[1:,1:].ravel(),g[:-1,1:].ravel()].reshape(-1,3);out=[]
    keep=eop((e-e0)@inv)<.0034;f=f[keep[f].all(1)]
    for s in(1,-1):
        W=lambda e:S['Hr'].apply(((e-e0)@inv)*[s,1,1])+S['head'];q=e.copy()
        for _ in range(40):q[:,2]-=np.clip(at(4,W(q)),-.002,.002)*.8
        p=W(q);n=grad(4,p);n/=np.linalg.norm(n,axis=1,keepdims=True);C,T,bald,inn=paint(p,n,S);c=np.clip(C*(furry(p,T,bald)*(1-.42*(1-ao(p,n))))[:,None],0,1)
        ed=ss(.0034,.0024,eop((e-e0)@inv));v=p+n*(-.0002+.0006*ed)[:,None];ff=f if s>0 else f[:,::-1];fn=np.cross(v[ff[:,1]]-v[ff[:,0]],v[ff[:,2]]-v[ff[:,0]])
        if np.einsum('ij,ij->i',fn,n[ff[:,0]]).mean()<0:ff=ff[:,::-1]
        u,k=np.unique(ff,return_inverse=True);out.append((v[u],n[u],lin(c[u]),k.reshape(-1,3)+sum(len(o[0]) for o in out)))
    return[np.concatenate(q) for q in zip(*out)]
if __name__=='__main__' and 'plush' not in sys.argv[0]:exec(open('cat_export.py').read())
