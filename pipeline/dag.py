"""3.6 million scored links -> one acyclic tree of what-needs-what."""
import numpy as np, re, feats as F, time, sys, json
from scipy.sparse import csr_matrix, coo_matrix; from scipy.sparse.linalg import cg, LinearOperator
from numba import njit
D=F.D; n=F.n; P=np.load(D+'/edge_p.npy'); A,B=F.s,F.t; t0=time.time()
rk=F.LK[:0]
def rev():
    k=B.astype(np.int64)*n+A; j=np.searchsorted(F.LK,k); j[j==len(F.LK)]=0; h=F.LK[j]==k; return np.where(h,P[j],0.25*P)
# where a textbook or an expert settles it, that beats the model
TP=np.load(D+'/train_pairs.npy'); tk=(TP[:,0]*n+TP[:,1]).astype(np.int64); j=np.searchsorted(F.LK,tk); j[j==len(F.LK)]=0; q=F.LK[j]==tk; j=j[q]; yy=TP[q,2]; ww=TP[q,3]
P=P.astype(np.float64); hard=ww>=1; P[j[hard&(yy==1)]]=np.maximum(P[j[hard&(yy==1)]],.9); P[j[hard&(yy==0)]]*=.15
P[j[~hard&(yy==1)]]+=.13; P[j[~hard&(yy==0)]]-=.13; P=np.clip(P,.01,.99); print('settled by teaching evidence',len(j))
PR=rev()
try: I=np.load(D+'/edge_r.npy')
except Exception: I=F.inter(A,B,F.op,F.t,F.ip,F.it,F.wt,n); np.save(D+'/edge_r.npy',I)
# how deep each idea sits: least-squares potential over every pairwise "needs" score (HodgeRank)
y=np.clip(P-PR,-1,1); w=np.abs(P-PR)*(1-np.clip(I[:,5],0,1)*.6)+.02
W=coo_matrix((w,(A,B)),shape=(n,n)).tocsr(); W=W+W.T; dg=np.asarray(W.sum(1)).ravel()+.05
rhs=np.bincount(A,weights=w*y,minlength=n)-np.bincount(B,weights=w*y,minlength=n)
h,_=cg(LinearOperator((n,n),matvec=lambda v:dg*v-W@v),rhs,rtol=1e-5,maxiter=400); print('potential',round(time.time()-t0,1),np.quantile(h,[0,.05,.5,.95,1]).round(2))
np.save(D+'/depth_h.npy',h)
# how much of A is really about B
cl=np.sqrt(F.clickf(A,B)); mx=np.maximum.reduceat(cl,F.op[:-1][F.od>0]); M=np.zeros(n); M[F.od>0]=mx; cr=cl/np.maximum(M[A],4)
sim=np.clip(1-I[:,5],0,1); L=F.linkf(A,B); lead=(L[:,3]<np.log1p(5000)-1e-3)*(1-.06*L[:,3]); first=L[:,4]; tf=np.minimum(L[:,5]/np.log(6),1)
rel=np.clip(.42*sim**1.5*1.35+.27*cr+.17*lead+.06*first+.12*tf,0,1)
FIELD=re.compile(r'^(mathematics|physics|chemistry|biology|economics|science|engineering|philosophy|psychology|sociology|history|statistics|computing|computer science|medicine|technology|art|the arts|literature|law|politics|religion|music|language|linguistics|geography|geology|astronomy|natural science|social science|humanities|academic discipline|theory|concept|information|research|education|culture|society|human|world|universe|nature|earth|knowledge|logic|life|health|disease|cancer|sun|moon|computer|software|book|film|television|internet|game|sport|food|water|time|mathematician|physicist|scientific method|observation|experiment|terminology|jargon|abbreviation|acronym|encyclopedia|english language|french language|german language|latin|ancient greek|greek language|greek alphabet|christianity|islam|judaism|hinduism|buddhism|united nations|european union|world war i|world war ii|cold war|soviet union|roman empire|ottoman empire|covid-19 pandemic|industrial revolution|renaissance|middle ages|age of enlightenment|classical antiquity|nobel prize.*|slang|race .*|.*ethnic.*|astronomer|philosopher|chemist|engineer|biologist|programmer|architecture|agriculture|manufacturing|trade|industry|government|state \(polity\)|population|nation|city|country)$',re.I)
fld=np.array([bool(FIELD.match(x)) for x in F.name]); same=None
BR=re.compile(r'\b(history|list|outline|timeline|glossary) of\b',re.I)
s=P*(.18+.82*rel)*np.where(fld[B],.35,1.0)
z=(h[A]-h[B]); s*=np.clip(.55+z*.9,0,1.15); s[(P<.3)|(P<PR)]=0
def show(qs):
    ix={x:i for i,x in enumerate(F.name)}
    for q in qs:
        a=ix.get(q); 
        if a is None: print('??',q); continue
        e=np.arange(F.op[a],F.op[a+1]); o=e[np.argsort(-s[e])][:11]; print(q,round(h[a],2),'|',', '.join(f'{F.name[B[i]]} {s[i]:.2f}' for i in o))
if __name__=='__main__':
    show(['General relativity','Black–Scholes equation','CRISPR gene editing','Sourdough','Fourier transform','Calculus','Compiler','Chess opening','Raga','World War I','Photosynthesis','Transformer (deep learning)','Quantum mechanics','Knitting','Inflation','Derivative','Existentialism','Vaccine','Black hole','Backpropagation','Linear algebra','Eigenvalues and eigenvectors','Special relativity','Spacetime','French Revolution','Blockchain','Guitar chord','Jazz','Democracy','Yoga','Nuclear fusion','Bayes\' theorem','Vector space','Addition','Number','Atom','Cell (biology)'])
    np.savez(D+'/edge_s.npz',s=s.astype(np.float32),h=h)
