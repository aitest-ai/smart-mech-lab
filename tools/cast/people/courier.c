// 送貨員：四十歲上下、壯、曬得黑、平頭、方臉、大笑容。翻領制服、反光背心、鴨舌帽或安全帽。身高約 1.72
#include "kit.h"
#define HY 1.568f
#define K 1.07f
#define UA .284f
#define FA .250f
static const V S={.190f,1.312f,-.014f},D7={.70710678f,-.70710678f,0};
static const float TA[][5]={{-.02f,0,0,.054f,.053f},{.055f,.001f,.001f,.0530f,.0545f},{.135f,.001f,.003f,.0485f,.0520f},{.215f,0,.001f,.0405f,.0435f},{.280f,0,-.003f,.0350f,.0395f},{.318f,.001f,.002f,.0385f,.0445f},{.370f,.001f,.003f,.0360f,.0415f},{.440f,0,.001f,.0275f,.0325f},{.495f,0,0,.0205f,.0265f},{.534f,0,0,.0188f,.0255f},{.570f,0,0,.0190f,.0270f}};
static const float TL[][5]={{-.98f,.078f,-.006f,.094f,.112f},{-.87f,.090f,-.002f,.090f,.102f},{-.74f,.093f,.004f,.0820f,.0880f},{-.62f,.092f,.008f,.0730f,.0760f},{-.52f,.092f,.008f,.0660f,.0690f},{-.47f,.093f,.005f,.0650f,.0680f},{-.37f,.095f,-.005f,.0660f,.0700f},{-.25f,.098f,-.007f,.0620f,.0660f},{-.14f,.100f,-.008f,.0600f,.0650f},{-.06f,.101f,-.008f,.0600f,.0660f}};
static const Hand HD={{.052f,-.0005f,-.0005f},{.056f,.0150f,.0430f},{.0315f,.0105f,-.0105f,-.0302f},{.093f,.098f,.0935f,.085f},{.072f,.080f,.074f,.058f},{.0104f,.0107f,.0101f,.0089f},{{.018f,.008f,.025f},{.056f,.0135f,.0530f},{.083f,.0160f,.0650f},{.104f,.0160f,.0695f}},{.0158f,.0125f,.0110f,.0088f},.8f};
static const Ear EA={{.0865f,-.0030f,-.0140f},-.42f,.12f,{.0052f,.0285f,.0175f},{.0034f,-.0245f,.0036f},{.0056f,.0095f,.0088f},{.0095f,-.0030f,.0032f},{.0096f,.0125f,.0088f},
  {{.0038f,.0095f,.0098f},{.0056f,.0128f,.0142f},{.0070f,.0235f,.0112f},{.0078f,.0298f,.0016f},{.0086f,.0258f,-.0104f},{.0090f,.0122f,-.0174f},{.0082f,-.0038f,-.0170f},{.0064f,-.0168f,-.0094f},{.0050f,-.0248f,-.0014f}},.0032f,{{.0060f,.0155f,-.0038f},{.0072f,.0060f,-.0092f},{.0070f,-.0066f,-.0088f},{.0060f,-.0138f,-.0016f}},.0028f,{.0054f,-.0048f,.0120f},{.0038f,.0056f,.0036f}};
F torso(V a){float d=ell(a,v(0,1.235f,-.012f),v(.172f,.142f,.112f));d=smin(d,ell(a,v(.074f,1.238f,.050f),v(.076f,.060f,.046f)),.05f);d=smin(d,ell(a,v(0,1.060f,.010f),v(.150f,.150f,.116f)),.07f);d=smin(d,ell(a,v(0,.918f,-.002f),v(.156f,.110f,.118f)),.06f);
  d=smin(d,ell(a,v(.066f,1.285f,-.058f),v(.088f,.080f,.042f)),.05f);return smin(d,cone(a,v(.030f,1.352f,-.020f),v(.168f,1.312f,-.014f),.046f,.056f),.05f);}
