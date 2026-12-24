import sys,glob,os
from PIL import Image
# contact sheet: python tools/sheet.py out tag cols width n1 n2 ...
out,tag,cols,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); fs=[f'shots/{tag}-{n}.png' for n in sys.argv[5:]]; ims=[Image.open(f).convert('RGB') for f in fs if os.path.exists(f)]
h=int(w*ims[0].height/ims[0].width); S=Image.new('RGB',(cols*(w+6),((len(ims)+cols-1)//cols)*(h+6)),(255,0,255))
for i,m in enumerate(ims): S.paste(m.resize((w,h),Image.LANCZOS),((i%cols)*(w+6),(i//cols)*(h+6)))
S.save(f'shots/{out}.png')
