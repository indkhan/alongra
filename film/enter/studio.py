import moderngl as gl,numpy as np,subprocess as sp,sys
from math import *
from functools import lru_cache
ctx=gl.create_standalone_context()
V=lambda *a:np.array(a,dtype='f4')
def unit(a):return a/np.linalg.norm(a)
def mat(pos=(0,0,0),r=(0,0,0),scale=(1,1,1)):
 a,b,d=r;A,B,D=cos(a),cos(b),cos(d);a,b,d=sin(a),sin(b),sin(d)
 return np.array([[B*D,-B*d,b,0],[A*d+a*b*D,A*D-a*b*d,-a*B,0],[a*d-A*b*D,a*D+A*b*d,A*B,0],[0,0,0,1]],'f')*np.array([*scale,1],'f')+np.array([[0,0,0,pos[0]],[0,0,0,pos[1]],[0,0,0,pos[2]],[0,0,0,0]],'f')
def view(p,target,ratio=1.778,f=1.85,ortho=0):
 z=unit(np.array(p)-target);x=unit(np.cross([0,1,0],z));y=np.cross(z,x)
 m=np.eye(4);m[:3,:3]=[x,y,z];m[:3,3]=-m[:3,:3]@p
 proj=np.array([[f/ratio,0,0,0],[0,f,0,0],[0,0,-1.002,-.1001],[0,0,-1,0]])
 if ortho:proj=np.array([[1/ortho,0,0,0],[0,1/ortho,0,0],[0,0,-.045,-1],[0,0,0,1]])
 return proj@m
vs="""#version 330
uniform mat4 vp,M,sun;
in vec3 v,n;out vec3 N,P,S,U;
void main(){vec4 p=M*vec4(v,1);N=normalize(transpose(inverse(mat3(M)))*n);P=p.xyz;S=(sun*p).xyz*.5+.5;U=v;gl_Position=vp*p;}"""
fs="""#version 330
in vec3 N,P,S,U;uniform vec3 eye,hue;uniform float mode,t;uniform sampler2DShadow shadow;out vec4 outC;
float hash(vec2 p){return fract(sin(dot(p,vec2(65.93,71.17)))*7812.12);}
void main(){
 vec3 n=normalize(N),V=normalize(eye-P),L=normalize(vec3(-.6,1.,.55));
 float ao=1.; if(S.x>0.&&S.x<1.&&S.y>0.&&S.y<1.){
 float v=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) v+=texture(shadow,vec3(S.xy+vec2(i,j)*.00057,S.z-.0014));ao=.34+.66*v/25.;}
 float d=max(0.,dot(n,L));
 vec3 base=pow(hue,vec3(2.2));
 vec3 b=base*(vec3(.39,.45,.57)*(.76+.24*n.y)+vec3(1.16,.94,.72)*ao*d+vec3(.17,.08,.04)*max(0.,-n.y));
 b+=vec3(.22,.38,.54)*pow(1.-max(0.,dot(V,n)),3.)*max(0.,dot(n,normalize(vec3(.8,.4,-1.))));
 b+=vec3(.11)*pow(max(0.,dot(n,normalize(V+L))),32.)*ao;
 if(mode==1.)b=base*1.6;
 if(mode==2.){
 vec2 uv=U.xy*vec2(1.78,1.);uv.x+=.12*sin(t);
 float r=length(uv);b=vec3(.009,.009,.047)+vec3(.35,.085,.025)*exp(-r*1.9);
 vec2 p=floor(uv*40.);if(hash(p)>.986)b+=vec3(.9)*smoothstep(.2,.0,length(fract(uv*40.)-.5));
 float z=sqrt(max(0.,.37-r*r));float a=sin(33.*uv.y+sin(uv.x*4.+t)+t);
 if(r<.61)b=vec3(1.,.29+.065*a,.07)*(.16+max(0.,dot(normalize(vec3(uv,z)),normalize(vec3(-.7,.6,.35)))));
 vec2 q=mat2(.93,.367,-.367,.93)*uv;float k=length(q*vec2(.88,3.8));
 if((r>.61||q.y<0.)&&k<1.22&&k>.92)b=mix(b,vec3(1.,.75,.39),.72+.24*sin(k*125.+t));
 vec2 moon=uv-vec2(cos(t*.93)*1.34,.76*sin(t*.93));if(length(moon)<.088)b=vec3(.9,.95,1.);
 }
 vec3 rgb=pow(max(b,vec3(0)),vec3(.4545));rgb+=.021*(hash(gl_FragCoord.xy)-.5);
 outC=vec4(rgb,1.);}"""