F leg(V a){return limb(-a.y,a.x,a.z,TL,10);}
F skull(V p){return ell(p,v(0,.022f,-.016f),v(.0885f,.0920f,.1030f));}
F headB(V p0){V p=v(p0.x/K,(p0.y-HY)/K,(p0.z-.004f)/K),a=v(fabsf(p.x),p.y,p.z);float d=skull(a);
  d=smin(d,ell(a,v(0,-.036f,.010f),v(.0760f,.0740f,.0790f)),.040f);d=smin(d,ell(a,v(.0470f,-.0720f,.0200f),v(.0260f,.0240f,.0360f)),.036f);d=smin(d,ell(a,v(.0090f,-.1010f,.0600f),v(.0230f,.0170f,.0190f)),.028f);
  d=smin(d,ell(a,v(.0420f,-.0290f,.0410f),v(.0265f,.0290f,.0250f)),.030f);d=smin(d,ell(a,v(0,-.0610f,0.0660f),v(.0340f,.0215f,.0175f)),.036f);
  d=smax(d,-ell(a,v(.0345f,.0060f,.1010f),v(.0250f,.0175f,.0150f)),.018f);d=smin(d,cone(a,v(.0140f,.0315f,.0840f),v(.0530f,.0290f,.0660f),.0068f,.0055f),.018f);
  d=smin(d,cone(a,v(0,.0150f,.0850f),v(0,-.0210f,.1010f),.0074f,.0098f),.014f);d=smin(d,ell(a,v(0,-.0255f,.1035f),v(.0130f,.0100f,.0105f)),.010f);d=smin(d,ell(a,v(.0135f,-.0290f,.0935f),v(.0080f,.0074f,.0092f)),.008f);d=smax(d,-ell(a,v(.0070f,-.0368f,.0980f),v(.0042f,.0026f,.0045f)),.004f);
  d+=.0016f*expf(-powf(cone(a,v(.0225f,-.0320f,.0900f),v(.0370f,-.0580f,.0760f),0,0)/.0042f,2));MOUTHFORM(-.0620f,0.0300f,0.0062f)CHEEKPLANE(0.764f,-0.345f,0.546f,0.0940f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,0.0996f,0.014f)JAWCUT(-.1145f,.0620f,.38f,.0050f)return d;}
F headS(V p0){V a=v(fabsf(p0.x/K),(p0.y-HY)/K,(p0.z-.004f)/K);float d=earx(headB(p0),a,&EA)*K;V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.290f,-.028f),v(0,1.480f,-.021f),.0610f,.0550f),NECKK(.011f));d=smin(d,cone(n,v(.014f,1.330f,.022f),v(.048f,1.478f,-.018f),.0100f,.0135f),.014f+.55f*(NECKK(0.f)));return smin(d,ell(n,v(0,1.398f,.0300f),v(.0085f,.0130f,.0090f)),.022f);}
F neckcut(V p){return smin(cone(p,v(0,1.365f,-.006f),v(0,1.50f,.008f),.0680f,.0860f),cone(v(p.x,p.y,p.z-.09f),v(0,1.315f,0),v(0,1.395f,-.02f),.0050f,.0400f),.015f);}
F hairb(V p,V ha,V h,float add){float az=atan2f(ha.x,h.z+.012f),yl=.0740f-(.0740f+.0060f)*ss(.86f,1.14f,az)-.044f*ss(1.62f,2.25f,az),fd=ss(-.002f,.060f,h.y-yl);
  float up=ss(.02f,.09f,h.y);float s=mn(skull(ha),headB(p))-(.0012f+add+.0042f*fd+(add>0?0:.0068f*up*up+.0016f*up*sinf(h.z*150+2.2f*sinf(h.x*70))));s=smax(s,(yl-h.y)*.8f,.0030f);s=smax(s,-ell(ha,v(.0935f,-.003f,-.015f),v(.023f,.0310f,.0195f)),.004f);if(h.z>.078f&&h.y<.05f)s=mx(s,h.z-.078f);return s*K;}
