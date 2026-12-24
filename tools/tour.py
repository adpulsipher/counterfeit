import sys
from PIL import Image
# tour.py <out> <cols> <w> files...
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); import os; fs=[f for f in sys.argv[4:] if os.path.exists(f)]; im=[Image.open(f).convert('RGB') for f in fs]; h=int(im[0].height*w/im[0].width); S=Image.new('RGB',(c*w,-(-len(im)//c)*h))
for i,a in enumerate(im): S.paste(a.resize((w,h)),(i%c*w,i//c*h))
S.save(o)
