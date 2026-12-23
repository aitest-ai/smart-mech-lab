LAP=globals().get('LAP',.098)
def stand():
    p=Pose();p.rot('spine','x',1.5).rot('spine2','x',2.5).rot('chest','x',4).rot('neck','x',-1).rot('head','x',-5)
    for s,q in(('_l',1),('_r',-1)):
        p.rot('clav'+s,'z',-q*4);p.rot('thigh'+s,'x',-3).rot('shin'+s,'x',7);p.R['foot'+s]=p.R['toe'+s]=I
        a=p.j('arm'+s);arm_ik(p,s,a+[q*.068,-.973*(UA+FA),.055],[q*.45,0,-1],[-q*1,0,-.12],[q*.05,-1,.12],(16,20))
    return ground(p)
def sit():
    p=Pose();p.rot('hips','x',-7).rot('spine','x',4).rot('spine2','x',6).rot('chest','x',6).rot('neck','x',2).rot('head','x',-8)
    for s,q,fw in(('_l',1,4),('_r',-1,9)):
        m=np.array([q,1,1]);t=mapf(J['shin']*m-J['thigh']*m,[0,0,1],[q*.07,-.02,1],[0,1,0]);p.R['thigh'+s]=t;a=np.radians(fw);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],[q*.02,-np.cos(a),np.sin(a)],[0,0,1]);p.R['foot'+s]=p.R['toe'+s]=I;p.rot('clav'+s,'z',-q*5)
    p.T[1]-=min(low(p,'foot_l'),low(p,'foot_r'))
    for s,q,fr in(('_l',1,.62),('_r',-1,.54)):
        k=p.j('shin'+s);h=p.j('thigh'+s);n=np.array([q*.12,1,0]);w=h+(k-h)*fr+unit(n)*LAP+[q*.012,0,0];arm_ik(p,s,w,[q*.62,-.25,-1],-n+[0,0,-.1],[-q*.30,-.16,1],(10,14))
        ax=np.cross(p.R['hand'+s].apply(d7*[q,1,1]),[0,1,0]);print('touch',s,touch(p,s,'arm',ax,0.0,16))
    return p
def lie():
    p=mocap('113_08',900,head=90);ref=flat(p)
    for s in('_l','_r'):level(p,'thigh'+s,'legall'+s,ref,part='foot'+s);level(p,'arm'+s,'armall'+s,ref,part='hand'+s);level(p,'fore'+s,'hand'+s,ref,lim=30)
    level(p,'neck','head',ref+.075,lim=30);print(lowest_part(p));return ground(p)
def fallen():
    p=mocap('140_03',112,mirror=True,head=0);ref=flat(p,'pelvis','upper');lo=min(('_l','_r'),key=lambda s:p.j('foot'+s)[1])
    for s in('_l','_r'):
        if s==lo or low(p,'legall'+s)<ref:print(level(p,'thigh'+s,'legall'+s,ref,part='foot'+s))
        print(s,low(p,'lowarm'+s)-ref,level(p,'arm'+s,'lowarm'+s,ref+.004,lim=45,part='fore'+s),level(p,'fore'+s,'hand'+s,ref,lim=40))
    # 上面那隻手：從胸前伸出來、手掌撐在地上（動作捕捉的手臂會穿進身體）
    c=p.j('chest');best=None
    for dx in(-.10,-.04,.02,.08):
        for dz in(.26,.31,.36):
            for py in(.6,1.2):
                q=p.copy();arm_ik(q,'_r',[c[0]+dx,ref+.050,c[2]+dz],[-.5,py,.5],[0,-1,0],[.35,0,.94],(8,12));level(q,'fore_r','hand_r',ref,lim=20);g=min(pen(q,'_r','fore'),pen(q,'_r'));g=min(g,.012)-.02*abs(dx)
                if best is None or g>best[0]:best=(g,q,dx,dz,py)
    p=best[1];print('fallen 右手',best[0],best[2:])
    level(p,'neck','head',ref+.004,lim=30);print(lowest_part(p));return ground(p)
