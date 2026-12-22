// 長輩角色的雕塑（阿嬤）。座標 x=角色左側, y=上, z=前。公尺
#include "sdf.c"
#define OY .185f
#define MC 900
#define SEG 6
static float CP[MC][SEG+1][4],CB[MC][4];static int NC=0;
void set_curls(const float*a,int n){NC=n<MC?n:MC;for(int i=0;i<NC;i++){V c=v(0,0,0);for(int j=0;j<=SEG;j++){for(int k=0;k<4;k++)CP[i][j][k]=a[(i*(SEG+1)+j)*4+k];c=add(c,v(CP[i][j][0],CP[i][j][1],CP[i][j][2]));}c=mul(c,1.f/(SEG+1));float r=0;for(int j=0;j<=SEG;j++)r=mx(r,len(sub(v(CP[i][j][0],CP[i][j][1],CP[i][j][2]),c))+CP[i][j][3]);CB[i][0]=c.x;CB[i][1]=c.y;CB[i][2]=c.z;CB[i][3]=r;}}
F curls(V p,float lim){float d=lim;for(int i=0;i<NC;i++){float b=len(sub(p,v(CB[i][0],CB[i][1],CB[i][2])))-CB[i][3];if(b>d+.004f)continue;float q=1e3f;for(int j=0;j<SEG;j++){float*A=CP[i][j],*B=CP[i][j+1];q=mn(q,cone(p,v(A[0],A[1],A[2]),v(B[0],B[1],B[2]),A[3],B[3]));}d=smin(d,q,.0065f);}return d;}
static const V eS={.146f,1.098f,-.012f},eD={.7071f,-.7071f,0};
#define UA .232f
#define FA .212f
F eTorso(V a){float d=ell(a,v(0,1.035f,-.014f),v(.142f,.120f,.098f));d=smin(d,ell(a,v(.052f,.995f,.050f),v(.060f,.055f,.046f)),.06f);d=smin(d,ell(a,v(0,.885f,.014f),v(.142f,.135f,.114f)),.07f);d=smin(d,ell(a,v(0,.775f,-.008f),v(.150f,.100f,.114f)),.06f);
  d=smin(d,ell(a,v(0,1.085f,-.046f),v(.098f,.075f,.058f)),.05f);d=smin(d,cone(a,v(.02f,1.135f,-.014f),v(.126f,1.098f,-.012f),.044f,.047f),.05f);return d;}
F eHead(V p0){V p=v(p0.x,p0.y-OY,p0.z-.006f);V a=v(fabsf(p.x),p.y,p.z);
  float d=ell(a,v(0,1.180f,-.016f),v(.110f,.111f,.119f));d=smin(d,ell(a,v(0,1.112f,.012f),v(.088f,.076f,.088f)),.055f);
  d=smin(d,ell(a,v(.056f,1.112f,.056f),v(.034f,.028f,.032f)),.030f);          // 蘋果肌
  d=smin(d,ell(a,v(.041f,1.068f,.046f),v(.036f,.029f,.036f)),.045f);          // 臉頰下緣（鬆一點）
  d=smin(d,ell(a,v(0,1.047f,.066f),v(.028f,.021f,.025f)),.035f);              // 下巴
  d=smin(d,ell(a,v(0,1.080f,.085f),v(.034f,.022f,.022f)),.024f);              // 嘴部
  d=smax(d,-ell(a,v(.044f,1.150f,.122f),v(.030f,.024f,.022f)),.028f);         // 眼窩
  d=smin(d,ell(a,v(.045f,1.1235f,.0865f),v(.022f,.0065f,.010f)),.012f);       // 眼袋
  d=smin(d,ell(a,v(.043f,1.1790f,.0850f),v(.030f,.012f,.014f)),.030f);        // 眉骨
  d=smin(d,ell(a,v(0,1.142f,.102f),v(.0105f,.030f,.013f)),.020f);d=smin(d,ell(a,v(0,1.1175f,.1215f),v(.0165f,.0135f,.0150f)),.012f);d=smin(d,ell(a,v(.0145f,1.1135f,.1120f),v(.0095f,.0085f,.0105f)),.008f);
  {V A=v(.0225f,1.1165f,.112f),B=v(.0355f,1.1010f,.1020f),C=v(.0395f,1.0860f,.0950f);float g=smin(cone(a,A,B,.0016f,.0024f),cone(a,B,C,.0024f,.0002f),.004f);d=smax(d,-g,.012f);}  // 法令紋
  d=smin(d,ell(a,v(0,1.0755f,.1035f),v(.0185f,.0058f,.0075f)),.008f);         // 下唇
  d=smin(d,ell(a,v(.006f,1.0885f,.1055f),v(.0150f,.0042f,.0060f)),.008f);     // 上唇
  V e=sub(a,v(.107f,1.122f,-.010f));e=rotY(e,-.38f);float er=ell(e,v(.006f,0,0),v(.0092f,.0325f,.0215f));er=smax(er,-ell(e,v(.0145f,.004f,.003f),v(.0075f,.023f,.0145f)),.006f);er=smin(er,ell(e,v(.007f,-.0235f,.003f),v(.0085f,.013f,.0105f)),.008f);d=smin(d,er,.010f);
  V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.085f,-.022f),v(0,1.265f,-.004f),.050f,.046f),.024f);
  d=smin(d,cone(n,v(.012f,1.125f,.020f),v(.040f,1.235f,-.006f),.010f,.014f),.022f);return d;}
