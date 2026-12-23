# 貓玩偶產生器：python3 plush.py → plush_raw.glb（plush 坐著、plushl 趴著）
import sys;_a=sys.argv;src=open('/home/claude/cast/cat/cat.py').read()
src=src.split("exec(open('poses.py').read())")[0]+src.split("exec(open('poses.py').read())")[1].split("if __name__=='__main__'")[0].replace("def paint(","def _p(").replace("def sculpt(","def sculpt(")
src=src.replace("cat.c","plush.c").replace("cat.so","plush.so").replace("L.headloc.argtypes=[fp,ci,fp];L.eyeloc.argtypes=[fp,ci,fp];L.fur.argtypes=[fp,fp,ci,cf,cf,ci,fp]","F2=ctypes.CDLL('./cat.so');F2.fur.argtypes=[fp,fp,ci,cf,cf,ci,fp]").replace("L.fur(","F2.fur(").replace("agg=3)","agg=3)")
__file__="/home/claude/cast/cat/plush.py";HC=dict(plush=(0,.238,.006),plushl=(0,.098,.094))
import numpy as np
def pose(name):return dict(name=name,sp=np.array([[-.13,0,-.31,0],[.14,.33,.20,0]],float),legs=np.zeros((4,4,4)),tail=np.zeros((9,4)),head=np.zeros(3),G=np.array([1. if name=='plushl' else 0.],np.float32),closed=1)
src=src.replace("hm=hloc(v);hw=np.linalg.norm(hm,axis=1)<.075","").replace("S['legs'].reshape(-1,4)[:,:3],S['head'][None]","S['head'][None]")
import os;os.chdir('/home/claude/cast/cat');exec(compile(src,'plush','exec'))
def paint(p,N,S):
    n=len(p);h=p-np.array(HC[S['name']]);sit=S['name']=='plush';OR='#e2a35c';DK='#b9702f';WH='#f8f0e0';wob=.0025*np.sin(p@[120,70,50]);C=np.tile(rgb(OR),(n,1));ax=np.abs(h[:,0]);x,y,z=h.T
    hd=ss(.105,.095,np.hypot(np.hypot(x,y*1.05),z))*(ss(-.075,-.066,y) if sit else ss(-.085,-.05,z))
    # 身上的條紋：印花布，比真貓粗、整齊
    u=p[:,1] if sit else p[:,2];st=ss(.35,.55,np.sin((u+wob)/(.036 if sit else .040)*6.283));bk=ss(.02,-.012,p[:,2]) if sit else ss(.055,.075,p[:,1]);C=mix(C,DK,st*bk*(1-hd)*.9)
    if sit:C=mix(C,WH,ss(1.05,.96,np.hypot(p[:,0]/.050,(p[:,1]-.098)/.066))*ss(.03,.045,p[:,2])*(1-hd))
    tail=(p[:,0]>.06)*(p[:,2]<.0)*(p[:,1]<.045)*(np.hypot(p[:,0],p[:,2])>.095) if sit else (p[:,2]<-.185)*1.;C=mix(C,DK,ss(.3,.5,np.sin((p[:,0]-p[:,2])/.030*6.283))*tail*.9)
    # 手腳前端白布
    if sit:w=np.maximum(ss(.095,.102,p[:,2]),ss(.097,.090,p[:,1])*ss(.062,.070,p[:,2])*ss(.022,.03,np.abs(p[:,0])))
    else:w=np.maximum(ss(.150,.156,p[:,2])*ss(.052,.045,p[:,1])*ss(.03,.04,np.abs(p[:,0])),ss(.098,.106,np.abs(p[:,0])))
    C=mix(C,WH,w*(1-hd))
    for c0 in(0,.018):C=mix(C,DK,ss(.0050,.0036,np.abs(ax-c0+wob*.3))*ss(.030,.034,y)*ss(-.03,-.01,z)*hd*.9)
    C=mix(C,DK,ss(.35,.55,np.sin((y+.012)/.026*6.283))*ss(.058,.066,ax)*ss(.02,.012,y)*ss(-.03,-.02,z)*hd*.85)
    C=mix(C,WH,ss(1.04,.97,np.hypot(ax/.036,(y+.024)/.027))*ss(.03,.04,z)*hd)
    er=ss(.046,.054,y)*ss(.028,.036,ax);C=mix(C,'#eeb6a4',er*ss(-.004,.002,z)*ss(.026,.017,np.abs(ax-.060))*hd)
    nose=ss(.0095,.0080,np.hypot(ax,(y+.0120)*1.45))*ss(.06,.066,z);C=mix(C,'#d9837a',nose*hd);k=(np.exp(-(ax/.0011)**2)*ss(-.018,-.0195,y)*ss(-.030,-.0285,y)+np.exp(-((np.hypot(ax-.0100,y+.0285)-.0100)/.0011)**2)*(y<-.0285)*(ax<.0195))*ss(.05,.058,z);C=mix(C,'#5a3a2c',k*hd)
    T=np.tile([.3,-1,.2],(n,1));T=T-(T*N).sum(1,keepdims=True)*N;T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9);return C,T,np.clip(nose+k,0,1)
