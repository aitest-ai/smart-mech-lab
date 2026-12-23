// 長輩角色的雕塑（阿嬤）。座標 x=角色左側, y=上, z=前。公尺
#include "sdf.c"
#define OY .185f
#define MC 900
#define SEG 18
static float CP[MC][SEG+1][4],CB[MC][4];static int NC=0;
void set_curls(const float*a,int n){NC=n<MC?n:MC;for(int i=0;i<NC;i++){V c=v(0,0,0);for(int j=0;j<=SEG;j++){for(int k=0;k<4;k++)CP[i][j][k]=a[(i*(SEG+1)+j)*4+k];c=add(c,v(CP[i][j][0],CP[i][j][1],CP[i][j][2]));}c=mul(c,1.f/(SEG+1));float r=0;for(int j=0;j<=SEG;j++)r=mx(r,len(sub(v(CP[i][j][0],CP[i][j][1],CP[i][j][2]),c))+CP[i][j][3]);CB[i][0]=c.x;CB[i][1]=c.y;CB[i][2]=c.z;CB[i][3]=r;}}
F curls(V p,float lim){float d=lim;for(int i=0;i<NC;i++){float b=len(sub(p,v(CB[i][0],CB[i][1],CB[i][2])))-CB[i][3];if(b>d+.004f)continue;float q=1e3f;for(int j=0;j<SEG;j++){float*A=CP[i][j],*B=CP[i][j+1];q=mn(q,cone(p,v(A[0],A[1],A[2]),v(B[0],B[1],B[2]),A[3],B[3]));}d=smin(d,q,.0070f);}return d;}
static const V eS={.146f,1.098f,-.012f},eD={.7071f,-.7071f,0};
#define UA .232f
#define FA .212f
F eTorso(V a){float d=ell(a,v(0,1.035f,-.014f),v(.142f,.120f,.098f));d=smin(d,ell(a,v(.052f,.995f,.050f),v(.060f,.055f,.046f)),.06f);d=smin(d,ell(a,v(0,.885f,.014f),v(.142f,.135f,.114f)),.07f);d=smin(d,ell(a,v(0,.775f,-.008f),v(.150f,.100f,.114f)),.06f);
  d=smin(d,ell(a,v(0,1.085f,-.046f),v(.098f,.075f,.058f)),.05f);d=smin(d,cone(a,v(.02f,1.135f,-.014f),v(.126f,1.098f,-.012f),.044f,.047f),.05f);return d;}