F shirt(V p,V a,float ang,float t,float n,float zc,int lng){float y=p.y;float d=torso(a)-.0115f;d=smin(d,smax(ell(a,v(0,.880f,.002f),v(.180f,.16f,.148f)),y-.98f,.03f),.05f);d-=.0024f*sinf(ang*7+2.0f*sinf(y*11+1))*ss(1.03f,.90f,y)+.0022f*sinf((y+a.x*.9f)*74+1)*ss(.10f,.16f,a.x)*ss(1.14f,1.25f,y);
  float sl;if(!lng){sl=cone(a,S,add(S,mul(D7,.24f)),.0655f,.0670f)-.0016f*sinf(t*72+a.z*45);float cf=smax(cone(a,S,add(S,mul(D7,.24f)),.0675f,.0690f),fabsf(t-.193f)-.011f,.004f);sl=smax(sl,t-.203f,.006f);sl=smin(sl,cf,.003f);sl=smax(sl,-cone(a,add(S,mul(D7,.165f)),add(S,mul(D7,.34f)),.0590f,.0605f),.004f);}
  else{float b=limb(t,n,zc,TA,11);sl=b-(.0125f+.0035f*ss(.20f,.06f,t))-.0018f*sinf(t*54+n*28)*ss(.08f,.2f,t)-.0026f*sinf(t*88+1.5f*sinf(atan2f(n,zc)))*ss(.38f,.47f,t);float cf=smax(b-.0120f,fabsf(t-(UA+FA-.028f))-.023f,.004f);sl=smax(sl,t-(UA+FA-.020f),.010f);sl=smin(sl,cf,.003f);sl=smax(sl,-smax(b-.0070f,(UA+FA-.07f)-t,.004f),.003f);sl=smax(sl,-.020f-t,.030f);}
  d=smin(d,sl,.034f);if(p.z>0){float pl=fabsf(p.x)-.0155f;d-=.0018f*ss(.0010f,-.0010f,pl);if(a.x>.03f)d-=.0016f*ss(.0015f,-.0015f,rbox(v(a.x,y,0),v(.084f,1.215f,0),v(.036f,.040f,.01f),.006f))+.0016f*ss(.0015f,-.0015f,rbox(v(a.x,y,0),v(.084f,1.247f,0),v(.038f,.011f,.01f),.004f));}
  d=smax(d,.848f+.003f*cosf(ang*3)-y,.006f);d=smax(d,-neckcut(p),.005f);return d;}
