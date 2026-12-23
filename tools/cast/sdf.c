// 自製雕塑核心：用距離場描述每個零件。座標 x=角色左側, y=上, z=前。單位公尺
#include <math.h>
typedef struct{float x,y,z;}V;
#define F static inline float
static inline V v(float x,float y,float z){V r={x,y,z};return r;}
static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}
F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
F len(V a){return sqrtf(dot(a,a));}
F mn(float a,float b){return a<b?a:b;} F mx(float a,float b){return a>b?a:b;}
F cl(float a,float l,float h){return a<l?l:a>h?h:a;}
F smin(float a,float b,float k){float h=mx(k-fabsf(a-b),0)/k;return mn(a,b)-h*h*k*.25f;}
F smax(float a,float b,float k){return -smin(-a,-b,k);}
F ss(float a,float b,float x){float t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
F ell(V p,V c,V r){p=sub(p,c);V a=v(p.x/r.x,p.y/r.y,p.z/r.z),b=v(a.x/r.x,a.y/r.y,a.z/r.z);float k0=len(a),k1=len(b);return k1<1e-6f?-mn(r.x,mn(r.y,r.z)):k0*(k0-1)/k1;}
F cone(V p,V a,V b,float ra,float rb){V d=sub(b,a),q=sub(p,a);float t=cl(dot(q,d)/dot(d,d),0,1);return len(sub(q,mul(d,t)))-(ra+(rb-ra)*t);}
F sph(V p,V c,float r){return len(sub(p,c))-r;}
F shell(float d,float o,float t){return fabsf(d-o)-t;}
static inline V rotY(V p,float a){float c=cosf(a),s=sinf(a);return v(c*p.x-s*p.z,p.y,s*p.x+c*p.z);}
static inline V rotX(V p,float a){float c=cosf(a),s=sinf(a);return v(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
#define MAXL 400
static float LK[MAXL][8];static int NL=0,LG[MAXL];
void set_locks(const float*a,const int*g,int n){NL=n<MAXL?n:MAXL;for(int i=0;i<NL;i++){LG[i]=g[i];for(int j=0;j<8;j++)LK[i][j]=a[i*8+j];}}
F locks(V p,float k){float tot=1e3f;int i=0;while(i<NL){int g=LG[i];float d=1e3f;for(;i<NL&&LG[i]==g;i++){float*L=LK[i];d=smin(d,cone(p,v(L[0],L[1],L[2]),v(L[3],L[4],L[5]),L[6],L[7]),.012f);}tot=smin(tot,d,k);}return tot;}

/* ================= 小學生 ================= */
static const V kS={.112f,.935f,-.004f},kD={.7071f,-.7071f,0};
F hand(V p,V w,V d,float s,int stub){ // w 手腕, d 方向；掌心朝內下
  V n=v(-d.y*-1,0,0);n=v(d.y,-d.x,0); // 掌心法線
  V q=sub(p,w);float a=dot(q,d)/s,b=dot(q,n)/s,c=q.z/s;V l=v(a,b,c);float r;
  if(!stub){
    r=ell(l,v(.040f,.002f,.001f),v(.034f,.0145f,.030f));r=smin(r,ell(l,v(.016f,.004f,.017f),v(.022f,.014f,.016f)),.012f);
    float zs[4]={.0235f,.0085f,-.0065f,-.0205f},ln[4]={.038f,.043f,.040f,.031f},rr[4]={.0088f,.0090f,.0087f,.0078f};
    for(int i=0;i<4;i++){V A=v(.062f-(i==3?.006f:0),0,zs[i]*.93f),B=v(A.x+ln[i]*.55f,.005f,zs[i]*1.10f),C=v(A.x+ln[i],.016f,zs[i]*1.14f);float f=smin(cone(l,A,B,rr[i]*1.03f,rr[i]),cone(l,B,C,rr[i],rr[i]*.86f),.004f);r=smin(r,f,.0065f);}
    V A=v(.018f,.006f,.022f),B=v(.040f,.013f,.041f),C=v(.060f,.018f,.047f);r=smin(r,smin(cone(l,A,B,.0125f,.0105f),cone(l,B,C,.0105f,.0088f),.005f),.011f);
  }else{
    r=ell(l,v(.045f,0,0),v(.056f,.033f,.049f));for(int i=0;i<3;i++){float z=(1-i)*.030f;r=smin(r,cone(l,v(.066f,0,z*.9f),v(.097f,.010f,z*1.1f),.0205f,.0175f),.012f);}
    r=smin(r,cone(l,v(.022f,.008f,.034f),v(.055f,.016f,.064f),.021f,.0165f),.018f);
  }
  return r*s;}
F kTorso(V a){float d=ell(a,v(0,.865f,-.004f),v(.114f,.115f,.075f));d=smin(d,ell(a,v(0,.745f,.006f),v(.100f,.12f,.076f)),.06f);d=smin(d,ell(a,v(0,.64f,-.004f),v(.108f,.085f,.084f)),.05f);d=smin(d,cone(a,v(.02f,.945f,-.006f),v(.098f,.932f,-.006f),.040f,.040f),.04f);return d;}
F kLeg(V a){float d=cone(a,v(.070f,.60f,0),v(.074f,.335f,.006f),.060f,.045f);d=smin(d,cone(a,v(.074f,.335f,.006f),v(.077f,.08f,-.008f),.042f,.031f),.02f);d=smin(d,ell(a,v(.077f,.235f,-.016f),v(.037f,.075f,.036f)),.03f);d=smin(d,ell(a,v(.074f,.338f,.026f),v(.026f,.028f,.024f)),.022f);return d;}
F kHead(V p){V a=v(fabsf(p.x),p.y,p.z);
  float d=ell(a,v(0,1.180f,-.012f),v(.116f,.112f,.120f));d=smin(d,ell(a,v(0,1.112f,.016f),v(.095f,.076f,.090f)),.055f);
  d=smin(d,ell(a,v(.050f,1.096f,.060f),v(.040f,.034f,.036f)),.035f);d=smin(d,ell(a,v(0,1.052f,.066f),v(.030f,.022f,.026f)),.035f);
  d=smax(d,-ell(a,v(.047f,1.150f,.122f),v(.034f,.030f,.022f)),.030f);
  d=smin(d,ell(a,v(0,1.146f,.104f),v(.010f,.030f,.012f)),.020f);d=smin(d,ell(a,v(0,1.121f,.122f),v(.0145f,.0115f,.0135f)),.012f);d=smin(d,ell(a,v(.011f,1.117f,.113f),v(.0075f,.007f,.009f)),.008f);
  V e=sub(a,v(.113f,1.128f,-.010f));e=rotY(e,-.38f);float er=ell(e,v(.006f,0,0),v(.0095f,.031f,.0215f));er=smax(er,-ell(e,v(.0145f,.003f,.003f),v(.0075f,.021f,.0135f)),.006f);er=smin(er,ell(e,v(.007f,-.021f,.003f),v(.008f,.010f,.010f)),.008f);d=smin(d,er,.010f);
  d=smin(d,cone(a,v(0,.94f,-.014f),v(0,1.075f,-.012f),.043f,.041f),.022f);return d;}
F kid(int part,V p){V a=v(fabsf(p.x),p.y,p.z);V el=add(kS,mul(kD,.180f)),wr=add(kS,mul(kD,.338f));el.z=-.006f;wr.z=.008f;
  switch(part){
  case 0:return kHead(p);
  case 1:{ // 頭髮
    float sk=ell(p,v(0,1.184f,-.016f),v(.128f,.124f,.131f));float cut=smax(-(p.y-(1.225f-.30f*mx(0,-(p.z-.050f))-.02f*ss(.08f,.02f,p.z))),-(p.y-1.083f),.01f);sk=smax(sk,cut,.012f);
    sk=smax(sk,-ell(a,v(.124f,1.122f,-.002f),v(.030f,.036f,.026f)),.008f);return smin(sk,locks(p,.0045f),.006f);}
  case 2:{float d=cone(a,kS,el,.037f,.032f);d=smin(d,cone(a,el,wr,.0315f,.0215f),.012f);d=smin(d,ell(a,add(el,mul(kD,.045f)),v(.034f,.034f,.032f)),.02f);d=smin(d,hand(a,wr,kD,1.0f,0),.010f);return smax(d,.055f-dot(sub(a,kS),kD),.004f);}
  case 3:return smax(smax(kLeg(a),a.y-.46f,.004f),.10f-a.y,.004f);
  case 4:{float t=dot(sub(a,kS),kD),y=p.y,ang=atan2f(p.x,p.z);float d=kTorso(a)-.0125f-.010f*ss(.80f,.60f,y);
    d-=.0030f*sinf(y*95+3.0f*sinf(ang*2+1))*ss(.80f,.66f,y)*ss(.02f,.07f,a.x);d-=.0022f*sinf((p.y*.8f-a.x)*120)*ss(.05f,.11f,a.x)*ss(.80f,.88f,y);
    float sl=cone(a,kS,add(kS,mul(kD,.125f)),.047f,.059f);sl=smax(sl,t-.118f,.006f);sl=smax(sl,-cone(a,add(kS,mul(kD,.092f)),add(kS,mul(kD,.2f)),.050f,.052f),.004f);d=smin(d,sl,.030f);
    d=smax(d,.592f+.006f*cosf(ang*2)-y,.007f);d=smax(d,-cone(p,v(0,.978f,.004f),v(0,1.06f,.012f),.054f,.066f),.006f);return d;}
  case 5:{float d=kTorso(a)-.012f;d=smax(d,.57f-a.y,.02f);float L=cone(a,v(.066f,.60f,-.002f),v(.079f,.385f,.004f),.074f,.077f);L-=.0022f*sinf(a.y*110+a.z*30)*ss(.5f,.6f,a.y);d=smin(d,L,.022f);d=smax(d,a.y-.66f,.01f);d=smax(d,.388f-a.y,.006f);d=smax(d,-cone(a,v(.0765f,.37f,.004f),v(.0755f,.415f,.004f),.064f,.060f),.004f);return d;}
  case 6:{float d=smax(kLeg(a)-.0055f,a.y-.178f,.006f);d=smax(d,.05f-a.y,.004f);float r=shell(kLeg(a),.006f,.0042f);r=smax(r,fabsf(a.y-.168f)-.010f,.004f);return smin(d,r,.003f);}
  case 7:case 8:case 11:{V q=sub(a,v(.078f,0,-.008f));q=rotY(q,.13f);
    float up=ell(q,v(0,.046f,.046f),v(.044f,.044f,.088f));up=smin(up,ell(q,v(0,.066f,-.012f),v(.040f,.058f,.048f)),.045f);up=smin(up,ell(q,v(0,.082f,.030f),v(.027f,.030f,.040f)),.03f);up=smax(up,q.y-.118f+.10f*(q.z<0?0:-0.f),.006f);
    if(part==7){up=smax(up,-cone(q,v(0,.108f,-.002f),v(0,.16f,-.006f),.034f,.038f),.005f);return smax(up,.018f-q.y,.004f);}
    if(part==8){float s2=smin(sqrtf(q.x*q.x+(q.z+.022f)*(q.z+.022f))-.041f,sqrtf(q.x*q.x*.95f+(q.z-.076f)*(q.z-.076f))-.050f,.09f)-.003f;return smax(s2,fabsf(q.y-.0145f)-.0145f,.008f);}
    float cap=smax(shell(up,.0015f,.0040f),.098f-q.z-.35f*(q.y-.03f),.004f);cap=smax(cap,.022f-q.y,.004f);
    for(int i=0;i<3;i++){float z=.038f+i*.017f,y=.110f-i*.0125f;float hw=.021f;V A=v(-hw,y-.010f,z),B=v(0,y+.0035f,z-.001f),C=v(hw,y-.010f,z);cap=mn(cap,smin(cone(q,A,B,.0042f,.0042f),cone(q,B,C,.0042f,.0042f),.004f));}
    return cap;}
  case 9:{float n=sqrtf(p.x*p.x+(p.z-.0075f)*(p.z-.0075f));float y0=.984f-.16f*(p.z);float d=sqrtf((n-.0555f)*(n-.0555f)+(p.y-y0)*(p.y-y0)*.55f)-.0068f;
    float t=dot(sub(a,kS),kD);float s=smax(shell(cone(a,kS,add(kS,mul(kD,.125f)),.047f,.059f),.0005f,.0032f),fabsf(t-.108f)-.0075f,.003f);return mn(d,s);}
  case 10:{V A=v(.024f,1.199f,.1085f),B=v(.048f,1.2065f,.1015f),C=v(.073f,1.198f,.0835f);return smin(cone(a,A,B,.0058f,.0066f),cone(a,B,C,.0066f,.0036f),.006f);}
  }return 1;}

/* ================= 小熊店長 ================= */
static const V bS={.168f,.885f,0},bD={.7071f,-.7071f,0};
F bTorso(V a){float d=ell(a,v(0,.84f,-.004f),v(.168f,.13f,.125f));d=smin(d,ell(a,v(0,.665f,.022f),v(.195f,.19f,.178f)),.08f);d=smin(d,ell(a,v(0,.52f,-.004f),v(.172f,.10f,.150f)),.06f);d=smin(d,cone(a,v(.05f,.905f,0),v(.145f,.885f,0),.058f,.062f),.05f);return d;}
F bHead(V a){float d=ell(a,v(0,1.185f,-.004f),v(.186f,.168f,.166f));d=smin(d,ell(a,v(.085f,1.120f,.045f),v(.098f,.080f,.098f)),.06f);d=smin(d,ell(a,v(0,1.105f,.03f),v(.13f,.082f,.12f)),.05f);
  d=smax(d,-ell(a,v(.070f,1.205f,.186f),v(.042f,.040f,.030f)),.04f);
  V e=sub(a,v(.140f,1.325f,-.018f));float er=ell(e,v(0,0,0),v(.063f,.064f,.036f));er=smax(er,-ell(e,v(.002f,-.002f,.038f),v(.044f,.045f,.026f)),.012f);d=smin(d,er,.026f);
  for(int i=0;i<3;i++){float y=1.085f-i*.024f,x=.158f-i*.012f;d=smin(d,cone(a,v(x-.03f,y+.016f,.045f),v(x+.017f,y-.012f,.040f),.022f,.004f),.012f);}
  d=smin(d,cone(a,v(0,1.335f,.05f),v(.012f,1.385f,.062f),.022f,.004f),.012f);d=smin(d,cone(a,v(.014f,1.335f,.045f),v(.036f,1.372f,.055f),.018f,.004f),.010f);return d;}
F bMuz(V a){float d=ell(a,v(0,1.120f,.142f),v(.074f,.052f,.058f));d=smin(d,ell(a,v(.030f,1.113f,.168f),v(.041f,.036f,.036f)),.022f);d=smin(d,ell(a,v(0,1.082f,.150f),v(.040f,.024f,.036f)),.018f);return d;}
F bLeg(V a){float d=cone(a,v(.098f,.47f,0),v(.104f,.27f,.004f),.088f,.076f);return smin(d,cone(a,v(.104f,.27f,.004f),v(.108f,.08f,-.004f),.074f,.066f),.02f);}
F bApr(V a){float b=bTorso(a);return smin(b,ell(a,v(0,.52f,.018f),v(.185f,.19f,.172f)),.06f);}
F bear(int part,V p){V a=v(fabsf(p.x),p.y,p.z);V el=add(bS,mul(bD,.165f)),wr=add(bS,mul(bD,.300f));wr.z=.010f;float ang=atan2f(p.x,p.z);
  switch(part){
  case 0:return smin(bHead(a),cone(a,v(0,.93f,0),v(0,1.08f,0),.085f,.10f),.03f);
  case 1:{V e=sub(a,v(.140f,1.325f,-.018f));float in=smax(ell(e,v(.002f,-.003f,.0115f),v(.042f,.043f,.013f)),-1e3f,.001f);return mn(bMuz(a),in);}
  case 2:{float d=cone(a,bS,el,.062f,.056f);d=smin(d,cone(a,el,wr,.056f,.047f),.02f);d=smin(d,hand(a,wr,bD,1.0f,1),.022f);return smax(d,.130f-dot(sub(a,bS),bD),.004f);}
  case 3:{float d=smax(bLeg(a),a.y-.25f,.004f);V q=sub(a,v(.110f,0,0));q=rotY(q,.16f);float f=ell(q,v(0,.040f,.040f),v(.068f,.052f,.108f));for(int i=0;i<3;i++){float x=(i-1)*.040f;f=smin(f,ell(q,v(x,.034f,.128f-fabsf(x)*.35f),v(.0225f,.030f,.026f)),.010f);}d=smin(d,f,.04f);return smax(d,-a.y,.010f);}
  case 4:{float t=dot(sub(a,bS),bD),y=p.y;float d=bTorso(a)-.012f;d-=.0028f*sinf((p.y*.8f-a.x)*90)*ss(.09f,.16f,a.x)*ss(.72f,.80f,y);
    float sl=cone(a,bS,add(bS,mul(bD,.17f)),.074f,.079f)-.002f*sinf(t*120+a.z*30);sl=smax(sl,t-.160f,.008f);float cuff=smax(shell(cone(a,bS,add(bS,mul(bD,.17f)),.074f,.079f),.003f,.006f),fabsf(t-.150f)-.017f,.006f);sl=mn(sl,cuff);sl=smax(sl,-cone(a,add(bS,mul(bD,.140f)),add(bS,mul(bD,.26f)),.066f,.070f),.004f);d=smin(d,sl,.03f);
    d=smax(d,-cone(p,v(0,.985f,0),v(0,1.06f,0),.092f,.12f),.008f);d=smax(d,.50f-y,.01f);
    float n=sqrtf(p.x*p.x+p.z*p.z),cy=.972f-.10f*p.z;float c=smax(fabsf(n-.104f-(.03f*(cy-y+.02f)))-.0065f,fabsf(y-cy)-.027f-.012f*ss(.05f,.10f,p.z)*ss(.0f,.03f,a.x),.007f);c=smax(c,(.010f+.35f*mx(0,cy-y+.02f))-a.x-mx(0,-p.z)*4,.004f);return mn(d,c);}
  case 5:{float d=smax(bTorso(a)-.010f,.48f-a.y,.03f);float L=bLeg(a)-.016f-.0025f*sinf(a.y*85+a.z*25);d=smin(d,L,.02f);d=smax(d,a.y-.60f,.01f);d=smax(d,.150f-a.y,.007f);float c=smax(shell(bLeg(a),.021f,.0065f),fabsf(a.y-.162f)-.018f,.006f);d=mn(d,c);return smax(d,-cone(a,v(.107f,.12f,-.002f),v(.106f,.168f,0),.077f,.074f),.004f);}
  case 6:{float d=shell(bApr(a)-.003f*sinf(p.x*70)*ss(.52f,.40f,p.y),.0235f,.0042f);float w=.112f+.10f*ss(.80f,.715f,p.y)+.012f*ss(.6f,.4f,p.y);float r=smax(a.x-w,-(p.z-.012f),.01f);r=smax(r,.372f-p.y,.02f);r=smax(r,p.y-(.880f-.10f*a.x),.014f);return smax(d,r,.006f);}
  case 7:{float b=bTorso(a);float belt=smax(shell(b,.0245f,.0052f),fabsf(p.y-.722f+.02f*p.z)-.0125f,.004f);float st=smax(shell(mn(b,1e3f),.018f,.0050f),fabsf(a.x-(.092f+.0f*p.y))-.0125f,.004f);st=smax(st,.845f-.12f*(p.z<0?1:0)-p.y,.004f);
    float pk=smax(shell(bApr(a),.0315f,.0042f),mx(a.x-.088f,fabsf(p.y-.545f)-.052f),.006f);pk=smax(pk,-p.z,.01f);
    V k=sub(p,v(0,.722f,-.197f));float bow=ell(v(fabsf(k.x),k.y,k.z),v(.036f,.006f,-.004f),v(.036f,.020f,.012f));bow=smin(bow,sph(k,v(0,0,-.004f),.015f),.004f);bow=mn(bow,cone(v(fabsf(k.x),k.y,k.z),v(.008f,-.01f,0),v(.030f,-.10f,-.004f),.009f,.013f));return mn(mn(belt,st),mn(pk,bow));}
  case 8:{float d=ell(a,v(0,1.153f,.196f),v(.0275f,.0185f,.0185f));return smin(d,ell(a,v(0,1.143f,.196f),v(.014f,.015f,.014f)),.012f);}
  case 10:{V A=v(.044f,1.262f,.1555f),B=v(.068f,1.271f,.1480f),C=v(.092f,1.262f,.1340f);return smin(cone(a,A,B,.0072f,.0085f),cone(a,B,C,.0085f,.0052f),.006f);}
  case 11:{V k=v(a.x,p.y-.945f,p.z-.112f);float d=ell(k,v(.034f,0,0),v(.034f,.024f,.014f));d=smax(d,-(k.x-.004f)-.004f,.004f);d=smin(d,ell(k,v(0,0,.004f),v(.013f,.014f,.013f)),.004f);return d;}
  }return 1;}
F one(int c,int part,V p){return c?bear(part,p):kid(part,p);}
void grid(int c,int part,const float*o,float h,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic)
for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int k=0;k<nz;k++)out[((long)i*ny+j)*nz+k]=one(c,part,v(o[0]+i*h,o[1]+j*h,o[2]+k*h));}
void at(int c,int part,const float*p,int n,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++){V q=v(p[i*3],p[i*3+1],p[i*3+2]);if(part>=0)out[i]=one(c,part,q);else{float d=1e3f;for(int k=0;k<12;k++)d=mn(d,one(c,k,q));out[i]=d;}}}

