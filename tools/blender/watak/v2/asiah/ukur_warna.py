import sys,os; sys.path.insert(0,os.getcwd())
from poles import *
import io,struct,json
def gambar(p):
    raw=open(p,'rb').read(); n=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+n]); bn=raw[20+n+8:]; bv=j['bufferViews'][j['images'][0]['bufferView']]; o=bv.get('byteOffset',0); return Image.open(io.BytesIO(bn[o:o+bv['byteLength']])).convert('RGB')
if __name__=='__main__':
    I=gambar('/home/user/pintar-maharat/public/models/watak/asiah-v1.glb'); I.save('lama-kain.png'); T=np.asarray(I)/255.; print(T.shape)
    L=np.load('lama.npz'); lab=np.load('label.npz')['lab']; UV=L['UV']; F=L['F']; N=T.shape[0]; id_,ba=raster(UV*N,F,N,N); a=id_>=0; tr=id_[a]; C=T[a]; l=lab[F[:,0]][tr]
    for k in (0,1,2): print(k,(np.median(C[l==k],0)*255).round())
    # kecerahan lukisan asal setiap bucu (purata segi tiga di sekelilingnya) -> bentuk lipatan
    Y=C@np.array([.3,.59,.11]); s=np.bincount(tr,Y,len(F)); n=np.bincount(tr,minlength=len(F)); w0,inv=kimpal(L['B']); Fw=inv[F]; A=np.zeros(len(w0)); Bn=np.zeros(len(w0))
    for i in range(3): np.add.at(A,Fw[:,i],s); np.add.at(Bn,Fw[:,i],n)
    y=np.where(Bn>0,A/np.maximum(Bn,1),0); ok=Bn>0; print('bucu tanpa sampel',(~ok).sum()); LP=lapis(Fw[(Fw[:,0]!=Fw[:,1])&(Fw[:,1]!=Fw[:,2])&(Fw[:,2]!=Fw[:,0])],len(w0))
    for _ in range(30):
        if ok.all(): break
        k=LP@ok.astype(float); v=LP@(y*ok); q=~ok&(k>0); y[q]=v[q]/k[q]; ok=ok|q
    np.savez('lipat.npz',y=y)
