"""Which articles are ideas or skills a person could learn? A small linear model trained from scratch on hashed words."""
import numpy as np, pyarrow.parquet as pq, json, glob, re, time, sys
from numba import njit
from hashlib import blake2b
D='work'; t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
T=pq.read_table(D+'/slim.parquet')
N=T.num_rows; name=T.column('name').to_pylist(); desc=T.column('desc').to_pylist(); ab=T.column('abstract').to_pylist(); ib=T.column('infobox').to_pylist()
log('loaded',N)
R=T.column('row').to_numpy(); r2s=np.full(7182883,-1,np.int32); r2s[R]=np.arange(N)
V={}
for f in glob.glob(D+'/vital/?.json'): V.update(json.load(open(f)))
row={n:i for i,n in enumerate(name)}
json.dump({n:v for n,v in V.items()},open(D+'/vital.json','w'))
BADSEC=re.compile(r'fiction|novel|films?\b|television|albums|songs|paintings|sculpture_|poems|plays\b|magazine|newspaper|companies|compan|organizations|video games|specific|franchise|toys|structures|buildings|bridges|canals|museums|universit|schools|character|newspapers|journals|websites|brands|aircraft|ships|dogs|cats|passeri|monocots|acantho|asterids|rosids|constellations|moons|asteroids|stars and|individual|countr|cities|rivers|islands|mountain|languages|ethnic|alphabets|legendary|deities|figures|sagas|epics|scripts|cars|automobiles|satellites|airports|stadium|sports teams|leagues|competitions|events|awards|non-fiction',re.I)
GOOD={'Mathematics','Physical sciences','Biology and health sciences','Technology','Society and social sciences','Philosophy and religion','Arts','Everyday life','History'}
y=np.full(N,-1,np.int8)
for n,v in V.items():
    i=row.get(n)
    if i is None: continue
    if v['topic'] in ('People','Geography'): y[i]=0
    elif BADSEC.search(v.get('section') or ''): y[i]=-1
    elif v['topic'] in GOOD: y[i]=1
log('vital pos',(y==1).sum(),'neg',(y==0).sum())
zz=np.load(D+'/hash2row.npz'); HH=zz['h']; NR=np.load(D+'/rowmap.npz')['node'][zz['r']]
def art(t):
    t=re.sub(r'\([^)]*\)','',t).strip().replace(' ','_')
    if len(t)<3: return -1
    h=np.uint64(int.from_bytes(blake2b((t[0].upper()+t[1:]).encode(),digest_size=8).digest(),'little')); j=np.searchsorted(HH,h); return int(r2s[NR[j]]) if j<len(HH) and HH[j]==h and NR[j]>=0 else -1
J=json.load(open(D+'/openstax_terms.json'))['terms']; add=0
for t in J:
    if t['g'] and t['mean'] and 'history' not in t['book'] and 'political' not in t['book']:
        i=art(t['term'])
        if i>=0 and y[i]==-1 and 'Topics referred' not in (desc[i] or ''): y[i]=1; add+=1
log('textbook positives',add)
rng=np.random.default_rng(7)
r=rng.choice(N,60000,replace=False); y[r[(y[r]==-1)]]=0
tok=re.compile(r"[a-z0-9]+|\(")
NB=1<<20
def feats(i):
    f=[]; d=(desc[i] or '').lower(); a=(ab[i] or '')[:260].lower(); n=name[i]
    w=tok.findall(d); f+=['d:'+x for x in w]+['D:'+x+'_'+z for x,z in zip(w,w[1:])]
    if w: f+=['dl:'+w[-1],'df:'+w[0]]
    else: f.append('nodesc')
    f.append('ib:'+(ib[i] or '-').lower())
    w2=tok.findall(a); 
    f+=['a:'+x for x in w2[:40]]
    # the verb phrase right after the title: "is a", "was an", "is the study of"
    m=re.search(r'\b(is|are|was|were|refers|describes|means)\b(.{0,60})',a)
    if m: q=tok.findall(m.group(0)); f+=['v:'+'_'.join(q[:3]),'v2:'+'_'.join(q[:2]),'v4:'+'_'.join(q[:4])]
    nt=n.split(' '); f.append(f'nt:{min(6,len(nt))}')
    low=sum(1 for x in nt[1:] if x[:1].islower()); cap=sum(1 for x in nt[1:] if x[:1].isupper())
    f.append(f'cap:{min(cap,3)}'); f.append(f'low:{min(low,3)}')
    # does the title appear in lower case inside its own abstract? names do not
    c=re.sub(r' \(.*','',n); aa=ab[i] or ''
    f.append('lc1' if (len(c)>2 and (c[0].lower()+c[1:]) in aa) else 'lc0')
    if any(ch.isdigit() for ch in n): f.append('dig')
    if '(' in n: f.append('par:'+n[n.rfind('(')+1:-1].lower())
    f.append('nl:'+(nt[-1].lower())); f.append('n1:'+nt[0].lower())
    return f
def hsh(s): return int.from_bytes(blake2b(s.encode(),digest_size=4).digest(),'little')&(NB-1)
from functools import lru_cache
hsh=lru_cache(maxsize=4_000_000)(hsh)
def mat(ix):
    P=[0];I=[]
    for i in ix: 
        I.extend(sorted({hsh(x) for x in feats(i)})); P.append(len(I))
    return np.array(P,np.int64),np.array(I,np.int32)
@njit(cache=True)
def train(P,I,y,w,ep,lr,l2,NB,seed):
    np.random.seed(seed); W=np.zeros(NB); G=np.full(NB,1e-6); b=0.0; n=len(y)
    for e in range(ep):
        for k in np.random.permutation(n):
            s=b; a=P[k]; z=P[k+1]; nn=1/np.sqrt(max(1,z-a))
            for q in range(a,z): s+=W[I[q]]*nn
            p=1/(1+np.exp(-s)); g=(p-y[k])*w[k]
            b-=lr*0.05*g
            for q in range(a,z):
                j=I[q]; gg=g*nn+l2*W[j]; G[j]+=gg*gg; W[j]-=lr*gg/np.sqrt(G[j])
    return W,b
@njit(cache=True)
def score(P,I,W,b):
    n=len(P)-1; o=np.empty(n,np.float32)
    for k in range(n):
        s=b; a=P[k]; z=P[k+1]; nn=1/np.sqrt(max(1,z-a))
        for q in range(a,z): s+=W[I[q]]*nn
        o[k]=s
    return o
ix=np.flatnonzero(y>=0); rng.shuffle(ix); P,I=mat(ix); Y=y[ix].astype(float)
w=np.where(Y>0,1.0,1.0); cut=int(len(ix)*.85)
W,b=train(P[:cut+1],I,Y[:cut],w[:cut],6,.3,1e-6,NB,1)
s=score(P[cut:]-0,I,W,b); yt=Y[cut:]
o=np.argsort(-s); tp=np.cumsum(yt[o]); 
from math import exp
for th in (-1,0,1): q=s>th; print('thr',th,'P',(yt[q]).mean().round(3),'R',(yt[q].sum()/yt.sum()).round(3))
W,b=train(P,I,Y,w,6,.3,1e-6,NB,1); np.savez(D+'/concept_model.npz',W=W.astype(np.float32),b=b); log('trained')
import pickle; np.save(D+'/w_b.npy',np.r_[b])
