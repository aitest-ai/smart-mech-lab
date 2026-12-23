// 三角形翻邊（Delaunay）：把細長的三角形換成比較勻的，形狀不變。gcc -O3 -shared -fPIC remesh.c -o remesh.so -lm
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{int a,b,t,k;}E;
static int cmp(const void*x,const void*y){const E*p=x,*q=y;return p->a!=q->a?(p->a<q->a?-1:1):p->b!=q->b?(p->b<q->b?-1:1):0;}
static void sub(const double*p,const double*q,double*o){for(int i=0;i<3;i++)o[i]=p[i]-q[i];}
static double dot(const double*a,const double*b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static void cr(const double*a,const double*b,double*o){o[0]=a[1]*b[2]-a[2]*b[1];o[1]=a[2]*b[0]-a[0]*b[2];o[2]=a[0]*b[1]-a[1]*b[0];}
static double ang(const double*o,const double*a,const double*b){double u[3],w[3],c[3];sub(a,o,u);sub(b,o,w);cr(u,w,c);return atan2(sqrt(dot(c,c)),dot(u,w));}
static int nrm(const double*V,int a,int b,int c,double*n){double u[3],w[3];sub(V+3*b,V+3*a,u);sub(V+3*c,V+3*a,w);cr(u,w,n);double l=sqrt(dot(n,n));if(l<1e-14)return 0;for(int i=0;i<3;i++)n[i]/=l;return 1;}
int flips(const double*V,int*F,int nf,double flat){int tot=0;E*e=malloc(sizeof(E)*nf*3);char*use=malloc(nf);
  for(int it=0;it<30;it++){int m=0,done=0;memset(use,0,nf);for(int t=0;t<nf;t++)for(int k=0;k<3;k++){int a=F[3*t+k],b=F[3*t+(k+1)%3];e[m++]=(E){a<b?a:b,a<b?b:a,t,k};}
    qsort(e,m,sizeof(E),cmp);
    for(int i=0;i+1<m;i++){if(cmp(e+i,e+i+1))continue;if(i+2<m&&!cmp(e+i,e+i+2)){while(i+1<m&&!cmp(e+i,e+i+1))i++;continue;}
      int t=e[i].t,s=e[i+1].t;if(use[t]||use[s])continue;int k=e[i].k,j=e[i+1].k;int a=F[3*t+k],b=F[3*t+(k+1)%3],c=F[3*t+(k+2)%3],d=F[3*s+(j+2)%3];if(c==d||F[3*s+j]!=b)continue;
      if(ang(V+3*c,V+3*a,V+3*b)+ang(V+3*d,V+3*a,V+3*b)<M_PI+1e-4)continue;
      double n1[3],n2[3],m1[3],m2[3];int g1=nrm(V,a,b,c,n1),g2=nrm(V,b,a,d,n2);if(!nrm(V,c,a,d,m1)||!nrm(V,d,b,c,m2))continue;if(g1&&g2&&dot(n1,n2)<flat)continue;if(dot(m1,m2)<flat||(g1&&dot(m1,n1)<flat)||(g2&&dot(m1,n2)<flat))continue;
      E q={c<d?c:d,c<d?d:c,0,0};if(bsearch(&q,e,m,sizeof(E),cmp))continue;
      F[3*t]=c;F[3*t+1]=a;F[3*t+2]=d;F[3*s]=d;F[3*s+1]=b;F[3*s+2]=c;use[t]=use[s]=1;done++;}
    tot+=done;if(!done)break;}
  free(e);free(use);return tot;}
