from kokoro_onnx import Kokoro
import numpy as np, os
lines=[
(0.65,"Tonight, I'm going to put a hundred strangers in the sky."),
(5.2,"At least, that's the plan."),
(8.35,"This is Alon gra. An operating layer that lives on top of Windows."),
(14.55,"Imagine Dot, Muse, and Grok bot together. Now give them eyes."),
(20.3,"It sees what I'm doing, and remembers why."),
(24.55,"Three weeks ago, I asked a hundred people to send me a sound they love."),
(31.1,"The last one just arrived. No name. No explanation."),
(36.35,"I haven't even opened the project yet."),
(39.35,"And it's already made the connection."),
(44.2,"One click."),
(46.1,"It opens the right coding thread, turns that sound into a star, and tests the whole sky."),
(53.8,"All on its own desktop. Mine's still mine."),
(59.1,"Then the venue sends a photo. Our screen is twice as wide as we planned."),
(65.9,"I start to resize the first scene."),
(68.9,"It offers to redo all forty eight."),
(73.55,"And while I'm on the roof, it catches something I missed."),
(78.3,"The last train leaves before the show ends."),
(82.65,"Two night buses. A walking map. One update, ready for my okay."),
(89.25,"Nine minutes to go."),
(92.2,"The projector dies."),
(96.05,"So I ask it something we've never tried."),
(99.75,"Can we use everybody's phones?"),
(104.65,"One link. A hundred screens."),
(110.3,"And for a minute, we're standing inside the sky."),
(116.25,"Alon gra. Intelligence alongside you.")]
if __name__=='__main__':
 k=Kokoro('kokoro.onnx' if os.stat('kokoro.onnx').st_size>300000000 else 'model.onnx','voices.bin')
 for i,(t,l) in enumerate(lines):
  x,s=k.create(l,voice='af_heart',speed=1.0,lang='en-us')
  np.save('v%d'%i,x)
  print(i,len(x)/s,'slot', (lines[i+1][0] if i+1<len(lines) else 120)-t,flush=True)
