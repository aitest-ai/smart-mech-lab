# ---------- 把細長的三角形切勻（皮膚用）：不然脖子、手臂這種直筒會出現直線條 ----------
import ctypes as _ct,subprocess as _sp
_sp.run('gcc -O3 -march=native -shared -fPIC remesh.c -o remesh.so -lm',shell=True,check=True);_RM=_ct.CDLL('./remesh.so');_RM.flips.argtypes=[_ct.c_void_p,_ct.c_void_p,_ct.c_int,_ct.c_double]
def _flip(v,f,flat=.94):
    V=np.ascontiguousarray(v,'f8');F=np.ascontiguousarray(f,'i4').copy();_RM.flips(V.ctypes.data,F.ctypes.data,len(F),flat);return F.astype(np.int64)
def _split(v,f,Lm):
    e=np.sort(np.stack([f,np.roll(f,-1,1)],-1).reshape(-1,2),1);u,inv=np.unique(e,axis=0,return_inverse=True);inv=inv.reshape(-1,3);long=np.linalg.norm(v[u[:,0]]-v[u[:,1]],axis=1)>Lm
    if not long.any():return v,f
    idx=np.full(len(u),-1);idx[long]=len(v)+np.arange(long.sum());v=np.r_[v,(v[u[long,0]]+v[u[long,1]])/2];M=idx[inv];n=(M>=0).sum(1);out=[f[n==0]]
    for r in range(3):
        F=np.roll(f,-r,1);Q=np.roll(M,-r,1);a,b,c=F.T;m,k,l=Q.T
        s=(n==1)&(m>=0);out+=[np.c_[a,m,c][s],np.c_[m,b,c][s]]
        s=(n==2)&(m>=0)&(k>=0);out+=[np.c_[m,b,k][s],np.c_[a,m,k][s],np.c_[a,k,c][s]]
    a,b,c=f.T;m,k,l=M.T;s=n==3;out+=[np.c_[a,m,l][s],np.c_[m,b,k][s],np.c_[l,k,c][s],np.c_[m,k,l][s]];return v,np.concatenate(out)
def even(k,v,f,Lm=.0075,rounds=5):
    """k：零件編號；Lm：最長的邊。平緩的地方順便把點排勻，再貼回真正的表面；眼鼻嘴耳這種細節不動"""
    v=np.asarray(v,float);f=np.asarray(f)
    for r in range(rounds):
        v,f=_split(v,f,Lm*(2.2,1.5,1.,.85,.8)[min(r,4)]);f=_flip(v,f);N=grad(k,v)
        i=f[:,[0,1,2]].ravel();j=f[:,[1,2,0]].ravel();c=np.bincount(i,minlength=len(v)).clip(1);avg=np.stack([np.bincount(i,v[j,q],len(v)) for q in range(3)],1)/c[:,None];w=np.ones(len(v));np.minimum.at(w,i,(N[i]*N[j]).sum(1));w=np.clip((w-.972)/.022,0,1)
        d=avg-v;d-=N*(d*N).sum(1,keepdims=True);v=v+d*.6*w[:,None]
        for _ in range(3):v=v-N*np.clip(at(k,v),-.003,.003)[:,None]*w[:,None]
        f=_flip(v,f)
    return v,f
def earw(v,b,S,R=.034,R2=.080):
    """耳朵放大（b>1）再減面，減完縮回（b<1）：耳朵才分得到夠多三角形。只動耳朵周圍 R2 以內，臉的中線不受影響"""
    v=np.asarray(v,float);q=np.c_[np.abs(v[:,0]),v[:,1:]]-S;r=np.maximum(np.linalg.norm(q,axis=1),1e-9);B=b if b>1 else 1/b;X=[0,R,R2,9];Y=[0,R*B,R2,9];n=np.interp(r,X,Y) if b>1 else np.interp(r,Y,X);q=S+q*(n/r)[:,None];q[:,0]*=np.where(v[:,0]<0,-1,1);return q