F eLeg(V a){float d=cone(a,v(.078f,.76f,-.004f),v(.082f,.415f,.004f),.084f,.066f);d=smin(d,cone(a,v(.082f,.415f,.004f),v(.086f,.10f,-.010f),.064f,.055f),.03f);return d;}
F eFoot(V q){ // q：腳的座標，原點在腳踝正下方地面
  float d=ell(q,v(0,.040f,.060f),v(.040f,.036f,.098f));d=smin(d,ell(q,v(-.004f,.034f,.108f),v(.041f,.028f,.052f)),.03f);d=smin(d,ell(q,v(0,.045f,-.022f),v(.031f,.045f,.036f)),.035f);d=smin(d,cone(q,v(0,.085f,-.004f),v(0,.20f,-.002f),.034f,.037f),.045f);d=smin(d,ell(q,v(0,.066f,.040f),v(.030f,.034f,.050f)),.03f);return smax(d,.0115f-q.y,.006f);}
F eSole(V q){float w=sqrtf(q.x*q.x+(q.z+.026f)*(q.z+.026f))-.040f,t=sqrtf(q.x*q.x*.93f+(q.z-.116f)*(q.z-.116f))-.050f;return smin(w,t,.13f);}
F elder(int part,V p){V a=v(fabsf(p.x),p.y,p.z);V el=add(eS,mul(eD,UA)),wr=add(eS,mul(eD,UA+FA));el.z=-.014f;wr.z=-.002f;V q=sub(a,v(.086f,0,-.010f));q=rotY(q,.12f);
  switch(part){
  case 0:return smax(eHead(p),1.085f-p.y,.004f);
  case 1:{V h=v(p.x,p.y-OY,p.z-.006f);V ha=v(a.x,h.y,h.z);float sk=ell(h,v(0,1.186f,-.020f),v(.1200f,.1180f,.1270f));
    float az=atan2f(ha.x,ha.z+.02f);float yl=1.222f-.072f*ss(.55f,1.15f,az)+.0f; yl-=.075f*ss(1.75f,2.3f,az); // 前額高、鬢角低、後頸更低
    sk=smax(sk,yl-h.y,.014f);sk=smax(sk,-ell(ha,v(.118f,1.118f,-.002f),v(.030f,.040f,.028f)),.010f);return curls(p,sk);}
  case 2:{float d=cone(a,eS,el,.043f,.038f);d=smin(d,ell(a,add(eS,mul(eD,.17f)),v(.043f,.043f,.040f)),.03f);d=smin(d,cone(a,el,wr,.036f,.0245f),.014f);d=smin(d,ell(a,add(el,mul(eD,.055f)),v(.039f,.039f,.036f)),.025f);d=smin(d,hand(a,wr,eD,1.27f,0),.014f);return smax(d,.075f-dot(sub(a,eS),eD),.004f);}
  case 4:{float t=dot(sub(a,eS),eD),y=p.y,ang=atan2f(p.x,p.z);float d=eTorso(a)-.0125f;
    float B=ell(a,v(0,.70f,0),v(.176f,.14f,.142f));d=smin(d,smax(B,y-.80f,.03f),.06f);        // 下襬寬鬆
    d-=.0034f*sinf(ang*9+2.0f*sinf(y*9))*ss(.86f,.70f,y);d-=.0022f*sinf(y*80+3*sinf(ang*2+1))*ss(.98f,.90f,y)*ss(.80f,.88f,y)*ss(.05f,.10f,a.x);d-=.0024f*sinf((p.y*.8f-a.x)*100)*ss(.07f,.13f,a.x)*ss(.95f,1.05f,y);
    d-=.0022f*ss(.0155f,.0135f,a.x)*ss(0,.02f,p.z);                                             // 門襟
    float sl=cone(a,eS,add(eS,mul(eD,.20f)),.056f,.066f)-.0022f*sinf(t*85+a.z*40);sl=smax(sl,t-.186f,.007f);sl=smax(sl,-cone(a,add(eS,mul(eD,.150f)),add(eS,mul(eD,.3f)),.056f,.061f),.004f);d=smin(d,sl,.034f);
    d=smax(d,.708f+.004f*cosf(ang*2)-y,.008f);d=smax(d,-cone(p,v(0,1.158f,.002f),v(0,1.26f,.016f),.060f,.080f),.006f);return d;}
  case 5:{float d=eTorso(a)-.006f;d=smax(d,.70f-a.y,.03f);float L=eLeg(a);L-=.0026f*sinf(a.y*70+a.z*28+a.x*20)*ss(.45f,.60f,a.y)+.0030f*sinf(a.y*105+a.z*35)*ss(.24f,.13f,a.y);d=smin(d,L,.026f);d=smax(d,a.y-.80f,.01f);d=smax(d,.098f-a.y,.006f);return smax(d,-cone(a,v(.086f,.06f,-.010f),v(.0855f,.15f,-.009f),.050f,.048f),.004f);}
  case 6:return smax(eFoot(q),q.y-.17f,.004f);
  case 7:{float f=eFoot(q);float d=shell(f,.0055f,.0040f);d=smax(d,.045f-q.z+.35f*(q.y-.03f),.005f);d=smax(d,.012f-q.y,.003f);return d;}          // 拖鞋鞋面
  case 8:return smax(eSole(q)-.001f,fabsf(q.y-.0085f)-.0085f,.005f);
  case 9:{ // 小圓領
    float s=eTorso(a)-.0125f;s=smax(s,-cone(p,v(0,1.158f,.002f),v(0,1.26f,.016f),.060f,.080f),.006f);float d=shell(s,.0045f,.0032f);float n=sqrtf(p.x*p.x+(p.z-.004f)*(p.z-.004f));
    float y0=1.158f;float R=.108f+.012f*ss(0,.06f,p.z);d=smax(d,sqrtf(p.x*p.x+(p.z-.004f)*(p.z-.004f)+(p.y-y0)*(p.y-y0))-R,.006f);d=smax(d,.058f-n,.003f);
    float gap=.004f+.55f*mx(0,1.128f-p.y);d=smax(d,(p.z>0?gap:-1.f)-a.x,.005f);return d;}
  case 10:{V h=v(a.x,p.y-OY,p.z-.006f);float hd=eHead(p);float t=cl((h.x-.020f)/.048f,0,1),yc=1.1815f+.0085f*sinf(3.1f*powf(t,.8f))-.006f*t,w=.0040f*(1-.55f*t);float q2=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0004f)*(hd-.0004f)*1.6f+powf(mx(0,fabsf(h.x-.044f)-.024f),2));return p.z<0?1:q2-w-.0005f*sinf(h.x*900+h.y*500);}
  case 11:{if(p.x<0)return 1;V c=add(eS,mul(eD,UA+FA-.030f));c.z=-.004f;V d=sub(a,c);float t=dot(d,eD);V r=sub(d,mul(eD,t));float n=len(r);return sqrtf((n-.0345f)*(n-.0345f)+t*t)-.0052f;}
  }return 1;}
void egrid(int part,const float*o,float h,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic)
for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int k=0;k<nz;k++)out[((long)i*ny+j)*nz+k]=elder(part,v(o[0]+i*h,o[1]+j*h,o[2]+k*h));}
void eat(int part,const float*p,int n,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++){V q=v(p[i*3],p[i*3+1],p[i*3+2]);if(part>=0)out[i]=elder(part,q);else{float d=1e3f;for(int k=0;k<12;k++)d=mn(d,elder(k,q));out[i]=d;}}}
