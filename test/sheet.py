import sys;from PIL import Image
o,c,w,h=sys.argv[1],*map(int,sys.argv[2:5]);f=sys.argv[5:]
W=Image.new('RGB',(w*c,h*((len(f)+c-1)//c)))
for i,x in enumerate(f):W.paste(Image.open(x).resize((w,h)),(i%c*w,i//c*h))
W.save(o)
