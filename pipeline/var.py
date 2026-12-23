import numpy as np, pickle; from gbdt import GBDT, auc
D='work'; z=np.load(D+'/train_xy.npz'); X,y,w,g=z['X'],z['y'],z['w'],z['g']; TX=pickle.load(open(D+'/test_xy.pkl','rb'))
order=np.isin(w,(.6,.35)); hist=np.isin(g,[i for i in range(60) if i in ()])
def ev(n,X,y,w,**k):
    m=GBDT(trees=180,**k).fit(X,y,w); print(n,[round(auc(yy,m.predict(x)),3) for x,yy in TX.values()],flush=True)
ev('all',X,y,w)
ev('no order',X[~order],y[~order],w[~order])
ev('order/4',X,y,np.where(order,w/4,w))
ev('order/4 small leaves',X,y,np.where(order,w/4,w),leaves=12,minh=20.)
q=X[:,8]>0; ev('order/4, unlinked/3',X,y,np.where(order,w/4,w)*np.where(q|(y==1),1,.33),leaves=16)
