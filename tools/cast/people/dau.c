// 女兒：三十歲上下、馬尾、斜瀏海、V 領上衣、窄管褲、平底鞋、帆布袋。身高約 1.60
#include "kit.h"
#define HY 1.470f
#define K 1.05f
#define UA .262f
#define FA .230f
static const V S={.148f,1.228f,-.012f},D7={.70710678f,-.70710678f,0};
static const float TA[][5]={{-.02f,0,0,.036f,.036f},{.06f,0,.001f,.0355f,.0375f},{.130f,.001f,.001f,.0320f,.0345f},{.205f,0,0,.0275f,.0300f},{.258f,0,-.003f,.0252f,.0288f},{.292f,.0008f,.001f,.0265f,.0312f},{.340f,.0006f,.002f,.0245f,.0290f},{.400f,0,.001f,.0195f,.0235f},{.452f,0,0,.0150f,.0195f},{.490f,0,0,.0136f,.0186f},{.525f,0,0,.0138f,.0198f}};
static const float TL[][5]={{-.93f,.070f,-.006f,.084f,.100f},{-.83f,.081f,-.003f,.083f,.092f},{-.71f,.082f,.004f,.072f,.078f},{-.59f,.080f,.008f,.0600f,.0650f},{-.49f,.079f,.009f,.0485f,.0525f},{-.44f,.080f,.005f,.0465f,.0500f},{-.35f,.082f,-.010f,.0465f,.0535f},{-.24f,.084f,-.012f,.0400f,.0460f},{-.15f,.086f,-.011f,.0345f,.0395f},{-.08f,.087f,-.010f,.0335f,.0385f}};
static const Hand HD={{.045f,-.0005f,-.0005f},{.048f,.0112f,.0320f},{.0236f,.0079f,-.0078f,-.0225f},{.081f,.0855f,.081f,.0735f},{.067f,.075f,.069f,.053f},{.0074f,.0076f,.0072f,.0063f},{{.016f,.006f,.019f},{.048f,.0098f,.0405f},{.072f,.0118f,.0500f},{.091f,.0118f,.0540f}},{.0114f,.0089f,.0079f,.0062f},.45f};
static const Ear EA={{.0785f,-.0040f,-.0120f},-.34f,.10f,{.0044f,.0240f,.0145f},{.0028f,-.0200f,.0030f},{.0042f,.0075f,.0070f},{.0080f,-.0025f,.0028f},{.0080f,.0105f,.0075f},
  {{.0032f,.0080f,.0082f},{.0046f,.0105f,.0120f},{.0058f,.0195f,.0095f},{.0064f,.0250f,.0015f},{.0070f,.0218f,-.0085f},{.0074f,.0105f,-.0145f},{.0068f,-.0030f,-.0143f},{.0054f,-.0140f,-.0080f},{.0042f,-.0205f,-.0012f}},.0026f,{{.0050f,.0130f,-.0032f},{.0060f,.0050f,-.0078f},{.0058f,-.0055f,-.0074f},{.0050f,-.0116f,-.0013f}},.0023f,{.0046f,-.0040f,.0100f},{.0032f,.0046f,.0030f}};
F torso(V a){float d=ell(a,v(0,1.160f,-.014f),v(.128f,.118f,.086f));d=smin(d,ell(a,v(.055f,1.128f,.046f),v(.055f,.050f,.044f)),.045f);d=smin(d,ell(a,v(0,1.015f,.000f),v(.112f,.125f,.082f)),.06f);d=smin(d,ell(a,v(0,.880f,-.008f),v(.146f,.110f,.112f)),.07f);
  d=smin(d,ell(a,v(.045f,1.195f,-.045f),v(.065f,.070f,.036f)),.045f);return smin(d,cone(a,v(.02f,1.262f,-.016f),v(.130f,1.228f,-.012f),.034f,.040f),.045f);}