F eHead(V p0){V p=v(p0.x,p0.y-OY,p0.z-.006f);V a=v(fabsf(p.x),p.y,p.z);
  float d=ell(a,v(0,1.180f,-.016f),v(.110f,.111f,.119f));d=smin(d,ell(a,v(0,1.112f,.012f),v(.081f,.082f,.087f)),.055f);
  d=smin(d,ell(a,v(.0450f,1.1060f,.0390f),v(.0290f,.0280f,.0280f)),.036f);          // 蘋果肌
  d=smin(d,ell(a,v(.041f,1.068f,.038f),v(.030f,.028f,.034f)),.045f);          // 臉頰下緣（鬆一點）
  d=smin(d,ell(a,v(0,1.040f,.066f),v(.025f,.020f,.024f)),.035f);              // 下巴
  d=smin(d,ell(a,v(0,1.080f,.0790f),v(.040f,.022f,.0185f)),.040f);              // 嘴部
  d=smax(d,-ell(a,v(.042f,1.150f,.120f),v(.028f,.021f,.020f)),.028f);         // 眼窩
  d=smin(d,ell(a,v(.045f,1.1235f,.0865f),v(.022f,.0065f,.010f)),.012f);       // 眼袋
  d=smin(d,ell(a,v(.043f,1.1790f,.0850f),v(.030f,.012f,.014f)),.030f);        // 眉骨
  d=smin(d,cone(a,v(0,1.166f,.0985f),v(0,1.124f,.1190f),.0085f,.0100f),.016f);d=smin(d,ell(a,v(0,1.1185f,.1235f),v(.0125f,.0105f,.0120f)),.010f);d=smin(d,ell(a,v(.0125f,1.1140f,.1130f),v(.0082f,.0075f,.0100f)),.008f);d=smax(d,-ell(a,v(.0070f,1.1065f,.1190f),v(.0040f,.0030f,.0045f)),.004f);
  CHEEKPLANE(0.809f,-0.459f,0.367f,-0.4184f,0.012f)CHEEKPLANE(0.701f,-0.240f,0.671f,-0.1635f,0.014f)JAWCUT(1.0250f,.0660f,.40f,.0075f)
  MOUTHFORM(1.0830f,0.0272f,0.0056f)
#define GR(D,W,...) {V Q[]={__VA_ARGS__};float g=1;for(int i=0;i+1<(int)(sizeof(Q)/sizeof(V));i++)g=mn(g,cone(a,Q[i],Q[i+1],0,0));d+=D*expf(-(g/W)*(g/W));}
  if(p.z>.03f&&p.y>1.03f&&p.y<1.24f){
  GR(.0021f,.0034f,v(.0205f,1.1190f,.1080f),v(.0300f,1.1050f,.1020f),v(.0365f,1.0900f,.0960f),v(.0385f,1.0790f,.0920f))   // 法令紋
  GR(.0010f,.0028f,v(.0330f,1.0700f,.0900f),v(.0350f,1.0600f,.0840f))
  GR(.0012f,.0026f,v(.0250f,1.1290f,.1010f),v(.0380f,1.1210f,.0980f),v(.0520f,1.1220f,.0900f))   // 眼袋下緣
  GR(.0008f,.0018f,v(.0680f,1.1500f,.0830f),v(.0800f,1.1550f,.0680f))GR(.0008f,.0018f,v(.0680f,1.1470f,.0830f),v(.0810f,1.1460f,.0660f))GR(.0008f,.0018f,v(.0670f,1.1430f,.0830f),v(.0790f,1.1370f,.0680f))
  float fw=ss(.046f,.026f,a.x);for(int i=0;i<3;i++){float yy=1.2010f+i*.0085f+.10f*a.x*a.x*(i-1)*4+.0008f*sinf(p.x*120+i*2);float q2=(p.y-yy)/.0020f;d+=.0009f*fw*expf(-q2*q2);}}
  V e=sub(a,v(.1045f,1.121f,-.012f));if(len(e)<.065f){e=rotY(e,-.42f);e.y-=.14f*e.z;  // 耳朵：e.x 向外, y 上, z 前。上寬下窄、微微後傾
   #define EP(Y,Z,X) v(X,Y,Z)
   float er=ebowl(e,v(.0010f,.0045f,-.0025f),v(.0046f,.0272f,.0172f),.0056f);                                                                          // 底板
   er=smin(er,ell(e,v(.0028f,-.0225f,.0030f),v(.0042f,.0115f,.0082f)),.009f);er=smin(er,cone(e,v(-.0030f,-.0150f,.0105f),v(.0005f,-.0255f,.0070f),.0042f,.0040f),.008f);   // 耳垂（老人家的比較長），前緣連著臉頰
   er=smax(er,-ell(e,v(.0088f,-.0035f,.0030f),v(.0088f,.0115f,.0078f)),.0035f);                                                                // 耳窩
   er=smax(er,-ell(e,v(.0088f,.0165f,.0025f),v(.0050f,.0050f,.0055f)),.003f);                                                                  // 三角窩
   V H[]={EP(.0005f,.0020f,.0022f),EP(.0030f,.0090f,.0036f),EP(.0110f,.0128f,.0052f),EP(.0215f,.0105f,.0066f),EP(.0288f,.0015f,.0074f),EP(.0258f,-.0105f,.0080f),EP(.0140f,-.0172f,.0082f),EP(-.0010f,-.0168f,.0076f),EP(-.0130f,-.0112f,.0060f),EP(-.0225f,-.0040f,.0040f)};
   er=smin(er,spipe(e,H,10,.0029f,.0024f),.0032f);                                                                                             // 耳輪：從耳窩裡起頭，繞上去再收進耳垂
   V G[]={EP(-.0140f,.0005f,.0050f),EP(-.0085f,-.0070f,.0060f),EP(.0010f,-.0098f,.0066f),EP(.0110f,-.0082f,.0066f),EP(.0205f,-.0030f,.0060f)};er=smin(er,spipe(e,G,5,.0025f,.0018f),.0042f);   // 對耳輪，上面分成 Y 字
   V G2[]={EP(.0060f,-.0092f,.0064f),EP(.0098f,-.0040f,.0058f),EP(.0108f,.0040f,.0046f)};er=smin(er,spipe(e,G2,3,.0021f,.0015f),.0036f);
   er=smin(er,ell(rotY(sub(e,v(.0040f,-.0050f,.0112f)),.5f),v(0,0,0),v(.0024f,.0062f,.0044f)),.0045f);er=smin(er,ell(e,v(.0050f,-.0140f,.0040f),v(.0024f,.0028f,.0036f)),.0045f);   // 耳屏、對耳屏
   d=smin(d,er,.0065f);}
  V n=v(fabsf(p0.x),p0.y,p0.z);d=smin(d,cone(n,v(0,1.085f,-.022f),v(0,1.265f,-.016f),.049f,.0430f),NECKK(.013f));
  d=smin(d,cone(n,v(.012f,1.125f,.020f),v(.037f,1.235f,-.014f),.0095f,.0130f),.015f+.55f*(NECKK(0.f)));return d;}
