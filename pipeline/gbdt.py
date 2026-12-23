"""Gradient-boosted trees, from scratch: histogram splits, logistic loss, example weights."""
import numpy as np
from numba import njit, prange
@njit(cache=True,parallel=True)
def hist(X,idx,g,h,F,nb):
    H=np.zeros((F,nb,2))
    for f in prange(F):
        for i in idx: b=X[i,f]; H[f,b,0]+=g[i]; H[f,b,1]+=h[i]
    return H
@njit(cache=True)
def best(H,lam,minh,mask):
    F,nb,_=H.shape; bg=0.0;bf=-1;bb=-1
    for f in range(F):
        if not mask[f]: continue
        G=H[f,:,0].sum(); W=H[f,:,1].sum(); gl=0.0;hl=0.0; base=G*G/(W+lam)
        for b in range(nb-1):
            gl+=H[f,b,0]; hl+=H[f,b,1]
            if hl<minh or W-hl<minh: continue
            v=gl*gl/(hl+lam)+(G-gl)**2/(W-hl+lam)-base
            if v>bg: bg=v;bf=f;bb=b
    return bg,bf,bb
class GBDT:
    def __init__(s,trees=300,leaves=31,lr=.06,lam=5.,minh=8.,col=.6,row=.7,bins=64,seed=0): s.__dict__.update(locals())
    def binx(s,X): return np.stack([np.searchsorted(c,X[:,f],side='left') for f,c in enumerate(s.cuts)],1).astype(np.uint8)
    def fit(s,X,y,w):
        rng=np.random.default_rng(s.seed); F=X.shape[1]
        s.cuts=[np.unique(np.quantile(X[:,f],np.linspace(0,1,s.bins+1)[1:-1])) for f in range(F)]
        B=s.binx(X); p0=(y*w).sum()/w.sum(); s.base=np.log(p0/(1-p0)); m=np.full(len(y),s.base); s.T=[]; s.gain=np.zeros(F)
        for k in range(s.trees):
            p=1/(1+np.exp(-m)); g=(p-y)*w; h=np.maximum(p*(1-p),1e-6)*w; rows=np.flatnonzero(rng.random(len(y))<s.row); mask=rng.random(F)<s.col
            nodes=[dict(i=rows)]; feat=[-1];thr=[0];L=[-1];R=[-1];val=[-g[rows].sum()/(h[rows].sum()+s.lam)]
            H=hist(B,rows,g,h,F,s.bins); fr=[(best(H,s.lam,s.minh,mask),0,rows,H)]
            nl=1
            while nl<s.leaves and fr:
                j=max(range(len(fr)),key=lambda q:fr[q][0][0]); (gn,f,b),nd,ix,H=fr.pop(j)
                if f<0 or gn<=1e-6: break
                s.gain[f]+=gn; go=B[ix,f]<=b; il,ir=ix[go],ix[~go]
                if len(il)<len(ir): HL=hist(B,il,g,h,F,s.bins); HR=H-HL
                else: HR=hist(B,ir,g,h,F,s.bins); HL=H-HR
                feat[nd]=f;thr[nd]=b
                for q,(ii,HH) in enumerate(((il,HL),(ir,HR))):
                    c=len(feat); feat.append(-1);thr.append(0);L.append(-1);R.append(-1);val.append(-g[ii].sum()/(h[ii].sum()+s.lam)); (L if q==0 else R)[nd]=c
                    fr.append((best(HH,s.lam,s.minh,mask),c,ii,HH))
                nl+=1
            t=tuple(np.array(a) for a in (feat,thr,L,R,val)); s.T.append(t); m+=s.lr*walk(B,*t)
        return s
    def predict(s,X):
        B=s.binx(X); m=np.full(len(X),s.base)
        for t in s.T: m+=s.lr*walk(B,*t)
        return 1/(1+np.exp(-m))
@njit(cache=True,parallel=True)
def walk(B,feat,thr,L,R,val):
    o=np.empty(len(B))
    for i in prange(len(B)):
        k=0
        while feat[k]>=0: k=L[k] if B[i,feat[k]]<=thr[k] else R[k]
        o[i]=val[k]
    return o
def auc(y,p):
    o=np.argsort(p); r=np.empty(len(p)); r[o]=np.arange(len(p)); u,inv=np.unique(p,return_inverse=True); r=(np.bincount(inv,weights=r)/np.bincount(inv))[inv]+1
    P=y.sum(); return (r[y==1].sum()-P*(P+1)/2)/(P*(len(y)-P))
