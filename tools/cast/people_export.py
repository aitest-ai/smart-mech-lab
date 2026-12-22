# ---------- 輸出：一副骨架、每個零件一個節點、每個姿勢一段動作（動作名＝姿勢名） ----------
CT={np.dtype('f4'):5126,np.dtype('u4'):5125,np.dtype('u2'):5123,np.dtype('u1'):5121};buf=bytearray();G=dict(asset=dict(version='2.0',generator='smart-mech-lab person.py'),scene=0,scenes=[dict(nodes=[0])],nodes=[],meshes=[],skins=[],accessors=[],bufferViews=[],materials=[],buffers=[],animations=[])
def acc(a,ty,t=None,norm=False,mm=False):
    a=np.ascontiguousarray(a)
    while len(buf)%4:buf.append(0)
    G['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes,**({'target':t} if t else {})));buf.extend(a.tobytes());d=dict(bufferView=len(G['bufferViews'])-1,componentType=CT[a.dtype],count=len(a),type=ty)
    if norm:d['normalized']=True
    if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
    G['accessors'].append(d);return len(G['accessors'])-1
MATN=dict(AgedSkin=('Skin',.60),mouth=('Mouth',.5),hair=('Hair',HAIR[1]),hairx=('Hair',HAIR[1]),blouse=('Shirt',.88),sleeves=('Sleeves',.88),pants=('Pants',.90),belt=('Belt',.7),shoes=('Shoes',.55),brow=('Brow',.8),dark=('Lash',.6),eye=('Eye',.07),glow=('Glow',.2),glass=('Glass',.3),mask=('Mask',.85),cap=('Cap',.85),helmet=('Helmet',.22),vest=('Vest',.75),band=('Band',.30),strap=('Strap',.7),box=('Card',.85),bag=('Bag',.7),folder=('Folder',.6));mi={}
def matid(k):
    n,r=MATN[k]
    if n not in mi:mi[n]=len(G['materials']);G['materials'].append(dict(name='P_'+n,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=r),**({'emissiveFactor':[.8,.8,.8]} if n=='Glow' else {}),**({'doubleSided':True} if k in('mask','bag','folder') else {})))
    return mi[n]
use=set(q for _,ps in KINDS.values() for q in ps);node={}
for m,l in prim.items():
    for (v,n,uv,C,W,f),pt in zip(l,PARTN[m]):
        if pt in use:node.setdefault(pt,{}).setdefault(matid(m),[]).append((v,n,C,f,W))
IW=dict(Box='chest',Folder='chest',Bag='hand_l')|globals().get('ITEMW',{})
for kind,(fr,ps) in KINDS.items():
    for it in ps:
        if it in ITEMS and it not in node:
            p=fr[0];R,P=p.bones()
            for m,o,n,C,f in ITEMS[it](p):   # 手上的東西：從姿勢擺好的位置換算回骨架原點
                w=IW[it](o) if callable(IW[it]) else one(IW[it],len(o));M=np.zeros((len(o),3,3));T=np.zeros((len(o),3))
                for i in range(NB):
                    if w[:,i].max()>1e-4:Rm=R[i].as_matrix();M+=w[:,i][:,None,None]*Rm;T+=w[:,i][:,None]*(P[i]-Rm@pos[i])
                Mi=np.linalg.inv(M);v=np.einsum('nij,nj->ni',Mi,o-T);nn=np.einsum('nji,nj->ni',M,n);nn/=np.linalg.norm(nn,axis=1,keepdims=True);node.setdefault(it,{}).setdefault(matid(m),[]).append((v,nn,C,f,w))
for i,n in enumerate(names):
    d=dict(name=n,translation=(pos[i]-(pos[par[i]] if par[i]>=0 else 0)).tolist());ch=[k for k in range(NB) if par[k]==i]
    if ch:d['children']=ch
    G['nodes'].append(d)
