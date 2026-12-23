// 陌生女子：四十多歲、及下巴的黑色鮑伯頭、鵝蛋臉。圓領襯衫、寬管褲、樂福鞋、側背包。身高約 1.58
#include "kit.h"
#define HY 1.443f
#define K 1.05f
#define UA .258f
#define FA .226f
static const V S={.152f,1.203f,-.014f},D7={.70710678f,-.70710678f,0};
static const float TA[][5]={{-.02f,0,0,.039f,.040f},{.055f,-.001f,.001f,.0390f,.0415f},{.128f,-.001f,.001f,.0350f,.0380f},{.200f,0,0,.0298f,.0325f},{.254f,0,-.002f,.0270f,.0308f},{.288f,.001f,.001f,.0285f,.0330f},{.336f,.0005f,.002f,.0262f,.0308f},{.394f,0,.001f,.0208f,.0250f},{.445f,0,0,.0160f,.0208f},{.482f,0,0,.0145f,.0198f},{.516f,0,0,.0147f,.0210f}};
static const float TL[][5]={{-.91f,.070f,-.006f,.088f,.104f},{-.81f,.083f,-.004f,.088f,.097f},{-.69f,.085f,.003f,.0780f,.0840f},{-.57f,.083f,.007f,.0690f,.0730f},{-.47f,.082f,.007f,.0620f,.0660f},{-.42f,.083f,.004f,.0610f,.0650f},{-.33f,.085f,-.002f,.0620f,.0670f},{-.22f,.087f,-.003f,.0640f,.0700f},{-.13f,.088f,-.002f,.0660f,.0730f},{-.05f,.089f,-.002f,.0680f,.0750f}};
static const Hand HD={{.044f,-.0005f,-.0005f},{.047f,.0116f,.0325f},{.0240f,.0080f,-.0079f,-.0229f},{.079f,.083f,.079f,.0715f},{.063f,.071f,.065f,.050f},{.0077f,.0079f,.0075f,.0066f},{{.016f,.006f,.0195f},{.047f,.0102f,.0410f},{.070f,.0122f,.0505f},{.088f,.0122f,.0545f}},{.0118f,.0093f,.0082f,.0065f},.5f};
static const Ear EA={{.0770f,-.0040f,-.0130f},-.26f,.10f,{.0044f,.0245f,.0145f},{.0028f,-.0205f,.0030f},{.0042f,.0078f,.0070f},{.0080f,-.0025f,.0028f},{.0080f,.0105f,.0075f},
  {{.0032f,.0080f,.0082f},{.0046f,.0108f,.0120f},{.0058f,.0200f,.0095f},{.0064f,.0256f,.0015f},{.0070f,.0222f,-.0085f},{.0074f,.0105f,-.0145f},{.0068f,-.0030f,-.0143f},{.0054f,-.0144f,-.0080f},{.0042f,-.0210f,-.0012f}},.0026f,{{.0050f,.0130f,-.0032f},{.0060f,.0050f,-.0078f},{.0058f,-.0055f,-.0074f},{.0050f,-.0116f,-.0013f}},.0023f,{.0046f,-.0040f,.0100f},{.0032f,.0046f,.0030f}};
F torso(V a){float d=ell(a,v(0,1.134f,-.014f),v(.132f,.118f,.090f));d=smin(d,ell(a,v(.056f,1.098f,.046f),v(.058f,.052f,.044f)),.045f);d=smin(d,ell(a,v(0,.990f,.006f),v(.122f,.122f,.092f)),.06f);d=smin(d,ell(a,v(0,.862f,-.006f),v(.152f,.108f,.116f)),.07f);
  d=smin(d,ell(a,v(.047f,1.170f,-.048f),v(.067f,.070f,.037f)),.045f);return smin(d,cone(a,v(.021f,1.238f,-.018f),v(.134f,1.203f,-.014f),.035f,.041f),.045f);}
