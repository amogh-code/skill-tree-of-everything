import numpy as np, json, time, pickle
import feats as F; from gbdt import GBDT, auc
D=F.D; t0=time.time()
A=np.load(D+'/train_pairs.npy'); T=json.load(open(D+'/test_pairs.json'))
bad=set()                                  # nothing that is tested on may be trained on, in either direction
for R in T.values():
    for a,b,y in R: bad.add(a*F.n+b); bad.add(b*F.n+a)
k=(A[:,0]*F.n+A[:,1]).astype(np.int64); keep=~np.isin(k,np.array(sorted(bad))); print('dropped overlap',(~keep).sum()); A=A[keep]
X=F.features(A[:,0],A[:,1]); y=A[:,2]; w=A[:,3]; g=A[:,4]; print('features',X.shape,round(time.time()-t0,1))
np.savez(D+'/train_xy.npz',X=X,y=y,w=w,g=g)
TX={d:(F.features([r[0] for r in R],[r[1] for r in R]),np.array([r[2] for r in R])) for d,R in T.items()}
pickle.dump(TX,open(D+'/test_xy.pkl','wb')); print('tests',round(time.time()-t0,1))
od=np.isin(w,(.6,.35)); w=np.where(od,w/4,w)*np.where((X[:,8]>0)|(y==1),1,.33); m=GBDT(trees=260,leaves=16).fit(X,y,w); print('fit',round(time.time()-t0,1))
print('top features',[(F.NAMES[i],round(m.gain[i])) for i in np.argsort(-m.gain)[:18]])
def f1(y,p,th): q=p>th; tp=(q&(y==1)).sum(); P=tp/max(1,q.sum()); R=tp/y.sum(); return P,R,2*P*R/max(1e-9,P+R)
def bestf(y,p): return max(f1(y,p,t)[2] for t in np.quantile(p,np.linspace(.02,.98,97)))
for d,(x,yy) in TX.items():
    p=m.predict(x); r=x[:,2]; print(f'{d:22s} n={len(yy):5d} pos={yy.mean():.2f} | engine AUC {auc(yy,p):.3f} bestF1 {bestf(yy,p):.3f} F1@.5 {f1(yy,p,.5)[2]:.3f} | RefD AUC {auc(yy,r):.3f} bestF1 {bestf(yy,r):.3f} F1@.02 {f1(yy,r,.02)[2]:.3f}')
pickle.dump(m,open(D+'/model.pkl','wb'))

o=np.argsort(F.LK); A=F.s; B=F.t; P=np.empty(len(A),np.float32)
for i in range(0,len(A),600000): P[i:i+600000]=m.predict(F.features(A[i:i+600000],B[i:i+600000]))
np.save(D+'/edge_p.npy',P); print('scored',len(P),round(time.time()-t0,1),np.quantile(P,[.1,.5,.8,.9,.95,.99]))
