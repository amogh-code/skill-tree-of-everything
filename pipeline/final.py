"""Keep the strongest prerequisites, give every idea a subject and a time, attach it to one branch."""
import numpy as np, re, os, json, time, sys
sys.argv=['x']; import dag; from dag import *
import labels as LB
s=P**.7*(.06+.94*rel)*np.where(fld[B],.3,1.0)*np.clip(.66+z*.8,.4,1.12); s[(P<.3)|(P<PR+.03)]=0
@njit(cache=True)
def pk(n,rank,A,B,cand,base_ok):
    """Pearce-Kelly: add an edge (A needs B) only if it closes no loop, repairing the order as we go."""
    m=len(A); ho=np.full(n,-1,np.int64); hi=np.full(n,-1,np.int64); no=np.empty(m,np.int64); ni=np.empty(m,np.int64)
    for e in range(m):
        if base_ok[e]: no[e]=ho[A[e]]; ho[A[e]]=e; ni[e]=hi[B[e]]; hi[B[e]]=e
    mark=np.zeros(n,np.int64); tick=0; added=0; acc=np.zeros(m,np.bool_); stk=np.empty(n,np.int64)
    for e in cand:
        a=A[e];b=B[e]; tick+=1
        if rank[b]>rank[a]:
            # does b (transitively) need a? walk b's needs, staying above rank[a]
            F_=[b]; mark[b]=tick; sp=1; stk[0]=b; bad=False
            while sp and not bad:
                sp-=1; x=stk[sp]; q=ho[x]
                while q>=0:
                    y=B[q]
                    if y==a: bad=True; break
                    if mark[y]!=tick and rank[y]>rank[a]: mark[y]=tick; stk[sp]=y; sp+=1; F_.append(y)
                    q=no[q]
            if bad or len(F_)>20000: continue
            tick+=1; R_=[a]; mark[a]=tick; sp=1; stk[0]=a
            while sp:
                sp-=1; x=stk[sp]; q=hi[x]
                while q>=0:
                    y=A[q]
                    if mark[y]!=tick and rank[y]<rank[b]: mark[y]=tick; stk[sp]=y; sp+=1; R_.append(y)
                    q=ni[q]
            f=np.array(F_); r=np.array(R_); f=f[np.argsort(rank[f])]; r=r[np.argsort(rank[r])]
            pool=np.sort(np.concatenate((rank[f],rank[r]))); allv=np.concatenate((f,r))
            for i in range(len(allv)): rank[allv[i]]=pool[i]
        acc[e]=True; added+=1; no[e]=ho[a]; ho[a]=e; ni[e]=hi[b]; hi[b]=e
    return acc
rank0=np.empty(n,np.int64); rank0[np.argsort(h)]=np.arange(n); down=rank0[B]<rank0[A]
# only the edges that could make the final cut take part
mx=np.zeros(n); np.maximum.at(mx,A,s); big=(s>=np.maximum(.115,.4*mx[A])); base=big&down&(z>.004); up=np.flatnonzero(big&~base&(z>-.1)&(s>.35)); up=up[np.argsort(-(s[up]+z[up]*.6))]
acc=pk(n,rank0,A.astype(np.int64),B.astype(np.int64),up,base); cut=base|acc; print('against the tide',len(up),'kept',acc.sum())
s2=np.where(cut,s,0).astype(np.float64); mx=np.zeros(n); np.maximum.at(mx,A,s2)
keep=(s2>=np.maximum(.115,.4*mx[A])); 
# at most nine per idea
o=np.lexsort((-s2,A)); o=o[keep[o]]; a=A[o]; st=np.r_[True,a[1:]!=a[:-1]]; ix=np.flatnonzero(st); rank=np.arange(len(o))-np.repeat(ix,np.diff(np.r_[ix,len(o)])); o=o[rank<9]
# ideas left with nothing: give them their best link downwards
have=np.zeros(n,bool); have[A[o]]=True; lone=np.flatnonzero(~have); e=np.lexsort((-(P*(.2+.8*rel)),A)); e=e[rank0[B[e]]<rank0[A[e]]]; e=e[(~have[A[e]])&(P[e]>.2)]; f=np.r_[True,A[e][1:]!=A[e][:-1]]; e=e[f]; print('lonely',len(lone),'rescued',len(e))
o=np.r_[o,e]; EA,EB=A[o],B[o]; ES=np.clip(np.maximum(s2[o],.12)*1.55,.1,1); q=np.lexsort((-ES,EA)); EA,EB,ES=EA[q],EB[q],ES[q]
print('edges',len(EA),'mean',len(EA)/n)
# minutes to grasp an idea, fitted to 282 expert time estimates
M=LB.L+'/metacademy-content'; hrs={}
for ln in open(M+'/time_estimates/concepts.txt'):
    t,v=ln.split(); hrs[t]=float(v)
