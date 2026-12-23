# ---------- 輸出：每個姿勢一組節點（sit、sit_eye、sit_lid）和一段動作 ----------
CT={np.dtype('f4'):5126,np.dtype('u4'):5125,np.dtype('u2'):5123,np.dtype('u1'):5121};buf=bytearray();GL=dict(asset=dict(version='2.0',generator='smart-mech-lab cat.py'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],skins=[],accessors=[],bufferViews=[],materials=[dict(name='CatEye',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.12)),dict(name='CatLid',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.9)),dict(name='CatHair',doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.86))],textures=[],images=[],samplers=[dict(magFilter=9729,minFilter=9987)],buffers=[],animations=[])
def bv(b,t=None):
    while len(buf)%4:buf.append(0)
    GL['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b),**({'target':t} if t else {})));buf.extend(b);return len(GL['bufferViews'])-1
def acc(a,ty,t=None,norm=False,mm=False):
    a=np.ascontiguousarray(a);d=dict(bufferView=bv(a.tobytes(),t),componentType=CT[a.dtype],count=len(a),type=ty)
    if norm:d['normalized']=True
    if mm:d['min']=np.atleast_1d(a.min(0)).tolist();d['max']=np.atleast_1d(a.max(0)).tolist()
    GL['accessors'].append(d);return len(GL['accessors'])-1
FPS=15
def weights(v,S,only=None):
    BN=['root','rib','head']+['tail%d'%i for i in range(8)];W=np.zeros((len(v),len(BN)))
    if only=='head':W[:,2]=1;return W
    sp,lg,tl,h,hd=info(v,S);r=np.linalg.norm(h,axis=1);ld=np.min([l[0] for l in lg],0)
    a=ss(.022,-.004,hd)*ss(-.004,.012,np.minimum(ld,9)-np.minimum(hd,.02));nb=S['sp'][4,:3];ax=S['head']-nb;t=(v-nb)@ax/(ax@ax);a=np.maximum(a,ss(.012,.0,hd))*ss(.25,.95,t);W[:,2]=a
    near=(tl[0]<sp[0]+.002)&(tl[0]<ld)&(tl[0]<hd);tw=ss(.015,.05,tl[1])*near*(1-a);u=np.clip(tl[1]/S['tlen']*8-.5,0,7);i=np.floor(u).astype(int);f=u-i;m=np.arange(len(v));W[m,3+i]+=tw*(1-f);W[m,3+np.minimum(i+1,7)]+=tw*f
    rib=np.exp(-(np.linalg.norm(v-S['rc'],axis=1)/.085)**2)*(1-a)*(1-tw)*ss(-.004,.02,ld-sp[0]+.012);W[:,1]=rib;W[:,0]=np.maximum(1-W.sum(1),0);return W/W.sum(1,keepdims=True)
def build(name):
    S,v,N,uv,f,im=sculpt(name);S['rc']=S['sp'][2,:3];b=io.BytesIO();im.save(b,'JPEG',quality=88,subsampling=0);GL['images'].append(dict(mimeType='image/jpeg',bufferView=bv(b.getvalue())));GL['textures'].append(dict(source=len(GL['images'])-1,sampler=0));GL['materials'].append(dict(name='CatFur_'+name,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.86,baseColorTexture=dict(index=len(GL['textures'])-1))));fur_=len(GL['materials'])-1;im.save(f'out_{name}.png')
    base=len(GL['nodes']);tp=S['tail'][:,:3];BP=[np.zeros(3),S['rc'],S['sp'][5,:3]]+list(tp[:8]);par=[-1,0,0,0]+[3+i for i in range(7)];nm=['root','rib','head']+['tail%d'%i for i in range(8)]
    for i,(p,q) in enumerate(zip(BP,par)):GL['nodes'].append(dict(name=f'{name}_{nm[i]}',translation=(p-(BP[q] if q>=0 else 0)).tolist(),**({'children':[base+k for k in range(len(BP)) if par[k]==i]} if any(par[k]==i for k in range(len(BP))) else {})))
    GL['scenes'][0]['nodes'].append(base);ib=np.tile(np.eye(4,dtype='f4'),(len(BP),1,1));ib[:,3,:3]=-np.array(BP);GL['skins'].append(dict(joints=[base+i for i in range(len(BP))],skeleton=base,inverseBindMatrices=acc(ib.reshape(-1,16),'MAT4')));sk=len(GL['skins'])-1
    def node(nn,v,N,f,W,mat,uv=None,C=None):
        o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w/=w.sum(1,keepdims=True);wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1);o=np.where(wq>0,o,0)
        at_=dict(POSITION=acc(v.astype('f4'),'VEC3',34962,mm=True),NORMAL=acc(N.astype('f4'),'VEC3',34962),JOINTS_0=acc(o.astype('u1'),'VEC4',34962),WEIGHTS_0=acc(wq.astype('u1'),'VEC4',34962,True))
        if uv is not None:at_['TEXCOORD_0']=acc(uv.astype('f4'),'VEC2',34962)
        if C is not None:at_['COLOR_0']=acc(np.c_[np.round(np.clip(C,0,1)*255),np.full(len(C),255)].astype('u1'),'VEC4',34962,True)
        GL['meshes'].append(dict(name=nn,primitives=[dict(attributes=at_,indices=acc(f.ravel().astype('u4' if len(v)>65535 else 'u2'),'SCALAR',34963),material=mat)]));GL['nodes'].append(dict(name=nn,mesh=len(GL['meshes'])-1,skin=sk));GL['scenes'][0]['nodes'].append(len(GL['nodes'])-1)
    node(name,v,N,f,weights(v,S),fur_,uv);e=mesh_eye(S);node(name+'_eye',e[0],e[1],e[3],weights(e[0],S,'head'),0,C=e[2])
    if name[:4]!='plus':q=hairs(S,v,f);node(name+'_hair',q[0],q[1],q[3],weights(q[0],S),2,C=q[2])
    if not S['closed']:l=lidmesh(S);node(name+'_lid',l[0],l[1],l[3],weights(l[0],S,'head'),1,C=l[2])
    # 動作：呼吸、尾巴擺、頭看來看去（第 0 秒＝雕塑的姿勢）
    T=8.;n=int(T*FPS)+1;t=np.arange(n)/FPS;tm=acc(t.astype('f4'),'SCALAR',mm=True);A=dict(name=name,samplers=[],channels=[]);w0=2*np.pi/T
    def ch(nd,path,out,ty):A['samplers'].append(dict(input=tm,output=acc(out.astype('f4'),ty),interpolation='LINEAR'));A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=base+nd,path=path)))
    br=(1-np.cos(t*w0*(2 if name=='sleep' else 3 if name!='mad' else 6)))/2;k=dict(sleep=.055,mad=.03).get(name,.028);ch(1,'scale',1+np.c_[br*k,br*k*.9,br*k*.4],'VEC3')
    if name in('sit','stand'):y=.38*(np.sin(w0*t)*.7+np.sin(2*w0*t)*.35);p=.10*np.sin(w0*2*t);r=.10*np.sin(w0*t)
    elif name=='eat':y=.03*np.sin(w0*2*t);p=.075*np.sin(w0*14*t);r=0*t
    elif name=='mad':y=.05*np.sin(w0*3*t);p=.03*np.sin(w0*5*t);r=0*t
    else:y=p=r=0*t
    q=Rot.from_euler('yxz',np.c_[y,-p,r]).as_quat();ch(2,'rotation',q,'VEC4')
    am=dict(sit=.10,stand=.16,sleep=.03,eat=.06,mad=.07)[name]
    for i in range(1 if name in('sit','sleep') else 0,8):
        k=(i/7)**1.0*(1 if name!='sit' else (1 if i>4 else 0));a=am*k*(np.sin(w0*2*t-i*.55)+np.sin(i*.55));ax=dict(stand='y',mad='y').get(name,'y');ch(3+i,'rotation',Rot.from_euler(ax,a[:,None]).as_quat(),'VEC4')
    GL['animations'].append(A);low=v[:,1].min();print(name,'點',len(v),'三角',len(f),'最低 mm',round(low*1000,2),'高',round(v[:,1].max(),3))
for n in (sys.argv[1].split(',') if len(sys.argv)>1 else ['sit','sleep','stand','eat','mad']):build(n)
GL['buffers']=[dict(byteLength=len(buf))];js=json.dumps(GL,separators=(',',':')).encode();js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4)
open('cat_raw.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+buf);print('KB',os.path.getsize('cat_raw.glb')//1024)