// 橢圓截面的肢段：表格每列 {沿骨頭的位置, 中心1, 中心2, 半徑1, 半徑2}，中間用平滑曲線接起來
static float limb(float t,float u,float w,const float T[][5],int n){int i=0;while(i<n-2&&t>T[i+1][0])i++;float q[5];float f=cl((t-T[i][0])/(T[i+1][0]-T[i][0]),0,1);
  for(int k=1;k<5;k++){float p0=T[i?i-1:0][k],p1=T[i][k],p2=T[i+1][k],p3=T[i<n-2?i+2:n-1][k];q[k]=.5f*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f*f*f);}
  float a=(u-q[1])/q[3],b=(w-q[2])/q[4],l=sqrtf(a*a+b*b);float g=sqrtf(a*a/(q[3]*q[3])+b*b/(q[4]*q[4]));return g<1e-5f?-mn(q[3],q[4]):l*(l-1)/g;}
static const float TA[][5]={{-.02f,0,0,.042f,.041f},{.05f,0,.001f,.041f,.043f},{.115f,.001f,.002f,.0365f,.0400f},{.180f,0,0,.0315f,.0345f},{.228f,0,-.003f,.0290f,.0330f},{.262f,.0010f,.001f,.0305f,.0360f},{.305f,.0010f,.002f,.0280f,.0335f},{.360f,0,.001f,.0220f,.0270f},{.408f,0,0,.0170f,.0218f},{.440f,0,0,.0152f,.0205f},{.470f,0,0,.0150f,.0215f}};
// y 由上到下（t=-y）：大腿前側飽滿、膝蓋收、小腿肚在後面、褲管自然垂下
static const float TL_[][5]={{-.80f,.074f,-.006f,.080f,.090f},{-.72f,.078f,-.002f,.081f,.086f},{-.62f,.078f,.004f,.074f,.079f},{-.52f,.077f,.007f,.066f,.070f},{-.44f,.077f,.008f,.0590f,.0610f},{-.39f,.078f,.004f,.0560f,.0585f},{-.31f,.080f,-.008f,.0560f,.0610f},{-.22f,.082f,-.010f,.0530f,.0580f},{-.14f,.084f,-.009f,.0510f,.0560f},{-.08f,.086f,-.008f,.0520f,.0570f}};
F eHand(V p,V w,V d){V n=v(d.y,-d.x,0);V q=sub(p,w);V l=v(dot(q,d),dot(q,n),q.z);if(l.x>.19f||l.x<-.08f)return mx(.02f,len(q)-.20f);
  float r=ell(l,v(.044f,-.0005f,-.0005f),v(.047f,.0120f,.0335f));r=smin(r,cone(l,v(.012f,.005f,.012f),v(.040f,.0065f,.0225f),.0120f,.0105f),.012f);r=smin(r,cone(l,v(.012f,.003f,-.012f),v(.050f,.003f,-.022f),.0115f,.0090f),.012f);
  static const float zs[4]={.0250f,.0083f,-.0083f,-.0238f},k0[4]={.080f,.084f,.080f,.072f},ln[4]={.064f,.071f,.066f,.051f},rr[4]={.0083f,.0086f,.0081f,.0071f};
  for(int i=0;i<4;i++){float L=ln[i],R=rr[i],sp=1+.10f*(i==0||i==3);V A=v(k0[i]-.010f,-.0015f,zs[i]*.97f),B=v(k0[i]+L*.42f,.0010f,zs[i]*1.06f*sp),C=v(k0[i]+L*.74f,.0065f,zs[i]*1.09f*sp),D=v(k0[i]+L,.0135f,zs[i]*1.08f*sp);
    float f=smin(cone(l,A,B,R*1.05f,R*.93f),cone(l,B,C,R*.95f,R*.84f),.002f);f=smin(f,cone(l,C,D,R*.86f,R*.70f),.002f);f=smin(f,sph(l,v(B.x,B.y-.0008f,B.z),R*.99f),.003f);r=smin(r,f,.0055f);r=smin(r,sph(l,v(k0[i],-.0055f,zs[i]*.99f),.0068f),.007f);}
  V A=v(.016f,.006f,.020f),B=v(.048f,.0105f,.0430f),C=v(.071f,.0125f,.0530f),D=v(.090f,.0125f,.0570f);float t=smin(cone(l,A,B,.0125f,.0098f),cone(l,B,C,.0100f,.0088f),.003f);t=smin(t,cone(l,C,D,.0090f,.0070f),.003f);return smin(r,t,.0085f);}