ab=[]
for t,v in hrs.items():
    try: nm=open(f'{M}/concepts/{t}/title.txt').read().strip()
    except Exception: nm=t.replace('_',' ')
    k=LB.term(nm)
    if k>=0: ab.append((k,v))
k=np.array([x[0] for x in ab]); v=np.log(np.array([x[1] for x in ab])); 
Z=np.c_[np.ones(n),np.log1p(F.chars),np.log1p(F.math),F.wl,h,np.log1p(F.fout)]
mu=Z[k].mean(0); sd=Z[k].std(0)+1e-9; mu[0]=0; sd[0]=1; Q=(Z-mu)/sd; Q=np.clip(Q,-3,3)
def fit(i): X=Q[k[i]]; return np.linalg.solve(X.T@X+np.diag([0]+[12.]*5),X.T@v[i])
rng=np.random.default_rng(1); pr=np.empty(len(k)); fold=rng.integers(0,8,len(k))
for j in range(8): pr[fold==j]=Q[k[fold==j]]@fit(fold!=j)
from numpy import corrcoef
rk_=lambda x:np.argsort(np.argsort(x)); print('time model: n',len(k),'spearman (8-fold)',corrcoef(rk_(pr),rk_(v))[0,1].round(3),'typical ratio error',np.exp(np.abs(pr-v).mean()).round(2),'mean-only',np.exp(np.abs(v-v.mean()).mean()).round(2))
hours=1.3*np.exp(.28*(np.log1p(F.chars)-np.log1p(F.chars).mean())); mins=np.clip(hours*60/8,5,18); print('minutes',np.quantile(mins,[.05,.5,.95]).round(1),'hours',np.quantile(hours,[.05,.5,.95]).round(2))
# subjects: words + neighbours + the hand-sorted vital list
S=G_=F.G['sub']; fx=F.G['fix']; p=np.exp(np.clip(S,-6,6)); p/=p.sum(1,keepdims=True); hot=fx>=0; p[hot]=0; p[np.flatnonzero(hot),fx[hot]]=1; p0=p.copy()
Wn=coo_matrix((np.r_[ES,ES*.6],(np.r_[EA,EB],np.r_[EB,EA])),shape=(n,n)).tocsr(); dn=np.asarray(Wn.sum(1)).ravel()+1e-6
for _ in range(6): p=.5*p0+.5*(Wn@p)/dn[:,None]; p[hot]=p0[hot]
sub=p.argmax(1).astype(np.uint8); SUBS=['Mathematics','Physics','Space','Chemistry','Earth','Life','Medicine','Computing','Engineering','Mind','Society','Economics','Philosophy','Language','Arts','History','Everyday']
print(dict(zip(SUBS,np.bincount(sub,minlength=17).tolist())))
# one branch each: the strongest prerequisite, preferring the same subject
bs=ES*np.where(sub[EA]==sub[EB],1.0,.45); par=np.full(n,-1,np.int32); q=np.lexsort((-bs,EA)); f=np.r_[True,EA[q][1:]!=EA[q][:-1]]; q=q[f]; ok=sub[EA[q]]==sub[EB[q]]; par[EA[q[ok]]]=EB[q[ok]]
print('roots of branches',(par<0).sum())
np.savez(D+'/final.npz',EA=EA,EB=EB,ES=ES,sub=sub,par=par,mins=mins,hours=hours,h=h)
ixn_=F.name.index
# ancestors
off=np.searchsorted(EA,np.arange(n+1)); 
_a,_b=ixn_('General relativity'),ixn_('Special relativity'); e_=np.flatnonzero((A==_a)&(B==_b)); print('GR->SR',P[e_],PR[e_],rel[e_],s[e_],z[e_])
def anc(a):
    seen={a}; stq=[a]
    while stq:
        x=stq.pop()
        for b in EB[off[x]:off[x+1]]:
            if b not in seen: seen.add(int(b)); stq.append(int(b))
    return seen
sm=rng.choice(n,1500); L_=[len(anc(int(x))) for x in sm]; print('ancestors',np.quantile(L_,[.1,.5,.9,.99,1]))
ixn={x:i for i,x in enumerate(F.name)}
for q in ['Special relativity','Quantum mechanics','World War I','World War II','Linear algebra','General relativity','Black–Scholes equation','Transformer (deep learning)','Sourdough','French Revolution','Calculus','Raga']:
    x=ixn[q]; print(q,len(anc(x)),round(mins[x],1),SUBS[sub[x]],[(F.name[b],round(float(w),2)) for b,w in zip(EB[off[x]:off[x+1]],ES[off[x]:off[x+1]])])
