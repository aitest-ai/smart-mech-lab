// 陌生男子：五十多歲、中等偏胖、往後梳的灰黑頭髮、長方臉。襯衫、西裝褲、皮鞋。身高約 1.68
#include "kit.h"
#define HY 1.530f
#define K 1.07f
#define UA .278f
#define FA .243f
static const V S={.178f,1.278f,-.016f},D7={.70710678f,-.70710678f,0};
static const float TA[][5]={{-.02f,0,0,.049f,.050f},{.06f,-.001f,0,.0480f,.0510f},{.140f,-.002f,0,.0440f,.0475f},{.215f,-.001f,0,.0375f,.0405f},{.275f,0,-.002f,.0325f,.0370f},{.312f,.001f,.001f,.0345f,.0395f},{.362f,0,.002f,.0318f,.0370f},{.425f,0,.001f,.0250f,.0300f},{.482f,0,0,.0190f,.0245f},{.521f,0,0,.0174f,.0236f},{.556f,0,0,.0176f,.0250f}};
static const float TL[][5]={{-.95f,.076f,-.006f,.094f,.112f},{-.85f,.088f,-.004f,.092f,.102f},{-.72f,.089f,.002f,.0800f,.0860f},{-.60f,.087f,.006f,.0700f,.0735f},{-.50f,.086f,.007f,.0620f,.0650f},{-.45f,.087f,.004f,.0600f,.0630f},{-.35f,.089f,-.004f,.0590f,.0640f},{-.24f,.091f,-.006f,.0550f,.0605f},{-.13f,.093f,-.006f,.0540f,.0615f},{-.05f,.094f,-.004f,.0545f,.0640f}};
static const Hand HD={{.050f,-.0005f,-.0005f},{.054f,.0145f,.0405f},{.0300f,.0101f,-.0100f,-.0288f},{.089f,.094f,.0895f,.081f},{.067f,.075f,.069f,.054f},{.0101f,.0103f,.0098f,.0087f},{{.018f,.0075f,.024f},{.054f,.0130f,.0505f},{.080f,.0150f,.0615f},{.099f,.0150f,.0660f}},{.0150f,.0119f,.0106f,.0086f},.6f};
static const Ear EA={{.0830f,-.0040f,-.0150f},-.30f,.14f,{.0050f,.0300f,.0168f},{.0036f,-.0265f,.0034f},{.0058f,.0110f,.0084f},{.0092f,-.0030f,.0030f},{.0092f,.0128f,.0084f},
  {{.0036f,.0095f,.0092f},{.0052f,.0130f,.0136f},{.0066f,.0245f,.0106f},{.0074f,.0312f,.0014f},{.0080f,.0270f,-.0100f},{.0084f,.0126f,-.0166f},{.0078f,-.0042f,-.0162f},{.0060f,-.0180f,-.0090f},{.0048f,-.0264f,-.0012f}},.0031f,{{.0056f,.0162f,-.0036f},{.0068f,.0062f,-.0088f},{.0066f,-.0070f,-.0084f},{.0056f,-.0146f,-.0014f}},.0027f,{.0052f,-.0048f,.0114f},{.0036f,.0054f,.0034f}};
F torso(V a){float d=ell(a,v(0,1.200f,-.014f),v(.158f,.138f,.108f));d=smin(d,ell(a,v(.060f,1.196f,.048f),v(.066f,.054f,.042f)),.05f);d=smin(d,ell(a,v(0,1.020f,.030f),v(.146f,.130f,.122f)),.08f);d=smin(d,ell(a,v(0,.892f,-.002f),v(.154f,.106f,.118f)),.06f);   // 有一點肚子
  d=smin(d,ell(a,v(.056f,1.245f,-.056f),v(.078f,.076f,.040f)),.05f);return smin(d,cone(a,v(.026f,1.320f,-.022f),v(.158f,1.276f,-.016f),.043f,.050f),.05f);}