prog=ctx.program(vertex_shader=vs,fragment_shader=fs)
dp=ctx.program(vertex_shader="""#version 330
in vec3 v;uniform mat4 M,sun;void main(){gl_Position=sun*M*vec4(v,1);}""",fragment_shader="""#version 330
void main(){}""")
depth=ctx.depth_texture((2048,2048));depth.repeat_x=depth.repeat_y=False
sf=ctx.framebuffer(depth_attachment=depth)
W,H=1920,1080
fb=ctx.simple_framebuffer((W,H),components=3,samples=4);out=ctx.simple_framebuffer((W,H),components=3)
ctx.enable(gl.DEPTH_TEST)
@lru_cache(None)
def mesh(kind):
 vs=[];idx=[]
 if kind in ('o','t','c'):
  ny=20 if kind!='c' else 3;nx=40
  for i in range(ny+1):
   a=pi*(i/ny-.5)
   for j in range(nx+1):
    b=2*pi*j/nx
    x,y,z=cos(b)*cos(a),sin(a),sin(b)*cos(a)
    if kind=='o':vs.append([x,y,z,x,y,z])
    if kind=='t':
     k=a*2;v=.085
     vs.append([cos(b)*(1+v*cos(k)),sin(b)*(1+v*cos(k)),v*sin(k),cos(b)*cos(k),sin(b)*cos(k),sin(k)])
    if kind=='c':
     q=int(i in (1,2));h=1 if i>1 else -1
     vs.append([q*cos(b),h,q*sin(b),q*cos(b),(1-q)*h,q*sin(b)])
    if i and j:
     k=len(vs)-1;idx.extend([k,k-1,k-nx-1,k-1,k-nx-2,k-nx-1])
 else:
  for axis in range(3):
   for sign in [-1,1]:
    seq=[-1,-.97,-.91,-.82,.82,.91,.97,1] if kind=='b' else [-1,1];w=len(seq)
    for i,a in enumerate(seq):
     for j,b in enumerate(seq):
      p=np.roll([sign,a,b],axis);u=np.clip(p,-.82,.82);n=unit(p-u)
      vs.append([*(u+n*.18 if kind=='b' else p),*(n if kind=='b' else np.roll([sign,0,0],axis))])
      if i and j:
       k=len(vs)-1;idx.extend([k,k-1,k-w,k-1,k-w-1,k-w])
 b=ctx.buffer(np.array(vs,'f').tobytes());ix=ctx.buffer(np.array(idx,'i').tobytes())
 return ctx.vertex_array(prog,[(b,'3f 3f','v','n')],ix),ctx.vertex_array(dp,[(b,'3f 12x','v')],ix)
@lru_cache(None)
def rgb(h):return tuple(bytes.fromhex(h)[i]/255 for i in range(3))
def obj(kind,col,x,y,z,a,b,d,r=(0,0,0),m=0):
 things.append((mesh(kind),(G@mat((x,y,z),r,(a,b,d))).T.astype('f').tobytes(),rgb(col),m))
def box(*a,**kw):obj('b',*a,**kw)
def ball(*a,**kw):obj('o',*a,**kw)
def ring(*a,**kw):obj('t',*a,**kw)
def cyl(*a,**kw):obj('c',*a,**kw)
def push(pos,r=(0,0,0),q=1):
 global G
 stack.append(G);G=G@mat(pos,r,(q,q,q))
def pop():
 global G
 G=stack.pop()
def limb(h,A,B,w):
 a=np.array(A);b=np.array(B);u=b-a
 push((a+b)/2,(atan2(u[2],u[1]),0,-atan2(u[0],hypot(u[1],u[2]))))
 cyl(h,0,0,0,w,np.linalg.norm(u)/2,w);pop()
 for p in (a,b):ball(h,*p,w,w,w)
