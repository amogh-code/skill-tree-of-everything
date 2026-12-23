"""The links the planner walks: the strongest ten or fewer per idea. Two-way pairs are allowed here; the planner untangles them inside each route."""
import sys; sys.argv=['x']
from dag import *
import pyarrow.parquet as pq
z=h[A]-h[B]
VAGUE=re.compile(r'^(science|knowledge|theory|concept|information|research|human|world|universe|nature|life|society|culture|education|encyclopedia|terminology|jargon|abbreviation|acronym|academic discipline|humanities|scientific method|observation|experiment|slang|book|film|television|time|mathematician|physicist|astronomer|philosopher|chemist|engineer|biologist|programmer|mathematics|physics|chemistry|biology|.* language|greek alphabet|latin|ancient greek|population|nation|city|country|university of .*|.* times|npr|.* university|library of congress|nobel prize.*)$',re.I)
fv=np.array([.3 if VAGUE.match(x) else .55 if y else 1. for x,y in zip(F.name,fld)])
s2=P**.7*(.06+.94*rel)*fv[B]*np.clip(1+.35*z,.8,1.08); s2[(P<.3)|(P<PR+.03)]=0
mx=np.zeros(n); np.maximum.at(mx,A,s2); keep=np.flatnonzero(s2>=np.maximum(.14,.32*mx[A])); keep=keep[np.lexsort((-s2[keep],A[keep]))]
a=A[keep]; ix=np.flatnonzero(np.r_[True,a[1:]!=a[:-1]]); rank=np.arange(len(a))-np.repeat(ix,np.diff(np.r_[ix,len(a)])); o=keep[rank<10]
have=np.zeros(n,bool); have[A[o]]=True; s3=P*(.2+.8*rel); e=np.lexsort((-s3,A)); e=e[(~have[A[e]])&(P[e]>.2)&(P[e]>PR[e])]; e=e[np.r_[True,A[e][1:]!=A[e][:-1]]]; o=np.r_[o,e]
S=np.clip(np.maximum(s2[o],.1)*1.3,.05,1); q=np.lexsort((-S,A[o])); print('links',len(o),'per idea',len(o)/n,'none',n-len(np.unique(A[o])))
np.savez(F.D+'/needs.npz',EA=A[o][q],EB=B[o][q],ES=S[q])
