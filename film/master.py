import skia as s, numpy as np,sys,subprocess as sp,math,os
from math import sin,cos,pi
from functools import lru_cache
W,H=1920,1080
from gpu import surf,gc,ctx
c=surf.getCanvas()
white='fff9f0';ink='080917';gray='b5b9d1';lil='acacff';peach='ffb48e';mint='8df7d4'
R=np.random.default_rng(42)
stars=R.random((1200,4))
def clamp(a):return max(0,min(1,a))
def e(a):return 1-(1-clamp(a))**4
def sm(a):a=clamp(a);return a*a*(3-2*a)
def color(h,a=1):return (int(clamp(a)*255)<<24)|int(h,16)
def paint(h,a=1,w=0):
 p=s.Paint(Color=color(h,a),AntiAlias=True)
 if w:p.setStyle(s.Paint.kStroke_Style);p.setStrokeWidth(w);p.setStrokeCap(s.Paint.kRound_Cap)
 return p
def rect(x,y,w,h,r=0,col=white,a=1,st=0):c.drawRoundRect(s.Rect.MakeXYWH(x,y,w,h),r,r,paint(col,a,st))
def dot(x,y,r,col=white,a=1):c.drawCircle(x,y,r,paint(col,a))
def line(x,y,X,Y,col=white,a=1,w=2):c.drawLine(x,y,X,Y,paint(col,a,w))
def glow(x,y,r,col,a):
 p=s.Paint();p.setShader(s.GradientShader.MakeRadial((x,y),r,[color(col,a),color(col,a*.32),color(col,0)],[0,.4,1]));c.drawCircle(x,y,r,p)
def fade(x,y,X,Y,h,a=1):
 p=s.Paint();p.setShader(s.GradientShader.MakeLinear([(x,y),(X,Y)],[color(h,a),color(h,0)]));c.drawRect(s.Rect.MakeWH(W,H),p)
@lru_cache(None)
def font(z,k):
 f=s.Font(s.FontMgr.RefDefault().matchFamilyStyle(['Segoe UI','Segoe UI','Georgia','Consolas','Segoe UI Light'][k],[s.FontStyle.Normal(),s.FontStyle.Bold(),s.FontStyle.Italic(),s.FontStyle.Normal(),s.FontStyle.Normal()][k]),z)
 f.setSubpixel(True);f.setEdging(s.Font.Edging.kAntiAlias);return f
def txt(x,y,l,z=38,col=white,k=0,a=1,mid=False):
 f=font(z,k);w=f.measureText(l)
 if mid:x-=w/2
 c.drawString(l,x,y,f,paint(col,a))
def cen(y,l,z=38,col=white,k=0,a=1,x=960):txt(x,y,l,z,col,k,a,True)
def pivot(x,y,q,rot=0):
 c.save();c.translate(x,y);c.rotate(rot);c.scale(q,q)
def star(x,y,r,u=0,col=peach):
 pivot(x,y,r/100,u*15)
 path=s.Path();path.moveTo(0,-100)
 for i in range(4):
  p=s.Path();p.moveTo(0,-100);p.cubicTo(9,-20,20,-9,100,0);p.lineTo(0,0);p.close();c.drawPath(p,paint(col));c.rotate(90)
 c.restore()
def sky(t,n=135,mag=1):
 for j,(x,y,z,a) in enumerate(stars[:n]):
  x=(x*1920+t*(z*6+2))%1920;y=(y*1080-t*z*3)%1080
  dot(x,y,(.6+z*1.6)*mag,white,.48+.4*sin(t*1.8+a*13))
def bg(t):
 c.clear(color(ink));glow(1030+400*sin(.44*t),450,1150,'34398b',.53);glow(200,850+160*cos(t),780,'7e3961',.37);sky(t,85)
