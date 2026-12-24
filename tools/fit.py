"""Works out where everything lands on a sideways phone, using the real fonts, and reports overlaps. python tools/fit.py"""
from PIL import ImageFont
import glob
D=glob.glob('node_modules/@fontsource/bagel-fat-one/files/*latin-400-normal.woff2')[0]; B=glob.glob('node_modules/@fontsource-variable/grandstander/files/*latin-wght-normal.woff2')[0]
def tw(t,rem,body=False):
    f=ImageFont.truetype(B if body else D,64)
    if body:
        try:f.set_variation_by_axes([700])
        except Exception:pass
    return f.getlength(t)*rem*16/64
bad=0
def check(name,vw,vh,boxes,free=()):
    global bad
    for n,(l,t,r,b) in boxes.items():
        if l<-.5 or t<-.5 or r>vw+.5 or b>vh+.5: bad+=1;print(f'  {vw}x{vh} {name}: {n} leaves the screen {l:.0f},{t:.0f},{r:.0f},{b:.0f}')
    k=list(boxes)
    for i,a in enumerate(k):
        for c in k[i+1:]:
            if (a,c) in free or (c,a) in free: continue
            A,C=boxes[a],boxes[c]; ox=min(A[2],C[2])-max(A[0],C[0]); oy=min(A[3],C[3])-max(A[1],C[1])
            if ox>.5 and oy>.5: bad+=1;print(f'  {vw}x{vh} {name}: {a} and {c} overlap by {ox:.0f}x{oy:.0f}')
