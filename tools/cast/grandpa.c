// 阿公：從頭雕的角色（不是阿嬤改的）。x=左 y=上 z=前，公尺；身高約 1.58
#include "sdf.c"
#define HY 1.414f
#define UA .255f
#define FA .228f
static const V gS={.168f,1.158f,-.014f},gD={.70710678f,-.70710678f,0};
static float limb(float t,float u,float w,const float T[][5],int n){int i=0;while(i<n-2&&t>T[i+1][0])i++;float q[5];float f=cl((t-T[i][0])/(T[i+1][0]-T[i][0]),0,1);
  for(int k=1;k<5;k++){float p0=T[i?i-1:0][k],p1=T[i][k],p2=T[i+1][k],p3=T[i<n-2?i+2:n-1][k];q[k]=.5f*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f*f*f);}
  float a=(u-q[1])/q[3],b=(w-q[2])/q[4],l=sqrtf(a*a+b*b);float g=sqrtf(a*a/(q[3]*q[3])+b*b/(q[4]*q[4]));return g<1e-5f?-mn(q[3],q[4]):l*(l-1)/g;}
// 手臂：男性，前臂粗、骨感
static const float TA[][5]={{-.02f,0,0,.046f,.046f},{.06f,.001f,.001f,.046f,.049f},{.125f,.002f,.003f,.0415f,.0455f},{.200f,0,.001f,.0355f,.0385f},{.250f,0,-.004f,.0325f,.0375f},{.288f,.0015f,.002f,.0350f,.0420f},{.332f,.0012f,.003f,.0322f,.0390f},{.392f,0,.001f,.0250f,.0310f},{.446f,0,0,.0195f,.0255f},{.480f,0,0,.0178f,.0245f},{.51f,0,0,.0178f,.0255f}};
// 西裝褲：直筒、比較寬
static const float TL[][5]={{-.86f,.080f,-.004f,.088f,.098f},{-.77f,.086f,-.002f,.090f,.094f},{-.67f,.087f,.004f,.083f,.087f},{-.56f,.087f,.007f,.0755f,.0790f},{-.47f,.087f,.008f,.0690f,.0715f},{-.42f,.088f,.005f,.0665f,.0695f},{-.33f,.090f,-.006f,.0655f,.0700f},{-.23f,.092f,-.010f,.0630f,.0675f},{-.15f,.094f,-.010f,.0615f,.0660f},{-.07f,.095f,-.008f,.0625f,.0670f}};
F gLeg(V a){return limb(-a.y,a.x,a.z,TL,10);}
F gTorso(V a){float d=ell(a,v(0,1.090f,-.014f),v(.160f,.130f,.108f));d=smin(d,ell(a,v(.070f,1.085f,.045f),v(.070f,.055f,.044f)),.05f);
  d=smin(d,ell(a,v(0,.950f,.032f),v(.146f,.125f,.126f)),.075f);d=smin(d,ell(a,v(0,.825f,-.006f),v(.146f,.105f,.116f)),.06f);
  d=smin(d,ell(a,v(.055f,1.135f,-.060f),v(.075f,.075f,.045f)),.05f);d=smin(d,cone(a,v(.02f,1.195f,-.018f),v(.148f,1.158f,-.014f),.048f,.052f),.05f);return d;}