F leg(V a){return limb(-a.y,a.x,a.z,TL,10);}
F skull(V p){return ell(p,v(0,.026f,-.018f),v(.0845f,.0940f,.1010f));}
F headB(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=skull(a);
  d=smin(d,ell(a,v(0,-.040f,.012f),v(.0725f,.0800f,.0770f)),.042f);d=smin(d,ell(a,v(.0410f,-.0820f,.0260f),v(.0265f,.0230f,.0340f)),.036f);d=smin(d,ell(a,v(0,-.1090f,.0580f),v(.0235f,.0165f,.0190f)),.030f);
  d=smin(d,ell(a,v(.0390f,-.0340f,.0360f),v(.0255f,.0310f,.0240f)),.034f);d=smin(d,ell(a,v(0,-.0660f,0.0650f),v(.0310f,.0215f,.0165f)),.036f);
  d=smax(d,-ell(a,v(.0330f,.0050f,.0995f),v(.0245f,.0170f,.0150f)),.020f);d=smin(d,cone(a,v(.0135f,.0300f,.0820f),v(.0500f,.0290f,.0655f),.0058f,.0048f),.020f);
  d=smin(d,cone(a,v(0,.0170f,.0830f),v(0,-.0240f,.0995f),.0066f,.0086f),.014f);d=smin(d,ell(a,v(0,-.0295f,.1025f),v(.0115f,.0098f,.0105f)),.010f);d=smin(d,ell(a,v(.0118f,-.0330f,.0930f),v(.0070f,.0070f,.0090f)),.007f);d=smax(d,-ell(a,v(.0062f,-.0405f,.0970f),v(.0038f,.0024f,.0042f)),.004f);
  d+=.0024f*expf(-powf(cone(a,v(.0205f,-.0350f,.0890f),v(.0340f,-.0660f,.0750f),0,0)/.0046f,2));d+=.0010f*expf(-powf(cone(a,v(.0230f,-.0100f,.0860f),v(.0440f,-.0140f,.0760f),0,0)/.0030f,2));   // 法令紋、眼袋
  MOUTHFORM(-.0675f,0.0262f,0.0020f)CHEEKPLANE(0.795f,-0.331f,0.508f,0.0929f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,0.0999f,0.014f)JAWCUT(-.1210f,.0600f,.40f,.0070f)return d;}
F headS(V p0){V a=v(fabsf(p0.x/K),(p0.y-HY)/K,(p0.z-.004f)/K);float d=earx(headB(p0),a,&EA)*K;V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.258f,-.030f),v(0,1.440f,-.020f),.0565f,.0520f),NECKK(.013f));return smin(d,ell(n,v(0,1.364f,.0265f),v(.0080f,.0120f,.0085f)),.022f);}
F neckcut(V p){return smin(cone(p,v(0,1.330f,-.008f),v(0,1.46f,.006f),.0640f,.0820f),cone(v(p.x,p.y,p.z-.09f),v(0,1.292f,0),v(0,1.360f,-.02f),.0040f,.0340f),.015f);}
F shirt(V p,V a,float ang,float t,float n,float zc,int lng){float y=p.y,d=torso(a)-.0110f;d=smin(d,smax(ell(a,v(0,.862f,.006f),v(.176f,.15f,.148f)),y-.95f,.03f),.05f);d-=.0024f*sinf(ang*8+2.2f*sinf(y*9+2))*ss(1.00f,.88f,y)+.0022f*sinf((y+a.x)*80+2)*ss(.09f,.15f,a.x)*ss(1.10f,1.21f,y)-.0022f*expf(-powf((y-1.105f-.10f*a.x)/.010f,2))*ss(.02f,.07f,a.x)*ss(0,.05f,p.z);
  float sl;if(!lng){sl=cone(a,S,add(S,mul(D7,.24f)),.0590f,.0610f)-.0016f*sinf(t*76+a.z*40);sl=smax(sl,t-.212f,.006f);sl=smax(sl,-cone(a,add(S,mul(D7,.175f)),add(S,mul(D7,.34f)),.0530f,.0545f),.004f);}
  else{float b=limb(t,n,zc,TA,11);sl=b-(.0110f+.0035f*ss(.20f,.06f,t))-.0018f*sinf(t*58+n*26+1)*ss(.08f,.2f,t)-.0026f*sinf(t*92+1.4f*sinf(atan2f(n,zc)))*ss(.37f,.46f,t);float cf=smax(b-.0108f,fabsf(t-(UA+FA-.026f))-.026f,.004f);sl=smax(sl,t-(UA+FA-.022f),.010f);sl=smin(sl,cf,.0025f);sl=smax(sl,-smax(b-.0062f,(UA+FA-.07f)-t,.004f),.003f);sl=smax(sl,-.020f-t,.030f);}
  d=smin(d,sl,.032f);if(p.z>0){d-=.0016f*ss(.0010f,-.0010f,fabsf(p.x)-.0145f);if(p.x>.03f){V b=v(p.x-.072f,y-1.170f,0);float pk=smax(fabsf(b.x)-.032f,mx(b.y-.034f,-.030f-b.y-.35f*(.032f-fabsf(b.x))),.004f);d-=.0014f*ss(.0014f,-.0014f,pk);}}   // 左胸口袋
  d=smax(d,.818f+.014f*powf(sinf(ang),2)-y,.006f);d=smax(d,-neckcut(p),.005f);return d;}
