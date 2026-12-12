import numpy as np, wave,scipy.signal as sig
from voice import lines
S=24000
r=np.random.default_rng(42)
def time(d):return np.arange(int(d*S))/S
def freq(n):return 440*2**((n-69)/12)
def note(n,d,attack,dec,kind=0):
 t=time(d); p=2*np.pi*freq(n)*t
 a=(1-np.exp(-t/attack))*np.exp(-t/dec)*np.minimum(1,(d-t)*5)
 if kind==1:return a*(np.sin(p+.32*np.sin(p*2)*np.exp(-t*3))+.29*np.sin(p*2.003)+.11*np.sin(p*3.012))
 return a*(np.sin(p)+.52*np.sin(p*1.003)+.37*np.sin(.997*p+.5)+.1*np.sin(2*p))
m=np.zeros((120*S,2))
def put(t,x,v,pan=0):
 k=round(t*S);y=m[k:k+len(x)];y+=x[:len(y),None]*v*np.sqrt([1-pan,1+pan])
ch=[[38,45,53,60,64,69],[34,41,53,57,62,65],[41,48,55,60,64,69],[36,43,52,55,62,67]]
for i in range(30):
 if i==23:continue
 a=ch[i%4] if i<26 else ch[[1,2,3,2][i-26]]
 t=i*4
 for j,n in enumerate(a):
  put(t,note(n,6,.47 if j else .09,3.8),(.039 if j==0 else .015)*(.6 if i==24 else 1),r.uniform(-.6,.6))
 for j in range(8):
  if i<4 and j not in [0,3,6] or 22<=i<26 and j!=0:continue
  n=a[[2,4,5,3,4,2,5,4][j]]+12
  put(t+j*.5,note(n,2.4,.009, .51,1),(.023 if j%3==0 else .012),.6*np.sin(j*2))
 for j in range(1 if i<5 or 22<=i<26 else 4):
  n=a[[4,3,2,5][(i+j)%4]]
  put(t+j+.015,note(n,4,.013,1.35,1),.035,.25)
 if 5<=i<23 or 26<=i<=28:
  for j in range(8):
   z=time(.48)
   if j in [0,3,4,6]:
    put(t+j*.5,np.sin(6.28*(49*z-1.6*np.exp(-z*39)))*np.exp(-z*10),.12)
   hiss=sig.sosfilt(sig.butter(2,5500,fs=S,btype='highpass',output='sos'),r.normal(size=len(z)))
   put(t+j*.5+.25,hiss*np.exp(-z*53),.017,r.uniform(-.6,.6))
   if j in [2,6]:put(t+j*.5,hiss*np.exp(-z*18),.028)
for t in [8,14,20,24,31,36,39,44,46,53,59,65.5,73,78,82.5,89,92.65,96,100,104,107,110,115]:
 z=time(2.6);n=sig.sosfilt(sig.butter(2,1400,fs=S,output='sos'),r.normal(size=len(z)))
 put(t-1.3,n*np.exp(-abs(z-1.3)*3.3),.12)
for t in [31.25,39.6,44.22,52.7,68.8,71.2,82.7,87.6,100.85,104.25,107.1,115.5]:
 for j in range(3):put(t+.108*j,note([81,88,93][j],2,.004,.36,1),.045/(1+j),j*.3-.25)
z=time(1.7)
put(92.1,np.sin(6.28*(160*z-42*z*z))*np.exp(-z*4),.15)
for j in range(100):
 put(101.6+j*.059,note(int(r.choice([65,69,72,76,79,81,84,88,93])),2,.009,.42,1),.012,r.uniform(-1,1))
for j in range(1,10):
 k=int(S*(j*.25+.06));m[k:]+=m[:-k,::-1]*(.105*.66**j)
T=time(120)
m*=np.interp(T,[0,.8,4,8,15,32,45,54,60,72,80,89,92,92.5,95,101,104,107,112,115,119,120],[.2,1,1.3,1,.76,1,1,1.3,1,1.16,.85,1.25,1.1,.015,.05,.6,1.2,1.6,1.05,.8,.42,0])[:,None]
for i,(t,l) in enumerate(lines):
 a=np.load('v%d.npy'%i).astype(float); a=sig.resample_poly(a,110,100)
 a=sig.sosfilt(sig.butter(2,85,fs=S,btype='highpass',output='sos'),a)
 a=.48*np.tanh(a*.31/(np.sqrt(np.mean(a*a))+.00001))
 k=int(t*S)
 m[k:k+len(a)]*=.78
 put(t,a,1.08);put(t+.077,a,.045,.6);put(t+.113,a,.035,-.55)
with wave.open('mix.wav','wb') as w:
 w.setparams((2,2,S,0,'NONE',''));w.writeframes((np.tanh(m*1.36)*32000).astype('<i2').tobytes())
