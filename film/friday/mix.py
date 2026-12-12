from pathlib import Path
exec(Path('../sound.py').read_text(encoding='utf-8-sig').split('ch=[[')[0])
chords=[[36,52,55,59,62],[40,50,54,55,59],[41,52,55,57,60],[43,50,53,57,59],[33,48,52,55,59],[38,53,57,60,64],[41,52,55,57,60],[43,53,57,60,62]]
def keys(n,d):
 z=time(d);p=2*np.pi*freq(n)*z
 return (.7*np.sin(p+.9*np.exp(-4*z)*np.sin(2*p))+.23*np.sin(1.002*p)+.09*np.sin(3.003*p))*np.minimum(1,z*120)*np.exp(-1.85*z)*np.minimum(1,(d-z)*8)
for i in range(48):
 t=i*2.5;a=chords[i%8] if i<46 else chords[0]
 if i==31:continue
 for j,n in enumerate(a[1:]):
  for off in ([0,1.58] if i%4!=3 else [0,.98,1.92]):
   put(t+off+.016*j,keys(n,2),.054 if off==0 else .03,j*.29-.4)
 if i%4 in [1,3] or i>39:
  for j in range(4):
   put(t+.34+j*.625,keys(a[[3,4,2,1][j]]+12,1.6),.036,-.32+.17*j)
 for j in [0,1.27,2.2]:
  put(t+j,note(a[0]+(7 if j>2 else 0),.94,.014,.38),.084)
 if i in (0,1,13,26,32,46,47):continue
 for j in range(8):
  z=time(.28);v=t+j*.3125+(j%2)*.041
  h=sig.sosfilt(sig.butter(2,6100,fs=S,btype='highpass',output='sos'),r.normal(size=len(z)))
  put(v,h*np.exp(-z*59),.022 if j%2 else .012,.35)
  if j in [0,5]:put(v,np.sin(6.28*(52*z-1.6*np.exp(-z*31)))*np.exp(-z*11),.116)
  if j in [2,6]:
   put(v,sig.sosfilt(sig.butter(2,[900,3300],fs=S,btype='band',output='sos'),r.normal(size=len(z)))*np.exp(-z*38),.075,-.15)
for t in [8,17.8,24,33.8,38,47,52.3,61.3,71,81,91.8,101.7,108,115.5]:
 z=time(1.4);put(t-.74,sig.sosfilt(sig.butter(2,1200,fs=S,output='sos'),r.normal(size=len(z)))*np.exp(-6*abs(z-.74)),.065)
for t in [23.9,30.2,32,40,44.5,49,59,65.8,67.49,85.3,96.3,104.9,106.4,115.8]:
 for j in range(2):put(t+j*.136,note([79,86][j],1.3,.005,.28,1),.061/(1+j),j*.35)
for j in range(1,7):
 k=int(S*(j*.3125+.024));m[k:]+=m[:-k,::-1]*(.095*.62**j)
m*=np.interp(time(120),[0,.4,7,30,44,48,52,60,66,68,72,77,80,85,91,104,108,113,116,119.9],[0,.8,1,.87,.82,1.22,1.1,.85,1,.42,.71,.67,.5,.92,.79,.97,1.27,1.21,.66,0])[:,None]
def stamp(x):
 m,s=divmod(round(x*1000),60000)
 return '00:%02d:%02d,%03d'%(m,s//1000,s%1000)
f=open('Friday.srt','w',encoding='utf8')
for i,(t,l) in enumerate(lines):
 a=np.load('v%d.npy'%i).astype(float); slot=(lines[i+1][0] if i+1<len(lines) else 120)-t
 a=sig.resample_poly(a,min(104,int((slot-.25)*S*100/len(a))),100)
 a=sig.sosfilt(sig.butter(2,85,fs=S,btype='highpass',output='sos'),a)
 a=.48*np.tanh(a*.31/(np.sqrt(np.mean(a*a))+.00001))
 k=int(t*S); m[k:k+len(a)]*=.78
 put(t,a,1.08);put(t+.061,a,.038,.6);put(t+.095,a,.03,-.55)
 l=l.replace('Alon gra','Alongra').replace('Eighty six.','Eighty-six.')
 if len(l)>46:
  j=min([j for j,x in enumerate(l) if x==' '],key=lambda j:abs(j-len(l)/2)-int(l[j-1] in '.,?')*9)
  l=l[:j]+'\n'+l[j+1:]
 f.write('%d\n%s --> %s\n%s\n\n'%(i+1,stamp(t),stamp(t+min(slot-.08,len(a)/S+.39)),l))
f.close()
with wave.open('mix.wav','wb') as w:
 w.setparams((2,2,S,0,'NONE',''));w.writeframes((np.tanh(m*1.38)*32000).astype('<i2').tobytes())