static float part(int k,V p){V a=v(fabsf(p.x),p.y,p.z),h=v(p.x/K,(p.y-HY)/K,(p.z-.004f)/K),ha=v(a.x/K,h.y,h.z);V el=add(S,mul(D7,UA)),wr=add(S,mul(D7,UA+FA));el.z=-.017f;wr.z=-.002f;V r=sub(a,S);float t=dot(r,D7),n=-(r.x+r.y)*.70710678f,zc=a.z-(-.014f+(t>UA?(t-UA)/FA*.012f:0)),y=p.y,ang=atan2f(p.x,p.z);
  V q=rotY(sub(a,v(.101f,0,-.012f)),.14f);
  switch(k){
  case 0:{float d=headS(p);d=smin(d,smax(torso(a),1.25f-y,.01f),.022f);return smax(d,1.260f-y,.004f);}
  case 1:return hairb(p,ha,h,0);
  case 17:return hairb(p,ha,h,.0012f);
  case 2:{float d=limb(t,n,zc,TA,11);d=smax(d,t-(UA+FA+.012f),.010f);d=smin(d,ell(a,v(el.x-.005f,el.y-.005f,el.z-.030f),v(.0130f,.0130f,.0090f)),.014f);d=smin(d,ell(a,add(wr,v(-.0024f,.0245f,-.0180f)),v(.0062f,.0062f,.0056f)),.008f);d=smin(d,handx(a,wr,D7,&HD),.013f);return smax(d,.080f-t,.004f);}
  case 4:return shirt(p,a,ang,t,n,zc,0);
  case 14:return shirt(p,a,ang,t,n,zc,1);
  case 5:{float d=torso(a)-.0060f;d=smax(d,.86f-a.y,.03f);float L=leg(a),ag=atan2f(a.x-.093f,a.z);L-=.0026f*sinf(a.y*70+2*sinf(ag+.6f)+1.2f*sinf(ag))*ss(.34f,.41f,a.y)*ss(.57f,.49f,a.y)*(.55f-.45f*cosf(ag));L-=.0038f*sinf(a.y*98+1.5f*sinf(ag*2)+sinf(ag))*ss(.24f,.12f,a.y);
    float pk=rbox(v(a.x-.135f,a.y,a.z),v(0,.640f,.004f),v(.040f,.080f,.052f),.012f);L=mn(L,smax(L-.0060f,pk,.004f));d=smin(d,L,.022f);d+=.012f*ss(.850f,.875f,a.y);d=smax(d,a.y-.96f,.01f);d=smax(d,.034f-a.y,.006f);return smax(d,-smax(leg(a)+.0070f,a.y-.09f,.01f),.003f);}   // 工作褲側袋
  case 7:{float d=ell(q,v(0,.040f,.050f),v(.0470f,.0440f,.1180f));d=smin(d,ell(q,v(-.003f,.034f,.124f),v(.0460f,.0330f,.0480f)),.022f);d=smin(d,cone(q,v(0,.060f,-.018f),v(0,.150f,-.012f),.0430f,.0470f),.030f);d+=.0016f*expf(-powf((q.z-.112f-.6f*q.x*q.x*20)/.0030f,2))*ss(.03f,.05f,q.y);return smax(smax(d,q.y-.135f,.005f),.020f-q.y,.004f);}   // 工作鞋
  case 8:{float w=sqrtf(q.x*q.x+(q.z+.030f)*(q.z+.030f))-.0480f,tt=sqrtf(q.x*q.x*.92f+(q.z-.118f)*(q.z-.118f))-.0530f;return smax(smin(w,tt,.12f),fabsf(q.y-.0140f)-.0140f,.004f);}
  case 10:{float hd=headS(p)/K,u=cl((ha.x-.0140f)/.042f,0,1),yc=.0335f+.0040f*sinf(2.9f*u)-.0050f*u,w=.0044f*(1-.40f*u);float rr=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0004f)*(hd-.0004f)*2.2f+powf(mx(0,fabsf(ha.x-.0350f)-.0200f),2));return p.z<0?1:(rr-w)*K;}
  case 15:{float s=ell(h,v(0,.034f,-.014f),v(.1000f,.0880f,.1140f));s=smax(s,.0400f-h.y-.12f*h.z,.006f);s=smin(s,ell(h,v(0,.1220f,-.014f),v(.0080f,.0050f,.0080f)),.004f);   // 公司帽：帽冠較低、帽簷較平
    float bx=h.x/.0840f,bz=(h.z-.0660f)/.0960f,rr=(sqrtf(bx*bx+bz*bz)-1)*.084f,by=.0480f-.12f*(h.z-.07f)-.90f*h.x*h.x,b=smax(rr,fabsf(h.y-by)-.0030f,.004f);b=smax(b,.0560f-h.z,.004f);s=smax(s,-ell(h,v(0,.028f,-.014f),v(.0942f,.0830f,.1080f)),.003f);return smin(s,b,.004f)*K;}
  case 18:{float s=ell(h,v(0,.024f,-.018f),v(.1160f,.1160f,.1330f)),yb=.0420f-.0880f*ss(.045f,-.010f,h.z);s=smax(s,-ell(h,v(0,.020f,-.018f),v(.1030f,.1040f,.1190f)),.004f);s=smax(s,yb-h.y,.008f);float bx=h.x/.0900f,bz=(h.z-.075f)/.0750f,rr=(sqrtf(bx*bx+bz*bz)-1)*.080f,by=.0520f-.16f*(h.z-.09f)-1.0f*h.x*h.x,b=smax(rr,fabsf(h.y-by)-.0034f,.004f);b=smax(b,.0900f-h.z,.004f);s-=.0030f*ss(.0050f,.0030f,fabsf(h.x));return smin(s,b,.006f)*K;}   // 機車半罩安全帽
  case 20:return collarx(p,1.420f,-.014f,.0660f,.034f,.018f,.003f,.42f);
  case 12:case 19:{float d=torso(a)-.0240f;d=smin(d,smax(ell(a,v(0,.890f,.002f),v(.192f,.16f,.160f)),y-.98f,.03f),.05f);float w=k==12?0:.0016f;d=smax(d-w,-(d+.0080f),.002f);d=smax(d,.900f-y,.005f);   // 反光背心
    float arm=ell(v(a.x-.205f,(y-1.255f),0),v(0,0,0),v(.070f,.125f,1.f));d=smax(d,-arm,.006f);d=smax(d,-cone(p,v(0,1.350f,-.01f),v(0,1.52f,.0f),.0830f,.1000f),.006f);if(p.z>0){float op=mx(.0040f,.0040f+.42f*(y-1.150f));d=smax(d,(op-a.x)*.9f,.004f);}
    if(k==19){float b=mn(fabsf(y-1.010f)-.0170f,mx(fabsf(a.x-.112f)-.0140f,1.027f-y));d=smax(d,b,.0015f);}return d;}
  case 16:return maskx(h,headS(p)/K,.0020f,-.1190f,.0680f,v(.0870f,.0210f,-.0060f),v(.0870f,-.0230f,-.0070f))*K;
  }return 1;}
EXPORTS
