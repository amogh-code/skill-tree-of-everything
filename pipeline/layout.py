"""One tree, 115,000 leaves: every idea gets its own spot in the crown, every branch follows its strongest prerequisite."""
import numpy as np, time, feats as F
D=F.D; z=np.load(D+'/final.npz'); par=z['par'].astype(np.int64); sub=z['sub']; n=len(par); t0=time.time(); rng=np.random.default_rng(4)
imp=F.G['imp']
size=np.ones(n,np.int64); dep=np.full(n,-1)
kids=[[] for _ in range(n)]
for i,p in enumerate(par.tolist()):
    if p>=0: kids[p].append(i)
order=[]; stack=[i for i in range(n) if par[i]<0]
while stack: x=stack.pop(); order.append(x); stack.extend(kids[x])
assert len(order)==n
for x in reversed(order):
    if par[x]>=0: size[par[x]]+=size[x]
# spots: a sunflower spiral squeezed into a scalloped crown
W,H=1.24,.80; cy=.16
k=np.arange(int(n*1.0)); r=np.sqrt((k+.5)/n); th=k*np.pi*(3-5**.5)
def rim(t): return 1+.045*np.abs(np.sin(5.5*t+.4))+.03*np.sin(3*t+1)-.05*(np.sin(t)<-.2)*np.abs(np.sin(t))
R=r*rim(th); X=np.c_[np.sign(np.cos(th))*np.abs(np.cos(th))**.86*R*W,np.sign(np.sin(th))*np.abs(np.sin(th))**.92*R*H+cy]
X+=rng.normal(0,.0009,X.shape)
JX=[];JY=[];JP=[]                              # drawing nodes: ideas first (0..n-1), then joints
px=np.zeros((n,2)); pp=np.full(n,-1,np.int64)
def joint(p,q): JX.append(p[0]);JY.append(p[1]);JP.append(q); return n+len(JX)-1
root=joint((0,-1.0),-1); fork=joint((0.015,-.62),root)
def cutset(S,p,m):
    v=X[S]-p; c=v.mean(0); L=np.hypot(*c); c=c/(L+1e-9); a=v@c; b=v@np.array([-c[1],c[0]])
    ext=np.ptp(np.quantile(a,[.03,.97])); wid=np.ptp(np.quantile(b,[.03,.97]))
    if ext>1.9*wid: key=a                       # long and thin: near half, far half
    else: key=np.arctan2(b,np.maximum(a,-1)+.35*ext+1e-6)
    o=np.argpartition(key,m) if 0<m<len(S) else np.arange(len(S)); return S[o[:m]],S[o[m:]]
SO=[15,10,12,13,9,14,16,11,7,0,1,2,3,8,4,6,5]   # neighbours in the crown are neighbours in subject
groups=[[i for i in range(n) if par[i]<0 and sub[i]==s] for s in SO]
def szz(L): return int(size[np.array(L)].sum())
st=[('S',[g for g in groups if g],np.arange(n),np.array([.015,-.62]),fork)]
while st:
    kd,L,S,p,q=st.pop()
    if kd=='S':
        if len(L)==1: st.append(('K',L[0],S,p,q)); continue
        tot=[szz(g) for g in L]; c=np.cumsum(tot); m=int(np.argmin(np.abs(c-c[-1]/2)))+1; m=min(max(m,1),len(L)-1)
        a,b=cutset(S,p,int(c[m-1])); 
        ca,cb=X[a].mean(0),X[b].mean(0)
        # keep the running order going round the crown
        for LL,SS in ((L[:m],a),(L[m:],b)):
            cc=X[SS].mean(0); pq=p+(cc-p)*(.36 if len(LL)>1 else .3); st.append(('S',LL,SS,pq,joint(pq,q)))
    elif kd=='K':
        if len(L)==1:
            x=L[0]; v=X[S]-p; i=int(np.argmin((v**2).sum(1))) if len(S)<40 else int(np.argmin(np.abs(np.hypot(*v.T)-np.quantile(np.hypot(*v.T),.04))+.6*np.abs(v@np.array([-(v.mean(0))[1],v.mean(0)[0]])/(np.hypot(*v.mean(0))+1e-9))))
            px[x]=X[S[i]]; pp[x]=q; 
            if kids[x]: st.append(('K',kids[x],np.delete(S,i),px[x],x))
            continue
        L=sorted(L,key=lambda i:-size[i]); A=[];B=[];sa=sb=0
        for i in L:
            if sa<=sb: A.append(i); sa+=size[i]
            else: B.append(i); sb+=size[i]
        a,b=cutset(S,p,int(sa))
        for LL,SS in ((A,a),(B,b)):
            if len(LL)>1 and len(SS)>6: cc=X[SS].mean(0); pq=p+(cc-p)*.42; st.append(('K',LL,SS,pq,joint(pq,q)))
            else: st.append(('K',LL,SS,p,q))
allx=np.r_[px[:,0],JX]; ally=np.r_[px[:,1],JY]; allp=np.r_[pp,JP]; print('nodes',len(allx),'joints',len(JX),round(time.time()-t0,1))
np.savez(D+'/layout.npz',x=allx,y=ally,p=allp)
