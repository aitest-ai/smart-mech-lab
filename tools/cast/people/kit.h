// 雕塑工具箱：只有「怎麼接骨肉」的計算，沒有任何人的長相。每個人的數字都寫在自己的檔案裡
#include "../sdf.c"
#define N3(a) (sizeof(a)/sizeof(a[0]))
static float limb(float t,float u,float w,const float T[][5],int n){int i=0;while(i<n-2&&t>T[i+1][0])i++;float q[5];float f=cl((t-T[i][0])/(T[i+1][0]-T[i][0]),0,1);
  for(int k=1;k<5;k++){float p0=T[i?i-1:0][k],p1=T[i][k],p2=T[i+1][k],p3=T[i<n-2?i+2:n-1][k];q[k]=.5f*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f*f*f);}
  float a=(u-q[1])/q[3],b=(w-q[2])/q[4],l=sqrtf(a*a+b*b);float g=sqrtf(a*a/(q[3]*q[3])+b*b/(q[4]*q[4]));return g<1e-5f?-mn(q[3],q[4]):l*(l-1)/g;}
F path(V p,const V*Q,int n,float r0,float r1){float g=1;for(int i=0;i+1<n;i++)g=smin(g,cone(p,Q[i],Q[i+1],r0+(r1-r0)*i/(n-1.f),r0+(r1-r0)*(i+1)/(n-1.f)),.0015f);return g;}
F groove(V a,const V*Q,int n,float D,float W){float g=1;for(int i=0;i+1<n;i++)g=mn(g,cone(a,Q[i],Q[i+1],0,0));return D*expf(-(g/W)*(g/W));}
typedef struct{V pc,pr;float zs[4],k0[4],ln[4],rr[4];V th[4];float tr[4];float kn;}Hand; // 手掌中心/半徑、四指位置/起點/長度/粗細、拇指四點、指節明顯度
static float handx(V p,V w,V d,const Hand*H){V n=v(d.y,-d.x,0),q=sub(p,w),l=v(dot(q,d),dot(q,n),q.z);if(l.x>.21f||l.x<-.08f)return mx(.02f,len(q)-.215f);
  float r=ell(l,H->pc,H->pr);r=smin(r,cone(l,v(.014f,H->pr.y*.42f,H->pr.z*.36f),v(H->pc.x,H->pr.y*.52f,H->pr.z*.66f),H->pr.y,H->pr.y*.86f),.012f);r=smin(r,cone(l,v(.014f,H->pr.y*.3f,-H->pr.z*.36f),v(H->pc.x+.010f,H->pr.y*.28f,-H->pr.z*.66f),H->pr.y*.95f,H->pr.y*.72f),.012f);
  for(int i=0;i<4;i++){float L=H->ln[i],R=H->rr[i],z=H->zs[i],s=1+.08f*(i==0||i==3);V A=v(H->k0[i]-.010f,-.0015f,z*.97f),B=v(H->k0[i]+L*.42f,.0011f,z*1.05f*s),C=v(H->k0[i]+L*.74f,.0070f,z*1.08f*s),D=v(H->k0[i]+L,.0145f,z*1.07f*s);
    float f=smin(cone(l,A,B,R*1.04f,R*.93f),cone(l,B,C,R*.96f,R*.85f),.002f);f=smin(f,cone(l,C,D,R*.87f,R*.71f),.002f);f=smin(f,sph(l,v(B.x,B.y-.001f*H->kn,B.z),R*(.97f+.05f*H->kn)),.003f);r=smin(r,f,.0055f);r=smin(r,sph(l,v(H->k0[i],-.0060f,z),R*.80f*H->kn),.007f);}
  float t=cone(l,H->th[0],H->th[1],H->tr[0],H->tr[1]);for(int i=1;i<3;i++)t=smin(t,cone(l,H->th[i],H->th[i+1],H->tr[i],H->tr[i+1]),.003f);return smin(r,t,.0085f);}
typedef struct{V c;float yaw,sk;V pr,lc,lr,cc,cr;V H[9];float hr;V G[4];float gr;V tc,tr;}Ear; // 位置、張開角度、底板、耳垂、耳窩、耳輪路線、對耳輪路線、耳珠
static float earx(float d,V a,const Ear*E){V e=sub(a,E->c);if(len(e)>.065f)return d;e=rotY(e,E->yaw);e.y-=E->sk*e.z;float r=ebowl(e,v(.0015f,.002f,-.002f),v(E->pr.x,E->pr.y*1.05f,E->pr.z*1.06f),.0048f);r=smin(r,ell(e,E->lc,E->lr),.008f);r=smax(r,-ell(e,E->cc,E->cr),.004f);r=smax(r,-ell(e,v(.008f,E->pr.y*.56f,-.001f),v(.005f,E->pr.y*.31f,E->pr.z*.48f)),.004f);
  r=smin(r,spipe(e,E->H,9,E->hr,E->hr*.92f),.0035f);r=smin(r,spipe(e,E->G,4,E->gr,E->gr),.004f);r=smin(r,ell(e,E->tc,E->tr),.004f);return smin(d,r,.0055f);}
