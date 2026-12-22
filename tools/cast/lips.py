# ---------- 嘴唇：真的有上唇、下唇和中間的唇縫，貼著臉長出來（數字由每個人自己給） ----------
def lips(w,y0,c,hu,hl,pu,pl,col,amt=.7,line='#6e332c',k=1.,skinf=None,aof=None,bow=1.,part=0,mat='mouth'):
    """w 半寬、y0 唇縫高度（世界座標）、c 嘴角上揚、hu/hl 上下唇厚、pu/pl 上下唇多凸、amt 唇色濃淡"""
    w,c,hu,hl,pu,pl=[q*k for q in(w,c,hu,hl,pu,pl)];u=np.sin(np.linspace(-1,1,57)*np.pi/2);a=np.abs(u);t=np.clip(1-a**2.8,0,1)**.85
    yc=y0+c*a**2.2+k*bow*(-.0007*np.exp(-(u/.20)**2)+.0005*np.exp(-((a-.40)/.22)**2))
    su=np.linspace(0,1,15)**.80;sl=np.linspace(0,1,17)**1.35
    top=yc+hu*t*(.84+.26*np.exp(-((a-.25)/.17)**2)-.10*bow*np.exp(-(u/.10)**2));bot=yc-hl*t*(.94+.06*np.cos(np.pi*u))
    Y=np.r_[top[None]*(1-su[:,None])+yc[None]*su[:,None],yc[None]*(1-sl[1:,None])+bot[None]*sl[1:,None]];X=np.tile(u*w,(len(Y),1))
    ou=pu*t[None]*(1.42*su**1.1*(1-su**5))[:,None]+k*.0015*su[:,None];ol=pl*t[None]*(1.30*(1-(1-sl)**4)*(1-sl**2.2))[:,None]+k*.0015*(1-sl)[:,None]
    O=np.r_[ou,ol[1:]];edge=np.r_[su,1-sl[1:]];O=O-k*.00045*(1-ss(0,.22,edge))[:,None]-k*.0014*ss(.90,1,a)[None]
    P=np.c_[X.ravel(),Y.ravel(),np.full(X.size,.34)]
    for _ in range(90):P[:,2]-=np.clip(at(part,P),-.02,.02)*.8
    N0=grad(part,P,.004);N0=N0+[0,0,.35];N0/=np.linalg.norm(N0,axis=1,keepdims=True);V=P+N0*O.ravel()[:,None]
    G_=V.reshape(*X.shape,3);n=np.cross(np.gradient(G_,axis=1),np.gradient(G_,axis=0)).reshape(-1,3);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;n[n[:,2]<0]*=-1
    e_=(ss(0,.45,edge)[:,None]*ss(1.,.80,a)[None]).ravel();n=n*e_[:,None]+grad(part,P)*(1-e_[:,None]);n/=np.linalg.norm(n,axis=1,keepdims=True)
    base=skinf(P);up=np.r_[np.ones(15),np.zeros(16)][:,None];D=np.abs(Y-yc[None])/k
    m=ss(0,.55,edge)[:,None]*ss(1.0,.60,a)[None]*amt;C=base+(rgb(col)*(1-.10*up)[...,None]-base.reshape(*X.shape,3)).reshape(-1,3)*m.ravel()[:,None]
    C=C*(1+.07*(np.exp(-((sl-.45)/.22)**2)[1:,None]*np.exp(-(u/.45)**2)[None]*1).ravel()[:,None] if 0 else 1)
    s=np.exp(-(D/(.00080*(1-.40*a**3)))**2)*ss(1.03,.90,a);C=C+(rgb(line)-C)*(.86*s).ravel()[:,None]
    A=aof(P,grad(part,P));C=lin(np.clip(C,0,1))*(A[:,None]**np.array([.80,1.05,1.12]))
    push(mat,V,n,np.zeros((len(V),2)),C,one('head',len(V)),fixf(V,n,gridf(*X.shape)))