def fallen_sit():
    """跌坐在地上：一腳伸直、一腳彎著，右手往後撐地，左手扶膝蓋"""
    p=Pose();p.rot('hips','x',-20).rot('hips','z',9).rot('spine','x',7).rot('spine2','x',9).rot('chest','x',9).rot('chest','z',-4).rot('neck','x',2).rot('head','x',3).rot('head','z',-5)
    def leg(s,t,k):
        m=np.array([1 if s=='_l' else -1,1,1]);p.R['thigh'+s]=mapf(J['shin']*m-J['thigh']*m,[0,0,1],t,[0,1,0]);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],k,[0,1,.4])
    leg('_r',[-.30,.10,1],[-.12,-.10,1]);p.R['foot_r']=p.R['toe_r']=e('y',-24)*e('x',-66);leg('_l',[.30,.72,.62],[-.05,-.86,.50]);ref=min(low(p,'butt'),low(p,'pelvis'))
    level(p,'thigh_r','foot_r',ref,lim=45)
    for _ in range(3):p.R['foot_l']=p.R['toe_l']=e('y',10);level(p,'thigh_l','foot_l',ref,lim=40)
    p.R['foot_l']=p.R['toe_l']=e('y',10);h=p.j('hips')
    arm_ik(p,'_r',[h[0]-.845*(UA+FA),ref+.050,h[2]-.115],[-.2,.2,-1],[0,-1,.05],[-.75,-.12,-.45],(3,4));print('fs',level(p,'arm_r','hand_r',ref,lim=20))
    k=p.j('shin_l');arm_ik(p,'_l',k+[.030,LAP-.010,-.055],[.9,-.3,-.4],[-.12,-1,-.25],[-.25,-.35,1],(14,18));ax=np.cross(p.R['hand_l'].apply(d7),[0,1,0]);print('fs touch',touch(p,'_l','arm',ax,0.,25))
    return ground(p)
def bed_sit():
    """在床上坐起來：腿往前伸直、手放在大腿上"""
    p=Pose();p.rot('hips','x',-12).rot('spine','x',7).rot('spine2','x',8).rot('chest','x',8).rot('neck','x',1).rot('head','x',-9)
    for s,q in(('_l',1),('_r',-1)):
        m=np.array([q,1,1]);p.R['thigh'+s]=mapf(J['shin']*m-J['thigh']*m,[0,0,1],[q*.06,.06,1],[0,1,0]);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],[q*.03,-.05,1],[0,1,0]);p.R['foot'+s]=p.R['toe'+s]=e('y',q*10)*e('x',-74);p.rot('clav'+s,'z',-q*4)
    ref=min(low(p,'butt'),low(p,'pelvis'))
    for s in('_l','_r'):level(p,'thigh'+s,'foot'+s,ref,lim=45)
    for s,q,fr in(('_l',1,.60),('_r',-1,.52)):
        k=p.j('shin'+s);h=p.j('thigh'+s);n=np.array([q*.12,1,0]);arm_ik(p,s,h+(k-h)*fr+unit(n)*LAP+[q*.012,0,0],[q*.85,-.20,-1],-n+[0,0,-.1],[-q*.34,-.10,1],(10,14));ax=np.cross(p.R['hand'+s].apply(d7*[q,1,1]),[0,1,0]);print('touch bs',touch(p,s,'arm',ax,0.,20))
    return ground(p)
def sit_up(A,B,secs=3.0,fps=20):
    """躺著 → 手撐床坐起來：真人躺下的動作倒著播，頭尾接到 Lie 和 BedSit"""
    r=mocap('114_11',500).R['hips'].apply([0,0,1]);yaw=-np.degrees(np.arctan2(r[0],r[2]));K=[(0.,A)];fr=[915,885,860,835,805,770,720,650]
    for i,f in enumerate(fr):K.append((.24+.5*i/(len(fr)-1),ground(mocap('114_11',f).rot('hips','y',yaw))))
    U=B.copy()
    for s in('_l','_r'):U.rot('arm'+s,'x',-20)
    K.append((.88,U));K.append((1.,B));out=[]   # 手先舉在腿上方，再放下來
    for i in range(int(secs*fps)+1):
        t=i/(secs*fps);j=max(k for k in range(len(K)-1) if K[k][0]<=t);u=(t-K[j][0])/(K[j+1][0]-K[j][0]);u=u*u*(3-2*u) if j in(0,len(K)-2) else u;q=Pose()
        for k in KEY:q.R[k]=half(K[j][1].R[k],K[j+1][1].R[k],u)
        q.lid=0;out.append(ground(q))
    # 手的路線會穿過肚子：哪一格陷進去，就把那隻手臂往外張開，再把張開的角度前後抹順
    from scipy.ndimage import gaussian_filter1d,maximum_filter1d
    for s,sg in(('_l',1),('_r',-1)):
        A_=[]
        for q in out:
            ax=q.R['chest'].apply([0,0,1]);a=next((a for a in range(0,84,4) if min(pen(q.copy().rot('arm'+s,ax,sg*a),s),pen(q.copy().rot('arm'+s,ax,sg*a),s,'fore'))>-.002),80);A_.append(a)
        A_[0]=A_[-1]=0;f=gaussian_filter1d(maximum_filter1d(np.array(A_,float),7),2.2);f*=np.minimum(1,np.minimum(np.arange(len(f)),np.arange(len(f))[::-1])/4);print('張開',s,f.round().astype(int).tolist()[::4])
        for q,a in zip(out,f):q.rot('arm'+s,q.R['chest'].apply([0,0,1]),sg*a)
    return [ground(q) for q in out]
def limb_dir(p,s,t,k,front):
    m=np.array([1 if s=='_l' else -1,1,1]);p.R['thigh'+s]=mapf(J['shin']*m-J['thigh']*m,[0,0,1],t,front);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],k,front)
    x=p.R['shin'+s].apply([1,0,0]);p.R['foot'+s]=p.R['toe'+s]=Rot.from_rotvec(np.radians(28)*x)*p.R['shin'+s]
