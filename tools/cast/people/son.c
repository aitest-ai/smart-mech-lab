// 兒子：三十多歲、戴黑框眼鏡、旁分短髮、T 恤牛仔褲。身高約 1.70
#include "kit.h"
#define HY 1.575f
#define K 1.07f
#define UA .285f
#define FA .250f
static const V S={.178f,1.318f,-.014f},D7={.70710678f,-.70710678f,0};
static const float TA[][5]={{-.02f,0,0,.047f,.047f},{.07f,.001f,.002f,.047f,.050f},{.140f,.002f,.003f,.0430f,.0465f},{.225f,0,.001f,.0365f,.0390f},{.283f,0,-.003f,.0330f,.0375f},{.322f,.0012f,.002f,.0350f,.0415f},{.375f,.0010f,.003f,.0318f,.0378f},{.440f,0,.001f,.0245f,.0300f},{.497f,0,0,.0188f,.0250f},{.535f,0,0,.0172f,.0238f},{.57f,0,0,.0172f,.0248f}};
static const float TL[][5]={{-.97f,.080f,-.004f,.086f,.098f},{-.88f,.088f,-.002f,.088f,.095f},{-.76f,.089f,.005f,.080f,.086f},{-.63f,.088f,.008f,.070f,.075f},{-.52f,.087f,.008f,.0600f,.0635f},{-.46f,.088f,.005f,.0580f,.0620f},{-.36f,.091f,-.008f,.0570f,.0645f},{-.25f,.094f,-.012f,.0515f,.0580f},{-.15f,.096f,-.012f,.0480f,.0535f},{-.07f,.097f,-.010f,.0490f,.0545f}};
static const Hand HD={{.050f,-.0005f,-.0005f},{.053f,.0132f,.0375f},{.0280f,.0094f,-.0093f,-.0268f},{.090f,.095f,.090f,.081f},{.071f,.079f,.073f,.057f},{.0088f,.0091f,.0087f,.0076f},{{.018f,.007f,.022f},{.054f,.0115f,.0470f},{.081f,.0140f,.0585f},{.102f,.0140f,.0635f}},{.0135f,.0106f,.0096f,.0076f},.85f};
static const Ear EA={{.0805f,-.0020f,-.0120f},-.40f,.10f,{.0048f,.0265f,.0160f},{.0030f,-.0215f,.0030f},{.0046f,.0088f,.0080f},{.0085f,-.0030f,.0030f},{.0085f,.0115f,.0082f},
  {{.0035f,.0085f,.0090f},{.0050f,.0115f,.0132f},{.0064f,.0215f,.0105f},{.0070f,.0275f,.0015f},{.0076f,.0240f,-.0095f},{.0080f,.0115f,-.0160f},{.0074f,-.0035f,-.0158f},{.0058f,-.0155f,-.0088f},{.0046f,-.0225f,-.0015f}},.0029f,{{.0054f,.0145f,-.0036f},{.0066f,.0055f,-.0086f},{.0064f,-.0060f,-.0082f},{.0054f,-.0128f,-.0015f}},.0025f,{.0050f,-.0045f,.0110f},{.0035f,.0050f,.0033f}};
F torso(V a){float d=ell(a,v(0,1.245f,-.012f),v(.158f,.140f,.103f));d=smin(d,ell(a,v(.066f,1.245f,.046f),v(.066f,.056f,.042f)),.05f);d=smin(d,ell(a,v(0,1.070f,.004f),v(.134f,.150f,.100f)),.07f);d=smin(d,ell(a,v(0,.925f,-.006f),v(.146f,.110f,.110f)),.06f);
  d=smin(d,ell(a,v(.060f,1.285f,-.055f),v(.080f,.085f,.042f)),.05f);return smin(d,cone(a,v(.02f,1.360f,-.018f),v(.158f,1.318f,-.014f),.046f,.052f),.05f);}
F leg(V a){return limb(-a.y,a.x,a.z,TL,10);}
F skull(V p){return ell(p,v(0,.024f,-.018f),v(.0860f,.0920f,.1010f));}
F headB(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=skull(a);
  d=smin(d,ell(a,v(0,-.034f,.012f),v(.0670f,.0760f,.0750f)),.045f);d=smin(d,ell(a,v(.0360f,-.0720f,.0200f),v(.0240f,.0260f,.0380f)),.034f);d=smin(d,ell(a,v(0,-.0990f,.0580f),v(.0230f,.0170f,.0200f)),.030f);
  d=smin(d,ell(a,v(.0380f,-.0290f,.0440f),v(.0235f,.0280f,.0240f)),.034f);d=smin(d,ell(a,v(0,-.0620f,0.0650f),v(.0300f,.0200f,.0165f)),.036f);
  d=smax(d,-ell(a,v(.0330f,.0060f,.0985f),v(.0230f,.0160f,.0160f)),.020f);d=smin(d,cone(a,v(.0130f,.0270f,.0815f),v(.0500f,.0265f,.0660f),.0062f,.0055f),.018f);
  d=smin(d,cone(a,v(0,.0180f,.0830f),v(0,-.0200f,.1030f),.0070f,.0088f),.013f);d=smin(d,ell(a,v(0,-.0255f,.1055f),v(.0118f,.0098f,.0112f)),.009f);d=smin(d,ell(a,v(.0120f,-.0290f,.0960f),v(.0074f,.0072f,.0095f)),.007f);d=smax(d,-ell(a,v(.0064f,-.0360f,.1005f),v(.0038f,.0028f,.0044f)),.004f);
  
  if(p.z>.02f){V Q[]={{.0190f,-.0230f,.0920f},{.0300f,-.0420f,.0850f},{.0340f,-.0560f,.0780f}};d+=groove(a,Q,3,.0010f,.0040f);}
  MOUTHFORM(-.0600f,0.0268f,0.0048f)CHEEKPLANE(0.800f,-0.386f,0.459f,0.0895f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,0.0966f,0.014f)JAWCUT(-.1130f,.0600f,.42f,.0050f)return d;}
