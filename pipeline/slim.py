import numpy as np, pyarrow as pa, pyarrow.parquet as pq
D='work'; indeg=np.load(D+'/indeg.npy'); pop=np.load(D+'/pop.npy')
k=(indeg>=14)|(pop>=800); rng=np.random.default_rng(7); k[rng.choice(len(k),60000,replace=False)]=True
import json; V=json.load(open(D+'/vital.json')); f=pq.ParquetFile(D+'/articles.parquet'); out=[]; off=0
nm=f.read(columns=['name']).column('name'); 
import pyarrow.compute as pc
k|=pc.is_in(nm,pa.array(list(V))).to_numpy(); del nm
for b in f.iter_batches(200000,columns=['name','desc','abstract','infobox','chars','nlink','math']):
    m=k[off:off+len(b)]; off+=len(b); out.append(pa.Table.from_batches([b]).filter(pa.array(m)))
T=pa.concat_tables(out).append_column('row',pa.array(np.flatnonzero(k).astype(np.int32))); pq.write_table(T,D+'/slim.parquet',row_group_size=100000); print(T.num_rows)
