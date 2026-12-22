SEAT=.394
def stand():
    p=Pose();p.rot('spine','x',1.5).rot('spine2','x',2.5).rot('chest','x',4).rot('neck','x',-1).rot('head','x',-5)
    for s,q in(('_l',1),('_r',-1)):
        p.rot('clav'+s,'z',-q*4);p.rot('thigh'+s,'x',-3).rot('shin'+s,'x',7);p.R['foot'+s]=p.R['toe'+s]=I
        a=p.j('arm'+s);arm_ik(p,s,a+[q*.050,-.432,.055],[q*.45,0,-1],[-q*1,0,-.12],[q*.05,-1,.12],(16,20))
    return ground(p)
def sit():
    p=Pose();p.rot('hips','x',-7).rot('spine','x',4).rot('spine2','x',6).rot('chest','x',6).rot('neck','x',2).rot('head','x',-8)
    for s,q,fw in(('_l',1,4),('_r',-1,9)):
        m=np.array([q,1,1]);t=mapf(J['shin']*m-J['thigh']*m,[0,0,1],[q*.07,-.02,1],[0,1,0]);p.R['thigh'+s]=t;a=np.radians(fw);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],[q*.02,-np.cos(a),np.sin(a)],[0,0,1]);p.R['foot'+s]=p.R['toe'+s]=I;p.rot('clav'+s,'z',-q*5)
    p.T[1]-=min(low(p,'foot_l'),low(p,'foot_r'))
    for s,q,fr in(('_l',1,.62),('_r',-1,.54)):
        k=p.j('shin'+s);h=p.j('thigh'+s);n=np.array([q*.12,1,0]);w=h+(k-h)*fr+unit(n)*.098+[q*.012,0,0];arm_ik(p,s,w,[q*.62,-.25,-1],-n+[0,0,-.1],[-q*.30,-.16,1],(10,14))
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
    arm_ik(p,'_r',[h[0]-.375,ref+.050,h[2]-.115],[-.2,.2,-1],[0,-1,.05],[-.75,-.12,-.45],(3,4));print('fs',level(p,'arm_r','hand_r',ref,lim=20))
    k=p.j('shin_l');arm_ik(p,'_l',k+[.030,.088,-.055],[.9,-.3,-.4],[-.12,-1,-.25],[-.25,-.35,1],(14,18));ax=np.cross(p.R['hand_l'].apply(d7),[0,1,0]);print('fs touch',touch(p,'_l','arm',ax,0.,25))
    return ground(p)
def bed_sit():
    """在床上坐起來：腿往前伸直、手放在大腿上"""
    p=Pose();p.rot('hips','x',-12).rot('spine','x',7).rot('spine2','x',8).rot('chest','x',8).rot('neck','x',1).rot('head','x',-9)
    for s,q in(('_l',1),('_r',-1)):
        m=np.array([q,1,1]);p.R['thigh'+s]=mapf(J['shin']*m-J['thigh']*m,[0,0,1],[q*.06,.06,1],[0,1,0]);p.R['shin'+s]=mapf((J['foot']-J['shin'])*m,[0,0,1],[q*.03,-.05,1],[0,1,0]);p.R['foot'+s]=p.R['toe'+s]=e('y',q*10)*e('x',-74);p.rot('clav'+s,'z',-q*4)
    ref=min(low(p,'butt'),low(p,'pelvis'))
    for s in('_l','_r'):level(p,'thigh'+s,'foot'+s,ref,lim=45)
    for s,q,fr in(('_l',1,.60),('_r',-1,.52)):
        k=p.j('shin'+s);h=p.j('thigh'+s);n=np.array([q*.12,1,0]);arm_ik(p,s,h+(k-h)*fr+unit(n)*.098+[q*.012,0,0],[q*.62,-.25,-1],-n+[0,0,-.1],[-q*.30,-.10,1],(10,14));ax=np.cross(p.R['hand'+s].apply(d7*[q,1,1]),[0,1,0]);print('touch bs',touch(p,s,'arm',ax,0.,20))
    return ground(p)
def sit_up(A,B,secs=3.0,fps=20):
    """躺著 → 手撐床坐起來：真人躺下的動作倒著播，頭尾接到 Lie 和 BedSit"""
    r=mocap('114_11',500).R['hips'].apply([0,0,1]);yaw=-np.degrees(np.arctan2(r[0],r[2]));K=[(0.,A)];fr=[915,885,860,835,805,770,720,650]
    for i,f in enumerate(fr):K.append((.24+.5*i/(len(fr)-1),ground(mocap('114_11',f).rot('hips','y',yaw))))
    K.append((1.,B));out=[]
    for i in range(int(secs*fps)+1):
        t=i/(secs*fps);j=max(k for k in range(len(K)-1) if K[k][0]<=t);u=(t-K[j][0])/(K[j+1][0]-K[j][0]);u=u*u*(3-2*u) if j in(0,len(K)-2) else u;q=Pose()
        for k in KEY:q.R[k]=half(K[j][1].R[k],K[j+1][1].R[k],u)
        q.lid=0;out.append(ground(q))
    return out
POSES={'Idle':stand(),'Sit':sit(),'Lie':lie(),'Fallen':fallen(),'FallenSit':fallen_sit(),'BedSit':bed_sit()}
CLIPS={'SitUp':sit_up(POSES['Lie'],POSES['BedSit'])}