F leg(V a){return limb(-a.y,a.x,a.z,TL,10);}
F skull(V p){return ell(p,v(0,.024f,-.018f),v(.0835f,.0905f,.0985f));}
F headB(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=skull(a);
  d=smin(d,ell(a,v(0,-.030f,.012f),v(.0665f,.0720f,.0735f)),.045f);d=smin(d,ell(a,v(.0300f,-.0680f,.0260f),v(.0230f,.0230f,.0320f)),.036f);d=smin(d,ell(a,v(0,-.0920f,.0580f),v(.0185f,.0155f,.0180f)),.030f);
  d=smin(d,ell(a,v(.0360f,-.0290f,.0460f),v(.0230f,.0270f,.0230f)),.034f);d=smin(d,ell(a,v(0,-.0590f,0.0640f),v(.0280f,.0190f,.0160f)),.036f);
  d=smax(d,-ell(a,v(.0325f,.0040f,.0975f),v(.0235f,.0175f,.0155f)),.020f);d=smin(d,cone(a,v(.0140f,.0270f,.0790f),v(.0480f,.0265f,.0650f),.0045f,.0040f),.020f);
  d=smin(d,cone(a,v(0,.0140f,.0800f),v(0,-.0200f,.0975f),.0058f,.0070f),.014f);d=smin(d,ell(a,v(0,-.0245f,.1005f),v(.0094f,.0082f,.0094f)),.009f);d=smin(d,ell(a,v(.0095f,-.0275f,.0920f),v(.0060f,.0060f,.0080f)),.007f);d=smax(d,-ell(a,v(.0052f,-.0335f,.0960f),v(.0032f,.0022f,.0038f)),.004f);
  
  MOUTHFORM(-.0585f,0.0236f,0.0056f)CHEEKPLANE(0.819f,-0.438f,0.372f,0.0865f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,0.0942f,0.014f)JAWCUT(-.1045f,.0600f,.40f,.0058f)return d;}