navy='202036';dark='131422';cream='ffe9bc';tan='ce7852';hair='302130';orange='ff7628';purple='8681de';turq='4bbbae';yellow='ffbf3e'
def person(t,coat=orange,skin=tan,glasses=True,cinema=False):
 bob=.03*sin(t*4)
 ball(coat,0,1.94,.04,.82,.93,.58);ball(coat,0,2.51,-.22,.84,.38,.61)
 cyl(skin,0,2.69,0,.29,.45,.29)
 for j in [-1,1]:
  ball(navy,.4*j,1.25,.33,.41,.34,.84)
  limb(navy,(.4*j,1.25,.91),(.4*j,.36,1.05),.28)
  box(cream,.4*j,.24,1.18,.32,.2,.53)
  box(coat,.4*j,.16,1.2,.33,.068,.54)
  if cinema:B=(.59*j,1.55,1.05)
  else:B=(.38*j+.1*sin(t*7),1.868+.045*sin(t*17+j),1.26+.1*cos(t*6+j))
  A=(.68*j,2.26,.14);E=(.98*j,1.73+.025*cos(t*12),.52)
  limb(coat,A,E,.255);limb(coat,E,B,.208)
  ball(skin,B[0],B[1],B[2]+.16,.21,.139,.24)
  for k in range(3):ball(skin,B[0]+(k-1)*.11,B[1]-.02+.045*sin(t*16+k),B[2]+.32,.068,.072,.15)
  if not cinema:limb(cream,(.17*j,2.48,.48),(.18*j,2.12,.608),.024)
 yaw=.15*sin(t*1.7)+(.54*sin(min(1,t/3)*pi) if t<4 else 0)
 push((0,3.36+bob,.09),(-.21 if cinema else .15+.06*sin(t*2),yaw,.057*sin(t*1.8)))
 ball(skin,0,0,0,.87,.91,.77);ball(skin,0,-.235,.065,.793,.672,.727)
 ball(hair,0,.4,-.17,.98,.89,.86)
 for i in range(14):
  a=i*2*pi/14
  ball(hair,.694*cos(a),.68+.13*sin(i*7),.62*sin(a),.367,.415,.322)
 for j in [-1,1]:
  ball(skin,.848*j,-.08,0,.19,.25,.195)
  ball(hair,.815*j,.346,.12,.105,.39,.243)
  if glasses:
   ball(navy,.979*j,-.052,-.014,.18,.36,.33);ball(orange,1.1*j,-.052,-.014,.095,.258,.234)
   ring(navy,j*.37,-.044,.77,.319,.313,.39,(0,j*.22,0))
  blink=.04+.96*min(1,abs((t+.51)%3.6-1.8)*10)
  ball(dark,j*.345,-.035,.758,.069,.132*blink,.054)
  ball('ffffff',j*.344-.014,.019,.811,.019,.02*blink,.015,m=1)
  ball(hair,.35*j,.225,.735,.155,.041,.045,(0,0,-.12*j))
  ball('e9785c',.548*j,-.225,.603,.117,.055,.048)
 if glasses:box(navy,0,-.012,.854,.078,.024,.027)
 ball(skin,0,-.201,.787,.114,.104,.121)
 for i in range(9):
  x=(i-4)*.042;ball('532237',x,-.44+x*x*(2.5 if cinema else 1.5),.767-.5*x*x,.031,.023,.024)
 pop()
def chair(wheel=False):
 box(navy,0,1.16,-.05,1,.165,.86);box(navy,0,1.79,-.67,.9,.82,.23)
 if not wheel:cyl(dark,0,.57,0,.13,.55,.13);cyl(navy,0,.1,0,.68,.093,.68)
 else:
  for j in [-1,1]:
   ring(dark,j*1.02,.85,0,.789,.789,1,(0,pi/2,0));ring('c5d6e4',j*1.092,.85,0,.671,.671,.39,(0,pi/2,0))
   for i in range(6):
    a=i*pi/6;limb('718190',(j*1.02,.85+.77*cos(a),.77*sin(a)),(j*1.02,.85-.77*cos(a),-.77*sin(a)),.017)
   limb(navy,(j*.85,1.23,.42),(j*.85,.23,1.16),.056);ball(dark,j*.85,.21,1.16,.096,.2,.2)
   limb('494c5d',(j*.86,1.68,-.6),(j*.86,1.68,.78),.088)
