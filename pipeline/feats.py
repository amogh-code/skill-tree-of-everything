"""Everything the engine looks at when it asks: do you need B before A?"""
import numpy as np, re, pyarrow.parquet as pq
from numba import njit, prange
D='work'
G=np.load(D+'/cgraph.npz'); n=len(G['ids']); s=G['s'].astype(np.int32); t=G['t'].astype(np.int32)
op=np.searchsorted(s,np.arange(n+1)).astype(np.int64)
o=np.lexsort((s,t)); it=s[o]; ip=np.searchsorted(t[o],np.arange(n+1)).astype(np.int64)
cnt=G['cnt'].astype(np.float32); od=np.diff(op); idg=np.diff(ip)
idf=np.log(n/(1+idg)).astype(np.float32); wt=cnt**.5*idf[t]
T=pq.read_table(D+'/ideas.parquet'); name=T.column('name').to_pylist(); desc=[x or '' for x in T.column('desc').to_pylist()]; ab=[(x or '') for x in T.column('abstract').to_pylist()]
s1=T.column('s1').to_numpy(); chars=T.column('chars').to_numpy(); math=T.column('math').to_numpy()
clean=[re.sub(r' \(.*','',x).lower() for x in name]; low=[x.lower() for x in ab]; first=[]
for i in range(n):
    q=int(s1[i]); first.append(low[i][:q+1] if q>0 else low[i][:200])
