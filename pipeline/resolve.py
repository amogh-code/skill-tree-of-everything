"""Resolve link hashes to article rows, one unique (source,target) pair per line with its strongest position."""
import numpy as np, time, sys, os
D='work'; E=D+'/ext'
z=np.load(D+'/hash2row.npz'); HH=z['h']; RR=z['r']; m=np.load(D+'/rowmap.npz'); base=m['base']; node=m['node']
NR=node[RR]
def run(k):
    t=time.time(); out=f'{E}/res_{k}.npz'
    if os.path.exists(out): return
    z=np.load(f'{E}/links_{k}.npz'); s=node[base[k]+z['src']]; h=z['h']
    j=np.searchsorted(HH,h); j[j==len(HH)]=0; ok=(HH[j]==h)&(s>=0)
    tg=NR[j]; ok&=(tg>=0)&(tg!=s); s=s[ok]; tg=tg[ok]; pos=z['pos'][ok]; sec=z['sec'][ok]; kind=z['kind'][ok]; off=z['off'][ok]
    key=(s.astype(np.int64)<<32)|tg; o=np.argsort(key,kind='stable'); key=key[o]; f=np.r_[True,key[1:]!=key[:-1]]; ix=np.flatnonzero(f)
    cnt=np.minimum(np.diff(np.r_[ix,len(key)]),255).astype(np.uint8)
    body=(kind[o]<2)
    see=np.maximum.reduceat((kind[o]==2).astype(np.uint8),ix)|(np.maximum.reduceat(body.astype(np.uint8),ix)<<1)
    np.savez(out,s=(key[ix]>>32).astype(np.int32),t=(key[ix]&0xffffffff).astype(np.int32),pos=np.minimum.reduceat(pos[o],ix),sec=np.minimum.reduceat(sec[o],ix),off=np.minimum.reduceat(off[o],ix),cnt=cnt,flag=see)
    print(k,len(h),ok.mean().round(3),len(ix),round(time.time()-t,1),flush=True)
for k in sys.argv[1:]: run(int(k))