F eLegOld(V a){float d=cone(a,v(.078f,.76f,-.004f),v(.082f,.415f,.004f),.084f,.066f);d=smin(d,cone(a,v(.082f,.415f,.004f),v(.086f,.10f,-.010f),.064f,.055f),.03f);return d;}
F eLeg(V a){return limb(-a.y,a.x,a.z,TL_,10);}
F eFoot(V q){ // q：腳的座標，原點在腳踝正下方地面
  float d=ell(q,v(0,.040f,.060f),v(.040f,.036f,.098f));d=smin(d,ell(q,v(-.004f,.034f,.108f),v(.041f,.028f,.052f)),.03f);d=smin(d,ell(q,v(0,.045f,-.022f),v(.031f,.045f,.036f)),.035f);d=smin(d,cone(q,v(0,.085f,-.004f),v(0,.20f,-.002f),.034f,.037f),.045f);d=smin(d,ell(q,v(0,.066f,.040f),v(.030f,.034f,.050f)),.03f);return smax(d,.0115f-q.y,.006f);}
F eSole(V q){float w=sqrtf(q.x*q.x+(q.z+.026f)*(q.z+.026f))-.040f,t=sqrtf(q.x*q.x*.93f+(q.z-.116f)*(q.z-.116f))-.050f;return smin(w,t,.13f);}
F elder(int part,V p){V a=v(fabsf(p.x),p.y,p.z);V el=add(eS,mul(eD,UA)),wr=add(eS,mul(eD,UA+FA));el.z=-.014f;wr.z=-.002f;V q=sub(a,v(.086f,0,-.010f));q=rotY(q,.12f);
  switch(part){
  case 0:return smax(eHead(p),1.085f-p.y,.004f);
  case 1:{V h=v(p.x,p.y-OY,p.z-.006f);float az=atan2f(fabsf(h.x),h.z+.02f);
    float up=ell(h,v(0,1.186f,-.020f),v(.1165f,.1150f,.1245f)),n=sqrtf(h.x*h.x/(.1165f*.1165f)+(h.z+.020f)*(h.z+.020f)/(.1245f*.1245f));float lo=(n-1+.10f*mx(0,1.186f-h.y)/.1f)*.118f;float sk=h.y>1.186f?up:lo;
    float yl=1.240f-.030f*ss(.35f,.85f,az)-.063f*ss(.70f,1.22f,az)-.080f*ss(1.66f,2.30f,az);sk=smax(sk,yl-h.y,.016f);sk=smax(sk,-ell(h,v(0,1.12f,-.012f),v(.100f,.085f,.105f)),.006f);float d=curls(p,sk);
    float x0=.0325f+.0012f*sinf(h.z*95),q2=(h.x-x0)/.0080f,q3=(h.x-x0)/.0030f,on=ss(-.045f,.010f,h.z)*(.30f+.70f*ss(1.232f,1.262f,h.y));   // 分線：兩側頭髮慢慢變薄，不切開
    float fill=ell(h,v(0,1.186f,-.014f),v(.1262f,.1246f,.1342f));fill=smax(fill,fabsf(h.x-x0)-.030f,.036f);fill=smax(fill,-.030f-h.z,.02f);fill=smax(fill,1.2235f-h.y,.014f);d=smin(d,fill,.0110f);   // 補平髮根之間的小凹洞
    d+=on*(.0092f*expf(-q2*q2)+.0005f*expf(-q3*q3));return d;}
  case 2:{V q2=sub(a,eS);float t=dot(q2,eD),n=q2.x*(-.7071f)+q2.y*(-.7071f);float d=limb(t,n,a.z-(-.012f+(t>UA?(t-UA)/FA*.010f:0)),TA,11);d=smax(d,t-(UA+FA+.012f),.010f);
    d=smin(d,ell(a,v(el.x-.004f,el.y-.004f,el.z-.0265f),v(.0125f,.0125f,.0090f)),.012f);                        // 手肘骨
    d=smin(d,ell(a,add(wr,v(.0095f-.012f,.0095f+.012f,-.0150f)),v(.0062f,.0062f,.0055f)),.007f);                 // 手腕外側的小骨頭
    d=smin(d,eHand(a,wr,eD),.012f);return smax(d,.075f-t,.004f);}
  case 4:{float t=dot(sub(a,eS),eD),y=p.y,ang=atan2f(p.x,p.z);float d=eTorso(a)-.0125f;
    float B=ell(a,v(0,.70f,.004f),v(.178f,.14f,.152f));d=smin(d,smax(B,y-.80f,.03f),.06f);        // 下襬寬鬆
    d-=.0034f*sinf(ang*9+2.0f*sinf(y*9))*ss(.86f,.70f,y);d-=.0022f*sinf(y*80+3*sinf(ang*2+1))*ss(.98f,.90f,y)*ss(.80f,.88f,y)*ss(.05f,.10f,a.x);d-=.0024f*sinf((p.y*.8f-a.x)*100)*ss(.07f,.13f,a.x)*ss(.95f,1.05f,y);
    d-=.0022f*ss(.0155f,.0135f,a.x)*ss(0,.02f,p.z);                                             // 門襟
    float sl=cone(a,eS,add(eS,mul(eD,.20f)),.054f,.061f)-.0022f*sinf(t*85+a.z*40);sl=smax(sl,t-.186f,.007f);sl=smax(sl,-cone(a,add(eS,mul(eD,.150f)),add(eS,mul(eD,.3f)),.051f,.056f),.004f);d=smin(d,sl,.034f);
    d=smax(d,.708f+.004f*cosf(ang*2)-y,.008f);d=smax(d,-cone(p,v(0,1.158f,.002f),v(0,1.26f,.016f),.060f,.080f),.006f);return d;}
  case 5:{float d=eTorso(a)-.006f;d=smax(d,.70f-a.y,.03f);float L=eLeg(a);float ag=atan2f(a.x-.080f,a.z);
    L-=.0022f*sinf(a.y*75+2.2f*sinf(ag+.6f)+1.3f*sinf(ag))*ss(.30f,.37f,a.y)*ss(.50f,.43f,a.y)*(.55f-.45f*cosf(ag));                      // 膝蓋後側的皺摺
    L-=.0030f*sinf(a.y*95+1.3f*sinf(ag*2)+sinf(ag))*ss(.20f,.12f,a.y);L-=.0022f*sinf(a.y*60-a.x*55)*ss(.62f,.70f,a.y)*ss(.0f,.05f,a.z);      // 褲腳堆疊、鼠蹊
    L-=.0016f*expf(-((a.x-.080f)/.006f)*((a.x-.080f)/.006f))*ss(0,.03f,a.z)*ss(.66f,.55f,a.y);                                        // 褲子前面的摺線
    d=smin(d,L,.026f);d+=.013f*ss(.708f,.738f,a.y);d=smax(d,a.y-.80f,.01f);d=smax(d,.098f-a.y,.006f);return smax(d,-smax(eLeg(a)+.0060f,a.y-.150f,.01f),.003f);}
  case 6:return smax(eFoot(q),q.y-.17f,.004f);
  case 7:{float f=eFoot(q);float d=shell(f,.0055f,.0040f);d=smax(d,.045f-q.z+.35f*(q.y-.03f),.005f);d=smax(d,.012f-q.y,.003f);return d;}          // 拖鞋鞋面
  case 8:return smax(eSole(q)-.001f,fabsf(q.y-.0085f)-.0085f,.005f);
  case 9:{ // 小圓領
    float s=eTorso(a)-.0125f;s=smax(s,-cone(p,v(0,1.158f,.002f),v(0,1.26f,.016f),.060f,.080f),.006f);float d=shell(s,.0045f,.0032f);float n=sqrtf(p.x*p.x+(p.z-.004f)*(p.z-.004f));
    float y0=1.158f;float R=.108f+.012f*ss(0,.06f,p.z);d=smax(d,sqrtf(p.x*p.x+(p.z-.004f)*(p.z-.004f)+(p.y-y0)*(p.y-y0))-R,.006f);d=smax(d,.058f-n,.003f);
    float gap=.004f+.55f*mx(0,1.128f-p.y);d=smax(d,(p.z>0?gap:-1.f)-a.x,.005f);return d;}
  case 10:{V h=v(a.x,p.y-OY,p.z-.006f);float hd=eHead(p);float t=cl((h.x-.020f)/.048f,0,1),yc=1.1815f+.0085f*sinf(3.1f*powf(t,.8f))-.006f*t,w=.0040f*(1-.55f*t);float q2=sqrtf((h.y-yc)*(h.y-yc)+(hd-.0004f)*(hd-.0004f)*1.6f+powf(mx(0,fabsf(h.x-.044f)-.024f),2));return p.z<0?1:q2-w-.0005f*sinf(h.x*900+h.y*500);}
  case 11:{if(p.x<0)return 1;V c=add(eS,mul(eD,UA+FA-.030f));c.z=-.004f;V d=sub(a,c);float t=dot(d,eD);V r=sub(d,mul(eD,t));float n=len(r);return sqrtf((n-.0290f)*(n-.0290f)+t*t)-.0043f;}
  }return 1;}
void egrid(int part,const float*o,float h,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic)
for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int k=0;k<nz;k++)out[((long)i*ny+j)*nz+k]=elder(part,v(o[0]+i*h,o[1]+j*h,o[2]+k*h));}
void eat(int part,const float*p,int n,float*out){
#pragma omp parallel for
for(int i=0;i<n;i++){V q=v(p[i*3],p[i*3+1],p[i*3+2]);if(part>=0)out[i]=elder(part,q);else{float d=1e3f;for(int k=0;k<12;k++)d=mn(d,elder(k,q));out[i]=d;}}}
