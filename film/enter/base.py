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
 if l.endswith('?'):
  l=l[:-1];X=x+f.measureText(l)+z*.08;Y=y-z*.09;d=z*.51
  line(X,Y,X+d,Y-d,col,a,2.3);line(X+d,Y-d,X+d*.22,Y-d,col,a,2.3);line(X+d,Y-d,X+d,Y-d*.22,col,a,2.3)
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

def pointer(x,y):
 p=s.Path();p.addPoly([(x,y),(x+9,y+49),(x+20,y+36),(x+33,y+59),(x+43,y+53),(x+30,y+31),(x+48,y+28)],True)
 c.drawPath(p,paint(ink,1,6));c.drawPath(p,paint(white))