F headS(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=earx(headB(p0),a,&EA)*K;V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.215f,-.024f),v(0,1.390f,-.019f),.0405f,.0370f),NECKK(.010f));return smin(d,cone(n,v(.012f,1.245f,.012f),v(.035f,1.385f,-.018f),.0075f,.0100f),.012f+.55f*(NECKK(0.f)));}
F neckcut(V p){return smin(cone(p,v(0,1.300f,-.006f),v(0,1.42f,.010f),.0560f,.0760f),cone(v(p.x,p.y,p.z-.07f),v(0,1.195f,0),v(0,1.300f,-.02f),.0060f,.0480f),.020f);}
static float part(int k,V p){V a=v(fabsf(p.x),p.y,p.z),h=v(p.x/K,(p.y-HY)/K,(p.z-.004f)/K),ha=v(a.x/K,h.y,h.z);V el=add(S,mul(D7,UA)),wr=add(S,mul(D7,UA+FA));el.z=-.015f;wr.z=-.002f;V r=sub(a,S);float t=dot(r,D7),n=-(r.x+r.y)*.70710678f,zc=a.z-(-.012f+(t>UA?(t-UA)/FA*.010f:0)),y=p.y,ang=atan2f(p.x,p.z);
  V q=rotY(sub(a,v(.087f,0,-.012f)),.10f);
  switch(k){
  case 0:{float c=ell(p,v(0,1.205f,.050f),v(.080f,.075f,.050f));float d=headS(p);d=smin(d,smax(torso(a),1.13f-y,.01f),.022f);return smax(d,1.140f-y,.004f);}   // V 領看得到鎖骨
  case 1:{float az=atan2f(ha.x,h.z+.012f),yl=.0760f-(.0760f-.004f)*ss(.80f,1.16f,az)-.046f*ss(1.62f,2.25f,az),fd=ss(-.002f,.024f,h.y-yl);float s=mn(skull(ha),headB(p))-(.0014f+.0062f*fd);s=smax(s,(yl-h.y)*.8f,.0030f);s=smax(s,-ell(ha,v(.088f,-.004f,-.012f),v(.020f,.0275f,.0170f)),.004f);if(h.z>.075f&&h.y<.05f)s=mx(s,h.z-.075f);return curls(p,s*K,.0055f);}
  case 2:{float d=limb(t,n,zc,TA,11);d=smax(d,t-(UA+FA+.010f),.010f);d=smin(d,ell(a,v(el.x-.004f,el.y-.004f,el.z-.0225f),v(.0100f,.0100f,.0070f)),.012f);d=smin(d,ell(a,add(wr,v(-.0020f,.0190f,-.0140f)),v(.0050f,.0050f,.0046f)),.007f);d=smin(d,handx(a,wr,D7,&HD),.011f);return smax(d,.060f-t,.004f);}
  case 4:case 14:{float d=torso(a)-.0085f;d=smin(d,smax(ell(a,v(0,.870f,-.002f),v(.156f,.13f,.128f)),y-.945f,.03f),.04f);d-=.0022f*sinf(ang*8+2.4f*sinf(y*11))*ss(1.00f,.88f,y)+.0020f*sinf((y+a.x)*92)*ss(.075f,.125f,a.x)*ss(1.08f,1.18f,y)+.0018f*sinf(y*80+2.2f*sinf(ang*2+.6f))*ss(1.06f,1.00f,y);
    float sl;if(k==4){sl=cone(a,S,add(S,mul(D7,.16f)),.0480f,.0505f)-.0014f*sinf(t*90+a.z*55);sl=smax(sl,t-.120f,.006f);sl=smax(sl,-cone(a,add(S,mul(D7,.085f)),add(S,mul(D7,.24f)),.0430f,.0450f),.004f);}
    else{float b=limb(t,n,zc,TA,11);sl=b-(.0085f+.0030f*ss(.18f,.05f,t)+.0050f*ss(.36f,.46f,t))-.0014f*sinf(t*60+n*36)*ss(.08f,.2f,t)-.0022f*sinf(t*95+1.5f*sinf(atan2f(n,zc)))*ss(.36f,.45f,t);sl=smax(sl,t-(UA+FA-.030f),.006f);sl=smax(sl,-smax(b-.0065f,(UA+FA-.09f)-t,.004f),.003f);sl=smax(sl,-.018f-t,.026f);}
    d=smin(d,sl,.028f);d=smax(d,.835f+.004f*cosf(ang*2)-y,.006f);return smax(d,-neckcut(p),.005f);}
  case 5:{float d=torso(a)-.0035f;d=smax(d,.815f-a.y,.03f);float L=leg(a),ag=atan2f(a.x-.080f,a.z);L-=.0020f*sinf(a.y*84+2*sinf(ag+.6f)+1.2f*sinf(ag))*ss(.33f,.40f,a.y)*ss(.55f,.47f,a.y)*(.55f-.45f*cosf(ag));L-=.0024f*sinf(a.y*120+1.5f*sinf(ag*2)+sinf(ag))*ss(.21f,.11f,a.y);d=smin(d,L,.022f);d+=.010f*ss(.838f,.865f,a.y);d=smax(d,a.y-.93f,.01f);d=smax(d,.094f-a.y,.005f);return smax(d,-smax(leg(a)+.0070f,a.y-.14f,.01f),.003f);}
  case 6:{float d=cone(q,v(0,.055f,-.004f),v(0,.165f,.002f),.0240f,.0240f);d=smin(d,ell(q,v(0,.046f,.036f),v(.0290f,.0270f,.0740f)),.035f);d=smin(d,ell(q,v(.0235f,.070f,-.006f),v(.0075f,.0085f,.0080f)),.010f);d=smin(d,ell(q,v(-.0235f,.076f,.0f),v(.0075f,.0085f,.0080f)),.010f);return smax(d,.022f-q.y,.004f);}   // 腳背
  case 7:{float d=ell(q,v(0,.030f,.040f),v(.0355f,.0320f,.0980f));d=smin(d,ell(q,v(-.003f,.024f,.098f),v(.0320f,.0210f,.0420f)),.025f);d=smin(d,ell(q,v(0,.040f,-.030f),v(.0310f,.0380f,.0330f)),.035f);d=smax(d,-ell(q,v(0,.072f,.014f),v(.0300f,.0420f,.0660f)),.004f);d=smax(d,q.y-.066f,.004f);   // 平底鞋
    V b=v(fabsf(q.x),q.y-.0445f,q.z-.082f);d=smin(d,smin(ell(b,v(.0085f,0,0),v(.0085f,.0050f,.0040f)),sph(b,v(0,0,.001f),.0034f),.002f),.002f);return smax(d,.006f-q.y,.004f);}
  case 8:{float w=sqrtf(q.x*q.x+(q.z+.030f)*(q.z+.030f))-.0315f,tt=sqrtf(q.x*q.x*.95f+(q.z-.094f)*(q.z-.094f))-.0370f;return smax(smin(w,tt,.10f),fabsf(q.y-.0045f)-.0045f,.003f);}
  case 10:{float hd=headS(p)/K,u=cl((ha.x-.0135f)/.038f,0,1),yc=.0275f+.0058f*sinf(2.9f*u)-.0040f*u,w=.0027f*(1-.55f*u);float rr=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0002f)*(hd-.0002f)*2.2f+powf(mx(0,fabsf(ha.x-.0325f)-.0180f),2));return p.z<0?1:(rr-w)*K;}
  case 16:return maskx(h,headS(p)/K,.0000f,-.1090f,.0600f,v(.0800f,.0170f,-.0050f),v(.0800f,-.0230f,-.0060f))*K;
  }return 1;}
EXPORTS