F headS(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=earx(headB(p0),a,&EA)*K;V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.300f,-.026f),v(0,1.490f,-.019f),.0530f,.0475f),NECKK(.011f));d=smin(d,cone(n,v(.013f,1.335f,.018f),v(.043f,1.485f,-.018f),.0095f,.0120f),.013f+.55f*(NECKK(0.f)));return smin(d,ell(n,v(0,1.405f,.0230f),v(.0080f,.0130f,.0090f)),.018f);}
static float part(int k,V p){V a=v(fabsf(p.x),p.y,p.z),h=v(p.x/K,(p.y-HY)/K,(p.z-.004f)/K),ha=v(a.x,h.y,h.z);V el=add(S,mul(D7,UA)),wr=add(S,mul(D7,UA+FA));el.z=-.016f;wr.z=-.004f;V r=sub(a,S);float t=dot(r,D7),n=-(r.x+r.y)*.70710678f,zc=a.z-(-.014f+(t>UA?(t-UA)/FA*.010f:0)),y=p.y,ang=atan2f(p.x,p.z);
  V q=rotY(sub(a,v(.098f,0,-.012f)),.13f);
  switch(k){
  case 0:return smax(headS(p),1.300f-p.y,.004f);
  case 1:case 17:{ // 髮根底層（兩側剪短），上面的髮束由 son.py 排；17＝戴帽子時壓扁的頭髮
    float az=atan2f(ha.x,h.z+.012f),yl=.0670f-(.0670f+.0090f)*ss(.84f,1.12f,az)-.045f*ss(1.62f,2.25f,az),fd=ss(-.002f,.034f,h.y-yl);
    float s=mn(skull(ha),headB(p))-(.0016f+(k==17?.0040f:.0052f+.0040f*ss(.02f,.07f,h.y))*fd);s=smax(s,(yl-h.y)*.8f,.0030f);s=smax(s,-ell(ha,v(.090f,-.004f,-.013f),v(.022f,.0300f,.0185f)),.004f);if(h.z>.075f&&h.y<.05f)s=mx(s,h.z-.075f);return k==17?s*K:curls(p,s*K,.0060f);}
  case 2:{float d=limb(t,n,zc,TA,11);d=smax(d,t-(UA+FA+.012f),.010f);d=smin(d,ell(a,v(el.x-.005f,el.y-.005f,el.z-.0295f),v(.0135f,.0135f,.0095f)),.012f);d=smin(d,ell(a,add(wr,v(-.0030f,.0230f,-.0175f)),v(.0068f,.0068f,.0060f)),.007f);d=smin(d,handx(a,wr,D7,&HD),.012f);return smax(d,.090f-t,.004f);}
  case 4:case 14:{float d=torso(a)-.0120f;d=smin(d,smax(ell(a,v(0,.875f,0),v(.174f,.17f,.140f)),y-.98f,.03f),.05f);d-=.0026f*sinf(ang*7+2.2f*sinf(y*10))*ss(1.04f,.90f,y)+.0024f*sinf((y+a.x*.9f)*78)*ss(.09f,.15f,a.x)*ss(1.14f,1.25f,y)+.0020f*sinf(y*62+2.4f*sinf(ang*2+.6f))*ss(1.10f,1.03f,y);
    float sl;if(k==4){sl=cone(a,S,add(S,mul(D7,.24f)),.0610f,.0640f)-.0018f*sinf(t*70+a.z*45);sl=smax(sl,t-.205f,.007f);sl=smax(sl,-cone(a,add(S,mul(D7,.165f)),add(S,mul(D7,.34f)),.0545f,.0565f),.004f);}
    else{float b=limb(t,n,zc,TA,11);sl=b-(.0125f+.0040f*ss(.20f,.06f,t))-.0018f*sinf(t*52+n*30)*ss(.08f,.2f,t)-.0028f*sinf(t*84+1.5f*sinf(atan2f(n,zc)))*ss(.38f,.48f,t);float cf=smax(b-.0105f,fabsf(t-(UA+FA-.022f))-.017f,.004f);sl=smax(sl,t-(UA+FA-.020f),.010f);sl=smin(sl,cf,.004f);sl=smax(sl,-smax(b-.0060f,(UA+FA-.07f)-t,.004f),.003f);sl=smax(sl,-.020f-t,.030f);}
    d=smin(d,sl,.036f);
    d=smax(d,.872f+.004f*cosf(ang*2)-y,.007f);d=smax(d,-cone(p,v(0,1.385f,.004f),v(0,1.50f,.022f),.0600f,.0840f),.006f);
    float nn=sqrtf(p.x*p.x+(p.z-.003f)*(p.z-.003f)),yc=1.3890f-.20f*p.z,rr=.0625f+.10f*mx(0,p.z);float rb=sqrtf((nn-rr)*(nn-rr)*1.6f+(y-yc)*(y-yc)*.55f)-.0070f;return smin(d,rb,.007f);}  // 圓領羅紋
  case 5:{float d=torso(a)-.0045f;d=smax(d,.86f-a.y,.03f);float L=leg(a),ag=atan2f(a.x-.088f,a.z);L-=.0026f*sinf(a.y*72+2*sinf(ag+.6f)+1.2f*sinf(ag))*ss(.36f,.43f,a.y)*ss(.58f,.50f,a.y)*(.55f-.45f*cosf(ag));L-=.0036f*sinf(a.y*105+1.5f*sinf(ag*2)+sinf(ag))*ss(.24f,.12f,a.y);L-=.0020f*sinf(a.y*55-a.x*52)*ss(.76f,.86f,a.y)*ss(0,.05f,a.z);
    float sm=(a.z-.006f)/.0030f;L-=.0014f*expf(-sm*sm)*ss(.09f,.11f,a.x);d=smin(d,L,.024f);d+=.012f*ss(.874f,.905f,a.y);d=smax(d,a.y-.97f,.01f);d=smax(d,.072f-a.y,.006f);return smax(d,-smax(leg(a)+.0095f,a.y-.13f,.01f),.003f);}
  case 7:{float d=ell(q,v(0,.050f,.050f),v(.0440f,.0460f,.1020f));d=smin(d,ell(q,v(-.004f,.040f,.108f),v(.0440f,.0330f,.0480f)),.03f);d=smin(d,ell(q,v(0,.066f,-.022f),v(.0390f,.0600f,.0460f)),.04f);d=smin(d,cone(q,v(0,.085f,-.008f),v(0,.150f,-.010f),.0400f,.0385f),.03f); // 球鞋
    d=smax(d,q.y-.118f,.006f);for(int i=0;i<5;i++){float z=.040f+i*.0135f,yy=.0960f-i*.0088f;V A=v(-.0165f,yy-.006f,z),B=v(0,yy+.0020f,z-.001f),C=v(.0165f,yy-.006f,z);d=smin(d,smin(cone(q,A,B,.0030f,.0030f),cone(q,B,C,.0030f,.0030f),.003f),.0015f);}return smax(d,.020f-q.y,.004f);}
  case 8:{float w=sqrtf(q.x*q.x+(q.z+.026f)*(q.z+.026f))-.0440f,tt=sqrtf(q.x*q.x*.90f+(q.z-.106f)*(q.z-.106f))-.0530f;return smax(smin(w,tt,.12f),fabsf(q.y-.0140f)-.0140f,.006f);}
  case 10:{float hd=headS(p)/K,u=cl((ha.x-.0130f)/.042f,0,1),yc=.0275f+.0052f*sinf(3.0f*u)-.0030f*u,w=.0038f*(1-.50f*u);float rr=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0002f)*(hd-.0002f)*2.2f+powf(mx(0,fabsf(ha.x-.0340f)-.0195f),2));return p.z<0?1:(rr-w)*K;}
  case 15:{ // 棒球帽
    float s=ell(h,v(0,.036f,-.016f),v(.0990f,.0925f,.1140f));s=smax(s,.0420f-h.y-.10f*h.z,.006f);float ag2=atan2f(h.x,h.z+.016f);s=smin(s,ell(h,v(0,.1285f,-.016f),v(.0085f,.0055f,.0085f)),.004f);
    float bx=h.x/.0800f,bz=(h.z-.0640f)/.1030f,b=(sqrtf(bx*bx+bz*bz)-1)*.084f;float by=.0530f-.10f*(h.z-.07f)-.95f*h.x*h.x*4.f*.35f;b=smax(b,fabsf(h.y-by)-.0028f,.004f);b=smax(b,.0850f-h.z-.0f,.004f);b=smin(b,smax(sqrtf(bx*bx+bz*bz)*.084f-.084f,smax(fabsf(h.y-by)-.0028f,.0500f-h.z,.004f),.004f),.002f);s=smax(s,-ell(h,v(0,.030f,-.016f),v(.0932f,.0862f,.1080f)),.003f);return smin(s,b,.004f)*K;}
  case 16:return maskx(h,headS(p)/K,.0020f,-.1175f,.0640f,v(.0830f,.0200f,-.0050f),v(.0830f,-.0230f,-.0060f))*K;
  }return 1;}
EXPORTS
