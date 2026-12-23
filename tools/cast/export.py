# ---------- 動作 ＋ 輸出 GLB ----------
FPS=20
def breathe(p,T=4.,amt=1.):
    fr=[]
    for i in range(int(T*FPS)+1):
        w=2*np.pi*i/(T*FPS);q=p.copy();h={s:q.R['hand'+s] for s in('_l','_r')}
        ax=q.R['chest'].apply([1,0,0]);q.rot('chest',ax,-.9*amt*np.sin(w)).rot('neck',ax,.7*amt*np.sin(w));fr.append(q)
    return fr
def add_clips(): return {k:breathe(p,amt=1 if k in('Idle','Sit') else .5) for k,p in POSES.items()}
anim=add_clips()|CLIPS
def png(im):b=io.BytesIO();im.save(b,'PNG');return b.getvalue()
def nmap(h,k):gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.stack([-gx,gy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return Image.fromarray(((n*.5+.5)*255).astype(np.uint8))
X_,Y_=np.meshgrid(np.arange(128),np.arange(128));weave=np.abs(np.sin(X_*np.pi/8))*((X_//8+Y_//8)%2)+np.abs(np.sin(Y_*np.pi/8))*((X_//8+Y_//8+1)%2)
def fabric():
    if os.path.exists('tex_blouse.jpg'):return open('tex_blouse.jpg','rb').read(),'image/jpeg'
    import cairocffi as cairo;S=1024;s=cairo.ImageSurface(cairo.FORMAT_RGB24,S,S);c=cairo.Context(s);R=np.random.RandomState(3);h=lambda x:rgb(x);c.set_source_rgb(*h('#7a3350'));c.paint()
    def wrap(fn,x,y):
        for ox in(-S,0,S):
            for oy in(-S,0,S):
                if -140<x+ox<S+140 and -140<y+oy<S+140:c.save();c.translate(x+ox,y+oy);fn();c.restore()
    def petal(r,w,col):c.save();c.scale(w,r);c.move_to(0,0);c.curve_to(-1.2,-.35,-.75,-1.05,0,-1);c.curve_to(.75,-1.05,1.2,-.35,0,0);c.restore();c.set_source_rgb(*h(col));c.fill()
    def leaf(a,r):
        c.save();c.rotate(a);c.translate(0,-r*.75);petal(r,r*.34,'#5f8468');c.set_source_rgb(*h('#7fa384'));c.set_line_width(2.5);c.move_to(0,-4);c.line_to(0,-r*.8);c.stroke();c.restore()
    def flower(r,a,A,B,n=5):
        def f():
            for q in(a+.6,a+2.5,a+4.4):leaf(q,r*.95)
            for i in range(n):c.save();c.rotate(a+i*2*np.pi/n);petal(r,r*.62,A);petal(r*.62,r*.26,B);c.restore()
            c.arc(0,0,r*.20,0,6.3);c.set_source_rgb(*h('#e2a43c'));c.fill();c.arc(-r*.04,-r*.04,r*.10,0,6.3);c.set_source_rgb(*h('#f3c765'));c.fill()
        return f
    pts=[]
    for r,cnt,cols in((74,9,('#f4dfd6','#e9b9b4')),(48,16,('#e79aa4','#c96b80')),(24,40,('#f0d9c4','#dcae9c'))):
        k=0
        for _ in range(6000):
            x,y=R.uniform(0,S,2)
            if all(np.hypot(min(abs(x-a),S-abs(x-a)),min(abs(y-b),S-abs(y-b)))>(r+q)*1.12 for a,b,q in pts):pts.append((x,y,r));wrap(flower(r,R.uniform(0,6.3),*cols),x,y);k+=1
            if k>=cnt:break
    a=np.frombuffer(s.get_data(),np.uint8).reshape(S,S,4)[:,:,2::-1];b=io.BytesIO();Image.fromarray(a).save(b,'JPEG',quality=88);return b.getvalue(),'image/jpeg'
def strands():
    from scipy.ndimage import gaussian_filter1d as gf
    R=np.random.RandomState(8);a=np.zeros((256,512))
    for sg,am in((1.2,.5),(3,.6),(9,.8)):
        b=gf(R.normal(0,1,(9,512)),sg,axis=1,mode='wrap');b/=b.std();t=np.linspace(0,8,256);i=np.minimum(t.astype(int),7);f=(t-i)[:,None];b[8]=b[0];a+=am*(b[i]*(1-f)+b[i+1]*f)
    a/=a.std();c=np.clip(.88+.042*a,.55,1);col=np.stack([c*255,c*254,c*252],-1).astype(np.uint8);return png(Image.fromarray(col)),png(nmap(a,.10))
sc,sn=globals().get('make_strands',strands)()
fb,fm=globals().get('make_fabric',fabric)();open('out/fabric.jpg','wb').write(fb);imgs={'weave':(png(nmap(weave,.5)),'image/png'),'blouse':(fb,fm),'hairc':(sc,'image/png'),'hairn':(sn,'image/png')}
buf=bytearray();G=dict(asset=dict(version='2.0',generator='smart-mech-lab elder.py'),extensionsUsed=['KHR_texture_transform'],scene=0,scenes=[dict(nodes=[NB])],nodes=[],meshes=[],skins=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[dict(wrapS=10497,wrapT=10497,magFilter=9729,minFilter=9987)],animations=[])
def bv(b,t=None):
    while len(buf)%4:buf.append(0)
    G['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b),**({'target':t} if t else {})));buf.extend(b);return len(G['bufferViews'])-1
CT={np.dtype('f4'):5126,np.dtype('u4'):5125,np.dtype('u2'):5123,np.dtype('u1'):5121,np.dtype('i2'):5122}
def acc(a,ty,t=None,norm=False,mm=False):
    a=np.ascontiguousarray(a);d=dict(bufferView=bv(a.tobytes(),t),componentType=CT[a.dtype],count=len(a),type=ty)
    if norm:d['normalized']=True
    if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
    G['accessors'].append(d);return len(G['accessors'])-1
ti={}
for k,(b,mm) in imgs.items():G['images'].append(dict(bufferView=bv(b),mimeType=mm,name=k));G['textures'].append(dict(source=len(G['images'])-1,sampler=0));ti[k]=len(G['textures'])-1
MD=dict(AgedSkinFeet=.62,watch=.35,AgedSkin=.60,hair=.55,blouse=.90,pants=.92,sock=.95,shoes=.70,trim=.6,brow=.8,jade=.18,eye=.07,dark=.6,glow=.2,mouth=.6);tris=0;ALL=[]
MN=['mouthSmile','mouthFrown','browInnerUp']
for m,l in prim.items():
    off=0;F_=[]
    for q in l:F_.append(q[5]+off);off+=len(q[0])
    v,n,uv,C,W=[np.concatenate([q[i] for q in l]) for i in range(5)];f=np.concatenate(F_);tris+=len(f)
    o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w/=w.sum(1,keepdims=True);wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1);o=np.where(wq>0,o,0)
    md=dict(name=m,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=MD[m]))
    if m in('blouse','pants','sock'):md['normalTexture']=dict(index=ti['weave'],scale=.35,extensions=dict(KHR_texture_transform=dict(scale=[7,7] if m=='blouse' else [2,2])))
    if m=='hair':md['normalTexture']=dict(index=ti['hairn'],scale=.6);md['pbrMetallicRoughness']['baseColorTexture']=dict(index=ti['hairc'])
    if m=='blouse':md['pbrMetallicRoughness']['baseColorTexture']=dict(index=ti['blouse'])
    if m=='glow':md['emissiveFactor']=[.8,.8,.8]
    G['materials'].append(md);a=dict(POSITION=acc(v.astype('f4'),'VEC3',34962,mm=True),NORMAL=acc(n.astype('f4'),'VEC3',34962),JOINTS_0=acc(o.astype('u1'),'VEC4',34962),WEIGHTS_0=acc(wq.astype('u1'),'VEC4',34962,True),COLOR_0=acc(np.c_[np.round(np.clip(C,0,1)*255),np.full(len(C),255)].astype('u1'),'VEC4',34962,True))
    if 'normalTexture' in md:a['TEXCOORD_0']=acc(uv.astype('f4'),'VEC2',34962)
    pr=dict(attributes=a,indices=acc(f.ravel().astype('u4' if len(v)>65535 else 'u2'),'SCALAR',34963),material=len(G['materials'])-1);ms=dict(name=m,primitives=[pr])
    if m in('AgedSkin','brow','mouth','dark'):
        raw=np.concatenate([RAW.get(m,{}).get(i,q[0]) for i,q in enumerate(l)]);D={k:d*HK for k,d in morphs(raw).items()};h=(W[:,bi['head']]>.5)|(m=='dark');pr['targets']=[dict(POSITION=acc((D[k]*(h[:,None])).astype('f4'),'VEC3',34962,mm=True)) for k in MN];ms['weights']=[0]*3;ms['extras']=dict(targetNames=MN)
    G['meshes'].append(ms)
for i,n in enumerate(names):
    d=dict(name=n,translation=(pos[i]-(pos[par[i]] if par[i]>=0 else 0)).tolist());ch=[k for k in range(NB) if par[k]==i]
    if ch:d['children']=ch
    G['nodes'].append(d)
G['nodes'].append(dict(name=OUT,children=[0]+[NB+1+i for i in range(len(G['meshes']))]))
for i,ms in enumerate(G['meshes']):G['nodes'].append(dict(name=OUT+'_'+ms['name'],mesh=i,skin=0))
ib=np.tile(np.eye(4,dtype='f4'),(NB,1,1));ib[:,3,:3]=-pos;G['skins'].append(dict(joints=list(range(NB)),skeleton=0,inverseBindMatrices=acc(ib.reshape(NB,16),'MAT4')))
for an,fr in anim.items():
    tm=acc((np.arange(len(fr))/FPS).astype('f4'),'SCALAR',mm=True);A=dict(name=an,samplers=[],channels=[])
    def ch(node,path,out):A['samplers'].append(dict(input=tm,output=out,interpolation='LINEAR'));A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=node,path=path)))
    ch(1,'translation',acc(np.array([p.T for p in fr],'f4'),'VEC3'));B=[p.full() for p in fr]
    for i,n in enumerate(names):
        if n=='root' or n[:3]=='lid':continue
        q=np.array([(b[names[par[i]]].inv()*b[n]).as_quat() for b in B])
        for k in range(1,len(q)):
            if q[k]@q[k-1]<0:q[k]*=-1
        ch(i,'rotation',acc(q.astype('f4'),'VEC4'))
    G['animations'].append(A)
