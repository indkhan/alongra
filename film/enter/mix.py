from pathlib import Path
exec(Path('../sound.py').read_text(encoding='utf-8-sig').split('ch=[[')[0])
chords=[[38,53,57,60,64],[34,50,53,57,62],[41,53,57,60,67],[36,52,55,60,62],[43,50,53,58,65],[38,53,57,62,69],[34,53,57,60,62],[36,52,55,60,67]]
for i in range(60):
 t=i*2; a=chords[i%8] if i<54 else chords[[1,3,2,2,2,2][i-54]]
 if i in (4,34):continue
 for j,n in enumerate(a):
  put(t,note(n,3.8,.26 if j else .045,2.1),(.027 if j else .061),-.44+j*.21)
 for j in range(8):
  if i<6 or i>=54:
   if j not in [0,3,6]:continue
  n=a[[1,3,4,2,3,1,2,4][j]]+12
  put(t+j*.25,note(n,1.1,.005,.23 if i<54 else .66,1),.027 if j%3==0 else .015,np.sin(j*2)*.7)
 if 6<=i<24 or 27<=i<34 or 36<=i<53:
  for j in range(4):
   z=time(.48);u=t+j*.5
   if j!=3:put(u,.85*np.sin(6.28*(53*z-2.7*np.exp(-z*31)))*np.exp(-z*11),.145)
   if j%2==1:put(u,sig.sosfilt(sig.butter(2,[900,3300],fs=S,btype='band',output='sos'),r.normal(size=len(z)))*np.exp(-z*32),.072)
   put(u+.25,sig.sosfilt(sig.butter(2,5000,fs=S,btype='high',output='sos'),r.normal(size=len(z)))*np.exp(-z*58),.022,.5)
for u in [8.6,12.4,18,24,29,34,40,46.6,49.8,54.7,57,60,64.9,69,75,79.7,85,90,97,102.8,108,112.3,115.75]:
 z=time(1.6);put(u-.8,sig.sosfilt(sig.butter(2,1410,fs=S,output='sos'),r.normal(size=len(z)))*np.exp(-6*abs(z-.8)),.088)
for u in [8.8,13.3,18.3,24.45,27.7,34.9,39.88,46.4,50.2,50.6,51,65.3,74.9,77.1,79.7,81.4,89.4,97.75,100.45,105.6,108.1,112.4,115.87]:
 for j in range(2):put(u+j*.098,note([81,88][j],.96,.004,.21,1),.046/(1+j),j*.38)
for u in [1.1,29.3,55,57.65,60.9,86.1]:
 for j in range(17):
  z=time(.09);put(u+j*.107+r.uniform(0,.035),(np.sin(6.28*r.integers(390,750)*z)+.41*r.normal(size=len(z)))*np.exp(-z*110),.027,r.uniform(-.45,.45))
for j in range(37):put(108+j*.144,note(int(r.choice([65,69,72,76,79,81,84])),2,.043,.6,1),.013,r.uniform(-1,1))
for j in range(1,8):
 k=int(S*(j*.25+.04));m[k:]+=m[:-k,::-1]*(.092*.65**j)
m*=np.interp(time(120),[0,1,8,12,25,30,35,49,53,61,68,71,80,87,97,106,108,112,115,116,119.9],[0,.88,.79,.59,.78,1,.76,.96,1.1,.72,.72,.45,.79,.86,.74,1,.85,1.32,1.2,.72,0])[:,None]

def stamp(x):
 m,s=divmod(round(x*1000),60000)
 return '00:%02d:%02d,%03d'%(m,s//1000,s%1000)
f=open('Enter.srt','w',encoding='utf8')
for i,(t,l) in enumerate(lines):
 a=np.load('v%d.npy'%i).astype(float); slot=(lines[i+1][0] if i+1<len(lines) else 120)-t
 a=sig.resample_poly(a,min(109,int((slot-.25)*S*100/len(a))),100)
 a=sig.sosfilt(sig.butter(2,85,fs=S,btype='highpass',output='sos'),a)
 a=.48*np.tanh(a*.31/(np.sqrt(np.mean(a*a))+.00001))
 k=int(t*S); m[k:k+len(a)]*=.78
 put(t,a,1.08);put(t+.061,a,.038,.6);put(t+.095,a,.03,-.55)
 l=l.replace('Alon gra','Alongra').replace('step free access','step-free access')
 if len(l)>46:
  j=min([j for j,x in enumerate(l) if x==' '],key=lambda j:abs(j-len(l)/2)-int(l[j-1] in '.,?')*9)
  l=l[:j]+'\n'+l[j+1:]
 f.write('%d\n%s --> %s\n%s\n\n'%(i+1,stamp(t),stamp(t+min(slot-.08,len(a)/S+.39)),l))
f.close()
with wave.open('mix.wav','wb') as w:
 w.setparams((2,2,S,0,'NONE',''));w.writeframes((np.tanh(m*1.38)*32000).astype('<i2').tobytes())




