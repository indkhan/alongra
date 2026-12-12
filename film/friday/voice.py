from kokoro_onnx import Kokoro
import numpy as np
lines=[
(.45,"On Friday, I had a presentation, a shift at the café, and exactly one chance to pick up my new keys."),
(7.85,"Luckily, I've got Alon gra. It lives right on top of Windows."),
(12.55,"It sees my screen, and connects my Gmail, Notion, and Google Calendar."),
(18.05,"Like this email from my landlord. Three o'clock. Right in the middle of my shift."),
(24.2,"Before I even hit reply, it's found a gap after class and drafted this."),
(30.05,"I hit send. He says yes. Calendar sorted."),
(34.15,"On campus, I'm hunting through my notes for one chart."),
(38.45,"Alon gra spots the slide I'm working on, and finds the original survey in Notion."),
(44.25,"One click. New chart. Source included."),
(49.05,"Twelve thirty. Keys."),
(52.4,"And by two, I'm making coffee."),
(55.85,"At closing time, I open last week's handover. Alon gra knows the drill."),
(61.5,"It pulls the stock count and the supplier's email into a fresh Notion page."),
(67.15,"That's when I get a message I wasn't expecting."),
(71.35,"Four days ago, I emailed a hackathon in Hamburg. Could they cover my train fare?"),
(77.8,"No reply. I'd pretty much given up."),
(81.55,"But Alon gra kept an eye on their website."),
(85.4,"They just updated the travel page. Students can claim up to a hundred and twenty euros."),
(92.1,"That return ticket I saved in Notion? Eighty six."),
(96.3,"And the one thing I'd have missed? I need to apply before I book."),
(101.85,"It fills out the request. I check it, and send."),
(106.05,"Saturday morning. Approved."),
(109.35,"I thought I'd be unpacking boxes."),
(112.25,"Instead, I'm on my way to Hamburg."),
(116.12,"Alon gra. Intelligence alongside you.")]
if __name__=='__main__':
 k=Kokoro('../kokoro.onnx','../voices.bin')
 for i,(t,l) in enumerate(lines):
  x,s=k.create(l,voice='am_michael',speed=1.02,lang='en-us')
  slot=(lines[i+1][0] if i+1<len(lines) else 120)-t
  np.save('v%d'%i,x)
  print(i,round(len(x)/s,2),round(slot,2),flush=True)
