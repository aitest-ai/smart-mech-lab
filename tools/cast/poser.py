# ---------- 擺姿勢：骨頭的世界旋轉 + 真人動作捕捉 + 接觸檢查 ----------
import bvh
V_=np.concatenate([q[0] for l in prim.values() for q in l]);W_=np.concatenate([q[4] for l in prim.values() for q in l]);TAG=np.concatenate([np.full(len(q[0]),i) for i,l in enumerate(prim.values()) for q in l]);MT=list(prim)
I=Rot.identity();e=lambda o,a:Rot.from_euler(o,a,degrees=True);unit=lambda a:np.asarray(a,float)/np.linalg.norm(a);AX=dict(x=[1,0,0],y=[0,1,0],z=[0,0,1])
KEY=CEN+[n+s for s in('_l','_r') for n in('clav','arm','fore','hand','f1','f2','th1','thigh','shin','foot','toe')]
KP={'root':None,'hips':'root','spine':'hips','spine2':'spine','chest':'spine2','neck':'chest','head':'neck'}
for s in('_l','_r'): KP|={'clav'+s:'chest','arm'+s:'clav'+s,'fore'+s:'arm'+s,'hand'+s:'fore'+s,'f1'+s:'hand'+s,'f2'+s:'f1'+s,'th1'+s:'hand'+s,'thigh'+s:'hips','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s}
KIDS={k:[k] for k in KEY}
for k in reversed(KEY):
    if KP[k]: KIDS[KP[k]]=KIDS[KP[k]]+KIDS[k]
half=lambda a,b,k=.5:a*Rot.from_rotvec((a.inv()*b).as_rotvec()*k)
def frame(a,b):  # 兩個方向定一個座標系
    a=unit(a);b=np.asarray(b,float);b=unit(b-a*(a@b));return Rot.from_matrix(np.c_[a,b,np.cross(a,b)])
mapf=lambda a,b,A,B:frame(A,B)*frame(a,b).inv()
def swing_twist(q,ax):
    x=q.as_quat();p=np.array(ax)*(x[:3]@ax);n=np.hypot(np.linalg.norm(p),x[3]);
    if n<1e-8:return q,I,0
    t=Rot.from_quat([*(p/n),x[3]/n]);ang=2*np.arctan2(p@ax,x[3]);ang=(ang+np.pi)%(2*np.pi)-np.pi;return q*t.inv(),t,ang
class Pose:
    def __init__(s): s.R={k:I for k in KEY};s.T=J['hips'].copy();s.lid=0.
    def copy(s): q=Pose();q.R=dict(s.R);q.T=s.T.copy();q.lid=s.lid;return q
    def rot(s,b,ax,deg):
        r=Rot.from_rotvec(np.radians(deg)*unit(AX[ax] if isinstance(ax,str) else ax))
        for k in KIDS[b]: s.R[k]=r*s.R[k]
        return s
    def bend(s,b,ax,deg): return s.rot(b,s.R[b].apply(AX[ax] if isinstance(ax,str) else ax),deg)
    def full(s):
        R=dict(s.R)
        for q,sg in(('_l',1),('_r',-1)):
            d=d7*[sg,1,1];sw,_,_=swing_twist(R['clav'+q].inv()*R['arm'+q],d);R['arm0'+q]=R['clav'+q]*sw;R['sh'+q]=half(R['clav'+q],R['arm0'+q])
            sw,_,a1=swing_twist(R['arm'+q].inv()*R['fore'+q],d);_,_,a2=swing_twist(R['fore'+q].inv()*R['hand'+q],d);fa=R['arm'+q]*sw;R['fa'+q]=fa;R['el'+q]=half(R['arm'+q],fa);s.tw=getattr(s,'tw',{});s.tw[q]=round(np.degrees(a1+a2))
            tot=a1+a2;R['fb'+q]=fa*Rot.from_rotvec(d*tot*.45);R['fore'+q]=fa*Rot.from_rotvec(d*tot*.88)
            R['hp'+q]=half(R['hips'],R['thigh'+q]);R['kn'+q]=half(R['thigh'+q],R['shin'+q]);R['lid'+q]=R['head']*e('x',s.lid*(UPL-LOL-1))
        return R
    def bones(s):
        R=s.full();P=np.zeros((NB,3))
        for i,n in enumerate(names):
            if par[i]<0:continue
            P[i]=s.T if n=='hips' else P[par[i]]+R[names[par[i]]].apply(pos[i]-pos[par[i]])
        return [R[n] for n in names],P
    def verts(s,ix):
        R,P=s.bones();o=np.zeros((len(ix),3));v=V_[ix];w=W_[ix]
        for i in range(NB):
            m=w[:,i]>1e-4
            if m.any(): o[m]+=w[m,i][:,None]*(R[i].apply(v[m]-pos[i])+P[i])
        return o
    def j(s,b): return s.bones()[1][bi[b]]
rs0=np.random.RandomState(0)
def region(bones,tags=None,n=900,cond=None):
    m=W_[:,[bi[b] for b in bones]].sum(1)>.6
    if tags:m&=np.isin(TAG,[MT.index(t) for t in tags if t in MT])
    if cond is not None:m&=cond(V_)
    ix=np.where(m)[0];return ix if len(ix)<=n else rs0.choice(ix,n,False)
RG={'pelvis':region(['hips','hp_l','hp_r'],['pants','blouse'],1500,lambda v:v[:,2]<.02),'butt':region(['hips','hp_l','hp_r'],['pants'],1500),'back':region(['chest','spine2'],['blouse'],1500),'head':region(['head'],['hair','AgedSkin'],2500),'belly':region(['hips','spine'],['blouse'],1200)}
for s in('_l','_r'):RG|={'hand'+s:region(['hand'+s,'f1'+s,'f2'+s,'th1'+s],None,900),'foot'+s:region(['foot'+s,'toe'+s],['shoes','sock','AgedSkinFeet'],1200),'fore'+s:region(['fa'+s,'fb'+s,'fore'+s],None,500),'shin'+s:region(['shin'+s,'kn'+s],['pants'],500),'thigh'+s:region(['thigh'+s,'hp'+s],['pants'],600)}
for s in('_l','_r'):RG|={'armall'+s:region(['arm0'+s,'arm'+s,'el'+s,'fa'+s,'fb'+s,'fore'+s,'hand'+s,'f1'+s,'f2'+s,'th1'+s],None,1600),'legall'+s:region(['thigh'+s,'kn'+s,'shin'+s,'foot'+s,'toe'+s],None,2600)}
RG['upper']=region(['chest','spine2','clav_l','clav_r','sh_l','sh_r','arm0_l','arm0_r','arm_l','arm_r'],['blouse'],2600)
for s in('_l','_r'):RG|={'lowarm'+s:region(['el'+s,'fa'+s,'fb'+s,'fore'+s],None,700)}
RG['all']=rs0.choice(len(V_),9000,False)
low=lambda p,r:p.verts(RG[r])[:,1].min()
def level(p,bone,r,ref,ax=None,lim=60,part=None):
    """轉 bone，讓 r 這個部位剛好碰到高度 ref"""
    if ax is None: d=p.j(part or r)-p.j(bone);ax=[d[2],0,-d[0]] if np.hypot(d[0],d[2])>.03 else [1,0,0]
    f=lambda a:low(p.copy().rot(bone,ax,a),r)-ref
    A=np.arange(-lim,lim+1,3.);F=np.array([f(a) for a in A]);c=[i for i in range(len(A)-1) if F[i]*F[i+1]<=0]
    if not c:a=A[np.abs(F).argmin()]
    else:
        i=min(c,key=lambda i:abs(A[i]));lo,hi=A[i],A[i+1];fl=F[i]
        for _ in range(9):
            m=(lo+hi)/2;fm=f(m)
            if fm*fl<=0:hi=m
            else:lo,fl=m,fm
        a=(lo+hi)/2
    p.rot(bone,ax,a);return round(a,1)
def flat(p,r1='pelvis',r2='back',n=30):
    """躺著：骨盆和上背一樣貼地（整個人轉）"""
    for _ in range(n):
        g=low(p,r2)-low(p,r1);d=p.j('chest')-p.j('hips');d[1]=0;l=np.linalg.norm(d);ax=np.cross(d/l,[0,1,0])
        if abs(g)<.0015:break
        p.rot('hips',ax,-np.degrees(np.arctan2(g,l))*.9)
    return min(low(p,r1),low(p,r2))
def arm_ik(p,s,wrist,pole,palm,fing,curl=(14,18)):
    """手腕放到指定位置；pole＝手肘朝哪邊；palm＝掌心方向；fing＝手指方向"""
    q=1 if s=='_l' else -1;m=np.array([q,1,1]);A=p.j('arm'+s);w=np.asarray(wrist,float);D=w-A;l=min(np.linalg.norm(D),(UA+FA)*.996);D=unit(D);c=(UA**2+l*l-FA**2)/(2*UA*l);h=UA*np.sqrt(max(0,1-c*c));pl=np.asarray(pole,float);pl=unit(pl-D*(D@pl));el=A+D*UA*c+pl*h;a=unit(el-A);w=A+D*l;f=unit(w-el);bend=f-a*(a@f)
    z=np.array([0,0,1.]);p.R['arm'+s]=mapf(d7*m,z,a,bend);p.R['fore'+s]=mapf(d7*m,z,f,bend+a*-(f@bend)*0-a*np.linalg.norm(bend)*0 if abs(f@a)>.98 else -(a-f*(f@a)))
    hand_dir(p,s,palm,fing,curl)
def hand_dir(p,s,palm,fing,curl=(14,18)):
    q=1 if s=='_l' else -1;m=np.array([q,1,1]);p.R['hand'+s]=mapf(d7*m,np.array([-.7071*q,-.7071,0]),fing,palm);fingers(p,s,*curl)
def fingers(p,s,a=14,b=18,th=6):
    q=1 if s=='_l' else -1;R=p.R['hand'+s];p.R['f1'+s]=R*e('z',-q*a);p.R['f2'+s]=p.R['f1'+s]*e('z',-q*b);p.R['th1'+s]=R*e('z',-q*th)
def sdf_body(p,x):
    """把世界座標的點換回站直時的位置，量它離衣服、褲子表面多遠（負＝陷進去）"""
    R,P=p.bones();o=np.full(len(x),9.)
    for b in('hips','spine','spine2','chest','thigh_l','thigh_r','shin_l','shin_r'):
        i=bi[b];q=R[i].inv().apply(x-P[i])+pos[i];w=body_w(q,False)[:,i]
        if b in('spine2','chest'): w=w*(np.abs(q[:,0])<.17)
        d=np.minimum(at(5,q),at(4,q) if b[:2] in('sp','hi','ch') else 9.);o=np.where(w>.35,np.minimum(o,d),o)
    return o
def pen(p,s,r='hand'): return sdf_body(p,p.verts(RG[r+s])).min()
def touch(p,s,bone,ax,want=0.,lim=40):
    """轉手臂直到手剛好碰到身體（不陷進去也不懸空）"""
    A=np.arange(-lim,lim+1,2.);F=np.array([pen(p.copy().rot(bone+s,ax,a),s) for a in A])-want;c=[i for i in range(len(A)-1) if F[i]*F[i+1]<=0]
    a=A[min(c,key=lambda i:abs(A[i]))] if c else A[np.abs(F).argmin()]
    for _ in range(2):
        f=[pen(p.copy().rot(bone+s,ax,a+k),s)-want for k in(-1,-.5,0,.5,1)];a=a+(-1,-.5,0,.5,1)[int(np.abs(f).argmin())]
    p.rot(bone+s,ax,a);return a,round(pen(p,s),4)
# --- 真人動作 ---
_mc={};MAP=[('hips','Hips'),('spine','LowerBack'),('spine2','Spine'),('chest','Spine1'),('neck','Neck1'),('head','Head')]
for s,S in(('_l','Left'),('_r','Right')):MAP+=[('clav'+s,S+'Shoulder'),('arm'+s,S+'Arm'),('fore'+s,S+'ForeArm'),('hand'+s,S+'Hand'),('thigh'+s,S+'UpLeg'),('shin'+s,S+'Leg'),('foot'+s,S+'Foot')]
def mocap(clip,fr,mirror=False,avg=6,wrist=.5,head=None):
    if clip not in _mc:_mc[clip]=(bvh.load(f'mocap/{clip}.bvh'),dict(bvh.load.off))
    (nm,_,R,_,_),off=_mc[clip];p=Pose();g={}
    for b,j in MAP:
        q=Rot.from_matrix(R[max(1,fr-avg):fr+avg+1,nm.index(j)]).mean();g[b]=q
    if mirror:
        F=np.diag([-1,1,1]);sw=lambda b:b[:-2]+('_r' if b.endswith('_l') else '_l') if b[-2:] in('_l','_r') else b;g={b:Rot.from_matrix(F@g[sw(b)].as_matrix()@F) for b in g}
    for s,S,q in(('_l','Left',1),('_r','Right',-1)):
        m=np.array([q,1,1]);g['hand'+s]=half(g['fore'+s],g['hand'+s],wrist);al=lambda a,b:Rot.align_vectors([unit(b)],[unit(a)])[0]
        for b,c,k in(('thigh','shin','Leg'),('shin','foot','Foot')):p.R[b+s]=g[b+s]*al((J[c]-J[b])*m,off[S+k])
        t=off[S+'ToeBase'];f=(J['toe']-J['foot'])*m;p.R['foot'+s]=g['foot'+s]*e('y',np.degrees(np.arctan2(t[0],t[2])-np.arctan2(f[0],f[2])));p.R['toe'+s]=p.R['foot'+s];p.R['clav'+s]=g['clav'+s]
        for b,k in(('arm','ForeArm'),('fore','Hand'),('hand','Hand')):p.R[b+s]=g[b+s]*mapf(d7*m,[0,0,1],off[S+k],[0,0,1])
        fingers(p,s)
    for b in('hips','spine','spine2','chest','neck','head'):p.R[b]=g[b]
    if head:  # 頭朝哪個方向（平面角度，0=+x，90=-z）
        d=p.j('head')-p.j('hips');p.rot('hips','y',head-np.degrees(np.arctan2(-d[2],d[0])))
    return p
def ground(p,y=0.):p.T[1]+=y-low(p,'all');return p

def lowest_part(p):
    v=p.verts(np.arange(len(V_)));i=np.argsort(v[:,1])[:40];return [(MT[TAG[k]],names[W_[k].argmax()],round(v[k,1]*1000)) for k in i[::13]]
if 'NOPOSES' not in globals():exec(open('poses.py').read())
