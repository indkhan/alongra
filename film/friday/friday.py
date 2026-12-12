from base import *
forest='11372f';sage='dcead9';paper='fffdf6';muted='526861';gold='ffda68';orange='e26c3f';pink='ffb896';blue='bcdcf6'
def text(x,y,l,z=40,k=0,h=forest,a=1,center=False):
 txt(x,y,l,z,h,k,a,center)
def mid(y,l,z=40,k=0,h=forest,a=1,x=960):
 text(x,y,l,z,k,h,a,True)
def canvas(t,dark=False):
 c.clear(color(forest if dark else 'e6eee0'))
 glow(240+200*sin(t*.4),120,1270,'4a917d' if dark else 'fff8db',.79)
 glow(1620,940,1020,'285f55' if dark else 'c0d8c6',.82)
 for j in range(21):
  v=t*.33+.032*j
  p=s.Path();p.moveTo(-20,760+240*sin(v));p.cubicTo(525,1300*cos(v),1350,1720*sin(v),2000,350+380*sin(v))
  c.drawPath(p,paint('b9debb' if dark else '7a9371',.13,1.55))
def card(x,y,w,h,r=35,col=paper):
 for i in [3,2,1]:rect(x-i*4,y+i*7,w+i*8,h,r+i*3,'072e23',.042)
 rect(x,y,w,h,r,col);rect(x,y,w,h,r,forest,.11,1.6)
def symbol(x,y,r,u):
 star(x,y,r,u,gold);star(x+r*.7,y-r*.6,r*.32,-u,paper)
def tick(x,y,q=1,col=forest):
 line(x-11*q,y,x-3*q,y+8*q,col,1,q*4);line(x-3*q,y+8*q,x+13*q,y-9*q,col,1,q*4)