def laptop(t,bot):
 box('80869d',0,1.772,1.56,1.27,.065,.765)
 for j in range(4):
  for i in range(12):box(navy,(i-5.5)*.177,1.846,1.45+j*.171,.077,.015,.068)
 push((0,1.84,2.23),(.18,0,0))
 box('44465d',0,.76,0,1.28,.78,.062)
 obj('s',dark,0,.756,-.068,1.20,.69,.01,m=2 if not bot else 0)
 if bot:
  for i in range(6):
   q=.45+.21*cos(i*4+t*2);box([turq,cream,purple][i%3],.95-q,1.24-i*.18,-.099,q,.032,.012,m=1)
 ball(cream,0,.748,.073,.113,.113,.014,m=1);pop()
def desk(t,bot=0):
 wood='d79666'
 box(wood,0,1.63,1.77,2.7,.105,1.04)
 for j in [-1,1]:
  for z in [1.01,2.55]:box('613e48',j*2.39,.8,z,.093,.82,.093)
 laptop(t,bot)
 cyl('ffffde',1.81,2,1.78,.22,.29,.22);cyl('583b39',1.81,2.292,1.78,.196,.007,.196);ring(cream,2.041,2,1.78,.145,.16,.34)
 for k in range(3):box([purple,orange,cream][k],-1.998,1.815+.145*k,1.865,.47,.074,.346,(0,k*.15,0))
 if bot:
  box('383958',0,1.55,0,.54,.5,.5);h=[turq,orange,purple][bot-1]
  push((0,3.54+.12*sin(4*t),0),(.1,.26*sin(2*t),.1*cos(4*t)))
  box(h,0,0,0,.85,.66,.58);box(dark,0,0,.56,.736,.48,.12)
  for j in [-1,1]:ball(cream,.31*j,0,.69,.085,.17,.039,m=1)
  cyl(navy,0,.77,0,.046,.2,.046);ball(h,0,.98,0,.129,.129,.129,m=1);pop()
  for j in [-1,1]:ball(h,j*.665,2.01+.095*sin(t*16+j),1.72,.217,.151,.22)
 else:chair();person(t)
def plant(x,y,z):
 cyl('d26c40',x,y+.39,z,.458,.39,.458);cyl('5a3f3c',x,y+.78,z,.435,.03,.435)
 for i in range(11):
  a=i*2.41;ball(['33977b','69c17b','2b726b'][i%3],x+.23*cos(a),y+1.14+.047*i,z+.23*sin(a),.16,.73,.226,(sin(a)*.72,0,-cos(a)*.83))
