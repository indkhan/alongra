import numpy as np
from voice import lines
def stamp(x):
 m,s=divmod(round(x*1000),60000)
 return '00:%02d:%02d,%03d'%(m,s//1000,s%1000)
breaks={0:'a hundred',2:'that lives',3:'Now give',5:'to send',6:'No name',10:'turns that',12:'Our screen',15:'it catches',17:'One update',23:"we're standing"}
with open('Alongra.srt','w',encoding='utf8') as f:
 for i,(start,line) in enumerate(lines):
  stop=min((lines[i+1][0]-.15 if i<len(lines)-1 else 119.94),start+len(np.load('v%d.npy'%i))/24000*1.1+.44)
  label=line.replace('Alon gra','Alongra').replace('Grok bot','Grokbot').replace('forty eight','forty-eight')
  if i in breaks:label=label.replace(' '+breaks[i],'\n'+breaks[i])
  f.write('%d\n%s --> %s\n%s\n\n'%(i+1,stamp(start),stamp(stop),label))