#define GR(D,W,...) {V Q[]={__VA_ARGS__};float g=1;for(int i=0;i+1<(int)(sizeof(Q)/sizeof(V));i++)g=mn(g,cone(a,Q[i],Q[i+1],0,0));d+=D*expf(-(g/W)*(g/W));}
F gHead(V p0){V p=v(p0.x,p0.y-HY,p0.z-.004f),a=v(fabsf(p.x),p.y,p.z);
  float d=ell(a,v(0,.024f,-.018f),v(.0890f,.0930f,.1040f));                                  // 頭顱
  d=smin(d,ell(a,v(0,-.032f,.012f),v(.0720f,.0740f,.0760f)),.045f);                          // 臉
  d=smin(d,ell(a,v(.0440f,-.070f,.014f),v(.0260f,.0280f,.0400f)),.036f);                     // 方下顎
  d=smin(d,ell(a,v(0,-.0985f,.0560f),v(.0290f,.0165f,.0215f)),.030f);                        // 寬下巴
  d=smin(d,ell(a,v(.0410f,-.0200f,.0400f),v(.0230f,.0230f,.0240f)),.034f);                   // 顴骨
  d=smax(d,-ell(a,v(.0790f,-.0480f,.0780f),v(.0150f,.0260f,.0150f)),.040f);                  // 臉頰微凹
  d=smin(d,ell(a,v(.0400f,-.0430f,.0400f),v(.0240f,.0270f,.0250f)),.034f);d=smin(d,ell(a,v(0,-.0600f,.0640f),v(.0330f,.0210f,.0170f)),.036f);                        // 嘴部
  d=smax(d,-ell(a,v(.0340f,.0070f,.0990f),v(.0240f,.0165f,.0170f)),.020f);                   // 眼窩
  d=smin(d,cone(a,v(.0130f,.0270f,.0815f),v(.0520f,.0270f,.0660f),.0085f,.0070f),.018f);     // 眉骨
  d=smin(d,ell(a,v(.0360f,-.0135f,.0745f),v(.0190f,.0060f,.0085f)),.010f);                   // 眼袋
  d=smin(d,cone(a,v(0,.0180f,.0830f),v(0,-.0190f,.1040f),.0078f,.0105f),.014f);d=smin(d,ell(a,v(0,.0010f,.0960f),v(.0095f,.0110f,.0080f)),.008f);  // 鼻樑（微微隆起）
  d=smin(d,ell(a,v(0,-.0250f,.1070f),v(.0142f,.0112f,.0125f)),.010f);d=smin(d,ell(a,v(.0142f,-.0290f,.0970f),v(.0088f,.0086f,.0105f)),.007f);d=smax(d,-ell(a,v(.0076f,-.0372f,.1020f),v(.0044f,.0032f,.0050f)),.004f);
  
  CHEEKPLANE(0.774f,-0.340f,0.535f,0.0912f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,0.0985f,0.014f)JAWCUT(-.1105f,.0600f,.38f,.0060f)
  MOUTHFORM(-.0580f,.0275f,.0036f)
  if(p.z>.02f&&p.y>-.11f&&p.y<.08f){
    GR(.0019f,.0036f,v(.0200f,-.0225f,.0930f),v(.0310f,-.0400f,.0850f),v(.0370f,-.0590f,.0760f),v(.0375f,-.0720f,.0690f))   // 法令紋
    GR(.0007f,.0030f,v(.0300f,-.0740f,.0750f),v(.0330f,-.0880f,.0660f))                                                      // 嘴角往下
    GR(.0013f,.0022f,v(.0200f,-.0110f,.0850f),v(.0340f,-.0205f,.0800f),v(.0470f,-.0180f,.0700f))
    GR(.0009f,.0016f,v(.0560f,.0110f,.0650f),v(.0680f,.0170f,.0480f)) GR(.0009f,.0016f,v(.0560f,.0070f,.0650f),v(.0700f,.0060f,.0460f)) GR(.0009f,.0016f,v(.0550f,.0030f,.0650f),v(.0680f,-.0050f,.0480f))
    GR(.0010f,.0016f,v(.0062f,.0260f,.0900f),v(.0070f,.0380f,.0860f))                                                        // 眉間
    float fw=ss(.050f,.026f,a.x);for(int i=0;i<3;i++){float yy=.0480f+i*.0090f-.0035f*cosf(p.x*70+i),q=(p.y-yy)/.0019f;d+=.0010f*fw*expf(-q*q);}}
  V e=sub(a,v(.0850f,-.0040f,-.0120f));if(len(e)<.065f){e=rotY(e,-.50f);e.y-=.12f*e.z;        // 耳朵：比較大、耳垂長
    float er=ell(e,v(.0015f,.002f,-.002f),v(.0050f,.0290f,.0175f));er=smin(er,ell(e,v(.0030f,-.0265f,.0040f),v(.0052f,.0125f,.0092f)),.008f);
    er=smax(er,-ell(e,v(.0085f,-.0040f,.0035f),v(.0085f,.0125f,.0090f)),.004f);er=smax(er,-ell(e,v(.0080f,.0165f,-.0010f),v(.0050f,.0090f,.0085f)),.004f);
    V H[]={v(.0035f,.0085f,.0100f),v(.0052f,.0120f,.0150f),v(.0068f,.0250f,.0110f),v(.0076f,.0310f,.0010f),v(.0084f,.0265f,-.0115f),v(.0088f,.0120f,-.0185f),v(.0080f,-.0050f,-.0180f),v(.0062f,-.0190f,-.0100f),v(.0046f,-.0280f,-.0020f)};
    float hx=1;for(int i=0;i<8;i++)hx=smin(hx,cone(e,H[i],H[i+1],.0033f,.0033f),.0015f);er=smin(er,hx,.0035f);
    V G[]={v(.0058f,.0165f,-.0040f),v(.0072f,.0060f,-.0098f),v(.0068f,-.0075f,-.0092f),v(.0056f,-.0155f,-.0015f)};float ah=1;for(int i=0;i<3;i++)ah=smin(ah,cone(e,G[i],G[i+1],.0027f,.0027f),.002f);er=smin(er,ah,.004f);
    er=smin(er,ell(e,v(.0052f,-.0055f,.0125f),v(.0038f,.0058f,.0036f)),.004f);d=smin(d,er,.0055f);}
  V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.150f,-.028f),v(0,1.330f,-.020f),.0515f,.0455f),NECKK(.012f));
  d=smin(d,cone(n,v(.013f,1.178f,.016f),v(.043f,1.325f,-.018f),.0095f,.0120f),.013f+.55f*(NECKK(0.f)));d=smin(d,ell(n,v(0,1.258f,.0210f),v(.0080f,.0130f,.0100f)),.020f);return d;}   // 頸肌、喉結
