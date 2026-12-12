from base import *
from math import ceil
O='fb923c';P='fdba74';B='60a5fa';L='c4b5fd';G='4ade80';M='a1a1aa';WHT='f4f4f5';D='18181b';K='1c1c1f';A='26262a';S='34343b';E='e4e4e7'
def T(x,y,l,z=34,h=WHT,b=0,a=1):txt(x,y,l,z,h,b,a)
def C(x,y,l,z=34,h=WHT,b=0,a=1):txt(x,y,l,z,h,b,a,True)
def card(x,y,w,h,r=22,col=A,linecol=S):
 rect(x,y,w,h,r,col);rect(x,y,w,h,r,linecol,.9,1.8)
def floating(x,y,w,h,r=26):
 for i in [3,2,1]:rect(x-6*i,y+11*i,w+12*i,h,r+i*3,'000000',.075)
 card(x,y,w,h,r,K)
def btn(x,y,l,col=O,z=27,width=0,r=27):
 w=width or font(z,1).measureText(l)+46
 rect(x,y,w,z+28,r,col);C(x+w/2,y+z+3,l,z,K if col in [O,P,G,B,L] else WHT,1)
 return w
def mouse(x,y,start,click,ox=240,oy=120):
 p=sm((t-start)/(click-start));q=clamp((t-click)/.42)
 if t<click+.61 and t>=start:
  if q>0:c.drawCircle(x,y,11+75*q,paint(O,1-q,5))
  pivot(x+(1-p)*ox,y+(1-p)*oy,1-.28*sin(pi*q));pointer(0,0);c.restore()
def prog(x,y,w,a,col=O):
 rect(x,y,w,8,4,S);rect(x,y,w*clamp(a),8,4,col)
