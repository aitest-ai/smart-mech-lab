// 真貓：橘白短毛家貓。姿勢由 cat.py 給一組骨架點，這裡只負責把骨肉接起來
#include "../sdf.c"
#ifndef SQ
#define SQ(x) ((x)*(x))
#endif
static float G[256];
void set_pose(const float*a,int n){for(int i=0;i<n&&i<256;i++)G[i]=a[i];}
static inline V P4(int i){return v(G[i],G[i+1],G[i+2]);}
static float chain(V p,int o,int n,float k){float d=1;for(int i=0;i<n-1;i++)d=smin(d,cone(p,P4(o+i*4),P4(o+i*4+4),G[o+i*4+3],G[o+i*4+7]),k);return d;}
static float paw(V p,int o,float yaw,float s){V q=rotY(sub(p,P4(o)),yaw);q=mul(q,1/s);float d=ell(q,v(0,-.0005f,.001f),v(.0150f,.0115f,.0195f));V a=v(fabsf(q.x),q.y,q.z);
  d=smin(d,ell(a,v(.0046f,-.0020f,.0170f),v(.0050f,.0082f,.0088f)),.0035f);d=smin(d,ell(a,v(.0122f,-.0030f,.0120f),v(.0048f,.0074f,.0085f)),.0035f);
  d+=.0011f*expf(-SQ((a.x)/.0009f))*ss(.012f,.020f,q.z)+.0011f*expf(-SQ((a.x-.0092f)/.0010f))*ss(.008f,.017f,q.z);return smax(d,-.0108f-q.y,.004f)*s;}
#define HP 124   // 頭：位置3 yaw pitch roll 眼睛 耳朵
static inline V headl(V p){V q=sub(p,P4(HP));q=rotY(q,G[HP+3]);q=rotX(q,-G[HP+4]);float c=cosf(G[HP+5]),s=sinf(G[HP+5]);return v(c*q.x+s*q.y,-s*q.x+c*q.y,q.z);}
#define EC v(.0159f,.0048f,.0280f)
#define ER .0103f
static V eloc(V a){V e=sub(a,EC);e=rotY(e,.28f);e=rotX(e,.02f);float c=cosf(.19f),s=sinf(.19f);return v(c*e.x+s*e.y,-s*e.x+c*e.y,e.z);} // 眼睛座標：x 往外、z 往前，外眼角稍微上揚
// 眼睛張開的形狀：接近圓形，內眼角往鼻子下方尖出去、外眼角稍微尖（負值＝張開的地方）
static float eyeop(V e){V q=v(e.x,e.y,0);float a=q.x/.0065f,b=q.y/(q.y>0?.0056f:.0058f),r=sqrtf(a*a+b*b);float d=(r-1)*.0060f;d=smin(d,cone(q,v(-.0038f,-.0010f,0),v(-.0074f,-.0026f,0),.0030f,.0004f),.0018f);return smin(d,cone(q,v(.0034f,.0008f,0),v(.0076f,.0018f,0),.0034f,.0005f),.0018f);}
static float earf(V a,float back){V e=sub(a,v(.0240f,.0215f,-.0085f));float c=cosf(.40f+.30f*back),s=sinf(.40f+.30f*back);e=v(c*e.x-s*e.y,s*e.x+c*e.y,e.z);e=rotY(e,.45f+1.0f*back);e=rotX(e,-.12f-.55f*back);
  const float H=.0450f;float t=cl(e.y/H,-.3f,1);float w=.0228f*powf(mx(1-t,0),.74f)*(1+.14f*t)+.0012f;V q=v(e.x,0,(e.z+.0030f*(1-t))*1.40f);float r=sqrtf(q.x*q.x+q.z*q.z);float d=(r-w)*.72f;d=smax(d,e.y-H,.003f);d=smax(d,-.012f-e.y,.004f);
  float in=(r-(w-.0030f))*.72f;in=smax(in,.0035f-e.y,.006f);d=smax(d,-in,.0012f);               // 挖空
  d=smax(d,e.z-.10f*w-.0010f,.0025f);return d;}                                         // 前面打開