F gHand(V p,V w,V d){V n=v(d.y,-d.x,0);V q=sub(p,w);V l=v(dot(q,d),dot(q,n),q.z);if(l.x>.21f||l.x<-.08f)return mx(.02f,len(q)-.215f);
  float r=ell(l,v(.048f,-.0005f,-.0005f),v(.052f,.0140f,.0390f));r=smin(r,ell(l,v(.070f,-.0010f,0),v(.028f,.0115f,.0375f)),.012f);                    // 方厚的手掌
  r=smin(r,cone(l,v(.014f,.006f,.014f),v(.046f,.0080f,.0260f),.0140f,.0120f),.012f);r=smin(r,cone(l,v(.014f,.004f,-.014f),v(.058f,.004f,-.0265f),.0130f,.0100f),.012f);
  static const float zs[4]={.0288f,.0097f,-.0096f,-.0275f},k0[4]={.088f,.092f,.088f,.079f},ln[4]={.067f,.074f,.069f,.054f},rr[4]={.0096f,.0099f,.0094f,.0083f};
  for(int i=0;i<4;i++){float L=ln[i],R=rr[i],sp=1+.07f*(i==0||i==3);V A=v(k0[i]-.010f,-.0015f,zs[i]*.97f),B=v(k0[i]+L*.42f,.0012f,zs[i]*1.05f*sp),C=v(k0[i]+L*.74f,.0075f,zs[i]*1.07f*sp),D=v(k0[i]+L,.0155f,zs[i]*1.06f*sp);
    float f=smin(cone(l,A,B,R*1.03f,R*.94f),cone(l,B,C,R*.97f,R*.88f),.002f);f=smin(f,cone(l,C,D,R*.90f,R*.76f),.002f);f=smin(f,sph(l,v(B.x,B.y-.0012f,B.z),R*1.03f),.003f);f=smin(f,sph(l,v(C.x,C.y-.0008f,C.z),R*.93f),.003f);r=smin(r,f,.0055f);r=smin(r,sph(l,v(k0[i],-.0068f,zs[i]*.99f),.0078f),.007f);}
  V A=v(.018f,.007f,.023f),B=v(.053f,.0120f,.0490f),C=v(.079f,.0145f,.0600f),D=v(.099f,.0145f,.0645f);float t=smin(cone(l,A,B,.0145f,.0114f),cone(l,B,C,.0117f,.0103f),.003f);t=smin(t,cone(l,C,D,.0106f,.0084f),.003f);return smin(r,t,.0085f);}