G['buffers']=[dict(byteLength=len(buf))];js=json.dumps(G,ensure_ascii=False,separators=(',',':')).encode();js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4)
open(OUT+'.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+buf)
import subprocess
subprocess.run(['/tmp/npm/node_modules/.bin/gltf-transform','quantize',OUT+'.glb',OUT+'_q.glb'],check=True,capture_output=True);print('壓縮後 KB',os.path.getsize(OUT+'_q.glb')//1024)
print(OUT,'三角面',tris,'頂點',len(V_),'KB',(len(js)+len(buf))//1024,'高',round(V_[:,1].max(),3))
for k,p in POSES.items():
    print(k,'扭轉',p.tw,'最低',round(low(p,'all')*1000,1),{r:round(low(p,r)*1000) for r in('pelvis','back','head','hand_l','hand_r','foot_l','foot_r')},'手陷入mm',[round(pen(p,s)*1000,1) for s in('_l','_r')],'前臂',[round(pen(p,s,'fore')*1000,1) for s in('_l','_r')])
bad=[]
for k,l in {**{a:[p] for a,p in POSES.items()},**CLIPS}.items():
    w={}
    for i,p in enumerate(l):
        for s in('_l','_r'):
            for r in('hand','fore'):g=pen(p,s,r);w[r+s]=min(w.get(r+s,(9,0)),(round(g*1000,1),i))
    bad+=[(k,a,b) for a,b in w.items() if b[0]<-5]
print('手臂陷入檢查（超過 5mm 才列出）:',bad or '全部正常')
