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
imgs=[s.Image.open(x).makeRasterImage() for x in ['day.png','work.png']]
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