// 解剖比例：眼球直徑 20.6 mm、兩眼中心約 37 mm（頭寬的 45%）、內眼角間隔約眼距的六成；最寬在顴弓（眼睛那一排），往下收到下巴；口鼻部寬＝兩眼中心距離；
// 眼到鼻 0.59、眼到下巴 1.17（以兩眼距離為 1，36 張正面真貓照片的平均）
#define MY (-.0256f-.0030f*sinf(cl(a.x/.0120f,0,1)*1.9f))
static float headx(V p,int closed){V a=v(fabsf(p.x),p.y,p.z);
  float d=ell(a,v(0,.0070f,-.0085f),v(.0362f,.0318f,.0410f));
  d=smin(d,ell(a,v(.0170f,.0200f,-.0040f),v(.0230f,.0175f,.0240f)),.014f);         // 兩耳之間寬而平
  d=smin(d,ell(a,v(.0225f,-.0085f,.0000f),v(.0190f,.0215f,.0265f)),.018f);         // 臉頰
  d=smin(d,ell(a,v(0,.0135f,.0170f),v(.0255f,.0160f,.0180f)),.014f);               // 額頭
  d=smin(d,cone(a,v(.0012f,.0090f,.0300f),v(.0022f,-.0110f,.0455f),.0078f,.0084f),.012f); // 鼻樑：寬、往前下方斜
  d=smin(d,ell(a,v(0,-.0205f,.0270f),v(.0205f,.0145f,.0235f)),.014f);              // 口鼻部
  d=smin(d,ell(a,v(0,-.0205f,.0090f),v(.0265f,.0180f,.0300f)),.018f);              // 下顎
  d=smax(d,-ell(a,v(.0205f,.0045f,.0462f),v(.0135f,.0115f,.0085f)),.011f);         // 眼窩
  d=smin(d,ell(a,v(.0085f,-.0208f,.0410f),v(.0115f,.0082f,.0115f)),.0085f);        // 鬍鬚墊
  d=smin(d,ell(a,v(0,-.0320f,.0355f),v(.0110f,.0072f,.0110f)),.0090f);             // 下巴
  d+=.0009f*expf(-SQ(a.x/.0012f))*ss(-.0185f,-.0200f,p.y)*ss(-.0276f,-.0252f,p.y)*ss(.038f,.046f,p.z); // 人中
  d+=.0005f*expf(-SQ((p.y-MY)/.0014f))*ss(.0125f,.0070f,a.x)*ss(.034f,.041f,p.z);     // 嘴線
  d=smin(d,ell(a,v(0,-.0140f,.0526f),v(.0066f,.0036f,.0042f)),.0030f);d=smin(d,ell(a,v(0,-.0172f,.0526f),v(.0036f,.0032f,.0034f)),.0022f); // 鼻頭：上寬下窄
  d=smax(d,-ell(a,v(.0048f,-.0153f,.0557f),v(.0018f,.0011f,.0022f)),.0008f);
  V e=eloc(a);float R=len(e);
  d=smin(d,R-(ER+.0006f),.0060f);
  float n=closed?1:0;
  
  if(!n){float op=smax(eyeop(e),.001f-e.z,.001f);d=smax(d,-mx(op,R-.030f),.0010f);d=mn(d,smax(R-(ER-.0012f),-1e3f,.001f));}
  else{float yy=-.0026f+30.f*e.x*e.x-.0008f;if(e.z>0)d+=.0015f*expf(-SQ((e.y-yy)/.0009f))*ss(.0108f,.0082f,fabsf(e.x));}
  return smin(d,earf(a,G[HP+7]),.0070f);}
// 0 整隻  1 只有頭  2 沒有頭的身體  3 尾巴
static float body(V p){float d=chain(p,0,6,.050f);for(int i=0;i<3;i++)if(G[24+i*4+3]>0)d=smin(d,sph(p,P4(24+i*4),G[24+i*4+3]),.045f);return d;}
static float legs(V p,float d){for(int i=0;i<4;i++){int o=36+i*16;float L=smin(cone(p,P4(o),P4(o+4),G[o+3],G[o+7]),cone(p,P4(o+4),P4(o+8),G[o+7],G[o+11]),.016f);d=smin(d,L,i<2?.020f:.024f);}
  for(int i=0;i<4;i++){int o=36+i*16;float L=cone(p,P4(o+8),P4(o+12),G[o+11],.0112f);L=smin(L,paw(p,o+12,G[100+i*1],i<2?1.f:1.02f),.010f);d=smin(d,L,.012f);}return d;}
static float tail(V p){return chain(p,136,9,.004f);}
static float part(int k,V p){V h=headl(p);int c=G[HP+6]>.5f;
  if(k==1)return headx(h,c);if(k==3)return tail(p);if(k==4)return headx(h,1);
  float d=legs(p,body(p));if(k==2)return d;
  float H=headx(h,c);d=smin(d,H,.010f);float t=tail(p),b=.006f+.018f*ss(.05f,.0f,len(sub(p,P4(136))));d=smin(d,t,b);return smax(d,.0004f-p.y,.010f);}
void egrid(int k,const float*o,float h,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic)
for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int z=0;z<nz;z++)out[((long)i*ny+j)*nz+z]=part(k,v(o[0]+i*h,o[1]+j*h,o[2]+z*h));}
void eat(int k,const float*p,int n,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++)out[i]=part(k,v(p[i*3],p[i*3+1],p[i*3+2]));}
void eyeopen(const float*p,int n,float*o){for(int i=0;i<n;i++){V h=eloc(v(fabsf(p[i*3]),p[i*3+1],p[i*3+2]));o[i]=h.z>0?eyeop(h):.05f;}}
void headloc(const float*p,int n,float*o){for(int i=0;i<n;i++){V h=headl(v(p[i*3],p[i*3+1],p[i*3+2]));o[i*3]=h.x;o[i*3+1]=h.y;o[i*3+2]=h.z;}}
void eyeloc(const float*p,int n,float*o){for(int i=0;i<n;i++){V h=v(fabsf(p[i*3]),p[i*3+1],p[i*3+2]);h=eloc(h);o[i*3]=h.x;o[i*3+1]=h.y;o[i*3+2]=h.z;}}
// 毛流：沿著毛的方向把細雜訊抹成一絲一絲
static unsigned hh(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float ns(V p){int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);float fx=p.x-x,fy=p.y-y,fz=p.z-z,r=0;for(int i=0;i<8;i++){int a=i&1,b=i>>1&1,c=i>>2;r+=(a?fx:1-fx)*(b?fy:1-fy)*(c?fz:1-fz)*(hh(x+a,y+b,z+c)&65535)/65535.f;}return r;}
void fur(const float*p,const float*t,int n,float cell,float L,int m,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++){float s=0,w=0;for(int k=0;k<m;k++){float u=(k/(m-1.f)-.5f)*L;V q=v(p[i*3]+t[i*3]*u,p[i*3+1]+t[i*3+1]*u,p[i*3+2]+t[i*3+2]*u);s+=ns(mul(q,1/cell));w+=1;}out[i]=s/w;}}
