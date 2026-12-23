from PIL import Image,ImageDraw,ImageFont
f='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
a=Image.open('out/old.jpg');b=Image.open('out/new.jpg');W,H=a.size;c=Image.new('RGB',(W,H*2+150),'#f6f1e7');d=ImageDraw.Draw(c);F=ImageFont.truetype(f,46,index=3)
d.text((24,4),'現在的阿嬤',fill='#555',font=F);c.paste(a,(0,75));d.text((24,H+79),'自己做的新阿嬤',fill='#1c6b5f',font=F);c.paste(b,(0,H+150));c.resize((W*2//3,(H*2+150)*2//3),3).save('out/阿嬤新舊對照.jpg',quality=90)