// 嘴巴周圍的起伏：嘴唇底下微凸、人中、下唇下面的凹、嘴角的小窩。Y＝唇縫高度、W＝嘴半寬、C＝嘴角上揚
#define SQ(x) ((x)*(x))
#define MOUTHFORM(Y,W,C) if(a.z>.03f){d+=-.0020f*expf(-SQ(a.x/(W*.95f))-SQ((a.y-(Y))/.0095f))+.0021f*expf(-SQ(a.x/.0150f)-SQ((a.y-(Y)+.0150f)/.0046f))+.0011f*expf(-SQ(a.x/.0030f)-SQ((a.y-(Y)-.0125f)/.0055f))+.0013f*expf(-SQ((a.x-(W)-.0012f)/.0034f)-SQ((a.y-(Y)-(C))/.0050f));}

// 下顎線：從下巴往後往上斜切一刀（Y＝下巴底、Z＝下巴前後位置、S＝往耳朵上升的斜度、R＝稜線圓潤度）。要在接脖子之前用
// 只切前面：過了下顎角（耳朵下方）就把刀放低、放軟，後腦勺和後頸要順順接起來，不能有一圈稜線
#define JAWCUT(Y,Z,S,R) {float jb=ss(.014f,-.045f,a.z);d=smax(d,(Y)+(S)*cl((Z)-a.z,-.03f,.095f)-.017f*jb-a.y,(R)+.024f*jb);}
// 脖子和頭接合的弧度：下巴底下小（下顎線分明），耳後和後頸大
#define NECKK(K0) ((K0)+.026f*ss(.030f,-.035f,n.z))