static float part(int k,V p){V a=v(fabsf(p.x),p.y,p.z),h=v(p.x/K,(p.y-HY)/K,(p.z-.004f)/K),ha=v(a.x/K,h.y,h.z);V el=add(S,mul(D7,UA)),wr=add(S,mul(D7,UA+FA));el.z=-.019f;wr.z=-.004f;V r=sub(a,S);float t=dot(r,D7),n=-(r.x+r.y)*.70710678f,zc=a.z-(-.016f+(t>UA?(t-UA)/FA*.012f:0)),y=p.y,ang=atan2f(p.x,p.z);
  V q=rotY(sub(a,v(.094f,0,-.012f)),.16f);
  switch(k){
  case 0:{float d=headS(p);d=smin(d,smax(torso(a),1.22f-y,.01f),.022f);return smax(d,1.230f-y,.004f);}
  case 1:{float az=atan2f(ha.x,h.z+.012f),yl=.0800f-(.0800f+.0070f)*ss(.86f,1.16f,az)-.046f*ss(1.62f,2.25f,az),fd=ss(-.002f,.040f,h.y-yl);float s=mn(skull(ha),headB(p))-(.0014f+.0062f*fd);s=smax(s,(yl-h.y)*.8f,.0030f);s=smax(s,-ell(ha,v(.0895f,-.004f,-.016f),v(.022f,.0320f,.0190f)),.004f);if(h.z>.075f&&h.y<.055f)s=mx(s,h.z-.075f);return smax(curls(p,s*K,.0060f),-ell(ha,v(.1020f,.0010f,-.0170f),v(.0320f,.0400f,.0255f))*K,.0040f);}   // 頭髮繞過耳朵，不蓋住耳朵上緣
  case 2:{float d=limb(t,n,zc,TA,11);d=smax(d,t-(UA+FA+.012f),.010f);d=smin(d,ell(a,v(el.x-.005f,el.y-.005f,el.z-.028f),v(.0125f,.0125f,.0085f)),.014f);d=smin(d,ell(a,add(wr,v(-.0022f,.0232f,-.0168f)),v(.0060f,.0060f,.0054f)),.008f);d=smin(d,handx(a,wr,D7,&HD),.013f);return smax(d,.080f-t,.004f);}
  case 4:return shirt(p,a,ang,t,n,zc,0);
  case 14:return shirt(p,a,ang,t,n,zc,1);
  case 5:{float d=torso(a)-.0050f;d=smax(d,.83f-a.y,.03f);float L=leg(a),ag=atan2f(a.x-.088f,a.z);L-=.0022f*sinf(a.y*70+2*sinf(ag+.6f)+1.2f*sinf(ag))*ss(.33f,.40f,a.y)*ss(.55f,.47f,a.y)*(.55f-.45f*cosf(ag));L-=.0026f*sinf(a.y*90+1.5f*sinf(ag*2)+sinf(ag))*ss(.18f,.09f,a.y);if(a.z>0)L-=.0022f*expf(-powf((a.x-.088f)/.0035f,2))*ss(.80f,.70f,a.y)*ss(.05f,.12f,a.y);   // 西裝褲中線
    d=smin(d,L,.022f);d+=.012f*ss(.822f,.848f,a.y);d=smax(d,a.y-.93f,.01f);d=smax(d,.030f+.020f*ss(-.02f,.06f,a.z)-a.y,.006f);return smax(d,-smax(leg(a)+.0070f,a.y-.09f,.01f),.003f);}
  case 7:{float d=ell(q,v(0,.036f,.046f),v(.0410f,.0370f,.1120f));d=smin(d,ell(q,v(-.004f,.026f,.128f),v(.0360f,.0240f,.0500f)),.026f);d=smin(d,cone(q,v(0,.050f,-.026f),v(0,.090f,-.022f),.0360f,.0370f),.026f);d+=.0014f*expf(-powf((q.z-.104f+.9f*fabsf(q.x))/.0024f,2))*ss(.028f,.045f,q.y);return smax(smax(d,q.y-.088f,.004f),.012f-q.y,.003f);}   // 皮鞋
  case 8:{float w=sqrtf(q.x*q.x+(q.z+.032f)*(q.z+.032f))-.0380f,tt=sqrtf(q.x*q.x*.95f+(q.z-.126f)*(q.z-.126f))-.0400f,o=smin(w,tt,.12f),s=smax(o,fabsf(q.y-.0100f)-.0040f,.002f);return smin(s,smax(smax(o,q.z-.012f,.003f),fabsf(q.y-.0060f)-.0060f,.002f),.002f);}
  case 20:return collarx(p,1.386f,-.018f,.0625f,.036f,.024f,.002f,.40f);
  case 10:{float hd=headS(p)/K,u=cl((ha.x-.0135f)/.041f,0,1),yc=.0305f+.0062f*sinf(2.4f*u)-.0065f*u,w=.0037f*(1-.42f*u);float rr=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0004f)*(hd-.0004f)*2.2f+powf(mx(0,fabsf(ha.x-.0340f)-.0195f),2));return p.z<0?1:(rr-w)*K;}
  }return 1;}
EXPORTS
