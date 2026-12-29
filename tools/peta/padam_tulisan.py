"""Buang tulisan yang terlukis pada lukisan peta pemilik (public/peta-kota/SUMBER.md), supaya namanya boleh
ditulis dalam tiga bahasa. Jalankan dalam folder yang ada 4.webp (lukisan dalam RAWI-Peta-Tujuh-Kota.html)
dan 3.png (lapan miniatur); hasilnya dalam siap/. Perlu numpy, opencv dan Pillow."""
# Buang tulisan yang terlukis pada peta rujukan: topeng huruf dalam kotak, kemudian tampal tekstur jiran.
import cv2, numpy as np
from PIL import Image
im=Image.open('4.webp'); a=np.array(im.convert('RGB'))[:,:,::-1].copy(); print(im.size, im.mode)
H,W=a.shape[:2]; k=W/2576
# kotak (nama, pusat x,y, lebar, tinggi, sudut) pada skala 2576; terang=1 untuk tulisan cerah di laut
T=[('med',588,302,384,40,0,1),('syam',1195,379,108,34,0,0),('iraq',1772,373,104,40,27,0),('sinai',866,563,76,30,0,0),('mesir',363,753,178,44,0,0),('nil',561,791,142,42,-65,0),('parsi',2090,718,212,40,44.5,1),('najd',1806,982,108,34,0,0),('hijaz',1580,1126,142,38,0,0),('merah',1093,1214,196,27,62.4,1)]
big=np.zeros((H,W),np.uint8)
for n,x,y,w,h,ang,light in T:
    M=cv2.getRotationMatrix2D((x*k,y*k),ang,1); M[0,2]+=w*k/2-x*k; M[1,2]+=h*k/2-y*k
    size=(int(w*k),int(h*k))
    p=cv2.warpAffine(a,M,size,flags=cv2.INTER_CUBIC)
    L=cv2.cvtColor(p,cv2.COLOR_BGR2LAB)[:,:,0].astype(np.float32)
    bg=cv2.medianBlur(L.astype(np.uint8),61).astype(np.float32)
    d=(L-bg) if light else (bg-L)
    halo=(bg-L) if light else (L-bg)
    m=((d>16)|(halo>11)).astype(np.uint8)*255
    m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
    m[:2]=0;m[-2:]=0;m[:,:2]=0;m[:,-2:]=0
    full=cv2.warpAffine(m,M,(W,H),flags=cv2.WARP_INVERSE_MAP|cv2.INTER_LINEAR)
    big|=(full>60).astype(np.uint8)*255
    print(n,round((m>0).mean(),2))
r=cv2.inpaint(a,big,5,cv2.INPAINT_TELEA)
# pulangkan butir kertas pada bahagian yang ditampal
det=a.astype(np.float32)-cv2.GaussianBlur(a,(0,0),3);
g=np.random.default_rng(3);
blur=cv2.GaussianBlur(r,(0,0),4)
shift=np.roll(det,(int(58*k),int(6*k)),(0,1)); bad=np.roll(big,(int(58*k),int(6*k)),(0,1))>0; shift[bad]=0
shift[np.abs(shift).max(2)>9]=0; shift=cv2.GaussianBlur(shift,(0,0),.6)
al=cv2.GaussianBlur((big>0).astype(np.float32),(0,0),1.5)[...,None]
out=np.clip(r*(1-al)+(blur+shift)*al,0,255).astype(np.uint8)
Image.fromarray(out[:,:,::-1]).save('bersih.png')
z=[]
for n,x,y,w,h,ang,l in T:
    X,Y=int(x*k),int(y*k); q=130
    b=lambda i:cv2.copyMakeBorder(i,q,q,q,q,cv2.BORDER_REPLICATE)[Y:Y+2*q,X:X+2*q]
    z.append(np.vstack([b(a),b(out)]))
cv2.imwrite('padam-semak.png',np.vstack([np.hstack(z[:5]),np.hstack(z[5:])]))
# Fail untuk game: dua saiz peta, dan helaian miniatur tanpa unta (petak ke-8 tidak dipakai).
import os
D='siap'; os.makedirs(D,exist_ok=True)
p=Image.fromarray(out[:,:,::-1])
p.save(D+'/peta-kota.webp',quality=80,method=6)
p.resize((1672,941),Image.LANCZOS).save(D+'/peta-kota-kecil.webp',quality=78,method=6)
s=Image.open('3.png').convert('RGBA'); b=np.array(s); b[1152:,512:,3]=0; b[b[...,3]==0]=0
s=Image.fromarray(b); s.save(D+'/masjid-kota.webp',quality=86,method=6,alpha_quality=92)
s.resize((640,960),Image.LANCZOS).save(D+'/masjid-kota-kecil.webp',quality=84,method=6,alpha_quality=90)
for f in sorted(os.listdir(D)): print(f,os.path.getsize(D+'/'+f)//1024,'KB')
