"""Teaching evidence -> labelled pairs (A, B, is B needed for A?, weight, group). Test sets are kept apart and never trained on."""
import numpy as np, json, re, pyarrow.parquet as pq, collections, csv, os, glob
from hashlib import blake2b
from urllib.parse import unquote
D='work'; L=D+'/labels'
def h64(s): return int.from_bytes(blake2b(s.encode(),digest_size=8).digest(),'little')
z=np.load(D+'/hash2row.npz'); HH=z['h']; NR=np.load(D+'/rowmap.npz')['node'][z['r']]
G=np.load(D+'/cgraph.npz'); ids=G['ids']; n=len(ids); c=np.full(7182883,-1,np.int32); c[ids]=np.arange(n)
def art(t):
    t=t.strip().replace(' ','_'); 
    if not t: return -1
    t=t[0].upper()+t[1:]; h=np.uint64(h64(t)); j=np.searchsorted(HH,h)
    return int(NR[j]) if j<len(HH) and HH[j]==h else -1
def look(t):
    a=art(t); return int(c[a]) if a>=0 else -1
def term(t):
    t=re.sub(r'\([^)]*\)','',t).strip().strip('.,;:'); 
    for q in (t,t.lower(),t[:-1] if t.endswith('s') else None,(t[:-3]+'y') if t.endswith('ies') else None):
        if q:
            r=look(q)
            if r>=0: return r
    return -1
if __name__=='__main__':
    rng=np.random.default_rng(5); out=[]   # A,B,y,w,group
    J=json.load(open(D+'/openstax_terms.json')); by=collections.defaultdict(list)
    for t in J['terms']: by[t['book']].append(t)
    linked=set((G['s'].astype(np.int64)*n+G['t']).tolist())
    stat=collections.Counter()
    for gi,(b,ts) in enumerate(sorted(by.items())):
        first={}; surf={}
        for t in ts:
            k=term(t['term'])
            if k<0: continue
            stat['mapped']+=1
            if k not in first or t['pos']<first[k]: first[k]=t['pos']
            s=re.sub(r'\([^)]*\)','',t['term']).strip().lower()
            if len(s)>3: surf[s]=k
        if len(surf)<15: continue
        rx=re.compile(r'\b('+'|'.join(sorted(map(re.escape,surf),key=len,reverse=True))+r')(?:s|es)?\b')
        men=set()
        for t in ts:
            if not t['mean']: continue
            k=term(t['term'])
            if k<0: continue
            for m in rx.findall(t['mean'].lower()):
                q=surf[m]
                if q!=k: men.add((k,q))
        P=set()
        for a,q in men:
            if (q,a) in men: continue
            out.append((a,q,1,1.0,gi)); out.append((q,a,0,1.0,gi)); P.add((a,q)); P.add((q,a)); stat['def']+=1
        ks=list(first)
        for a in ks:
            for q in ks:
                if a==q or (a,q) in P: continue
                l=a*n+q in linked; d=first[a]-first[q]
                if l and d<=-3: out.append((a,q,0,.6,gi)); stat['later']+=1
                elif l and d>=3: out.append((a,q,1,.35,gi)); stat['earlier']+=1
        for _ in range(len(ks)*3):
            a,q=rng.choice(len(ks),2,replace=False); a,q=ks[a],ks[q]
            if (a,q) not in P and a*n+q not in linked: out.append((a,q,0,.7,gi)); stat['unrelated']+=1
    # Metacademy: explicit expert dependencies
    M=L+'/metacademy-content/concepts'; mp={}; dep={}
    for d in sorted(os.listdir(M)):
        try: t=open(f'{M}/{d}/title.txt').read().strip()
        except Exception: t=d.replace('_',' ')
        k=term(t); k=k if k>=0 else term(d.replace('_',' '))
        mp[d]=k
        try: dep[d]=[x.strip().replace('-','_') for x in re.findall(r'^tag:\s*(\S+)',open(f'{M}/{d}/dependencies.txt').read(),re.M)]
        except Exception: dep[d]=[]
    def clo(d,seen=None):
        seen=set() if seen is None else seen
        for q in dep.get(d,()):
            if q not in seen: seen.add(q); clo(q,seen)
        return seen
    C={d:clo(d) for d in dep}; g=100; ds=[d for d in dep if mp[d]>=0]; stat['metacademy']=len(ds)
    for d in ds:
        for q in ds:
            if mp[d]==mp[q]: continue
            if q in dep[d]: out.append((mp[d],mp[q],1,1.2,g)); out.append((mp[q],mp[d],0,1.2,g))
            elif q in C[d]: out.append((mp[d],mp[q],1,.4,g)); out.append((mp[q],mp[d],0,.4,g))
            elif d not in C[q] and (mp[d]*n+mp[q] in linked or rng.random()<.02): out.append((mp[d],mp[q],0,.8,g))
    A=np.array(out); u,ix=np.unique(A[:,0]*n+A[:,1],return_index=True); A=A[np.sort(ix)]
    np.save(D+'/train_pairs.npy',A); print(stat); print('train pairs',len(A),'positive',A[:,2].mean())
    # ---- held-out expert test sets
    T={}
    for d in ('data_mining','geometry','physics','precalculus'):
        pre=set(open(f'{L}/AL-CPL-dataset/data/{d}.preqs').read().split('\n')); R=[]; tot=0
        for ln in open(f'{L}/AL-CPL-dataset/data/{d}.pairs').read().split('\n'):
            if not ln: continue
            r=next(csv.reader([ln])); tot+=1; a,b=look(r[0]),look(r[1])
            if a>=0 and b>=0: R.append((a,b,int(ln in pre)))
        T['AL-CPL '+d.replace('_',' ')]=R; print(d,tot,len(R))
    for d in ('CS','MATH'):
        R=[];tot=0
        for f,y in (('edges',1),('edges_neg',0)):
            for ln in open(f'{L}/RefD-dataset/Course/{d}.{f}').read().split('\n'):
                r=ln.split('\t')
                if len(r)<2: continue
                tot+=1; a,b=look(r[0]),look(r[1])
                if a>=0 and b>=0: R.append((a,b,y))
        T['Course '+d]=R; print('course',d,tot,len(R))
    tp={}
    for r in csv.reader(open(L+'/LectureBank/LB-Paper/208topics.csv')):
        u=unquote(r[2].split('/wiki/')[-1].split('#')[0]) if len(r)>2 else ''; k=look(u); tp[r[0]]=k if k>=0 else term(r[1])
    R=[];tot=0
    for r in csv.reader(open(L+'/LectureBank/LB-Paper/prerequisite_annotation.csv')):
        tot+=1; a,b=tp.get(r[0],-1),tp.get(r[1],-1)
        if a>=0 and b>=0 and a!=b: R.append((b,a,int(r[2])))   # column 1 is needed for column 2
    T['LectureBank']=R; print('lecturebank',tot,len(R),sum(r[2] for r in R))
    json.dump(T,open(D+'/test_pairs.json','w'))