F rbox(V p,V c,V h,float r){V q=v(fabsf(p.x-c.x)-h.x+r,fabsf(p.y-c.y)-h.y+r,fabsf(p.z-c.z)-h.z+r);return len(v(mx(q.x,0),mx(q.y,0),mx(q.z,0)))+mn(mx(q.x,mx(q.y,q.z)),0)-r;}
// 髮束：由各人的 .py 決定走向
#define SEG 14
#define MC 400
static float CP[MC][SEG+1][4],CB[MC][4];static int NC=0;
void set_curls(const float*a,int n){NC=n<MC?n:MC;for(int i=0;i<NC;i++){V c=v(0,0,0);for(int j=0;j<=SEG;j++){for(int k=0;k<4;k++)CP[i][j][k]=a[(i*(SEG+1)+j)*4+k];c=add(c,v(CP[i][j][0],CP[i][j][1],CP[i][j][2]));}c=mul(c,1.f/(SEG+1));float r=0;for(int j=0;j<=SEG;j++)r=mx(r,len(sub(v(CP[i][j][0],CP[i][j][1],CP[i][j][2]),c))+CP[i][j][3]);CB[i][0]=c.x;CB[i][1]=c.y;CB[i][2]=c.z;CB[i][3]=r;}}
F curls(V p,float lim,float k){float d=lim;for(int i=0;i<NC;i++){float b=len(sub(p,v(CB[i][0],CB[i][1],CB[i][2])))-CB[i][3];if(b>d+k)continue;float q=1e3f;for(int j=0;j<SEG;j++){float*A=CP[i][j],*B=CP[i][j+1];q=mn(q,cone(p,v(A[0],A[1],A[2]),v(B[0],B[1],B[2]),A[3],B[3]));}d=smin(d,q,k);}return d;}
// 襯衫領：繞著脖子往外翻的一片布。y＝領口高度、z0＝脖子前後位置、R＝半徑、wd＝領片寬、tip＝領尖多長、gap＝前面開口
F collarx(V p,float y,float z0,float R,float wd,float tip,float gap,float sl){float zz=p.z-z0,r=sqrtf(p.x*p.x*1.02f+zz*zz*.92f),top=y-sl*zz,u=top-p.y;float f=fabsf(p.x)/.05f;float w=wd+tip*ss(.0f,.05f,zz)*expf(-powf((fabsf(p.x)-.034f)/.020f,2));
  float s=fabsf(r-(R+.0052f+u*.52f))-.0030f;s=smax(s,smax(-u,u-w,.005f),.005f);float in=smax(fabsf(r-(R+u*.12f))-.0026f,smax(-u,u-wd-.030f,.004f),.005f);s=smin(s,in,.004f);if(zz>0)s=smax(s,(gap+u*.62f)-fabsf(p.x),.005f);return s*.85f;}
// 口罩：貼著臉的一層布＋掛耳繩。hd＝到臉的距離，h＝頭部座標
F maskx(V h,float hd,float top,float bot,float w,V e1,V e2){V a=v(fabsf(h.x),h.y,h.z);float s=smin(hd-.0030f,ell(h,v(0,(top+bot)*.5f,.058f),v(w*.86f,(top-bot)*.50f,.050f)),.022f);s=fabsf(s-.0030f)-.0026f;s=smax(s,h.y-(top-.42f*a.x+.0f),.004f);s=smax(s,bot+.32f*a.x-h.y,.004f);s=smax(s,a.x-w,.004f);s=smax(s,.012f-h.z,.004f);s=smax(s,bot+.0085f+.46f*mx(0,.070f-h.z)-h.y,.004f);
  s-=.0009f*sinf((h.y+.10f*a.x)*420)*ss(w*.9f,w*.7f,a.x);// 耳掛：貼著臉的表面走到耳朵前面
  V o=v(0,h.y,h.z);float l1=cone(o,v(0,top-.42f*w-.010f,.084f),v(0,e1.y,e1.z+.004f),0,0),l2=cone(o,v(0,bot+.32f*w+.006f,.050f),v(0,e2.y,e2.z+.002f),0,0),l=mn(l1,l2),st=sqrtf(l*l+(hd-.0010f)*(hd-.0010f))-.0019f;return mn(s,mx(st,.035f-a.x));}
static float part(int k,V p);
#define EXPORTS void egrid(int k,const float*o,float h,int nx,int ny,int nz,float*out){_Pragma("omp parallel for schedule(dynamic)") for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int z=0;z<nz;z++)out[((long)i*ny+j)*nz+z]=part(k,v(o[0]+i*h,o[1]+j*h,o[2]+z*h));} \
void eat(int k,const float*p,int n,float*out){_Pragma("omp parallel for") for(int i=0;i<n;i++)out[i]=part(k,v(p[i*3],p[i*3+1],p[i*3+2]));}
