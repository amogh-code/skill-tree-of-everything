import sys,numpy as np,pyarrow.parquet as pq,classify_feats as cf
D='work'; k=int(sys.argv[1]); f=pq.ParquetFile(D+'/slim.parquet'); g=[i for i in range(f.num_row_groups) if i%4==k]
z=np.load(D+'/concept_model.npz'); W=z['W'].astype(float); b=float(z['b']); R=[];S=[]
for i in g:
    T=f.read_row_group(i); cf.name=T.column('name').to_pylist(); cf.desc=T.column('desc').to_pylist(); cf.ab=T.column('abstract').to_pylist(); cf.ib=T.column('infobox').to_pylist()
    P,I=cf.mat(range(T.num_rows)); R.append(T.column('row').to_numpy()); S.append(cf.score(P,I,W,b))
np.savez(D+f'/score_{k}.npz',r=np.concatenate(R),s=np.concatenate(S))