SIDEWAYS=e('z',-90)   # 左側在下、頭朝 +x、臉朝 +z
def lying_side():
    p=Pose()
    for k in KEY[1:]:p.R[k]=SIDEWAYS
    return p
def head_gap(p,s):
    """手離頭多遠（負＝陷進去）"""
    R,P=p.bones();i=bi['head'];x=p.verts(RG['hand'+s]);return at(0,R[i].inv().apply(x-P[i])+pos[i]).min()
def side():
    """側睡：頭在枕頭上、手放在臉旁邊、膝蓋微彎"""
    p=lying_side();p.rot('spine','y',-5).rot('spine2','y',-6).rot('chest','y',-6).rot('neck','y',-4).rot('head','y',-4)
    p.rot('clav_l',[0,1,0],-22).rot('clav_r',[0,1,0],-14)
    limb_dir(p,'_l',[-1,0,.42],[-.80,0,-.62],[.42,0,1]);limb_dir(p,'_r',[-.82,.0,.62],[-.86,0,-.52],[.6,0,1]);h=p.j('hips')
    for s in('_l','_r'):arm_ik(p,s,p.j('arm'+s)+[.02,0,.35],[-1,0,.3],[0,-1 if s=='_r' else 1,0],[1,0,.1],(6,8))
    ref=flat(p,'pelvis','upper')
    level(p,'thigh_l','legall_l',ref,lim=20,part='foot_l');level(p,'thigh_r','foot_r',ref+.010,lim=40)
    level(p,'neck','head',ref+.105,lim=35);hd=p.j('head')
    arm_ik(p,'_l',[hd[0]-.045,ref+.040,hd[2]+.215],[-1,-.1,.35],[0,1,-.05],[.96,.10,-.25],(6,10));level(p,'arm_l','lowarm_l',ref,lim=25,part='fore_l')
    arm_ik(p,'_r',[h[0]+.235,ref+.055,h[2]+.330],[-.5,.9,.2],[0,-1,0],[.55,0,.8],(8,12));level(p,'fore_r','hand_r',ref,lim=30);p.lid=0;print('side',lowest_part(p));return ground(p)
def floor_sit():
    """側躺在涼蓆上看電視：手肘撐地、手托著頭"""
    def torso(k):
        p=lying_side();p.rot('spine','z',.9*k).rot('spine2','z',1.05*k).rot('chest','z',1.05*k);return p
    ref=low(torso(0),'pelvis');best=min(np.arange(0,24,.5),key=lambda k:abs(torso(k).j('arm_l')[1]-(ref+UA*.60+.036)));p=torso(best);p.rot('chest','y',-6);print('torso',best)
    limb_dir(p,'_l',[-1,0,.30],[-.93,0,-.36],[.3,0,1]);limb_dir(p,'_r',[-.80,.0,.60],[-.88,0,-.46],[.6,0,1]);level(p,'thigh_l','legall_l',ref,lim=25,part='foot_l');level(p,'thigh_r','foot_r',ref+.008,lim=45)
    A=p.j('arm_l');dx=UA**2-(A[1]-ref-.036)**2;el=A+np.array([.88,0,.47])*np.sqrt(max(dx,0));el[1]=ref+.036;p.rot('neck','z',4)
    def hold(q,k):
        q=q.copy().rot('neck','z',k*.45).rot('head','z',k*.55);j=q.j('head')+q.R['head'].apply([.080,.000,.020]);f=unit(j-el);z=np.array([0,0,1.])
        a=unit(el-A);b=f-a*(a@f);q.R['arm_l']=mapf(d7,z,a,b);q.R['fore_l']=mapf(d7,z,f,-(a-f*(f@a)));c=q.j('head')+q.R['head'].apply([0,.02,0]);w=q.j('hand_l');hand_dir(q,'_l',c-w,f+unit(q.R['head'].apply([.25,1,-.15]))*.6,(16,14));return q
    K=np.arange(-20,50,2.);G=[head_gap(hold(p,k),'_l') for k in K];k=K[np.abs(np.array(G)+.002).argmin()];p=hold(p,k);print('hold',k,head_gap(p,'_l'),np.round(G,3)[::4])
    h=p.j('hips');arm_ik(p,'_r',[h[0]+.20,ref+.055,h[2]+.300],[-.4,.9,.1],[0,-1,0],[.35,0,.94],(8,12));level(p,'fore_r','hand_r',ref,lim=30);print('fs',lowest_part(p));return ground(p)
POSES={'Idle':stand(),'Sit':sit(),'Lie':lie(),'Fallen':fallen(),'FallenSit':fallen_sit(),'BedSit':bed_sit()}
if OUT=='grandpa':POSES|={'Side':side(),'FloorSit':floor_sit()}
CLIPS={'SitUp':sit_up(POSES['Lie'],POSES['BedSit'])}