F leg(V a){return limb(-a.y,a.x,a.z,TL,10);}
F skull(V p){return ell(p,v(0,.026f,-.018f),v(.0815f,.0900f,.0980f));}
F headB(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=skull(a);
  d=smin(d,ell(a,v(0,-.034f,.012f),v(.0640f,.0760f,.0735f)),.045f);d=smin(d,ell(a,v(.0260f,-.0780f,.0300f),v(.0220f,.0210f,.0300f)),.036f);d=smin(d,ell(a,v(0,-.1000f,.0580f),v(.0165f,.0150f,.0175f)),.030f);
  d=smin(d,ell(a,v(.0350f,-.0280f,.0450f),v(.0225f,.0270f,.0230f)),.034f);d=smin(d,ell(a,v(0,-.0620f,0.0635f),v(.0265f,.0195f,.0155f)),.036f);
  d=smax(d,-ell(a,v(.0315f,.0040f,.0970f),v(.0230f,.0165f,.0150f)),.020f);d=smin(d,cone(a,v(.0135f,.0275f,.0790f),v(.0470f,.0275f,.0645f),.0046f,.0040f),.020f);
  d=smin(d,cone(a,v(0,.0150f,.0800f),v(0,-.0230f,.0965f),.0055f,.0066f),.013f);d=smin(d,ell(a,v(0,-.0272f,.0990f),v(.0088f,.0080f,.0092f)),.009f);d=smin(d,ell(a,v(.0092f,-.0302f,.0905f),v(.0058f,.0058f,.0078f)),.007f);d=smax(d,-ell(a,v(.0050f,-.0362f,.0945f),v(.0031f,.0021f,.0037f)),.004f);
  d+=.0011f*expf(-powf(cone(a,v(.0180f,-.0330f,.0870f),v(.0290f,-.0560f,.0750f),0,0)/.0040f,2));MOUTHFORM(-.0620f,0.0226f,0.0026f)CHEEKPLANE(0.846f,-0.396f,0.358f,0.0841f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,0.0938f,0.014f)JAWCUT(-.1120f,.0600f,.42f,.0050f)return d;}