F gFoot(V q){ // 光腳：有腳背、腳踝骨和五根腳趾
  float d=ell(q,v(-.002f,.036f,.055f),v(.0370f,.0330f,.0760f));d=smin(d,ell(q,v(-.003f,.0350f,.0920f),v(.0430f,.0175f,.0380f)),.030f);d=smin(d,ell(q,v(0,.0350f,-.0280f),v(.0310f,.0360f,.0340f)),.035f);
  d=smin(d,cone(q,v(0,.080f,-.006f),v(0,.22f,-.004f),.0340f,.0400f),.045f);d=smin(d,ell(q,v(0,.0640f,.0360f),v(.0270f,.0320f,.0480f)),.03f);d=smin(d,ell(q,v(.0290f,.0760f,-.0060f),v(.0105f,.0110f,.0105f)),.010f);d=smin(d,ell(q,v(-.0290f,.0830f,.0010f),v(.0105f,.0120f,.0115f)),.010f);
  static const float tx[5]={-.0300f,-.0095f,.0070f,.0220f,.0350f},tz[5]={.1500f,.1530f,.1460f,.1360f,.1220f},tr[5]={.0128f,.0088f,.0084f,.0080f,.0078f};
  for(int i=0;i<5;i++){V A=v(tx[i]*.92f,.0345f,.108f-(i>2?.010f*(i-2):0)),B=v(tx[i],.0225f+tr[i]*.95f,tz[i]-.012f),C=v(tx[i],.0212f+tr[i]*.92f,tz[i]);float R=tr[i];float t=smin(cone(q,A,B,R*.95f,R*.92f),cone(q,B,C,R,R*.92f),.003f);d=smin(d,t,.0045f);}
  return smax(d,.0205f-q.y,.004f);}