def world(t):
 global G,things,stack
 G=mat();things=[];stack=[]
 if t<34:
  desk(t)
  box('e3afa0',0,-.21,0,14,.2,13)
  box('498d8a',6,4.2,0,.1,5,14);box('408384',0,3.8,-3.1,14,4,.16)
  box('f4b888',-4.9,3.8,0,.15,4,11)
  for k in range(3):
   for j in range(2):
    box('ffedbc',-4.72,2.6+2.35*j,-1+k*1.94,.04,1.11,.88,m=1)
  box('bd6944',.16,4.46,-2.68,3.87,.09,.38)
  for j in range(12):box([navy,cream,purple,orange,turq][j%5],-3.19+.23*j,4.99,-2.59,.104,.39+.03*(j%5),.24)
  for i in range(2):
   box(cream,2.07+i*1.97,2.61,-2.91,.854,1.162,.07);box([navy,'ff9947'][i],2.07+i*1.97,2.61,-2.82,.764,1.05,.021)
   ball([orange,cream][i],2.07+i*1.97,2.83,-2.78,.49,.49,.015)
  plant(-3.48,0,1.87);plant(3.43,0,-.78);plant(-3.92,4.56,-2.59)
  if t<8.6:
   v=t/8.6;eye=(5.4-3.3*v,3.72+1.15*v,5.75+1.44*v);target=V(.07,2.66,.58);f=2.17+.54*sin(pi*v)
  else:
   v=(t-29)/5;eye=(3.24-1.35*v,4.45-.29*v,-1.95+.73*v);target=V(.23,2.65,1.73);f=2.24+.61*v
 elif t<100:
  for j in range(3):
   u=min(1,max(0,(t-49.7-j*.25)/1.23));u=1-(1-u)**3
   push(((j-1)*6.26,-8*(1-u),0))
   box(['255c69','7e403d','474071'][j],0,2.3,-1.92,3.08,2.48,.13)
   box(['508688','c57b61','8676b2'][j],0,-.16,.61,3.08,.16,2.61)
   for i in [-1,1]:box('242435',3.043*i,1.35,.61,.07,1.55,2.61)
   desk(t+j*.735,j+1);plant(-2.16,0,-.9)
   for k in range(3):box(cream,1.81,3.8-k*.253,-1.75,.65-k*.11,.05,.025,m=1)
   pop()
  if t<54.65:eye=(3*cos(t*1.1),8.1-2*(t-50)/5,17.4);target=V(0,2.09,0);f=1.91+.122*(t-50)
  else:
   v=(t-54.65)/10.2;x=-6.26+6.26*sum((1-cos(pi*max(0,min(1,(v-a)/.124))))*.5 for a in [.21,.48])
   eye=(x+2.84*cos(v*5),4.6+.5*sin(v*5),7.15);target=V(x,2.53,.39);f=2.35
 else:
  box('231c3a',0,-.23,0,17,.22,16);box('642d48',0,4,-6,23,12,.25)
  for j in range(-33,34):cyl('813650',j*.53,3.9,-5.45,.335,9.5,.32)
  for z in [-3.35,-1.41]:
   for i in range(-4,5):
    box('952b41',i*2.32,1.55,z,1.08,1.55,.35);ball([purple,orange,turq][i%3],2.32*i,1.6,z+.42,.79,1.04,.54);ball(tan,2.32*i,2.88,z+.52,.74,.81,.76);ball(hair,2.32*i,3.29,z+.45,.81,.61,.8)
    for q in [-1,1]:ball(dark,2.32*i+.289*q,2.88,z+1.225,.06,.113,.052)
    ball(tan,2.32*i,2.735,z+1.274,.108,.107,.095)
    box('6f2436',2.32*i,1.02,z+.63,.98,.98,.44)
  for j in [-1,1]:
   push((j*1.36,0,0),(0,-j*.12,0));chair(j==1);person(t+j*.31,orange if j<0 else turq,tan if j<0 else 'be765c',j<0,True);pop()
  obj('s',dark,0,3.88,7.36,6.1,3.43,.04,m=2)
  if t<112.3:
   u=(t-108)/4.3;eye=(5.95-4.14*u,2.68+.72*u,5.18+.63*u);target=V(.57,2.16,0);f=1.97
  else:
   u=(t-112.3)/3.45;eye=(.08,4.88+.67*u,-1.01);target=V(0,2.73,6);f=1.13+.48*u
 return eye,target,f
def render(t):
 p,a,f=world(t);sun=view(V(-11,18,10),V(0,0,0),ortho=11.5 if t>45 else 6)
 for pr in [dp,prog]:pr['sun'].write(sun.T.astype('f').tobytes())
 sf.use();sf.clear(depth=1)
 for meshpair,m,col,mode in things:
  dp['M'].write(m);meshpair[1].render()
 fb.use();fb.clear(.055,.058,.103,1);depth.use(0)
 prog['vp'].write(view(p,a,f=f).T.astype('f').tobytes());prog['eye'].value=p;prog['t'].value=t
 for meshpair,m,col,mode in things:
  prog['M'].write(m);prog['hue'].value=col;prog['mode'].value=mode;meshpair[0].render()
 ctx.copy_framebuffer(out,fb)
 return out.read(components=3,alignment=1)
if __name__=='__main__':
 from PIL import Image
 if len(sys.argv)==1:
  im=Image.new('RGB',(1408,396*3))
  for i,t in enumerate([2.5,31,53,56,110,114]):
   I=Image.frombytes('RGB',(W,H),render(t)).transpose(Image.Transpose.FLIP_TOP_BOTTOM);im.paste(I.resize((704,396)),(i%2*704,i//2*396))
  im.save('shots.jpg',quality=95)
 else:
  for a,b in [(0,8.6),(29,34),(49.7,64.85),(108,115.75)]:
   proc=sp.Popen(('ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 24 -i - -vf vflip -c:v h264_nvenc -preset p4 -qp 12 -pix_fmt yuv420p shot%d.mp4'%a).split(),stdin=sp.PIPE)
   for i in range(ceil(a*24),ceil(b*24)):proc.stdin.write(render(i/24))
   proc.stdin.close();assert proc.wait()==0;print(a,flush=True)