ib=np.tile(np.eye(4,dtype='f4'),(NB,1,1));ib[:,3,:3]=-pos;G['skins'].append(dict(joints=list(range(NB)),skeleton=0,inverseBindMatrices=acc(ib.reshape(NB,16),'MAT4')))
tris=0
for pt,ms in node.items():
    ps=[]
    for mm_,l in ms.items():
        off=0;F_=[]
        for q in l:F_.append(q[3]+off);off+=len(q[0])
        v,n,C,W=[np.concatenate([q[i] for q in l]) for i in(0,1,2,4)];f=np.concatenate(F_);tris+=len(f);o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w=w/w.sum(1,keepdims=True);wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1);o=np.where(wq>0,o,0)
        ps.append(dict(attributes=dict(POSITION=acc(v.astype('f4'),'VEC3',34962,mm=True),NORMAL=acc(n.astype('f4'),'VEC3',34962),JOINTS_0=acc(o.astype('u1'),'VEC4',34962),WEIGHTS_0=acc(wq.astype('u1'),'VEC4',34962,True),COLOR_0=acc(np.c_[np.round(np.clip(C,0,1)*255),np.full(len(C),255)].astype('u1'),'VEC4',34962,True)),indices=acc(f.ravel().astype('u4' if len(v)>65535 else 'u2'),'SCALAR',34963),material=mm_))
    G['meshes'].append(dict(name=pt,primitives=ps));G['nodes'].append(dict(name=pt,mesh=len(G['meshes'])-1,skin=0));G['scenes'][0]['nodes'].append(len(G['nodes'])-1)
for an,(fr,_) in KINDS.items():
    tm=acc((np.arange(len(fr))/FPS).astype('f4'),'SCALAR',mm=True);A=dict(name=an,samplers=[],channels=[])
    def ch(nd,path,out,t=tm):A['samplers'].append(dict(input=t,output=out,interpolation='LINEAR'));A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=nd,path=path)))
    ch(1,'translation',acc(np.array([p.T for p in fr],'f4'),'VEC3'));B=[p.full() for p in fr]
    for i,n in enumerate(names):
        if n=='root':continue
        q=np.array([(b[names[par[i]]].inv()*b[n]).as_quat() for b in B])
        for k in range(1,len(q)):
            if q[k]@q[k-1]<0:q[k]*=-1
        if np.abs(q-q[0]).max()<1e-5:ch(i,'rotation',acc(q[:1].astype('f4'),'VEC4'),acc(np.zeros(1,'f4'),'SCALAR',mm=True))
        else:ch(i,'rotation',acc(q.astype('f4'),'VEC4'))
    G['animations'].append(A)
G['buffers']=[dict(byteLength=len(buf))];js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4);fn=f'people/{WHO}_raw.glb'
open(fn,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+buf);subprocess.run(['/tmp/npm/node_modules/.bin/gltf-transform','quantize',fn,f'people/{WHO}.glb'],check=True,capture_output=True)
print(WHO,'三角面',tris,'KB',os.path.getsize(f'people/{WHO}.glb')//1024)
for k,(fr,_) in KINDS.items():
    S=fr[::max(1,len(fr)//24)];g=[low(p,'all')*1000 for p in S];an={s:np.array([p.j('foot'+s) for p in fr]) for s in('_l','_r')}
    print(' ',k,len(fr),'格 最低mm',round(min(g),1),round(max(g),1),'腳滑mm',[round(float(np.ptp(an[s],0).max())*1000,2) for s in an],'手陷入',[round(min(pen(p,s) for p in S)*1000,1) for s in('_l','_r')],'前臂',[round(min(pen(p,s,'fore') for p in S)*1000,1) for s in('_l','_r')],'最大每格角度',round(max(np.degrees((a.R[b].inv()*c.R[b]).magnitude()) for a,c in zip(fr,fr[1:]) for b in('arm_r','fore_r','hand_r')),1))
