"""Compare the two Mira runs. Render projected poses from their own joint curves."""
import argparse, csv, json
from pathlib import Path
import base64
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from solve_clip import ROOT, cv2, steer_mira, raster, look, frames

fonts=ROOT.parent/'dist/inspector/vendor'
def face(size,weight=600,mono=False):
    font=ImageFont.truetype(str(fonts/('PlexMono.ttf' if mono else 'InstrumentSans.ttf')), size)
    if not mono:
        try:font.set_variation_by_axes([100,weight])
        except (ValueError,OSError):pass
    return font


def result(path,s):
    with np.load(path/'motion.npz',allow_pickle=False) as a:
        params = a['params']
        if tuple(a['param_names']) != tuple(s.b.keys) or params.shape != s.q.shape:
            raise ValueError('Use the same Mira kick and 22-joint rig for both solves.')
    with open(path/'scores.csv',encoding='utf-8-sig')as f:
        scores=np.full((2,s.T),np.nan)
        for r in csv.DictReader(f):
            scores[int(r['view']),int(r['frame'])]=float(r['iou'])
    if not np.isfinite(scores).all():raise ValueError('The two cameras need complete scores.')
    s.b.evaluate(params,False)
    return (s.b.G.copy(),s.b.P.copy()),scores


def record(folder,subset,width=512):
    s=steer_mira()
    a,b=result(folder/'mira-front',s),result(folder/'mira',s)
    h=round(width*1.125)
    stage=raster.Body(look(s),width,h,2)
    groups={}
    for j,v in enumerate(s.obs):
        for i,video in frames(v,subset):
            row=[cv2.resize(video,(width,h),interpolation=cv2.INTER_AREA)]
            for (G,P),score in [a,b]:
                pose=stage.render(**v.at(i),G=G[i],joints=P[i],unlit=.47)
                row.append(raster.studio(pose,bg=(218,218,220),gradient=3.5))
            groups.setdefault(i,[]).append(row)
    stage.close()
    return groups,np.stack([a[1],b[1]])


def card(rows,scores,i):
    """Phone-readable print with frame values and a whole-take check."""
    S=512; gap=9; edge=39; W=2*edge+3*S+2*gap
    h=510; bar=82
    sheet=Image.new('RGB',(W,1584),'#101115')
    draw=ImageDraw.Draw(sheet)
    white='#f8f7f3';ink='#999ea9';green='#93efcb';orange='#ffbb83'
    def write(x,y,s,p=36,cl=white,weight=600,anchor='lm',mono=False):
        draw.text((x,y),s,fill=cl,font=face(p,weight,mono),anchor=anchor)
    write(edge,72,'What one camera misses',78,weight=680)
    write(W-edge,78,'MIRA   /   %03d'%i,33,cl=green,anchor='rm',mono=True)
    write(edge,157,'The same kick, fitted twice. Scores show silhouette overlap on this frame.',40,cl='#c1c4cb',weight=440)
    for j,cap in enumerate(('AI reference','Front only','Front + side')):
        left=edge+j*(S+gap)
        write(left+S//2,249,cap,45,anchor='mm',weight=640)
        for v,base in enumerate([304,909]):
            strip=Image.fromarray(rows[v][j]).crop((0,39,S,39+h))
            sheet.paste(strip,(left,base))
            if j:
                val=scores[j-1,v,i]
                write(left+S//2,base+h+39,f'{val*100:.1f}%',54,
                      green if val>=.80 else orange,638,anchor='mm')
            else:
                write(left+S//2,base+h+40,['Front view','Side view'][v],40,anchor='mm')
    draw.line((edge,1505,W-edge,1505),fill='#36383f',width=2)
    write(edge,1540,'Mean side overlap across all %d frames'%scores.shape[-1],35,cl='#c9cbd2',weight=480)
    a,b=scores[:,1].mean(1)
    write(W-edge,1540,f'{a*100:.1f}%    to    {b*100:.1f}%',40,cl=white,anchor='rm',weight=600)
    return sheet


def inline(rgb):
    ok,data=cv2.imencode('.webp',cv2.cvtColor(rgb,cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,84])
    if not ok:raise RuntimeError('WebP encoding failed')
    return 'data:image/webp;base64,'+base64.b64encode(data).decode('ascii')


def interactive(groups,scores,dest,start):
    template=(ROOT/'depth.html').read_text(encoding='utf-8-sig')
    frameset=[]
    for i in range(scores.shape[2]):
        group=groups[i]
        # Package both camera rows separately so the viewer can stack them.
        frameset.append([inline(np.hstack([p[38:-18]for p in row]))for row in group])
    for key,data in [('%%IMAGES%%',frameset),('%%SCORES%%',scores.round(6).tolist()),('%%START%%',start)]:
        assert key in template
        template=template.replace(key,json.dumps(data,separators=(',',':')))
    dest.write_text(template,encoding='utf-8')


def main():
    cmd=argparse.ArgumentParser(description=__doc__)
    cmd.add_argument('--results',default=ROOT.parent/'results',type=Path,help='Parent of mira/ and mira-front/')
    cmd.add_argument('--out',type=Path,default=ROOT.parent/'results/depth')
    cmd.add_argument('--frame',type=int,default=51)
    cmd.add_argument('--interactive',action='store_true',help='Also build a local HTML with every frame.')
    a=cmd.parse_args()
    if not 0<=a.frame<121:cmd.error('Frame must be 0–120.')
    a.out.mkdir(exist_ok=True,parents=True)
    groups,scores=record(a.results,[a.frame])
    print('Mean silhouette IoU per fit and camera',scores.mean(axis=2))
    card(groups[a.frame],scores,a.frame).save(a.out/'depth.jpg',quality=96,subsampling=0)
    if a.interactive:
        groups,scores=record(a.results,range(scores.shape[2]),width=352)
        interactive(groups,scores,a.out/'Depth.html',a.frame)
if __name__=='__main__':main()