def ico(x,y,i,q=1):
 pivot(x,y,q)
 if i==0:
  rect(-35,-26,70,53,9,'eff3f8')
  for X,Y,h in [(-32,-22,'4285f4'),(32,-22,'34a853')]:line(X,Y,X,24,h,1,11)
  line(-32,-22,0,1,'e33f38',1,11);line(32,-22,0,1,'e33f38',1,11)
 elif i==1:
  rect(-31,-31,62,62,8,paper);rect(-31,-31,62,62,8,'131615',1,4);mid(20,'N',54,1,'151515',1,0)
 elif i==2:
  rect(-33,-33,66,66,8,'4080ed');rect(-23,-21,46,43,3,paper);rect(-26,22,47,10,1,'2bb474');rect(22,-21,10,43,2,'ffbc30');mid(12,'31',29,1,'3775cd',1,0)
 elif i==3:
  dot(0,0,33,forest);c.drawOval(s.Rect.MakeLTRB(-14,-29,14,29),paint(paper,1,2.7));line(-29,0,29,0,paper,1,3)
 else:
  for j in range(4):rect(-32+34*(j%2),-32+34*(j//2),30,30,1,'3581d7')
 c.restore()
def tag(x,y,l,col=gold,sz=26):
 w=font(sz,3).measureText(l)+46;rect(x,y,w,sz+26,26,col);text(x+23,y+sz+4,l,sz,3)
def header(x,y,w,i,l):
 ico(x+65,y+59,i,.76);text(x+114,y+71,l,33,1)
 for j in range(3):dot(x+w-128+32*j,y+58,6,muted,.55)
 line(x,y+113,x+w,y+113,forest,.14)
def snap(i,u,time,lab,pan=.5):
 pic(i,zoom=1.03+.027*u,fx=pan)
 fade(0,1080,0,570,'06130e',.86)
 text(105,858,time,34,3,gold,e(u*3));text(101,962,lab,80,2,paper,e((u-.12)*2.8))
def loadbar(t):
 rect(0,985,W,95,0,paper,.89)
 for j,i in enumerate([4,0,1,2,3]):ico(770+94*j,1033,i,.66)
 text(1718,1046,t,28,3)
def ai(x,y,u,l,b,button='',click=30,zoom=1,w=1080):
 a=e(u*2.35);pivot(x,y+(1-a)*130,zoom*(.86+.14*a))
 h=322 if button else 249
 card(-w/2,-h/2,w,h,44,forest)
 X=60-w/2;Y=-h/2
 symbol(X+25,Y+58,30,u);text(X+76,Y+71,'alongra',37,1,paper);text(w/2-155,Y+66,'now',27,3,sage)
 text(X,Y+146,l,44,1,paper);text(X,Y+202,b,34,0,sage)
 if button:
  dt=u-click;bh=font(30,1).measureText(button)+90
  rect(X,Y+232,bh,64,32,gold if dt<0 else sage)
  if dt<0:mid(Y+275,button,30,1,forest,1,X+bh/2)
  else:tick(X+bh/2,Y+264,1.28)
  text(X+bh+40,Y+275,'Not now' if dt<0 else 'Done',28,0,paper)
  if -.64<dt<.46:
   k=e((dt+.64)/.62);pointer(X+bh*.78+130*(1-k),Y+273+134*(1-k))
 c.restore()
def mark(x,y,w,u):
 a=e(u*1.9);line(x,y,x+w*a,y-5,orange,a,6)
def datum(x,y,w,l,v,h,u):
 a=e(u*2);rect(x,y,w*a,100,21,h);text(x+28,y+64,l,35,1,forest,a);text(x+w-192,y+62,v,30,3,forest,a)
def progress(t):
 for j,(at,l) in enumerate([(0,'Morning'),(34,'University'),(49,'Home'),(52.4,'Work'),(67,'After hours')]):
  x=108+344*j;line(x,1000,x+307,1000,forest,.16,3);line(x,1000,x+307*clamp((t-at)/([34,15,3.4,14.6,40][j])),1000,forest,1,4);text(x,1045,l,25,0,forest,1 if t>=at else .56)
def chart(x,y,w,h,u):
 for k in range(4):line(x,y+h*k/3,x+w,y+h*k/3,forest,.14)
 for j,(l,p) in enumerate([('Bike',48),('Train',32),('Walk',20)]):
  a=e((u-.095*j)*1.5);z=p/60*h*a;X=x+40+w*j/3
  rect(X,y+h-z,w/3-80,z,10,[forest,'638d74','f2ad60'][j])
  mid(y+h-z-17,str(p)+'%',34,1,forest,a,X+w/6-40);mid(y+h+43,l,30,0,forest,1,X+w/6-40)
def frame(T):
 t=T;canvas(t)
 if t<7.7:
  pic(0,zoom=1+.016*t,fx=.8);fade(0,0,1310,0,'0f2019',.85)
  text(107,180,'BERLIN   /   07:46',33,3,gold)
  text(98,402,'Friday,',152,2,paper,e(t*2));text(99,564,'somehow.',145,2,paper,e((t-.52)*2))
  for j,l in enumerate(['Class','Work','New flat']):
   u=t-[1.4,2.85,4.6][j]
   if u>0:tag(112+j*183,731+54*(1-e(u*2)),l,[sage,gold,pink][j],31)
 elif t<17.95:
  u=t-7.7
  a=sm((u-3.1)/1.2)
  pivot(960,490-a*210,1.19-a*.31)
  rect(-377,-119,754,238,119,forest);symbol(-248,0,74,t);text(-132,45,'alongra',128,1,paper);c.restore()
  if u>1.25:ico(691,726-a*289,4,.65);text(739,741-a*289,'An operating layer on Windows',37,0,forest)
  if a>0:
   for j,l in enumerate(['Gmail','Notion','Google Calendar']):
    x=455+j*505;v=e((u-3.25-j*.33)*1.1);y=680+320*(1-v)
    p=s.Path();p.moveTo(960,490);p.cubicTo(960,550,x,475,x,566);c.drawPath(p,paint(forest,v*.35,3))
    dot(960+(x-960)*sm(v),490+80*v,8,forest,v)
    card(x-214,y-114,428,228);ico(x,y-34,j,1.05);mid(y+66,l,37,1,forest,1,x)
  loadbar('07:47')
 elif t<24:
  u=t-17.95
  card(106,151,889,697);header(106,151,889,0,'Gmail    /    Inbox')
  text(178,379,'Key pickup',65,1);text(181,452,'Jonas Weber   ·   07:42',32,0,muted)
  text(181,580,'Can we meet at the flat',50,2);text(181,651,'at 15:00 today?',50,2)
  if u>1:mark(240,670,146,u-1)
  x=1045+925*(1-e((u-1.6)*1.45));card(x,151,760,697);header(x,151,760,2,'Google Calendar')
  for j,(l,v,h) in enumerate([('Presentation','10 – 12',sage),('Café shift','14 – 18',gold),('Key pickup','15:00',pink)]):
   datum(x+53,324+j*135,650,l,v,h,u-1.65-j*.34)
  if u>3.76:tag(x+61,749,'OVERLAP   /   15:00',pink)
  loadbar('07:48')
 elif t<34:
  u=t-24
  if u<6.9:
   card(201,106,1518,680);header(201,106,1518,0,'Gmail    /    Reply to Jonas')
   text(297,349,'Hi Jonas,',50,0)
   text(297,433,'Would 12:30 work instead? I’ll be coming',48,0,forest,e((u-.4)*2))
   text(297,511,'straight from campus. Thanks!',48,0,forest,e((u-.75)*2))
   if u>1.35:ai(960,757,u-1.35,'You’re free between class and work.','20 min from campus. Plenty of time for your shift.','Send reply',4.76,1.12)
  else:
   card(300,175,1320,631);header(300,175,1320,0,'Jonas Weber    /    Just now')
   text(397,415,'“12:30 works. See you there!”',65,2)
   if u>7.72:datum(396,541,1096,'Key pickup   ·   Calendar updated','12:30',sage,u-7.72)
  loadbar('08:15' if u>6.9 else '07:49')
 elif t<37.95:snap(1,t-34,'09:24   /   CAMPUS','36 minutes until class.')
 elif t<47.1:
  u=t-37.95;card(88,97,1035,770);header(88,97,1035,3,'Presentation    /    Slide 04')
  text(154,318,'How we get to campus',54,1)
  if u<6.5:
   rect(154,396,891,316,15,'eaece6')
   mid(577,'Insert chart',40,0,muted,1,591)
   if u<2.1:pointer(655-58*cos(u*3),592+82*sin(u*3))
  else:
   chart(164,393,874,285,u-6.5);text(161,797,'Source    /    Campus survey   ·   250 responses',29,0,muted,e(u-6.5))
  card(1155,97,675,770);header(1155,97,675,1,'Notion    /    Research')
  for j,l in enumerate(['Interview notes','Campus survey','Lecture 06','Reading list']):
   y=282+j*107
   if j==1 and u>1.46:rect(1203,y-17,573*e(u-1.46),79,12,gold)
   text(1231,y+36,l,37,1 if j==1 else 0)
  if 2.26<u<6.95:ai(1035,724,u-2.26,'Found your survey in Notion.','Add the chart and link the original data?','Add to slide',4.09,1.15)
  progress(t)
 elif t<49:snap(6,t-47.1,'10:03   /   UNIVERSITY','Slide four.')
 elif t<52.4:snap(2,t-49,'12:30   /   HOME','The new place.')
 elif t<55.85:snap(4,t-52.4,'14:00   /   WORK','Back on shift.')
 elif t<61.5:
  u=t-55.85;pic(5,zoom=1.03+.019*u);fade(0,0,960,0,'071a15',.73);text(94,171,'18:00   /   CLOSING TIME',30,3,gold)
  if u>1.3:ai(712,746,u-1.3,'Starting this week’s handover?','I can draft it from today’s count and emails.','Draft in Notion',3.65,1.04)
 elif t<67.1:
  u=t-61.5
  card(98,125,662,329);header(98,125,662,1,'Stock count');text(159,335,'Oat milk',41,1);text(159,402,'2 cartons left',38)
  card(98,493,662,351);header(98,493,662,0,'Supplier email');text(156,703,'Delivery delayed',41,1);text(156,772,'Monday, 09:00',38)
  card(835,125,981,719);header(835,125,981,1,'Notion    /    Café team');text(908,350,'Friday handover',61,2)
  for j,l in enumerate(['Oat milk is running low.','Delivery moved to Monday.','Check stock before opening.']):
   a=e((u-j*.74-.7)*2);dot(928,447+j*83,7,forest,a);text(958,462+j*83,l,40,0,forest,a)
  if u>3.75:tag(912,707,'DRAFT SAVED',sage)
  progress(t)
 elif t<71.25:
  u=t-67.1;pic(5,zoom=1.27-.044*u);fade(0,1080,0,120,forest,.9)
  ai(960,779,u, 'About that Hamburg hackathon…','I found an answer to your travel question.',zoom=1.24)
 elif t<81.5:
  u=t-71.25;canvas(t,True);text(180,168,'MONDAY    /    FOUR DAYS EARLIER' if u<6.36 else 'FRIDAY    /    INBOX',32,3,gold)
  pivot(960,554,.95+.011*u)
  card(-764,-297,1528,594);header(-764,-297,1528,0,'Gmail    /    Sent')
  text(-667,-57,'Travel support for students?',64,1);text(-665,19,'To    Harbor Hack   ·   Hamburg',34,0,muted)
  text(-665,130,'I’m a student travelling from Berlin.',51,2);text(-665,207,'Can you cover my return train fare?',51,2)
  c.restore()
  if u>6.36:
   a=e((u-6.36)*1.6);mid(972,'4 days later     /     No reply',44,0,paper,a)
 elif t<85.45:
  u=t-81.5;canvas(t,True)
  card(153,144,1614,767);header(153,144,1614,3,'Harbor Hack     /     Travel & accommodation')
  text(242,414,'Travel grants',85,2);text(246,523,'Student funding',44,1)
  if u<2.1:text(250,665,'Details coming soon.',50,0,muted)
  else:
   rect(232,574,1403*e((u-2.1)*2),123,21,gold);text(274,655,'Rail travel reimbursed up to €120.',55,1,forest,e((u-2.1)*2))
   text(255,783,'Apply before booking. Keep your receipt.',40,0,forest,e(u-2.16))
  tag(1273,364,'UPDATED TODAY' if u>=2.1 else 'LAST CHECK',sage)
 elif t<96.25:
  u=t-85.45;canvas(t,True)
  symbol(210,179,49,t);text(292,199,'alongra',66,1,paper);text(1460,196,'FRI   18:06',32,3,gold)
  text(163,383,'They updated the site.',89,2,paper,e(u*1.6))
  text(166,470,'Your student fare is within the new limit.',51,0,sage,e(u-.45))
  for j,(l,b,i) in enumerate([('Travel grant','€120',3),('Saved return fare','€86',1)]):
   a=e((u-[1.7,5.75][j])*1.34);x=161+j*820;y=583+(1-a)*600
   card(x,y,762,330,38,paper if j==0 else gold);ico(x+81,y+83,i,.74);text(x+141,y+96,l,39,1)
   text(x+65,y+245,b,117,1);text(x+438,y+231,'Website' if j==0 else 'Notion',37,0,muted)
 elif t<101.78:
  u=t-96.25;canvas(t,True);mid(225,'One catch.',98,2,paper,e(u*2))
  card(216,326,1488,296);ico(308,415,3,.75);text(372,431,'Harbor Hack    /    Funding rules',38,1)
  text(294,548,'“Apply before booking. Keep your receipt.”',60,2)
  if u>.64:mark(311,572,595,u-.64)
  if u>1.82:ai(960,800,u-1.82,'You haven’t booked yet.','Use your Notion details to prepare the request?','Fill it in',3,1)
 elif t<106.05:
  u=t-101.78;canvas(t,True);card(300,88,1320,900);header(300,88,1320,3,'Harbor Hack    /    Review request')
  for j,(l,b) in enumerate([('Status','University student'),('Journey','Berlin to Hamburg, return'),('Estimate','€86.00')]):
   y=338+j*143;text(393,y,l,37,0,muted);text(774,y,b,46,1,forest,e((u-j*.21)*2.5));line(393,y+51,1514,y+51,forest,.18)
  a=u-3.04;rect(396,784,1110,110,55,gold if a<0 else sage);mid(853,'Submit request' if a<0 else 'Submitted    /    Request received',39,1)
  if -.99<a<.56:pointer(1173+(1-e(a+1))*350,836-(1-e(a+1))*277)
 elif t<109.35:
  u=t-106.05;pic(0,zoom=1.35-.046*u,fx=.17);fade(0,1080,0,70,'06130e',.78)
  text(126,199,'SATURDAY    /    07:10',35,3,gold);card(141,575,1638,318)
  ico(239,668,0,.81);text(316,681,'Harbor Hack   ·   Hamburg',39,1)
  text(207,819,'Your €86 travel grant is approved.',70,2,forest,e((u-.38)*2))
 elif t<112.25:snap(7,t-109.35,'08:52   /   BERLIN HBF','The boxes can wait.')
 elif t<115.75:snap(3,t-112.25,'09:05   /   SATURDAY','Hamburg, here I come.',.26)
 else:
  u=t-115.75;canvas(t,True);pivot(960,492,.92+.08*e(u*1.6));symbol(-344,-8,85,u);text(-214,50,'alongra',169,1,paper);c.restore()
  mid(700,'Intelligence alongside you.',58,2,gold,e((u-.4)*1.55))
  mid(965,'A PRODUCT CONCEPT    /    WINDOWS',26,3,sage,e(u-1))
 for tm in [7.7,17.95,24,34,37.95,47.1,49,52.4,55.85,61.5,67.1,71.25,81.5,85.45,96.25,101.78,106.05,109.35,112.25,115.75]:
  if abs(t-tm)<.16:rect(0,0,W,H,0,paper,(1-abs(t-tm)/.16)**2*.38)
 if t<.42 or t>119.42:rect(0,0,W,H,0,'000000',max(1-t/.42,(t-119.42)/.55))

def render():
 if len(sys.argv)>1:
  from PIL import Image
  M=Image.new('RGB',(1600,225*7))
  for i,v in enumerate([6,10,15,23,29,33,36,41,46.6,48,50,54,59,65.8,69,76,80,84.8,89,95,100,104,108,111,114,118,27,42]):
   frame(v);im=Image.frombytes('RGB',(W,H),surf.makeImageSnapshot().tobytes(),'raw','BGRX');M.paste(im.resize((400,225)),(i%4*400,i//4*225))
  M.save('board.jpg',quality=92);return
 cmd='ffmpeg -loglevel error -y -f rawvideo -pix_fmt bgra -s 1920x1080 -r 24 -i - -i mix.wav -c:v h264_nvenc -preset p5 -rc vbr -cq 17 -b:v 8M -maxrate 18M -bufsize 30M -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart Master.mp4'
 proc=sp.Popen(cmd.split(),stdin=sp.PIPE)
 for i in range(2880):
  frame(i/24);proc.stdin.write(surf.makeImageSnapshot().tobytes())
  if i%120==0:print(i//24,flush=True)
 proc.stdin.close();sys.exit(proc.wait())
render()