rooms=['Conveyor Hub','Clockwork Hub','Communications','Records Room']
for vw,vh,s,sb in [(568,320,0,0),(640,300,0,0),(667,375,0,0),(667,331,0,0),(740,360,0,0),(800,310,0,0),(844,390,47,21),(844,340,47,21),(852,393,59,21),(915,412,0,0),(932,430,59,21)]:
  for big in (0,1):
    act=84 if big else 72; btn=40; L=14+s; R=vw-14-s
    def right(w,h,gap=16): return (vw-s-gap-w,vh-gap-sb-h,vw-s-gap,vh-gap-sb)
    tlw=min(222,.34*vw); here=min(tlw,max(6+20+9+11+tw(n,1) for n in rooms)); bar=(L,9,L+max(here,tlw),9+30+6+19)
    lst=(L,bar[3]+6,L+tlw,bar[3]+6+34)
    tr=(R-6*btn-5*7,9,R,9+btn); w3=3*act+20; acts=right(w3,2*act+10)
    low=(14+s,vh-14-sb-40,vw-s-3*act-46,vh-14-sb); mid=(254+s,62,R,62+44)
    check('classic'+(' big' if big else ''),vw,vh,{'room and tasks':bar,'task list':lst,'top buttons':tr,'action buttons':acts,'hints':low,'alarm':mid})
    for fp in (0,1):
      for dead in (0,1):
        ra=act+113 if fp else act+16; n=6 if dead else 5; r=vw-s-(14+n*btn+(n-1)*7+9); small=vw<820
        topw=sum([2*(8 if small else 10)+17.6+5+tw('10',1.1),2*(8 if small else 10)+2+17.6+5+tw('10',1.1),2*(8 if small else 10)+2+17.6+5+(tw('0:42',1.1) if small else max(tw('0:42',1.1),tw('until the storm moves',.66,True)))])
        hw=min(222,.24*vw); pill=(L,9,L+(32 if dead else min(hw,here)),39); topw-=(0 if vw>620 else 2*8+2+17.6+5+tw('10',1.1)); top=(r-topw,9,r,49); dw=min(340,vw-ra-130-2*s); dr=max(ra+12+s,vw/2-170); dock=(vw-dr-dw,vh-9-sb-(17+5+23+5+50),vw-dr,vh-9-sb)
        A=(right(act+9+88,act+9+88) if fp else right(act,2*act+9)); pr=(vw-dr-dw,vh-118-sb-38,vw-dr,vh-118-sb)
        o={'room':pill,'round info':top,'top buttons':(R-n*btn-(n-1)*7,9,R,49)}
        if not dead: o|={'minimap':(L,47,L+98,47+72),'dock':dock,'fight buttons':A,'prompt':pr,'news':(R-200,58,R,max(58,58+vh-sb-(act+177 if fp else 2*act+89)))}
        check(('royale first person' if fp else 'royale top')+(' out' if dead else '')+(' big' if big else ''),vw,vh,o)
        if not dead and not big: gun=(dw-28-3)*1.35/6.05; 
        if not dead and not big and vw in(667,844) and vh in(375,390): print(f'  {vw}x{vh} {"first" if fp else "top"}: dock {dw:.0f} wide, gun slot {gun:.0f}, thumb room on the left {dock[0]-s:.0f}')
  for four in (0,1):
    pl=[('Host a game',0),('Join a game',0),('Wardrobe',1),('Practise with bots',0)]; W=sum(tw(t,1)+i*(23+8)+2*13.6 for t,i in pl)+24
    bonus=(['Factory'] if four else [])+['Toy shop','My toy room','Rewards (3)']; bw=max(tw(t,.88) for t in bonus)+24
    name=(18+s,10,18+s+168,58); purse=(vw-18-s-(26+7+20+tw('12345',1.15))-3*54,10,vw-18-s,56)
    check('menu',vw,vh,{'name':name,'purse':purse,'extras':(18+s,66,18+s+bw,66+len(bonus)*38+(len(bonus)-1)*6),'play':((vw-W)/2,vh-14-sb-50,(vw+W)/2,vh-14-sb)})
  tiny=vw<=620; ic=0 if vw<820 else 1; pw=164 if tiny else 210
  bot=sum(tw(t,z)+i*(23+8)+2*p for t,z,i,p in ([('Wardrobe',.86,0,8.3),('Need 3 more',1,0,14.4),('Game settings',.86,0,8.3)] if tiny else [('Wardrobe',.98,ic,11.8),('Need 3 more',1.12,0,21.5),('Game settings',.98,ic,11.8)]))+16
  part=(0 if tiny else tw('Play as',.9,True)+7)+8+sum(tw(t,.88,True)+18 for t in('Surprise me','Real toy','Counterfeit')); x0,x1=(188 if tiny else 238)+s,vw-14-s; c=(x0+x1)/2; y=vh-12-sb
  check('lobby',vw,vh,{'players':(16+s,10,16+s+pw,vh-12-sb),'buttons':(R-5*44-40,10,R,54),'start row':(c-bot/2,y-46,c+bot/2,y),'play as':(c-part/2,y-46-24-5-39,c+part/2,y-46-24)})
  tk=min(vw-24-2*s,(vh-28-sb)*1.3+178); old=min(vw-24-2*s,(vh-92)*1.3)-28
  if vw in(667,844) and vh in(375,390): print(f'  {vw}x{vh} minigame picture {tk-178:.0f} wide (was {old:.0f})')
  pw=min(.44*vw,350)+s; view=vw-pw; bt=lambda t,p,z=13:tw(t,z/16,True)+2*p+2
  hd=16+2*s+bt('‹ Back',7)+sum(bt(t,7) for t in('Factory','Workshop','Showroom'))+14+tw('● Shared · 10 on floor',10/16,True)*1.06+20
  if hd>vw: bad+=1;print(f'  {vw}x{vh} factory: top bar needs {hd:.0f}')
  for a in(['★ Gear foundry','★ Clock tower','★ Star hangar'],['Stand still','Shuffle','Equip'],['Collect & equip']):
    w=sum(bt(t,11) for t in a)+7*(len(a)-1)
    if w>.97*view: print(f'  {vw}x{vh} factory: buttons wrap onto two lines ({w:.0f} of {view:.0f})')
print('problems:',bad)