F headS(V p0){V a=v(fabsf(p0.x/K),(p0.y-HY)/K,(p0.z-.004f)/K);float d=earx(headB(p0),a,&EA)*K;V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.190f,-.026f),v(0,1.360f,-.020f),.0425f,.0385f),NECKK(.010f));return smin(d,cone(n,v(.012f,1.220f,.010f),v(.036f,1.355f,-.019f),.0080f,.0103f),.012f+.55f*(NECKK(0.f)));}
F neckcut(V p){return cone(p,v(0,1.262f,.000f),v(0,1.40f,.030f),.0540f,.0850f);}
static float part(int k,V p){V a=v(fabsf(p.x),p.y,p.z),h=v(p.x/K,(p.y-HY)/K,(p.z-.004f)/K),ha=v(a.x/K,h.y,h.z);V el=add(S,mul(D7,UA)),wr=add(S,mul(D7,UA+FA));el.z=-.017f;wr.z=-.003f;V r=sub(a,S);float t=dot(r,D7),n=-(r.x+r.y)*.70710678f,zc=a.z-(-.014f+(t>UA?(t-UA)/FA*.011f:0)),y=p.y,ang=atan2f(p.x,p.z);
  V q=rotY(sub(a,v(.089f,0,-.012f)),.12f);
  switch(k){
  case 0:{float d=headS(p);d=smin(d,smax(torso(a),1.13f-y,.01f),.022f);return smax(d,1.140f-y,.004f);}
  case 1:{ // 鮑伯頭的底：蓋住耳朵、到下巴，前面開一個臉的口
    float yy=mx(h.y,.010f),s=ell(v(h.x,yy,h.z),v(0,.026f,-.020f),v(.0925f,.0955f,.1040f))+.0050f*ss(-.030f,-.088f,h.y);s=smax(s,-.0860f-h.y-.10f*(h.z+.02f),.006f);float in=ell(v(h.x,yy*.9f,h.z),v(0,.012f,-.016f),v(.0800f,.0800f,.0860f));s=smax(s,-mx(in,h.y-.0f),.004f);
    float fc=smax(ell(v(ha.x,h.y,0),v(0,-.024f,0),v(.0715f,.1110f,1.f)),(.022f-h.z),.008f);s=smax(s,-fc,.004f);return curls(p,s*K,.0055f);}
  case 2:{float d=limb(t,n,zc,TA,11);d=smax(d,t-(UA+FA+.010f),.010f);d=smin(d,ell(a,v(el.x-.004f,el.y-.004f,el.z-.024f),v(.0105f,.0105f,.0074f)),.012f);d=smin(d,ell(a,add(wr,v(-.0020f,.0200f,-.0146f)),v(.0052f,.0052f,.0047f)),.007f);d=smin(d,handx(a,wr,D7,&HD),.011f);return smax(d,.060f-t,.004f);}
  case 4:case 14:{float d=torso(a)-.0100f;d=smin(d,smax(ell(a,v(0,.850f,.000f),v(.166f,.14f,.134f)),y-.93f,.03f),.05f);d-=.0026f*sinf(ang*9+1.6f*sinf(y*12+1))*ss(1.02f,.88f,y)+.0018f*sinf((y+a.x)*90+1)*ss(.08f,.13f,a.x)*ss(1.05f,1.15f,y);
    float sl;if(k==4){sl=cone(a,S,add(S,mul(D7,.20f)),.0500f,.0560f)-.0020f*sinf(t*64+a.z*70);sl=smax(sl,t-.165f,.006f);sl=smax(sl,-cone(a,add(S,mul(D7,.13f)),add(S,mul(D7,.30f)),.0480f,.0505f),.004f);}
    else{float b=limb(t,n,zc,TA,11);sl=b-(.0095f+.0030f*ss(.18f,.05f,t)+.0060f*ss(.30f,.42f,t)*ss(.475f,.44f,t))-.0016f*sinf(t*58+n*34+2)*ss(.08f,.2f,t)-.0020f*sinf(t*90+1.5f*sinf(atan2f(n,zc)))*ss(.34f,.43f,t);float cf=smax(b-.0085f,fabsf(t-(UA+FA-.030f))-.015f,.004f);sl=smax(sl,t-(UA+FA-.028f),.008f);sl=smin(sl,cf,.004f);sl=smax(sl,-smax(b-.0050f,(UA+FA-.07f)-t,.004f),.003f);sl=smax(sl,-.018f-t,.026f);}
    d=smin(d,sl,.028f);d=smax(d,.806f+.004f*cosf(ang*2)-y,.006f);d=smax(d,-neckcut(p),.004f);return d;}
  case 20:{float zz=p.z+.006f,rr=sqrtf(p.x*p.x+zz*zz),top=1.281f-.36f*zz,u=top-y;   // 圓領片
    float c=smax(fabsf(rr-(.0520f+u*1.10f))*.66f-.0028f,smax(-u,u-(.027f-.10f*mx(0,.030f-a.x)*ss(0,.03f,zz)),.005f),.005f);c=smin(c,smax(fabsf(rr-.0530f)-.0024f,smax(-u,u-.030f,.004f),.004f),.004f);if(zz>0)c=smax(c,.0025f+u*.30f-a.x,.006f);return c*.85f;}
  case 5:{float d=torso(a)-.0045f;d=smax(d,.80f-a.y,.03f);float L=leg(a),ag=atan2f(a.x-.084f,a.z);L-=.0040f*sinf(ag*5+1.4f*sinf(a.y*7))*ss(.55f,.25f,a.y);L-=.0018f*sinf(a.y*64+2*sinf(ag+.6f)+1.2f*sinf(ag))*ss(.31f,.38f,a.y)*ss(.53f,.45f,a.y);d=smin(d,L,.020f);d+=.010f*ss(.812f,.838f,a.y);d=smax(d,a.y-.91f,.01f);d=smax(d,.052f-a.y,.006f);return smax(d,-smax(leg(a)+.0070f,a.y-.11f,.01f),.003f);}
  case 6:return smax(smin(cone(q,v(0,.055f,-.004f),v(0,.150f,.002f),.0250f,.0245f),ell(q,v(0,.046f,.034f),v(.0290f,.0260f,.0660f)),.030f),.022f-q.y,.004f);
  case 7:{float d=ell(q,v(0,.031f,.040f),v(.0365f,.0340f,.0980f));d=smin(d,ell(q,v(-.003f,.025f,.098f),v(.0345f,.0235f,.0430f)),.025f);d=smin(d,ell(q,v(0,.042f,-.030f),v(.0320f,.0400f,.0340f)),.035f);d=smax(d,-ell(q,v(0,.082f,.004f),v(.0290f,.0450f,.0600f)),.004f);d=smin(d,smax(d-.0022f,fabsf(q.z-.070f)-.010f,.003f),.001f);return smax(d,.010f-q.y,.004f);}   // 樂福鞋
  case 8:{float w=sqrtf(q.x*q.x+(q.z+.030f)*(q.z+.030f))-.0335f,tt=sqrtf(q.x*q.x*.95f+(q.z-.096f)*(q.z-.096f))-.0385f,o=smin(w,tt,.10f),s=smax(o,fabsf(q.y-.0085f)-.0035f,.002f);return smin(s,smax(smax(o,q.z-.010f,.003f),fabsf(q.y-.0055f)-.0055f,.002f),.002f);}
  case 10:{float hd=headS(p)/K,u=cl((ha.x-.0130f)/.037f,0,1),yc=.0285f+.0040f*sinf(2.6f*u)-.0030f*u,w=.0028f*(1-.50f*u);float rr=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0002f)*(hd-.0002f)*2.2f+powf(mx(0,fabsf(ha.x-.0315f)-.0175f),2));return p.z<0?1:(rr-w)*K;}
  }return 1;}
EXPORTS
