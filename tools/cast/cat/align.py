# 把目前的貓臉放進真貓照片的同一套格線（兩眼中心距離＝100 像素），一起看
import os,sys,re,subprocess,numpy as np,cv2
src=open('view.py').read().split("F=sys.argv[2]")[0];exec(src)
os.chdir('/home/claude/cast/cat');P=open('poses.py').read();hy,hz=[float(x) for x in re.search(r"name=='sit'.*?hd=f\(0,([\d.]+),([\d.]+)\)",P,re.S).groups()]
C=open('cat.c').read();ex,ey,ez=[float(x) for x in re.search(r'define EC v\(([\d.]+)f,([\d.]+)f,([\d.]+)f\)',C).groups()];R=float(re.search(r'define ER ([\d.]+)f',C)[1]);yaw=float(re.search(r'e=rotY\(e,([\d.]+)f\);e=rotX\(e,.02f\)',C)[1])
X=ex+np.sin(yaw)*R*.93;Y=ey;D=1.1;S=1800
go([dict(f=sys.argv[1] if len(sys.argv)>1 else '/cat/cat_raw.glb',a='sit',az=0,el=4,y=hy,z=hz,D=D)],'/tmp/al.png' if False else '/tmp/al.jpg',1,S,S)
os.chdir('/home/claude/cast/cat');i=cv2.imread('/tmp/al.jpg');zc=ez+np.cos(yaw)*R;f=S/2/np.tan(np.radians(12));d=D-zc;px=f*X/d;ycam=S/2-f*(Y*np.cos(np.radians(4))-zc*np.sin(np.radians(4)))/d
k=50/px;M=np.array([[k,0,150-k*S/2],[0,k,130-k*ycam]]);c=cv2.warpAffine(i,M,(300,320),flags=cv2.INTER_AREA);big=cv2.warpAffine(i,M*3,(900,960),flags=cv2.INTER_CUBIC);cv2.imwrite('/tmp/al_big.png',big)
for x in range(0,300,50):cv2.line(c,(x,0),(x,320),(255,255,0),1)
cv2.line(c,(0,130),(300,130),(0,255,255),1)
r=cv2.imread('/tmp/ref/pc/fr.jpg');cell=lambda n:r[(n//6)*320:(n//6)*320+320,(n%6)*300:(n%6)*300+300]
cv2.imwrite('/tmp/al_cmp.png',np.vstack([np.hstack([c,cell(5),cell(11),cell(17)]),np.hstack([c,cell(8),cell(14),cell(15)])]));print('眼距 mm',round(2000*X,1))
