# ---------- 訪客的動作：腳踩定、換重心、呼吸、眨眼、揮手（真人動作捕捉量出來的角度） ----------
FPS=30;LT=np.linalg.norm(J['shin']-J['thigh']);LS=np.linalg.norm(J['foot']-J['shin'])
def leg_ik(p,s,ankle,knee=(0,0,1)):
    """腳踝放在指定位置，膝蓋朝 knee；腳掌方向不變"""
    q=1 if s=='_l' else -1;m=np.array([q,1,1]);A=p.j('thigh'+s);D=np.asarray(ankle,float)-A;l=min(np.linalg.norm(D),(LT+LS)*.9995);D=unit(D);c=(LT**2+l*l-LS**2)/(2*LT*l);h=LT*np.sqrt(max(0,1-c*c));k=np.asarray(knee,float);k=unit(k-D*(D@k));kn=A+D*LT*c+k*h;w=A+D*l;F=p.R['foot'+s],p.R['toe'+s]
    p.R['thigh'+s]=mapf((J['shin']-J['thigh'])*m,[0,0,1],kn-A,k);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],w-kn,k);p.R['foot'+s],p.R['toe'+s]=F
def shift(p,x=0,roll=0,twist=0,lean=0,drop=0,head=(0,0,0),counter=.85,feet=None):
    """重心移動：骨盆動、腳踝釘在原地；上半身往回擺，頭保持平衡"""
    q=p.copy();an=feet or {s:p.j('foot'+s) for s in('_l','_r')};F={s:(q.R['foot'+s],q.R['toe'+s]) for s in('_l','_r')}
    q.T=q.T+[x,-drop,0];q.rot('hips','z',roll).rot('hips','y',twist)
    q.rot('spine','z',-roll*counter*.6).rot('chest','z',-roll*counter*.75).rot('spine2','y',-twist*.7).rot('spine','x',lean);q.rot('head','x',head[0]-lean*.6).rot('head','y',head[1]).rot('head','z',head[2])
    for s in('_l','_r'):q.R['foot'+s],q.R['toe'+s]=F[s];leg_ik(q,s,an[s],(.12 if s=='_l' else -.12,0,1))
    return q
def stand(out=.060,fwd=.055,side=1,amt=1.):
    """自然站：重心偏一隻腳、另一腳膝蓋放鬆、兩手不完全一樣"""
    p=Pose();p.rot('spine','x',1).rot('spine2','x',1).rot('chest','x',1.5).rot('neck','x',2).rot('head','x',-3)
    for s,q in(('_l',1),('_r',-1)):
        k=1 if q==side else 0;p.rot('clav'+s,'z',-q*4);a=p.j('arm'+s);arm_ik(p,s,a+[q*(out+.006*k),-.972*(UA+FA),fwd+.012*(1-k)],[q*.45,0,-1],[-q*1,0,-.12-.25*k],[q*.03,-1,.12],(15+4*k,20+4*k))
    ground(p);fr='_l' if side<0 else '_r';an={s:p.j('foot'+s) for s in('_l','_r')};q=1 if fr=='_l' else -1
    an[fr]=an[fr]+[q*.012,0,.034*amt];Y=Rot.from_euler('y',q*7*amt,degrees=True);p.R['foot'+fr]=Y*p.R['foot'+fr];p.R['toe'+fr]=Y*p.R['toe'+fr]
    return shift(p,x=side*.017*amt,roll=side*1.7*amt,twist=-side*1.5*amt,drop=.0065*amt,head=(0,side*1.5,-side*.8),feet=an)
def alive(p,T,sway=1.,breaths=2,look=(),blinks=(1.1,3.9),arms=1.):
    """讓一個姿勢活起來：呼吸、微微換重心、偶爾看一下旁邊、眨眼。回傳一圈的影格（頭尾相接）"""
    n=int(round(T*FPS));fr=[];an={s:p.j('foot'+s) for s in('_l','_r')}
    for i in range(n+1):
        t=i/FPS;w=2*np.pi*t/T;b=2*np.pi*breaths*t/T;yaw=sum(a*np.exp(-(((t-c+T/2)%T-T/2)/d)**4) for c,d,a in look)
        q=shift(p,x=.0085*sway*np.sin(w),roll=.75*sway*np.sin(w),twist=.7*sway*np.sin(w+1.1),drop=.0014*sway*(1-np.cos(2*w)),head=(.5*np.sin(b+.6)+abs(yaw)*.06,yaw*.75+.6*np.sin(w+.5),-.5*sway*np.sin(w-.4)),feet=an)
        q.rot('neck','y',yaw*.25);ax=q.R['chest'].apply([1,0,0]);q.rot('chest',ax,-.95*np.sin(b)).rot('neck',ax,.75*np.sin(b))
        for s,k in(('_l',1),('_r',-1)):q.rot('clav'+s,'z',k*.7*np.sin(b)*arms);
        if arms:
            for s,k in(('_l',1),('_r',-1)):q.rot('arm'+s,'x',.9*arms*np.sin(w-.9+k*.3)).rot('fore'+s,'x',.9*arms*np.sin(w-1.4+k*.3))
        q.lid=max(np.clip(1-abs((t-c)/.10),0,1)**.6 for c in blinks);fr.append(q)
    fr[-1]=fr[0].copy();return fr