stem=[c[:-1] if c.endswith('s') and len(c)>4 else c for c in clean]
wl=np.array([np.mean([len(w) for w in a.split()[:120]] or [5]) for a in low],np.float32)
ck=G['ck']; cw=G['cw']; ca=(ck//n).astype(np.int32); cb=(ck%n).astype(np.int32); outc=np.bincount(ca,weights=cw,minlength=n)+20
pop=G['pop'].astype(float); fin=G['full_in'].astype(float); fout=G['full_out'].astype(float)
@njit(cache=True,parallel=True)
def inter(A,B,op,t,ip,it,wt,n):
    m=len(A); R=np.zeros((m,6),np.float32)
    # pairs are sorted by A so each block of equal A reuses one marker row
    st=[0]
    for i in range(1,m):
        if A[i]!=A[i-1]: st.append(i)
    st.append(m); st=np.array(st); nb=len(st)-1; nt=64
    for th in prange(nt):
        mo=np.zeros(n,np.float32); mi=np.zeros(n,np.uint8)
        for k in range(th,nb,nt):
            a=A[st[k]]; tot=0.0
            for e in range(op[a],op[a+1]): mo[t[e]]=wt[e]; tot+=wt[e]
            for e in range(ip[a],ip[a+1]): mi[it[e]]=1
            oa=op[a+1]-op[a]; ia=ip[a+1]-ip[a]
            for i in range(st[k],st[k+1]):
                b=B[i]; c1=0;w1=0.0;c2=0;w2=0.0;tb=0.0;co=0;ci=0
                for e in range(ip[b],ip[b+1]):
                    x=it[e]
                    if mo[x]>0: c1+=1; w1+=mo[x]
                    if mi[x]: ci+=1
                for e in range(op[b],op[b+1]):
                    x=t[e]; tb+=wt[e]
                    if mi[x]: c2+=1; w2+=wt[e]
                    if mo[x]>0: co+=1
                ob=op[b+1]-op[b]; ib=ip[b+1]-ip[b]
                R[i,0]=c1/max(1,oa); R[i,1]=c2/max(1,ob); R[i,2]=w1/max(1e-6,tot); R[i,3]=w2/max(1e-6,tb)
                R[i,4]=co/max(1,oa+ob-co)
                R[i,5]=(np.log(max(ia,ib)+1)-np.log(ci+1))/(np.log(n)-np.log(min(ia,ib)+1)+1e-6)
            for e in range(op[a],op[a+1]): mo[t[e]]=0
            for e in range(ip[a],ip[a+1]): mi[it[e]]=0
    return R
LK=s.astype(np.int64)*n+t
def linkf(A,B):
    k=A.astype(np.int64)*n+B; j=np.searchsorted(LK,k); j[j==len(LK)]=0; h=LK[j]==k
    pos=np.where(h,G['pos'][j]/np.maximum(1,fout[A]),2); sec=np.where(h,G['sec'][j],60); off=np.where(h,G['off'][j],65535).astype(float); c=np.where(h,G['cnt'][j],0)
    fs=h&(off<np.maximum(s1[A],1)); return np.c_[h,pos,np.minimum(sec,60),np.log1p(np.minimum(off,5000)),fs,np.log1p(c)]
def clickf(A,B):
    k=A.astype(np.int64)*n+B; j=np.searchsorted(ck,k); j[j==len(ck)]=0; h=ck[j]==k; w=np.where(h,cw[j],0); return w
NAMES=['r1','r2','refd','rw1','rw2','refdw','jac','ngd','l','lpos','lsec','loff','lfirst','lcnt','bl','blpos','blsec','bloff','blfirst','blcnt','lia','lib','did','loa','lob','dod','lpa','lpb','dpop','cab','cba','cdiff','clog','tin','tinr','tj','mab','mabf','mba','mbaf','mposab','mathA','mathB','dchars','wlA','wlB','dwl','ddesc','namelenB','dl']
def features(A,B,depth=None):
    A=np.asarray(A,np.int32); B=np.asarray(B,np.int32); o=np.lexsort((B,A)); inv=np.empty(len(o),np.int64); inv[o]=np.arange(len(o))
    R=inter(A[o],B[o],op,t,ip,it,wt,n)[inv]
    L1=linkf(A,B); L2=linkf(B,A); w1=clickf(A,B); w2=clickf(B,A); f1=w1/outc[A]; f2=w2/outc[B]
    X=np.zeros((len(A),len(NAMES)),np.float32)
    X[:,0:2]=R[:,0:2]; X[:,2]=R[:,0]-R[:,1]; X[:,3:5]=R[:,2:4]; X[:,5]=R[:,2]-R[:,3]; X[:,6:8]=R[:,4:6]; X[:,8:14]=L1; X[:,14:20]=L2
    li=np.log1p(fin); lo=np.log1p(fout); lp=np.log1p(pop); X[:,20]=li[A];X[:,21]=li[B];X[:,22]=li[B]-li[A];X[:,23]=lo[A];X[:,24]=lo[B];X[:,25]=lo[B]-lo[A];X[:,26]=lp[A];X[:,27]=lp[B];X[:,28]=lp[B]-lp[A]
    X[:,29]=f1;X[:,30]=f2;X[:,31]=f1-f2;X[:,32]=np.log1p(w1)-np.log1p(w2)
    txt=np.zeros((len(A),8),np.float32)
    for i,(a,b) in enumerate(zip(A.tolist(),B.tolist())):
        sa,sb=stem[a],stem[b]; ca_,cb_=clean[a],clean[b]
        txt[i,0]=len(sb)>2 and sb in ca_; txt[i,1]=len(sa)>2 and sa in cb_
        wa=set(ca_.split()); wb=set(cb_.split()); txt[i,2]=len(wa&wb)/len(wa|wb) if wa|wb else 0
        if len(sb)>2:
            p=low[a].find(sb); txt[i,3]=p>=0; txt[i,4]=sb in first[a]; txt[i,7]=p if p>=0 else 1000
        else: txt[i,7]=1000
        if len(sa)>2: txt[i,5]=sa in low[b]; txt[i,6]=sa in first[b]
    X[:,33:41]=txt
    X[:,41]=np.log1p(math[A]);X[:,42]=np.log1p(math[B]);X[:,43]=np.log1p(chars[B])-np.log1p(chars[A]);X[:,44]=wl[A];X[:,45]=wl[B];X[:,46]=wl[A]-wl[B]
    X[:,47]=[len(desc[b])-len(desc[a]) for a,b in zip(A.tolist(),B.tolist())]; X[:,48]=[len(clean[b].split()) for b in B.tolist()]
    X[:,49]=0 if depth is None else depth[A]-depth[B]
    return X
