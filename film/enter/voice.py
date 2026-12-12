from kokoro_onnx import Kokoro
import numpy as np
lines=[
(.35,"This is me. One pair of hands."),
(3.9,"And tonight, a hundred people are coming to see my first film."),
(8.65,"Small problem. We just lost the room."),
(12.45,"See that little orange dot? That's Alon gra. It lives on top of Windows."),
(18.35,"It sees the cancellation, remembers our guest list, and offers to find another cinema."),
(24.2,"Alt, space. There's the brief. I hit enter."),
(29.35,"I get back to the last shot. It gets to work."),
(34.15,"One click shows me what needs a decision. Everything else stays tucked away."),
(40.2,"Open the board, and I can see the whole production."),
(45.2,"But this is my favorite part. Switch to the wall."),
(50.05,"It's like there's a tiny studio living inside my laptop."),
(54.65,"One agent has its own browser. Another checks the subtitles in a terminal."),
(60.05,"There's even a separate Windows session to package the files."),
(64.85,"I can open any tile and watch it work."),
(68.65,"Wait. That room has stairs. My brother uses a wheelchair."),
(74.05,"I take over. The agent pauses. I pick step free access, then hand it back."),
(81.05,"There. A hundred and twenty seats. And a lift."),
(85.7,"I want it to remember that. For every screening."),
(90.35,"It finds the terms in the venue email and checks the price against my budget in Notion."),
(97.1,"I approve the booking. Only then does it tell me we've got the room."),
(103.2,"Now the invite has the new address. I hold to send."),
(108.2,"And my brother? He gets the best seat in the house."),
(115.85,"Alon gra. Intelligence alongside you.")]
if __name__=='__main__':
 k=Kokoro('../kokoro.onnx','../voices.bin')
 for i,(t,l) in enumerate(lines):
  x,s=k.create(l,voice='af_heart',speed=1.0,lang='en-us')
  slot=(lines[i+1][0] if i+1<len(lines) else 120)-t
  np.save('v%d'%i,x)
  print(i,round(len(x)/s,2),round(slot,2),flush=True)