def strands(t,y=540,amp=1):
 for i in range(56):
  v=i/55;d=v*3+t*.55;p=s.Path();p.moveTo(-20,y+amp*220*sin(d));p.cubicTo(530,y+amp*(850*cos(d)),1190,y-amp*840*sin(d+.4),1950,y+amp*345*sin(d+.8))
  c.drawPath(p,paint([peach,'fcb1ed','a898ff','8491ff'][i//14],.17+.10*cos(d),1.25))
def galaxy(t,x=960,y=540,q=1,n=750):
 pivot(x,y,q,-15+3*sin(t*.4))
 glow(0,0,660,'6752f5',.41);glow(0,0,300,'ff7e91',.52)
 for i,(r,a,b,j) in enumerate(stars[:n]):
  u=r**.85*830;th=4*r+.23*t+int(a*5)*1.257+(j-.5)*(.4+r*.75)
  X=u*cos(th);Y=u*.56*sin(th)+(b-.5)*140
  dot(X,Y,.6+3*b,[peach,white,lil][i%3],.65+.35*sin(t*2+a*33))
  if i%41==0:star(X,Y,7+b*9,t,white)
 glow(0,0,122,'ffcc91',.95);star(0,0,55+10*sin(t*3),t,white);c.restore()
def wave(x,y,w,h,t,col=peach,n=84):
 for i in range(n):
  a=i/n;v=h*(.13+.87*abs(sin(a*13+t)*cos(a*5-t*.6)))*(.23+.77*stars[i,1])
  line(x+a*w,y-v,x+a*w,y+v,col,.85,w/n*.52)
def panel(x,y,w,h,r=32,col='171927',a=.97):
 rect(x,y+15,w,h,r,'000000',.24);rect(x,y,w,h,r,col,a);rect(x,y,w,h,r,white,.19,1.7)
def brand(x,y,z,t):
 glow(x,y,2*z,'ff8c56',.44);star(x,y,z,t);star(x+z*.65,y-z*.65,z*.3,-t,white)
def pill(x,y,u=0):
 panel(x-93,y-38,186,76,38,'11111f');brand(x-49,y,23,u);wave(x-12,y,72,18,u*3,white,13)
def pointer(x,y):
 p=s.Path();p.addPoly([(x,y),(x+9,y+49),(x+20,y+36),(x+33,y+59),(x+43,y+53),(x+30,y+31),(x+48,y+28)],True)
 c.drawPath(p,paint(ink,1,6));c.drawPath(p,paint(white))
def button(x,y,w,l,dt):
 b=e((dt+.5)*2);q=sm(dt*4)
 rect(x,y,w,70,35,peach if dt<0 else mint)
 cen(y+47,l if dt<0 else 'On it',30,ink,1,1,x+w/2)
 if dt>0:dot(x+w*.78,y+45,0);c.drawCircle(x+w*.78,y+45,20+140*q,paint(white,1-q,3))
 if -.65<dt<.5:pointer(x+w*.78+240*(1-b),y+45+155*(1-b))
def offer(x,y,u,click,title,desc,btn='Yes, take it'):
 a=e(u/.58);pivot(x,y+70*(1-a),.8+.2*a)
 panel(-435,-130,870,260,44,'10101f',.99);brand(-372,-69,28,t);txt(-325,-57,'alongra',35,white,1);txt(238,-59,'SUGGESTION',21,gray,3)
 txt(-380,9,title,40,white,1);txt(-380,80,desc,28,gray);button(155,35,235,btn,u-click);c.restore()
def pic(i,x=0,y=0,w=1920,h=1080,zoom=1,fx=.5,fy=.5):
 im=imgs[i//4];X=im.width()//2;Y=im.height()//2
 width=min(X-10,(Y-10)*w/h)/zoom;height=width*h/w
 src=s.Rect.MakeXYWH((i%2)*X+5+(X-10-width)*fx,((i%4)//2)*Y+5+(Y-10-height)*fy,width,height)
 c.drawImageRect(im,src,s.Rect.MakeXYWH(x,y,w,h),s.SamplingOptions(s.FilterMode.kLinear))
imgs=[s.Image.open(x).makeRasterImage() for x in ['stills.png','second.png']]
def label(l,time):
 txt(94,94,time,28,white,3);line(94,115,157,115,peach,1,4);txt(94,163,l,31,white,1)
def logo(u):
 pivot(960,545,.86+.14*e(u*1.4))
 brand(-336,-18,84,u);txt(-218,48,'alongra',169,white,1);c.restore()
def taskbar(hour):
 rect(0,994,1920,86,0,'101321',.95)
 for j in range(4):rect(687+22*(j%2),1016+22*(j//2),19,19,1,'65afff')
 rect(762,1013,220,48,24,white,.11);txt(794,1046,'Search',25)
 for j,h in enumerate(['4fbfe8','eeae53','65c899','9b8cff','e88b94']):
  x=1045+j*68;rect(x-19,1019,39,39,11,h);dot(x,1038,9,ink,.7)
 txt(1750,1047,hour,27,white,3)
def head(x,y,w,title):
 txt(x+39,y+55,title,29,gray,1)
 for i in range(3):dot(x+w-120+i*33,y+44,7,gray,.6)
 line(x,y+85,x+w,y+85,white,.15)
def win(u,j):
 pivot(960,540+(j-1)*153*e(u/1.7),.98-.18*e(u/1.5))
 c.concat(s.Matrix.MakeAll(1,-.38*e(u/1.8),0,.1*e(u/1.8),1-.53*e(u/1.5),0,0,.00018*e(u/1.4),1))
 panel(-695,-360,1390,720,36,['242242','11182f','26264f'][j])
 if j==2:
  pass
  for i in range(4):rect(-46+50*(i%2),-46+50*(i//2),45,45,2,'73b6ff')
  cen(187,'Windows',59,white,0,1,0)
 elif j==1:
  for i,l in enumerate(['Mail','Calendar','Code']):
   panel(-630+430*i,-240,395,480,22);cen(-130,l,42,white,1,1,-435+i*430)
   for a in range(5):rect(-580+430*i,-50+a*47,245+45*sin(a),14,7,lil,.45)
 else:
  brand(-186,-12,62,t);txt(-98,34,'alongra',102,white,1)
 c.restore()
def dust(u,amount=1):
 for j,(x,y,z,b) in enumerate(stars[:270]):
  depth=.12+((z-u*.074)%1)
  X=960+(x-.5)*1730/depth;Y=540+(y-.5)*1060/depth
  if 0<X<1920 and 0<Y<1080:
   a=amount*clamp((1.12-depth)*4)*(.51+.45*sin(u*2+z*28))
   dot(X,Y,1.1/depth,white,a)
   if j%6==0:glow(X,Y,12/depth,peach,.5*a)
def frame(T):
 global t
 t=T;bg(t)
 if t<4.8:
  galaxy(t,960,510,.25+e(t/5)*.8)
  dust(t);fade(0,1080,0,220,ink,.86)
  cen(838,'A hundred strangers.',96,white,2,e(t*2))
  cen(915,'B E R L I N    /    O N E   N I G H T   O N L Y',25,peach,3,e(t-1))
 elif t<8:
  u=t-4.8;pic(0,zoom=1.12-.03*u);fade(0,1080,0,640,ink,.75);txt(100,935,'08:07    /    13 HOURS TO SHOWTIME',31,white,3)
 elif t<14.5:
  u=t-8;strands(t,540,.7);rect(0,0,W,H,0,ink,.36)
  if u<2.1:logo(u)
  else:
   v=u-2.1
   for j in [2,1,0]:
    if j==2 or v>(2-j)*.38:
     c.save();c.translate(0,-(1-e((v-(2-j)*.38)*1.7))*1050);win(v,j);c.restore()
   rect(0,0,W,144,0,ink,.92);cen(94,'An operating layer on top of Windows.',57,white,0,e(v*2))
 elif t<20:
  u=t-14.5;strands(t,555,.6);rect(0,0,W,H,0,ink,.56)
  for j,l in enumerate(['Dot','Muse','Grokbot']):
   a=e((u-.35*j)*2);x=430+530*j+(1-a)*70
   if u<3.35:
    cen(576,l,103,white,2,a,x)
    if j<2:cen(567,'+',58,peach,0,a,x+265)
  if u>=3.35:
   v=u-3.35
   for i in range(32):
    b=220*e(v*2.7)*cos(.049*i);p=s.Path();p.moveTo(456,540);p.cubicTo(750,540-b*1.6,1170,540-b*1.6,1464,540);p.cubicTo(1170,540+b*1.6,750,540+b*1.6,456,540);c.drawPath(p,paint(lil,.35,1))
   glow(960,540,165,'ed966b',.7);brand(960,540,103,t)
 elif t<24.5:
  u=t-20;strands(t,460,1);panel(200,147,940,685);head(200,147,940,'Sound atlas   /   Berlin')
  wave(274,496,792,175,t,peach);txt(273,759,'99 of 100 recordings',40)
  panel(1204,266,552,528);head(1204,266,552,'Calendar');txt(1255,439,'Tonight',49,peach,2);txt(1255,531,'Rooftop premiere',44,white,1);txt(1255,602,'21:00   ·   Berlin',35,gray)
  cen(934,'It sees my screen. I haven’t asked a thing.',40,white,2,e(u*1.6));taskbar('08:07');pill(1480,875,t);pointer(747+200*cos(u),514-53*u)
  if u>1.3:rect(226,251,888,555,20,peach,.76*e(u-1.3),3);line(1114,528,1204,528,peach,.8,3)
 elif t<36:
  u=t-24.5;strands(t,570,.6);rect(0,0,W,H,0,ink,.45)
  pivot(960,540,1+.012*u);panel(-608,-354,1216,708,45);head(-608,-354,1216,'WhatsApp    /    The rooftop crew')
  cen(-188,'THREE WEEKS AGO',25,gray,3,1,0)
  rect(-268,-138,814,164,29,'18554e')
  txt(-222,-72,'Send me a sound you love.',47);txt(-222,-10,'I’ll turn it into a star.',47)
  if u>4:
   cen(103,'TODAY',24,gray,3,e(u-4),0)
  if u>6.55:
   a=e((u-6.55)*1.75);y=155+250*(1-a)
   rect(-548,y,700,140,31,'303346');dot(-468,y+70,39,peach)
   p=s.Path();p.addPoly([(-477,y+52),(-477,y+88),(-448,y+70)],True);c.drawPath(p,paint(ink))
   wave(-395,y+70,394,48,t,mint,57);txt(36,y+83,'0:12',30)
  c.restore()
  if u>7.5:pill(1495,925,t)
 elif t<39.4:
  u=t-36;cen(185,'One missing sound.',82,white,2)
  for j,(l,b) in enumerate([('WhatsApp','New audio'),('Project notes','99 / 100'),('T3 Code','Sound atlas')]):
   a=e((u-j*.28)*2);x=405+555*j;y=516+(1-a)*200
   if j<2:line(x+216,y,x+340,y,peach,e(u-j*.4),3)
   panel(x-218,y-129,436,258);cen(y-33,l,34,gray,0,1,x);cen(y+49,b,50,white,1,1,x)
  brand(960,837,63,t)
 elif t<46:
  u=t-39.4;strands(t);rect(0,0,W,H,0,ink,.48);wave(434,317,1052,109,u,peach,115)
  pivot(960,662,1.35+.02*u);offer(0,0,u,4.82,'That’s your hundredth sound.','Add it to the sky and run the show?');c.restore()
 elif t<53.5:
  u=t-46
  panel(95,102,1730,865,38);head(95,102,1730,'T3 Code     /     Sound atlas                                   Preview')
  c.save();c.clipRect(s.Rect.MakeXYWH(866,190,949,759));galaxy(u,1340,555,.34+.43*e(u/6));c.restore()
  txt(169,320,'Star 100',80,white,2)
  for j,l in enumerate(['Opened existing thread','Mapped audio to light','Rendered full sequence','100 / 100 checks passed']):
   a=e((u-j*1.52)*1.8);y=450+j*105;dot(188,y-11,12,mint,a);txt(230,y,l,38,white,0,a)
  rect(168,868,583,9,4,white,.15);rect(168,868,583*clamp(u/5.6),9,4,mint)
 elif t<59:
  u=t-53.5;strands(t,500,.7);rect(0,0,W,H,0,ink,.42)
  for j,l in enumerate(['My desktop','Alongra’s desktop']):
   x=99+j*890;cen(227,l,53,white,0,1,x+414);panel(x,298,827,488)
   if j==0:
    pic(0,x+17,315,793,359,1.05);wave(x+43,727,722,37,t,lil)
   else:galaxy(u,x+411,526,.42,400);cen(734,'Verified   /   Open changes',29,mint,3,1,x+414)
  pill(960,904,t);taskbar('11:24')
 elif t<65.6:
  u=t-59;pic(2,zoom=1+.022*u,fx=.8);fade(0,1080,0,440,ink,.88);label('Venue photo','17:42')
  if u>1.3:
   y=854+145*(1-e(u-1.3));txt(110,y,'The screen just doubled in width.',72,white,2);txt(114,y+84,'PRODUCTION CREW     /     32:9 INSTEAD OF 16:9',28,peach,3)
 elif t<73.5:
  u=t-65.6;a=sm((u-5.45)/1.45)
  panel(90,65,1740,900);head(90,65,1740,'Show editor   /   48 scenes')
  w=724*(1+a);x=960-w/2;rect(x,224,w,407,4,'050512')
  c.save();c.clipRect(s.Rect.MakeXYWH(x,224,w,407));galaxy(t,960,427,.45+.25*a,350);c.restore()
  rect(x,224,w,407,1,lil,1,3)
  for i in [-1,1]:
   for j in [224,631]:rect(950+w*i/2,j-10,20,20,3)
  for i in range(12):
   xx=165+i*134;rect(xx,754,122,89,6,'303359');wave(xx+10,798,104,30,i+t/3,peach if i/12<a else lil,19)
  txt(164,913,('48 scenes adapted to 32:9' if a>.9 else 'Scene 01     /     16:9'),32,mint if a>.9 else gray)
  if u<3.12:pointer(1320+sm(u/3)*56,630)
  elif u<5.85:offer(1130,690,u-3.1,2.4,'Reframe all 48 scenes?','I’ll keep each star in view.')
 elif t<78.25:
  u=t-73.5;pic(2,zoom=1.38-.063*u,fx=.59);fade(0,0,1250,0,ink,.68);label('Kreuzberg, Berlin','19:38')
  if u>1:txt(100,747,'Meanwhile,',104,white,2,e(u-1));txt(100,859,'back on my laptop…',78,white,0,e(u-1.35))
 elif t<82.55:
  u=t-78.25;pic(7,zoom=1+.035*u);fade(0,1080,0,225,ink,.92)
  txt(116,772,'Last train',45,white);txt(110,925,'22:14',135,peach,1)
  if u>.95:
   line(646,742,646,941,white,.5);txt(740,772,'Show ends',45,white,0,e(u-1));txt(734,925,'22:45',135,white,1,e(u-1))
 elif t<89:
  u=t-82.55;panel(106,98,1708,878);head(106,98,1708,'Getting home     /     Guest update')
  c.save();c.clipRect(s.Rect.MakeXYWH(117,192,1686,757))
  for j in range(30):
   x=40+j*85;line(x,160,x-425,956,gray,.12,3);line(100,j*66,1878,j*66-690,gray,.12,3)
  for i,(l,h) in enumerate([('N8',lil),('N1',peach)]):
   y=344+i*430;start=595;d=e((u-.34*i)/2)
   line(356,569,start,569,white,1,7);line(start,569,start+229*d,569+(y-569)*d,h,1,11)
   line(start+229,y,start+229+720*d,y,h,d,11)
   for j in range(5):dot(824+j*180,y,12,h,d)
   rect(1560,y-33,107,66,21,h,d);txt(1581,y+15,l,42,ink,1,d)
  c.restore();brand(356,569,51,t);txt(210,676,'Rooftop',40)
  if u>1.7:offer(1030,566,u-1.7,3.35,'Send guests the way home?','2 night buses and a walking map','Send update')
 elif t<92.65:
  u=t-89;pic(1,zoom=1+.055*u,fx=.86);fade(0,0,1240,0,ink,.63);dust(u,.45);txt(118,510,'20:51',159,white,4);txt(128,612,'NINE MINUTES TO GO',32,peach,3)
 elif t<96:
  u=t-92.65;c.clear(color('010105'))
  if u<.27:rect(0,540-85*(1-u/.27),1920,170*(1-u/.27),0,white,1-u/.27)
  cen(557,'NO SIGNAL',36,'a1a1b7',3,e(u-.45))
 elif t<101.65:
  u=t-96;c.clear(color('070811'));glow(960,490,810,'483879',.48);sky(t,100);brand(960,332,58,t)
  l='Can we use everybody’s phones?';v=clamp((u-.7)/2.95)
  cen(568,l[:int(v*len(l))]+('|' if u<4 else ''),79,white,2)
  if u>3.9:cen(745,'Build a synced light show     /     Publish one link',36,gray,0,e((u-3.9)*3));button(834,801,252,'Go live',u-4.9)
 elif t<104.6:
  u=t-101.65;bg(t);cen(222,'Joining the sky',63,white,2)
  for i in range(100):
   x=344+137*(i%10);y=299+64*(i//10);a=e((u-i*.019)*3.2)
   rect(x-48,y,96,44,10,lil,.14+.65*a,2);dot(x,y+22,6,peach,a);glow(x,y+22,35,peach,.45*a)
  cen(1020,'%03d   /   100'%min(100,int(48*u)),37,white,3)
 elif t<107.05:
  u=t-104.6;pic(4,zoom=1.03+.16*u,fy=.43);glow(968,460,99+40*u,peach,.42)
 elif t<111.1:
  u=t-107.05;pic(5,zoom=1+.35*(1-e(u/5)));sky(t,130,1.2);dust(u,.82)
 elif t<115:
  u=t-111.1;pic(6,zoom=1+.026*u,fx=.29);sky(t,74);dust(u,.44)
 else:
  u=t-115;bg(t);strands(t,549,.92);rect(0,0,W,H,0,ink,.57);logo(u)
  cen(746,'Intelligence alongside you.',52,white,2,e((u-.6)*1.5))
  cen(994,'A   P R O D U C T   V I S I O N      /      W I N D O W S',21,gray,3,e(u-1))
 for tm in [4.8,8,14.5,20,24.5,31.1,36,39.4,46,53.5,59,65.6,73.5,78.25,82.55,89,101.65,104.6,107.05,111.1,115]:
  if abs(t-tm)<.19:rect(0,0,W,H,0,peach if tm in [8,46,107.05] else ink,(1-abs(t-tm)/.19)**2*(.68 if tm==107.05 else .34))
 if t<.6 or t>119.42:rect(0,0,W,H,0,'000000',max(1-t/.6,(t-119.42)/.55))
def render():
 if len(sys.argv)>1:
  from PIL import Image
  M=Image.new('RGB',(1600,225*7))
  for i,v in enumerate([2,6,9,13,16,19,22,27,34,38,43,52,55,62,69.9,72.8,76,81,86,90,94,100.6,104,106,109,113,117,118]):
   frame(v);im=Image.frombytes('RGB',(W,H),surf.makeImageSnapshot().tobytes(),'raw','BGRX');M.paste(im.resize((400,225)),(i%4*400,i//4*225))
  M.save('board.jpg',quality=92);return
 cmd='ffmpeg -loglevel error -y -f rawvideo -pix_fmt bgra -s 1920x1080 -r 24 -i - -i mix.wav -c:v h264_nvenc -preset p5 -rc vbr -cq 17 -b:v 8M -maxrate 18M -bufsize 30M -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart Master.mp4'
 proc=sp.Popen(cmd.split(),stdin=sp.PIPE)
 for i in range(2880):
  frame(i/24);proc.stdin.write(surf.makeImageSnapshot().tobytes())
  if i%120==0:print(i//24,flush=True)
 proc.stdin.close();sys.exit(proc.wait())
render()

