# 검은 바탕과 흰 바탕 그림에서 투명한 그림을 만듦: cutout.py 이름 ... (out/art/이름_k, _w)
import sys, numpy as np
from PIL import Image
D='/root/gm/test/out/art/'
def cut(n):
    k=np.asarray(Image.open(D+n+'_k.webp').convert('RGB')).astype('f4'); w=np.asarray(Image.open(D+n+'_w.webp').convert('RGB')).astype('f4')
    a=np.clip(1-(w-k).mean(2)/255,0,1); a[a<.03]=0; c=np.where(a[...,None]>0,k/np.maximum(a[...,None],.03),0)
    return Image.fromarray(np.dstack([np.clip(c,0,255),a*255]).astype('u1'),'RGBA')
def out():
    import os; O='/root/gm/img/'; os.makedirs(O,exist_ok=True)
    for k in 'bp':
        for i in range(10):
            m=cut(k+str(i)); r=np.asarray(m).astype('f4'); r[...,:3]=255*(r[...,:3]/255)**.84; m=Image.fromarray(r.astype('u1'),'RGBA')
            # 아래에서 가장 큰 덩어리만 남김(멀리 있는 다른 선수 지우기)
            from scipy import ndimage as N; L,n=N.label(np.asarray(m)[...,3]>20); 
            if n>1: big=1+np.argmax(N.sum(L>0,L,range(1,n+1))); q=np.asarray(m).copy(); q[(L!=big)&(L>0)]=0; m=Image.fromarray(q,'RGBA')
            m=m.crop(m.getbbox()); m=m.resize((round(m.width*700/m.height),700),Image.LANCZOS); m.save(O+k+str(i)+'.webp',quality=84,method=6)
    for n,w,q in(('title',1920,80),('field',1600,78)):
        m=Image.open(D+n+'.webp').convert('RGB'); m.resize((w,round(m.height*w/m.width)),Image.LANCZOS).save(O+n+'.webp',quality=q,method=6)
if len(sys.argv)<2: out(); sys.exit()
if __name__=='__main__':
    I=[cut(n) for n in sys.argv[2:]]; S=Image.new('RGB',(300*6,360*((len(I)+5)//6)),'#d9dccf')
    for i,m in enumerate(I): m=m.resize((300,360),Image.LANCZOS); S.paste(m,(i%6*300,i//6*360),m)
    S.save(sys.argv[1],quality=90)
