"""Badan + jubah yang sudah jatuh + lengan + kepala bersanggul -> medan jarak untuk kain kepala. badan2.py jubah.npz out.npz"""
import sys; from jahit import *
B=np.load('bahagian.npz'); g=lambda *n:[(B['V|'+k],B['F|'+k]) for k in n]; G=np.load(sys.argv[1]); X=G['X']; F=muka(X,True); T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); V=X.reshape(-1,3)
X_,Y_,Z_=grid_axes(); sg=(X_[:,None,None]/.058)**2+((Y_[None,:,None]-.040)/.060)**2+((Z_[None,None]-1.525)/.062)**2<1
extra=[(np.load(f)['X'].reshape(-1,3),(lambda q:np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]))(muka(np.load(f)['X'],True))) for f in sys.argv[3:]]
C=isi(kulit=g('Lengan','Lengan.001','Manset','Manset.001','Tangan','Tangan.001')+extra,hull=[g('Wajah dan leher','Kopiah'),g('Kolar'),[(V,T)]],extra=sg,tutup=5)
np.savez(sys.argv[2],sd=jarak(C),lo=LO,H=H,Bingkai=B['B|Bingkai'],Bingkai_001=B['B|Bingkai.001'],Bingkai_002=B['B|Bingkai.002']); print('badan2 siap')
