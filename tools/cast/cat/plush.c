// 貓玩偶：填棉花的布娃娃，自己的比例和做工（短手短腳、鈕扣眼睛、車縫線），不是把真貓改形狀
#include "../sdf.c"
#ifndef SQ
#define SQ(x) ((x)*(x))
#endif
static V rz(V p,float a){float c=cosf(a),s=sinf(a);return v(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
static float seam(float x,float w,float d){return d*expf(-SQ(x/w));}
static float ear(V a,V c,float rot,float w,float h){V e=rz(sub(a,c),rot);float t=cl(e.y/h,-.25f,1);float hw=w*(1-t*.80f);float d=smax(fabsf(e.x)-hw,fabsf(e.z+.002f)-.0115f*(1-.45f*t),.012f);d=smax(d,e.y-h,.010f);d=smax(d,-.02f-e.y,.004f);d+=.0035f*expf(-SQ(e.x/(hw*.55f+.002f)))*ss(h*.95f,h*.4f,e.y)*ss(0,.006f,e.z);return d*.8f;}
static float head(V a,V c){V h=sub(a,c);float d=ell(h,v(0,0,0),v(.0840f,.0690f,.0700f));d=smin(d,ell(h,v(.034f,-.022f,.012f),v(.044f,.038f,.046f)),.03f);d=smin(d,ell(h,v(0,-.021f,.052f),v(.030f,.022f,.024f)),.014f);d=smin(d,ear(h,v(.049f,.044f,-.004f),.42f,.0290f,.046f),.008f);
  d+=seam(h.x,.0011f,.0020f)*ss(-.005f,.012f,h.y)+seam(fabsf(h.z+.006f)-.0f,.0011f,.0016f)*ss(.030f,.045f,h.x)*0;return d;}
static float sit(V p){V a=v(fabsf(p.x),p.y,p.z);float d=ell(a,v(0,.098f,-.012f),v(.0800f,.1000f,.0740f));d=smin(d,ell(a,v(0,.070f,.004f),v(.0820f,.0720f,.0780f)),.03f);d+=seam(p.x,.0012f,.0022f)*ss(.0f,.03f,p.z)+seam(p.x,.0012f,.0022f)*ss(0,-.03f,p.z);
  d=smin(d,head(a,v(0,.238f,.006f)),.012f);
  float arm=cone(a,v(.062f,.150f,.018f),v(.052f,.092f,.066f),.0215f,.0245f);arm=smin(arm,ell(a,v(.050f,.082f,.074f),v(.0245f,.0245f,.0235f)),.01f);d=smin(d,arm,.005f);
  float ft=cone(a,v(.052f,.036f,.030f),v(.066f,.036f,.092f),.0310f,.0290f);V f=sub(a,v(.067f,.037f,.102f));ft=smin(ft,ell(f,v(0,0,0),v(.0330f,.0330f,.0250f)),.012f);for(int i=0;i<2;i++)ft+=seam(f.x+(i?.0095f:-.0095f),.0010f,.0018f)*ss(.004f,.016f,f.z)*ss(-.006f,.004f,f.y);d=smin(d,ft,.005f);
  V T[6]={{.0f,.040f,-.078f},{.030f,.026f,-.108f},{.072f,.022f,-.108f},{.104f,.022f,-.080f},{.118f,.022f,-.040f},{.112f,.023f,-.004f}};float t=1;for(int i=0;i<5;i++)t=smin(t,cone(p,T[i],T[i+1],.0165f,.0165f),.004f);return smin(d,t,.006f);}
static float lie(V p){V a=v(fabsf(p.x),p.y,p.z);float d=ell(a,v(0,.056f,-.050f),v(.0760f,.0580f,.1300f));d=smin(d,ell(a,v(0,.050f,.030f),v(.0640f,.0500f,.0600f)),.04f);d+=seam(p.x,.0012f,.0022f)*ss(.05f,.07f,p.y);
  d=smin(d,head(a,v(0,.098f,.094f)),.010f);float arm=cone(a,v(.052f,.026f,.070f),v(.062f,.0235f,.150f),.0235f,.0225f);arm=smin(arm,ell(a,v(.063f,.0235f,.160f),v(.0265f,.0230f,.0240f)),.01f);d=smin(d,arm,.005f);
  float lg=cone(a,v(.062f,.030f,-.110f),v(.104f,.0255f,-.168f),.0290f,.0245f);lg=smin(lg,ell(a,v(.110f,.0260f,-.176f),v(.0280f,.0250f,.0280f)),.01f);d=smin(d,lg,.006f);
  V T[5]={{0,.040f,-.168f},{.004f,.026f,-.205f},{.020f,.0195f,-.244f},{.048f,.0190f,-.272f},{.084f,.0190f,-.282f}};float t=1;for(int i=0;i<4;i++)t=smin(t,cone(p,T[i],T[i+1],.0165f,.0165f),.004f);return smin(d,t,.006f);}
static int M=0;void set_pose(const float*a,int n){M=(int)a[0];}
static float part(int k,V p){float d=M?lie(p):sit(p);return smax(d,.0004f-p.y,.012f);}
void egrid(int k,const float*o,float h,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic)
for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int z=0;z<nz;z++)out[((long)i*ny+j)*nz+z]=part(k,v(o[0]+i*h,o[1]+j*h,o[2]+z*h));}
void eat(int k,const float*p,int n,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++)out[i]=part(k,v(p[i*3],p[i*3+1],p[i*3+2]));}