// 臉頰的平面：從顴骨、下顎角、下巴側邊三點拉一個面，把鼓出來的部分削掉（法向量 NX,NY,NZ、距離 O、轉折圓潤度 R）
#define CHEEKPLANE(NX,NY,NZ,O,R) d=smax(d,(NX)*a.x+(NY)*a.y+(NZ)*a.z-(O),R);

// 平滑的管子：順著幾個點拉曲線（Catmull-Rom），不會有折角。耳輪、對耳輪用
static float spipe(V p,const V*Q,int n,float r0,float r1){float g=1;V A=Q[0];float ra=r0;int M=(n-1)*5;for(int s=1;s<=M;s++){float u=s/5.f;int i=(int)u;if(i>n-2)i=n-2;float f=u-i;V a=Q[i?i-1:0],b=Q[i],c=Q[i+1],d=Q[i<n-2?i+2:n-1],B;
  #define CR(k) B.k=.5f*(2*b.k+(c.k-a.k)*f+(2*a.k-5*b.k+4*c.k-d.k)*f*f+(3*b.k-a.k-3*c.k+d.k)*f*f*f);
  CR(x)CR(y)CR(z) float rb=r0+(r1-r0)*s/M;g=mn(g,cone(p,A,B,ra,rb));A=B;ra=rb;}return g;}
// 耳朵底板：像淺碗一樣往外翹，邊緣接到耳輪，後面才不會有縫。b＝邊緣往外翹多少
F ebowl(V e,V c,V r,float b){V q=sub(e,c);float dn=ss(-.05f,-.75f,q.y/r.y);if(q.y<0)r.y*=.94f;r.z*=1-.10f*dn;float u=(q.y*q.y)/(r.y*r.y)+(q.z*q.z)/(r.z*r.z);q.x-=b*(1-dn)*mn(u,1.3f);return ell(q,v(0,0,0),r)*.85f;}