KA=['clav','arm','fore','hand','f1','f2','th1'];PA={'clav':'chest','arm':'clav','fore':'arm','hand':'fore','f1':'hand','f2':'f1','th1':'hand'}
def loc(p,s): return {b:p.R[PA[b]+(s if PA[b]!='chest' else '')].inv()*p.R[b+s] for b in KA}
def setloc(p,s,L_):
    for b in KA:p.R[b+s]=p.R[PA[b]+(s if PA[b]!='chest' else '')]*L_[b]
def wave_arm(p,s='_r',swing=0.,lag=0.,up=(-.62,-.63,.47),tilt=-.10,lean=.30,amp=.30,palm=(.12,-.05,1),spread=(5,7),lift=8,shrug=0.):
    """手舉起來的樣子。up＝上臂方向（真人量到約水平下 40 度、往前 25 度），前臂左右擺 swing，手掌慢半拍 lag"""
    q=1 if s=='_l' else -1;m=np.array([-q,1,1.]);p=p.copy();p.rot('clav'+s,'z',q*(lift+shrug));A=p.j('arm'+s);C=p.R['chest'];u=unit(np.array(up)*m+np.array([0,.045,.02])*swing);el=A+C.apply(u)*UA
    x=(tilt+amp*swing);f=unit([x*-q*-1 if 0 else x*(-q),1,lean]);wr=el+C.apply(f)*FA;h=unit([(tilt*.5+amp*lag*1.25)*(-q),1,.10]);arm_ik(p,s,wr,C.apply(u)*1.,C.apply(np.array(palm)*[-q,1,1]),C.apply(h),spread);p.rot('th1'+s,C.apply([0,0,1]),q*6);return p
def wave_clip(p,s='_r',T=6.4,per=.62,n=3.5,amp=1.,down=.85,up=.75,gap=2.4,arm={},sway=.8,look=(),blinks=(1.5,3.6,5.2),tiltz=3.):
    """揮手（從揮到最外側開始，拍照固定用這一格）→ 放下 → 站一下 → 再舉手"""
    A=alive(p,T,sway,2,look,blinks);out=[];tw=per*n
    e_=lambda x:(lambda t:t*t*t*(t*(6*t-15)+10))(np.clip(x,0,1))
    for i,q in enumerate(A):
        t=i/FPS;t0=T-up*.25
        a=lambda d:(1-e_((t-tw-d*.12)/down))+e_((t-(T-up-.20)-d*.14)/up)     # 每一節慢一點點
        env=(1-e_((t-tw+.25)/.4))+e_((t-(T-per))/per);ph=2*np.pi*t/per if t<tw+.5 else 2*np.pi*(t-T)/per
        W=wave_arm(q,s,amp*env*np.cos(ph),amp*env*np.cos(ph-.75),shrug=.8*env*np.cos(ph),**arm);l0,l1=loc(q,s),loc(W,s);L_={}
        for k,b in enumerate(KA):
            w=float(np.clip(a({'clav':0,'arm':0,'fore':-.6,'hand':1.,'f1':1.4,'f2':1.6,'th1':1.4}[b]),0,1));L_[b]=l0[b]*Rot.from_rotvec((l0[b].inv()*l1[b]).as_rotvec()*w)
        setloc(q,s,L_);w=float(np.clip(a(0),0,1));k=-1 if s=='_r' else 1
        q2=q.copy();H=loc(q2,s);q2.rot('chest','z',-k*1.4*w).rot('head','z',k*tiltz*w).rot('chest','y',.7*w*env*np.sin(ph));out.append(q2)
    out[-1]=out[0].copy();return out
def hold(w=.150,y=-.20,z=.335):
    """兩手從兩側抱著箱子"""
    p=stand(side=-1,amt=.8);c=p.j('chest')
    for s,q in(('_l',1),('_r',-1)):arm_ik(p,s,[c[0]+q*w,c[1]+y,c[2]+z],[q*.55,-1,-.35],[-q*1,.12,0],[-q*.02,.12,1],(5,8))
    return p
def folder(p=None):
    """左手把文件夾抱在胸前"""
    p=p or stand();c=p.j('chest');arm_ik(p,'_l',[c[0]+.085,c[1]-.155,c[2]+.215],[.75,-1,-.30],[-.15,.55,-1],[-1,.05,.10],(12,16));return p
