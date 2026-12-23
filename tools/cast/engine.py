# 角色共用引擎：由各角色檔 exec 載入。需要先定義 at()、J、S0、UA、FA、HS、E、ER、prim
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
    W=np.zeros((len(v),NB));y=v[:,1];l=ss(-.035,.035,v[:,0]);Y=lambda n:J[n][1];mid=lambda a,b:-(Y(a)+Y(b))/2
    tor=ramp(-y,[(-Y('head')-.017,'head'),(mid('neck','head'),'neck'),(mid('chest','neck'),'chest'),(mid('spine2','chest'),'spine2'),(mid('spine','spine2'),'spine'),(mid('hips','spine'),'hips')])
    h,k,a=Y('thigh'),Y('shin'),Y('foot');leg=ramp(-y,[(-h-.060,'hips'),(-h,'hp'),(-h+.065,'thigh'),(-k-.055,'thigh'),(-k,'kn'),(-k+.055,'shin')]+([(-a-.053,'shin'),(-a+.012,'foot')] if feet else []));u=ss(h+.045,h+.085,y);put(W,tor,'',u)
    for s,q in(('_l',l),('_r',1-l)):put(W,leg,s,(1-u)*q)
    return W
def cloth_w(v,r1=.106,r0=.070):
    W=body_w(v,False);p=np.abs(v)*[1,1,0]+v*[0,0,1]-S0;t=p@d7;r=np.linalg.norm(p-t[:,None]*d7,axis=1);k=ss(r1,r0,r)*ss(-.055,.02,t);A=np.zeros_like(W);arm_w(v,A,np.ones(len(v)));n=A.sum(1);A/=np.maximum(n[:,None],1e-9);k=k*(n>.5);W=W*(1-k[:,None])+A*k[:,None]
    c=ss(.045,.115,np.abs(v[:,0]))*ss(S0[1]-.068,S0[1]+.002,v[:,1])*(1-k)*.8;C=np.zeros_like(W);C[:,bi['clav_l']]=v[:,0]>0;C[:,bi['clav_r']]=v[:,0]<=0;return W*(1-c[:,None])+C*c[:,None]
def smooth(W,f,n):
    i=np.r_[f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]];j=np.r_[f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]];A=coo_matrix((np.ones(len(i)),(i,j)),shape=(len(W),)*2).tocsr();A.data[:]=1;dg=np.asarray(A.sum(1)).ravel();dg[dg==0]=1
    for _ in range(n): W=.4*W+.6*(A@W)/dg[:,None]
    return W/W.sum(1,keepdims=True)
one=lambda b,n:np.eye(NB)[np.full(n,bi[b])]
def noise(v,f): return (np.sin(v@np.array([f,f*.7,f*1.3])+2*np.sin(v@np.array([f*.6,f*1.1,-f*.5])))+np.sin(v@np.array([-f*1.4,f*.9,f*.8])))/2
def push(m,v,n,uv,col,W,f): prim.setdefault(m,[]).append((v,n,uv,col,W,f))
def fixf(v,n,f): fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);s=np.einsum('ij,ij->i',fn,n[f[:,0]])<0;f=f.copy();f[s]=f[s][:,::-1];return f
def gridf(a,b): i,j=np.meshgrid(range(a-1),range(b-1),indexing='ij');i=i.ravel();j=j.ravel();return np.c_[i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j,(i+1)*b+j+1,i*b+j+1].reshape(-1,3)
def tube(Pt,r,col,b,mt,m=8):
    Pt=np.array(Pt,float);r=np.broadcast_to(r,len(Pt)).astype(float);T=np.gradient(Pt,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);v=[];n=[]
    for p,t,q in zip(Pt,T,r):
        a=np.cross(t,[0,0,1.]);a/=np.linalg.norm(a)+1e-9;e=np.cross(t,a)
        for k in range(m+1):w=k/m*2*np.pi;d=np.cos(w)*a+np.sin(w)*e;v.append(p+d*q);n.append(d)
    v=np.array(v);n=np.array(n);push(mt,v,n,np.zeros((len(v),2)),np.tile(lin(rgb(col)),(len(v),1)),one(b,len(v)),fixf(v,n,gridf(len(Pt),m+1)))
