import ctypes,numpy as np,subprocess,os,re
os.chdir('/home/claude/cast')
C=dict(son=('people/son.c',1.575,1.07),dau=('people/dau.c',1.47,1.05),courier=('people/courier.c',1.568,1.07),man=('people/man.c',1.53,1.07),woman=('people/woman.c',1.443,1.05),elder=('elder.c',None,1),grandpa=('grandpa.c',None,1))
P=dict(son=(-.016,-.082,-.098),dau=(-.016,-.076,-.091),courier=(-.016,-.084,-.100),man=(-.018,-.090,-.106),woman=(-.014,-.080,-.099),elder=(1.120,1.055,1.040),grandpa=(-.010,-.080,-.096))
for n,(f,HY,K) in C.items():
    s=open(f).read();fn=re.search(r'F (headB|eHead|gHead)\(V p0\)',s)[1]
    if HY is None:
        m=re.search(r'#define (HY|OY) (\S+?)f?\n',s+open('sdf.c').read());HY=float(m[2].strip('()f')) if m else 0
    zz=.006 if fn=='eHead' else .004
    open('/tmp/lm.c','w').write(f'#include "/home/claude/cast/{f}"\nvoid qq(const float*p,int n,float*o){{for(int i=0;i<n;i++)o[i]={fn}(v(p[i*3],p[i*3+1],p[i*3+2]));}}')
    so=f'/tmp/lm_{n}.so';subprocess.run(['gcc','-O2','-w','-shared','-fPIC','-fopenmp','-I.','-Ipeople','/tmp/lm.c','-o',so,'-lm'],check=True);L=ctypes.CDLL(so)
    def q(p):
        p=np.asarray(p,'f4').reshape(-1,3)*K+[0,HY,zz];p=np.ascontiguousarray(p,'f4');o=np.zeros(len(p),'f4');L.qq(p.ctypes.data_as(ctypes.c_void_p),len(p),o.ctypes.data_as(ctypes.c_void_p));return o
    def sx(y,z):x=np.linspace(.12,0,1200);d=q(np.c_[x,np.full(1200,y),np.full(1200,z)]);i=np.argmax(d<0);return np.array([x[i],y,z])
    a,b,c=P[n];s_=1.12 if n in('elder',) else 1
    A,B,D=sx(a,.045*s_),sx(b,.012*s_),sx(c,.060*s_);N=np.cross(B-A,D-A);N/=np.linalg.norm(N);N*=np.sign(N[0]);w=[]
    for u in np.linspace(0,1,9):
        for v in np.linspace(0,1-u,9):
            p=A+(B-A)*u+(D-A)*v;t=np.linspace(-.01,.03,400);d=q(p+N*t[:,None]);w.append(t[np.argmax(d>0)])
    print(n,HY,'A',A.round(4),'B',B.round(4),'C',D.round(4),'n',N.round(3),'off',round(float(N@A),4),'鼓出mm',round(max(w)*1000*K,1))
print('---- 第二輪')
import json
IN=dict(son=(.0035,.0085),dau=(.0060,.0085),courier=(.0030,.0090),man=(.0040,.0085),woman=(.0045,.0075),elder=(.0055,.0100),grandpa=(.0035,.0090))
MC=dict(son=(.0268,-.0552),dau=(.0236,-.0529),courier=(.0300,-.0558),man=(.0262,-.0655),woman=(.0226,-.0594),elder=(.0272,1.0886),grandpa=(.0275,-.0544))
out={}
for n,(f,HY,K) in C.items():
    s=open(f).read();fn=re.search(r'F (headB|eHead|gHead)\(V p0\)',s)[1]
    if HY is None:
        m=re.search(r'#define (HY|OY) (\S+?)f?\n',s+open('sdf.c').read());HY=float(m[2].strip('()f'))
    zz=.006 if fn=='eHead' else .004
    t=re.sub(r"CHEEKPLANE\([^)]*\)","",s);open(f'/tmp/lm_src_{n}.c','w').write(t.replace('#include "','#include "/home/claude/cast/'+('people/' if 'people' in f else '')))
    open('/tmp/lm.c','w').write(f'#include "/tmp/lm_src_{n}.c"\nvoid qq(const float*p,int n,float*o){{for(int i=0;i<n;i++)o[i]={fn}(v(p[i*3],p[i*3+1],p[i*3+2]));}}')
    so=f'/tmp/lm2_{n}.so';subprocess.run(['gcc','-O2','-w','-shared','-fPIC','-fopenmp','/tmp/lm.c','-o',so,'-lm'],check=True);L=ctypes.CDLL(so)
    def q(p):
        p=np.asarray(p,'f4').reshape(-1,3)*K+[0,HY,zz];p=np.ascontiguousarray(p,'f4');o=np.zeros(len(p),'f4');L.qq(p.ctypes.data_as(ctypes.c_void_p),len(p),o.ctypes.data_as(ctypes.c_void_p));return o
    def sx(y,z):x=np.linspace(.12,0,1200);d=q(np.c_[x,np.full(1200,y),np.full(1200,z)]);i=np.argmax(d<0);return np.array([x[i],y,z])
    a,b,c=P[n];s_=1.12 if n=='elder' else 1;A,B,D=sx(a,.045*s_),sx(b,.012*s_),sx(c,.060*s_);B=B-[IN[n][0],0,0];D=D-[IN[n][1],0,0]
    N=np.cross(B-A,D-A);N/=np.linalg.norm(N);N*=np.sign(N[0]);o=N@A
    mx_,my_=MC[n];z=np.linspace(.16,0,1600);d=q(np.c_[np.full(1600,mx_),np.full(1600,my_),z]);mz=z[np.argmax(d<0)];M=np.array([mx_,my_,mz])
    N2=np.array([.70,-.24,.67]);N2/=np.linalg.norm(N2);oy=1.112+.02 if n=='elder' else 0
    # 嘴邊那一帶表面最鼓的地方
    Y,X=np.meshgrid(np.linspace(-.095,-.030,14)*s_+oy,np.linspace(.03,.06,14)*s_);best=-9
    for x,y in zip(X.ravel(),Y.ravel()):
        d=q(np.c_[np.full(1600,x),np.full(1600,y),z]);i=np.argmax(d<0)
        if d[i]<0:best=max(best,N2@[x,y,z[i]])
    print(n,'N',N.round(3),'o',round(float(o),4),'嘴角離面',round(float(o-N@M)*1000,1),'| 面2 最鼓',round(best,4),'嘴角',round(float(N2@M),4));out[n]=[N.tolist(),float(o),N2.tolist(),float(best),float(N2@M)]
json.dump(out,open('/tmp/pl.json','w'))