def windows():
 c.clear(color('acc4e7'))
 for j in range(24):
  u=.41*t+j*.064;p=s.Path();p.moveTo(-20,290+j*26);p.cubicTo(1030,1380+130*sin(u),790,-350+520*sin(u),1930,126+37*j)
  c.drawPath(p,paint('4d70ce',.38,70))
 rect(0,999,1920,81,0,'f0f3f9',.97)
 for i in range(4):rect(707+i%2*22,1018+i//2*22,19,19,1,'2478cc')
 rect(773,1016,198,45,22,'ffffff');T(798,1047,'Search',24,'525269')
 for i,h in enumerate(['4c95ea','fbbc40','258354','7559b4','e34c45']):
  rect(1009+i*65,1020,39,39,9,h);dot(1028+i*65,1039,10,'ffffff',.72)
 T(1747,1051,'16:38',26,D,3)
def pill(x,y,l='alongra',w=191):
 floating(x-w/2,y-35,w,70,35)
 glow(x-w/2+34,y,25,O,.32);dot(x-w/2+34,y,8+1.6*sin(t*5),O);T(x-w/2+58,y+10,l,27,WHT,1)
def gmail():
 card(111,68,1688,804,25,'ffffff','d8dce2')
 rect(117,73,1676,81,21,'f4f6fb')
 T(171,126,'Gmail',35,'34344a',1);T(1482,125,'Inbox    /    1 of 16',25,'53586b')
 T(219,274,'Tonight’s screening',68,D,1);T(218,365,'University film office',36,D,1);T(650,365,'16:37     to me',27,'686872')
 for i,l in enumerate(['Hi Maya,','We’ve had a water leak in the auditorium.','We have to cancel your room for tonight.','I’m so sorry.']):T(218,465+70*i,l,42,'343443')
 rect(218,754,165,63,32,'d6d6d9',1,2);T(261,795,'Reply',30,D)
def desktop():
 windows();gmail()
 if t<18:
  p=e((t-8.6)*1.3);mouse(355,795,9.3,12,770,-358)
  a=sm((t-12.5)/1.44)*(1-sm((t-16.6)/1.3))
  x=1726-226*a;y=931-76*a
  pivot(x,y,1+.94*a);pill(0,0);c.restore()
  if a>0:glow(x-61-57*a,y,100,O,.34*a)
 elif t<24:
  v=e((t-18)*2);pill(1724,929)
  pivot(1282,665+(1-v)*365,.92+.08*v)
  floating(-528,-210,995,407,38);dot(-469,-149,11,O);T(-434,-136,'alongra',37,WHT,1);T(232,-139,'JUST NOW',23,M,3)
  T(-465,-43,'You have 100 guests tonight.',50,WHT,1)
  T(-465,29,'Find a replacement near campus?',43)
  btn(-464,88,'Review brief');btn(-190,88,'Not now',S)
  T(195,126,'Alt+Space',29,P,3);c.restore()
 else:
  u=t-24;fly=sm(u/.65)*(1-sm((u-4.25)/.66));a=sm((u-.48)/.54)*(1-sm((u-3.78)/.54))
  x=1720-760*fly;y=929-182*fly
  if fly>0:rect(106,62,1698,817,27,O,fly,5)
  if a<.03:pill(x,y,'Running' if u>3.5 else 'alongra')
  else:
   pivot(x,y,1)
   w=202+1200*a;h=66+291*a;floating(-w/2,-h/2,w,h,34)
   c.clipRect(s.Rect.MakeXYWH(-w/2,-h/2,w,h))
   T(-635,-109,'Gmail   →   Venue shortlist    ·    won’t book',33,P,1,a)
   T(-635,-23,'Find a cinema for 100 people near campus tonight.',45,WHT,1,a)
   btn(-635,16,'Email ↗','593722',25);btn(-454,16,'Guest list ↗',S,25);btn(-236,16,'Calendar ↗',S,25);btn(-14,16,'+ Add',S,25)
   T(-632,134,'Alternatives     /     Draft a reply      ·      Move the date',28,M)
   btn(368,72,'Hand off   Enter',O if u<3.73 else G,29)
   c.restore()
  if u<1.6 or 3.25<u<4.4:
   btn(794,217,'Alt + Space' if u<1.6 else 'Enter',K,36,330)
def film(x,y,w,h,Tm):
 c.save();c.clipRect(s.Rect.MakeXYWH(x,y,w,h));c.translate(x+w/2,y+h/2);c.scale(w/1000,h/560)
 rect(-501,-281,1002,562,0,'17132c');glow(0,0,510,'a14b41',.76)
 for i,(X,Y,Z,Q) in enumerate(stars[:178]):dot((X*1000+Tm*6)%1000-500,Y*560-280,1+Z,white,Q)
 c.rotate(-21);p=paint('ffc885',.78,10)
 for i in range(5):c.drawOval(s.Rect.MakeLTRB(-355-i*8,-77-i*4,355+i*8,77+i*4),p)
 dot(0,0,168,'ed6a25');glow(-62,-60,209,'ffbe59',1)
 for i in range(5):c.drawArc(s.Rect.MakeLTRB(-355-i*8,-77-i*4,355+i*8,77+i*4),0,180,False,p)
 dot(399*cos(Tm*.86),194*sin(Tm*.86),23,white);c.restore()
def editor():
 windows();card(86,50,1750,840,22,D)
 T(138,116,'Orbit    /    Final cut',36,WHT,1);T(1498,112,'00:03:42:18',30,P,3)
 film(154,157,1075,523,t)
 for i,l in enumerate(['Picture','Sound','Titles','Subtitles']):
  T(1299,225+i*112,l,31);prog(1299,259+i*112,412,.54+.2*sin(t*.4+i),[O,G,B,L][i])
 for j in range(45):rect(152+36*j,739,31,66,4,[B,L,O][j//15],.32+stars[j,1]*.6)
 line(590+75*(t-34),707,590+75*(t-34),846,white,1,3)
 pill(1704,937,'1 needs you',248)
 if t<34.95:mouse(1615,932,34,34.87,-535,-261)
 else:
  u=t-34.95;a=e(u*2);x=1025;y=872-710*a
  floating(x,y,826,718,30)
  c.save();c.translate(x,y)
  T(41,63,'NEEDS YOU',27,P,1);card(26,94,774,202);T(59,154,'Festival poster',39,WHT,1);T(60,202,'Choose the artwork for the lobby.',30,M)
  btn(58,222,'Review');btn(234,222,'Later',S);T(615,260,'Details →',30)
  b=sm((u-2.2)/.36)*(1-sm((u-3.75)/.3))
  rect(51,347,64,35,18,'5187c8' if b>.5 else S);dot(69+29*b,364,13,WHT)
  T(139,375,'Show running & scheduled',28);T(552,375,'3 running',27,M)
  if b>0:
   for j,l in enumerate(['Find a cinema','Check subtitles','Package film']):T(62,427+41*j,l,26,B,0,b)
  line(40,544,780,544,S);T(54,594,'Done today   ·   2',28,M);T(546,594,'Open board →',31,WHT,1)
  card(38,624,748,69,18,A);T(66,668,'Ask alongra…',28,M);T(593,669,'Alt+Space',26,M,3)
  c.restore()
  mouse(1104,y+365,36.1,37.18,377,159);mouse(1674,y+585,38.35,39.86,-569,-211)
def bar(a):
 rect(0,0,W,H,0,D);dot(62,61,11,O);T(94,74,'alongra',42,WHT,1)
 rect(309,25,353,72,16,A);rect(316+194*a,31,184-40*a,60,11,'444449')
 C(407,72,'Columns',31);C(579,72,'Wall',31)
 card(705,26,720,70,14,A);T(735,72,'Ask alongra…',29,M);T(1225,72,'Alt+Space',25,M,3)
 btn(1623,31,'Close board',S,27,229,13);line(0,123,W,123,S)
def item(x,y,w,l,b,h,k=0):
 card(x,y,w,161,19,A,S);T(x+29,y+55,l,32,WHT,1);T(x+29,y+105,b,26,M)
 if k:prog(x+30,y+131,w-60,.31+.29*(.5+.5*sin(t*.57+k)),h)
def board():
 u=t-40;w=sm((t-46.36)/.88);bar(w)
 if w<.99:
  for j,(l,h) in enumerate(zip(['Needs you','Running','Scheduled','Done'],[O,B,L,G])):
   x=34+j*466;y=157+1040*(1-e((u-.085*j)*1.45))+w*1070
   rect(x,y,451,873,21,'1e1e22');dot(x+37,y+57,10,h);T(x+65,y+69,l,34,WHT,1)
   for k,(b,d) in enumerate([[('Festival poster','Choose the artwork')],[('Find a cinema','Browser  ·  100 seats'),('Check subtitles','PowerShell  ·  3 tracks'),('Package film','Windows  ·  4 files')],[('Door reminder','Today at 18:30')],[('Guest list','100 confirmed'),('Final mix','Audio exported')]][j]):
    item(x+17,y+112+k*184,416,b,d,h,k+1 if j==1 else 0)
  mouse(580,63,44.38,46.36,730,556)
 if w>.01:
  for j,l in enumerate(['Find a cinema','Check subtitles','Package film','Festival poster']):
   X=44+(j%2)*935;Y=154+(j//2)*449
   a=sm((t-46.36-.04*j)/.83)
   pivot(725+(X+448-725)*a,349+j*128+(Y+212-349-j*128)*a,.44+.56*a)
   card(-447,-212,894,424,21);dot(-409,-166,9,B if j<3 else O);T(-382,-153,l,33,WHT,1);T(167,-154,['Browser','Terminal','Windows','Needs you'][j],27,B if j<3 else O)
   if a>.35:
    c.save();c.clipRect(s.Rect.MakeXYWH(-424,-124,848,314));c.translate(-424,-124)
    if j==0:c.scale(.687,.53);browser(t,False)
    if j==1:
     rect(0,0,848,314,0,'0b0b0e')
     for k in range(6):T(35,51+k*45,['PS > check-captions orbit.mkv','Reading English.srt','Aligning dialogue…','  cues  01—96   OK','Checking German.srt','  cue %03d / 128'%int(t*11%128)][k],28,G if k%2 else WHT,3)
    if j==2:
     rect(0,0,848,314,0,'7da6df');card(55,18,744,264,12,'ffffff');T(90,64,'File Explorer   /   Orbit',28,D,1)
     for k,l in enumerate(['Orbit.mp4','German.srt','English.srt','Poster.pdf']):
      rect(94,89+42*k,23,27,4,B);T(136,111+42*k,l,24,D)
     prog(468,184,259,clamp((t-46)/5),G)
    if j==3:film(0,0,848,314,t);C(425,187,'O R B I T',71,white,1)
    c.restore()
   c.restore()
def browser(t,full):
 rect(0,0,1240,624,0,'fffaf0');rect(0,0,1240,74,0,'e7e8ee')
 T(30,46,'←   →',28,D);rect(145,13,1051,46,22,'ffffff');T(183,46,'rooms.example   /   Berlin   /   Tonight',26,D)
 T(47,152,'Cinema finder',51,'1e3246',1)
 g=t>77.14
 rect(50,207,36,36,7,'1d655b' if g else 'ffffff');rect(50,207,36,36,7,'1d655b',1,3)
 if g:line(58,225,67,234,WHT,1,4);line(67,234,80,216,WHT,1,4)
 T(107,238,'Step-free access',35,D,1)
 for i,l in enumerate(['100+ seats','Tonight','Near campus']):
  rect(451+244*i,192,218,67,34,'e8e5db');C(560+244*i,236,l,28,D)
 v=sm((t-79.86)/1.16)
 c.save();c.clipRect(s.Rect.MakeXYWH(0,276,1240,348))
 for j in range(2):
  y=291+318*(j-v)
  p='1b7167' if j else 'b44437'
  rect(46,y,1139,292,22,'f0ebdd')
  rect(69,y+20,348,251,12,'183345' if j else '532833')
  rect(106,y+44,277,100,6,'ffe4a3')
  for k in range(3):
   for i in range(7):
    rect(97+43*i,y+161+k*34,32,28,8,'498780' if j else 'cc6953')
  T(468,y+77,'Licht Hall' if j else 'Studio East',49,D,1)
  T(470,y+140,'120 seats    ·    €180' if j else '105 seats    ·    €150',35,D)
  T(470,y+227,'Lift to all floors' if j else 'Stairs only',38,p,1)
 c.restore()
 if not full and t<64:pointer(555+170*sin(t*3),214+37*cos(t*4))
 elif 67.1<t<74.8:
  pointer(788-225*sm((t-68)/2),342+185*sm((t-68)/2))
  if t>69.7:line(468,532,468+193*e(t-69.7),532,'c53427',1,5)
 elif t<79:mouse(69,225,75.15,77.14,571,220)
 elif 80<t<85.5:pointer(590+235*sin(t),360+140*sin(t*.85))
def detail():
 c.clear(color(D));own=74.85<t<79.72;found=t>81.12
 T(65,84,'← Wall',35,M);T(303,84,'Find a cinema',46,WHT,1)
 btn(1324,35,'Open in window ↗',S,26);btn(1662,35,'Hand back' if own else 'Take over',O,28,207)
 line(0,138,W,138,S);dot(78,206,10,O if own else G)
 T(112,219,'You’re in control    ·    Agent paused' if own else 'Live    ·    Alongra browser',34,P if own else WHT,1)
 card(53,255,1245,628,13,A,O if own else S);c.save();c.translate(55,257);browser(t,True);c.restore()
 T(1350,222,'Steps',41,WHT,1)
 for i,l in enumerate(['Read cancellation','Checked guest list','Found 3 cinemas','Applied access filter','Verified lift']):
  y=309+i*69;active=i<3 or i==3 and t>77.15 or i==4 and t>81.9
  dot(1365,y-11,9,G if active else S);T(1392,y,l,32,WHT if active else M)
 T(1351,712,'Sources',36,WHT,1);btn(1349,747,'Guest list ↗',S);btn(1350,818,'Cinema finder ↗',S)
 card(55,928,1803,100,20,A)
 l='Remember step-free access for every screening.'
 if t<85.7:T(99,991,'Ask about this task…',35,M)
 else:T(99,991,l[:int(len(l)*clamp((t-85.74)/2.07))],36)
 btn(1657,950,'Enter',O,28,160)
 if t>88.31:
  floating(259,520,1341,310,36);dot(318,583,11,O);T(353,595,'alongra   /   Saved preference',33,P,1)
  T(308,692,'Step-free access for every screening.',54,WHT,1);T(312,769,'Source   ·   Your instruction just now',31,M);T(1416,770,'Undo',31,P)
 mouse(1743,76,73.38,74.85,-769,645);mouse(1743,76,78.19,79.72,-1275,461)
def gate():
 c.clear(color(D));invite=t>=103;paid=t>=100.23 and not invite;sent=t>=105.94
 T(85,104,'← Board',34,M);dot(343,94,10,G if paid or sent else O);T(372,105,'Receipt' if sent or paid else 'Needs you',36,G if sent or paid else P,1)
 title='Invitations sent' if sent else 'Send the new address?' if invite else 'Licht Hall confirmed' if paid else 'Book Licht Hall?'
 T(94,255,title,78,WHT,1)
 T(97,325,'Gmail    /    100 guests    /    Bcc' if invite else 'Tonight    /    19:00 – 21:00    /    120 seats',36,M)
 card(95,393,1071,485,26)
 if invite:
  T(154,485,'Orbit   ·   New screening venue',47,WHT,1)
  for j,l in enumerate(['See you at Licht Hall at 19:00.','Lindenweg 12, Berlin','The lift is by the main entrance.']):T(154,583+j*68,l,38,E)
  T(156,824,'Open in Gmail ↗',31,P,1)
 else:
  for j,(l,b) in enumerate([('Venue email ↗','€180 total'),('Notion budget ↗','€200 available'),('Accessibility ↗','Lift confirmed')]):
   y=499+j*137;dot(152,y-14,10,G);T(189,y,l,39);T(720,y,b,38,P if j==0 else WHT,1)
   if j<2:line(146,y+54,1090,y+54,S)
  if t<96.5:
   k=min(2,max(0,int((t-90.35)/2.05)));rect(121,413+137*k,1015,124,17,P,.88,2)
 card(1214,393,607,485,26,K)
 T(1270,489,'Verified' if paid or sent else 'Before you approve',37,WHT,1)
 rows=['100 emails sent','Gmail · Sent ↗','Delivery log ↗'] if sent else ['Booking #LH-312','€180 paid','Open receipt ↗'] if paid else ['100 private recipients','Address updated','Sends immediately'] if invite else ['Card ending 0421','One-time charge','Non-refundable']
 for j,l in enumerate(rows):T(1270,577+j*64,l,35,G if (sent or paid) and j==0 else E)
 if not paid and not sent:
  a=105.94 if invite else 98.97
  rect(1214,922,607,99,49,O);rect(1214,922,607*clamp((t-a+1.12)/1.12),99,49,'ffca87')
  C(1517,986,'Hold to send' if invite else 'Hold to pay €180',40,D,1)
  mouse(1680,976,a-2.17,a-1.11,-200,-310)
  if a-.5<t<a:pointer(1680,976)
  if t>a:rect(1209,917,619,109,50,A);C(1518,986,'Checking confirmation…',34,P,1)
 else:
  btn(1215,920,'Open in Gmail ↗' if sent else 'Open booking ↗',G,36,606)
streams={}
def shot(start):
 i=int(start);name=f'shot{i}.mp4'
 if len(sys.argv)>1:
  data=sp.check_output(['ffmpeg','-loglevel','error','-ss',str(max(0,t-start)),'-i',name,'-frames:v','1','-pix_fmt','bgra','-f','rawvideo','-'])
 else:
  if i not in streams:streams[i]=sp.Popen(['ffmpeg','-loglevel','error','-i',name,'-pix_fmt','bgra','-f','rawvideo','-'],stdout=sp.PIPE)
  data=streams[i].stdout.read(1920*1080*4)
 if len(data)!=1920*1080*4:raise RuntimeError('Frame missing '+str(t))
 c.drawImage(s.Image.frombytes(data,(1920,1080),s.kBGRA_8888_ColorType),0,0)
def frame(Tm):
 global t
 t=Tm;c.clear(color(D))
 if t<8.6:
  shot(0);fade(0,1080,0,600,'100e21',.85)
  T(90,864,'THE OTHER SIDE',31,P,3,e(t*1.6));T(82,994,'of Enter',122,WHT,2,e(t*1.4))
  if t>3.67:
   y=119+110*(1-e((t-3.67)*2));floating(1261,y,568,169);dot(1315,y+54,9,O);T(1347,y+65,'Tonight   /   19:00',32,P,1);T(1312,y+129,'Orbit   ·   100 guests',41,WHT,1)
 elif t<29:desktop()
 elif t<34:
  shot(29);pill(1680,945,'3 running',220)
 elif t<40:editor()
 elif t<49.7:board()
 elif t<64.85:
  shot(49.7)
  if t<54.65:
   C(960,160,'The other side of Enter',73,WHT,2,e((t-50)*1.24))
   for j,l in enumerate(['Browser','Terminal','Windows session']):C(371+j*588,948,l,39,[G,O,L][j],1,e(t-50.58-.21*j))
  else:
   fade(0,1080,0,720,'080811',.86)
   j=0 if t<57.37 else 1 if t<60.01 else 2
   T(109,880,['01    /    BROWSER','02    /    POWERSHELL','03    /    WINDOWS SESSION'][j],31,P,3)
   T(105,975,['Searching in its own Chrome profile','Checking subtitle timing','Packaging the screening files'][j],59,WHT,1)
   wave=(t%1);dot(1750,942,13+4*sin(6.28*wave),G)
 elif t<66.4:
  z=sm((t-65.69)/.71)
  c.save();c.translate(-28*z,-165*z);c.scale(1+.43*z,1+.73*z);board()
  mouse(428,388,64.86,65.68,811,292);c.restore()
 elif t<90.35:detail()
 elif t<108:gate()
 elif t<115.75:shot(108)
 else:
  c.clear(color(D));u=t-115.75
  glow(699,518,177,O,.21);dot(699,518,28+11*e(u*1.6),O);T(788,569,'alongra',147,WHT,1,e(u*2))
  C(959,711,'Intelligence alongside you.',52,E,2,e((u-.35)*1.6))
  C(960,976,'A PRODUCT CONCEPT    /    WINDOWS',23,M,3,e(u-1))
 for tm in [8.6,29,34,40,49.7,54.65,64.85,90.35,103,108,112.3,115.75]:
  if abs(t-tm)<.16:rect(0,0,W,H,0,D,(1-abs(t-tm)/.16)**2*.55)
 if t<.4 or t>119.42:rect(0,0,W,H,0,'000000',max(1-t/.4,(t-119.42)/.55))

def render():
 if len(sys.argv)>1:
  from PIL import Image
  M=Image.new('RGB',(1600,225*7))
  for i,v in enumerate([5,10,15,20,26,32,36,38,43,48,53,56,59,63,67,73,78,83,87,89,95,101,104,107,110,114,117,47.5]):
   frame(v);im=Image.frombytes('RGB',(W,H),surf.makeImageSnapshot().tobytes(),'raw','BGRX');M.paste(im.resize((400,225)),(i%4*400,i//4*225))
  M.save('board.jpg',quality=92);return
 cmd='ffmpeg -loglevel error -y -f rawvideo -pix_fmt bgra -s 1920x1080 -r 24 -i - -i mix.wav -c:v h264_nvenc -preset p5 -rc vbr -cq 17 -b:v 8M -maxrate 18M -bufsize 30M -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart Master.mp4'
 proc=sp.Popen(cmd.split(),stdin=sp.PIPE)
 for i in range(2880):
  frame(i/24);proc.stdin.write(surf.makeImageSnapshot().tobytes())
  if i%120==0:print(i//24,flush=True)
 proc.stdin.close();sys.exit(proc.wait())
render()


