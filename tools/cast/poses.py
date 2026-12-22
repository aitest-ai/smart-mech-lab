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
POSES={'Idle':stand(),'Sit':sit(),'Lie':lie(),'Fallen':fallen()}