def furry(p,T,b):   # 短絨布：很細、很均勻
    a=np.zeros(len(p),np.float32);F2.fur(A32(p),A32(T),len(p),.0008,.0028,4,a);c=a.copy();F2.fur(A32(p+3),A32(T),len(p),.006,.008,3,c);f=lambda q:(q-q.mean())/q.std();return 1+(.045*np.clip(f(a),-2,2)+.035*np.clip(f(c),-2,2))*(1-b)
def mesh_eye(S):
    c=np.array(HC[S['name']]);V=[];Nn=[];C=[];F_=[];o=0
    for s in(1,-1):
        A,B=np.meshgrid(np.linspace(0,1.45,18),np.linspace(0,2*np.pi,33),indexing='ij');d=np.stack([np.sin(A)*np.cos(B),np.sin(A)*np.sin(B),np.cos(A)],-1).reshape(-1,3);q=np.array([[c[0]+s*.0365,c[1]+.0055,c[2]+.12]])
        for _ in range(60):q[:,2]-=np.clip(at(0,q),-.01,.01)*.8
        n=grad(0,q)[0];R_=Rot.align_vectors([n],[[0,0,1]])[0];v=q[0]-n*.0015+R_.apply(d*[.0125,.0125,.0078]);r=np.hypot(d[:,0],d[:,1]);k=np.tile(rgb('#17120f'),(len(d),1));k=mix(k,'#3a2a20',ss(.80,.95,r)*.6);k=mix(k,'#ffffff',ss(.20,.14,np.hypot(d[:,0]+.28,d[:,1]-.38)));nn=R_.apply(d/[1,1,.62]);nn/=np.linalg.norm(nn,axis=1,keepdims=True);i,j=[x.ravel() for x in np.meshgrid(range(17),range(32),indexing='ij')];f=np.c_[i*33+j,(i+1)*33+j,(i+1)*33+j+1,i*33+j,(i+1)*33+j+1,i*33+j+1].reshape(-1,3);V.append(v);Nn.append(nn);C.append(lin(k));F_.append(f+o);o+=len(v)
    return[np.concatenate(x) for x in(V,Nn,C,F_)]
TRI=15000;exp=open('cat_export.py').read().replace("cat_raw.glb","plush_raw.glb").replace("CatEye","PlushEye").replace("CatFur_","Plush_").replace("['sit','sleep','stand','eat','mad']","['plush','plushl']").replace("roughnessFactor=.86","roughnessFactor=.97")
def weights(v,S,only=None):W=np.zeros((len(v),11));W[:,0]=1;return W
a,b=exp.split("    # 動作");b=b[b.index("    GL['animations'].append(A)"):].replace("GL['animations'].append(A);","");a1,a2=a.split("def weights");a=a1+a2[a2.index("def build"):];exec(a.replace("S['closed']:l=","S['closed']:l=").replace("S['rc']=S['sp'][2,:3]","S['rc']=np.zeros(3);S['sp']=np.zeros((6,4))").replace("dict(name='CatLid'","dict(name='PlushLid'")+b)