F gPad(V q){float w=sqrtf(q.x*q.x+(q.z+.028f)*(q.z+.028f))-.041f,t=sqrtf(q.x*q.x*.90f+(q.z-.112f)*(q.z-.112f))-.053f;return smin(w,t,.13f);}
F gCollarCut(V p){return cone(p,v(0,1.222f,.000f),v(0,1.35f,.020f),.0600f,.0860f);}
// 髮際線高度：額頭 M 字 → 太陽穴 → 耳前鬢角（收到耳屏附近）→ 耳後 → 後頸
F gLine(float az,float ax){return .0745f+.0050f*ss(.008f,.046f,ax)-.0605f*ss(.80f,1.12f,az)-.027f*ss(1.00f,1.24f,az)*ss(1.64f,1.44f,az)-.066f*ss(1.60f,2.60f,az);}
static float gDist(float az,float y){float best=1,yl=gLine(az,.088f*sinf(mn(az,1.57f)));V q=v(0,y,0);V A=v(0,0,0);for(int j=-16;j<=16;j++){float b=fabsf(az+j*.030f);V B=v(j*.030f*.088f,gLine(b,.088f*sinf(mn(b,1.57f))),0);if(j>-16)best=mn(best,cone(q,A,B,0,0));A=B;}return y>yl?best:-best;}
F gpa(int part,V p){V a=v(fabsf(p.x),p.y,p.z);V el=add(gS,mul(gD,UA)),wr=add(gS,mul(gD,UA+FA));el.z=-.016f;wr.z=-.004f;V q=sub(a,v(.095f,0,-.012f));q=rotY(q,.15f);
  switch(part){
  case 0:return smax(gHead(p),1.150f-p.y,.004f);
  case 1:{ // 短平頭：兩側推薄、上面平
    V h=v(p.x,p.y-HY,p.z-.004f);float ax=fabsf(h.x),az=atan2f(ax,h.z+.012f);float top=ss(.030f,.085f,h.y);
    float s;
    float yl=gLine(az,ax),dl=gDist(az,h.y);   // dl＝離髮際線真正的距離，直的邊也會慢慢變薄
    float fd=ss(-.001f,.026f,dl);s=mn(ell(h,v(0,.024f,-.018f),v(.0890f,.0930f,.1040f)),gHead(p))-(-.0010f+(.0042f+.0106f*top)*fd);s=smax(s,h.y-.1290f,.020f);s=smax(s,-dl,.0030f);s=smax(s,-ell(v(ax,h.y,h.z),v(.090f,-.004f,-.012f),v(.020f,.0330f,.0215f)),.006f);
    return s-.0008f*top*sinf(h.x*420+2*sinf(h.z*150))*sinf(h.z*390+1.5f*sinf(h.x*170));}
  case 2:{V r=sub(a,gS);float t=dot(r,gD),n=-(r.x+r.y)*.70710678f;float d=limb(t,n,a.z-(-.014f+(t>UA?(t-UA)/FA*.010f:0)),TA,11);d=smax(d,t-(UA+FA+.012f),.010f);
    d=smin(d,ell(a,v(el.x-.005f,el.y-.005f,el.z-.0300f),v(.0145f,.0145f,.0100f)),.012f);d=smin(d,ell(a,add(wr,v(-.0030f,.0230f,-.0180f)),v(.0075f,.0075f,.0065f)),.007f);
    d=smin(d,gHand(a,wr,gD),.012f);return smax(d,.080f-t,.004f);}
  case 4:{float t=dot(sub(a,gS),gD),y=p.y,ang=atan2f(p.x,p.z);float d=gTorso(a)-.0115f;float B=ell(a,v(0,.765f,.004f),v(.172f,.14f,.150f));d=smin(d,smax(B,y-.87f,.03f),.05f);
    d-=.0022f*sinf(ang*7+2.3f*sinf(y*11))*ss(.92f,.78f,y);d-=.0020f*sinf((y+a.x*.9f)*85)*ss(.09f,.15f,a.x)*ss(1.00f,1.10f,y);d-=.0018f*sinf(y*70+2*sinf(ang*2))*ss(.90f,.86f,y);
    d-=.0020f*ss(.0170f,.0150f,a.x)*ss(0,.02f,p.z)*ss(1.075f,1.080f,y);                                                          // 半開襟
    float sl=cone(a,gS,add(gS,mul(gD,.22f)),.0600f,.0665f)-.0018f*sinf(t*75+a.z*45);float cf=smax(cone(a,gS,add(gS,mul(gD,.22f)),.0612f,.0672f),fabsf(t-.194f)-.012f,.003f);sl=smin(sl,cf,.002f);
    sl=smax(sl,t-.206f,.006f);sl=smax(sl,-cone(a,add(gS,mul(gD,.165f)),add(gS,mul(gD,.32f)),.0560f,.0610f),.004f);d=smin(d,sl,.036f);
    d=smax(d,.770f+.003f*cosf(ang*2)-y,.007f);return smax(d,-gCollarCut(p),.006f);}
  case 5:{float d=gTorso(a)-.005f;d=smax(d,.76f-a.y,.03f);float L=gLeg(a),ag=atan2f(a.x-.088f,a.z);
    L-=.0026f*sinf(a.y*68+2*sinf(ag+.6f)+1.3f*sinf(ag))*ss(.32f,.39f,a.y)*ss(.53f,.46f,a.y)*(.55f-.45f*cosf(ag));L-=.0034f*sinf(a.y*82+1.4f*sinf(ag*2)+sinf(ag))*ss(.23f,.13f,a.y);L-=.0022f*sinf(a.y*55-a.x*50)*ss(.66f,.75f,a.y)*ss(0,.05f,a.z);
    L-=.0019f*expf(-((a.x-.088f)/.0055f)*((a.x-.088f)/.0055f))*ss(0,.03f,a.z)*ss(.72f,.60f,a.y);d=smin(d,L,.026f);d+=.012f*ss(.772f,.800f,a.y);d=smax(d,a.y-.86f,.01f);d=smax(d,.078f+.10f*a.z*(a.z>0)-a.y,.006f);return smax(d,-smax(gLeg(a)+.0095f,a.y-.135f,.01f),.003f);}
  case 6:return smax(gFoot(q),q.y-.17f,.004f);
  case 7:{float f=gFoot(q);float d=shell(f,.0052f,.0038f);d=smax(d,fabsf(q.z-.074f+.10f*q.x)-.031f,.006f);d=smax(d,.014f-q.y,.003f);return d;}      // 拖鞋的藍色寬帶
  case 8:return smax(gPad(q),fabsf(q.y-.0110f)-.0110f,.005f);                                                                                  // 鞋底
  case 9:{ // POLO 領：後面立起來，前面兩片尖角
    float s=smax(gTorso(a)-.0115f,-gCollarCut(p),.010f);float n=sqrtf(p.x*p.x+(p.z-.002f)*(p.z-.002f));float R=.0930f+.034f*expf(-((a.x-.047f)/.020f)*((a.x-.047f)/.020f))*ss(.01f,.05f,p.z);
    float d=shell(s,.0048f,.0034f);d=smax(d,sqrtf(n*n+(p.y-1.222f)*(p.y-1.222f))-R,.005f);d=smax(d,.0590f-n,.003f);
    float st=shell(cone(p,v(0,1.205f,-.004f),v(0,1.30f,.004f),.0625f,.0625f),.0010f,.0032f);st=smax(st,p.y-(1.243f-.16f*p.z),.004f);st=smax(st,1.195f-p.y,.004f);d=smin(d,st,.006f);
    float gap=.0035f+.62f*mx(0,1.212f-p.y);return smax(d,(p.z>0?gap:-1.f)-a.x,.004f);}
  case 10:{V h=v(a.x,p.y-HY,p.z-.004f);float hd=gHead(p);float t=cl((h.x-.0120f)/.044f,0,1),yc=.0265f+.0045f*sinf(3.0f*t)-.0040f*t,w=.0043f*(1-.45f*t)*(.75f+.25f*ss(0,.15f,t));
    float r=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0002f)*(hd-.0002f)*2.2f+powf(mx(0,fabsf(h.x-.0340f)-.0205f),2));return p.z<0?1:r-w-.0002f*sinf(h.x*1100+h.y*700);}
  case 11:{if(p.x<0)return 1;V c=add(gS,mul(gD,UA+FA-.026f));c.z=-.006f;V d=sub(a,c);float t=dot(d,gD);V r=sub(d,mul(gD,t));float n=-(r.x+r.y)*.70710678f,z=r.z;float e=sqrtf(n*n/(.0205f*.0205f)+z*z/(.0275f*.0275f));float b=smax(fabsf(e-1.02f)*.0225f-.0019f,fabsf(t)-.0080f,.002f);
    float f=sqrtf(t*t+z*z)-.0150f;f=smax(f,fabsf(n+.0232f)-.0036f,.0015f);return mn(b,f);}                                                       // 手錶
  }return 1;}
void egrid(int part,const float*o,float h,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic)
for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int k=0;k<nz;k++)out[((long)i*ny+j)*nz+k]=gpa(part,v(o[0]+i*h,o[1]+j*h,o[2]+k*h));}
void eat(int part,const float*p,int n,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++){V q=v(p[i*3],p[i*3+1],p[i*3+2]);if(part>=0)out[i]=gpa(part,q);else{float d=1e3f;for(int k=0;k<12;k++)d=mn(d,gpa(k,q));out[i]=d;}}}
