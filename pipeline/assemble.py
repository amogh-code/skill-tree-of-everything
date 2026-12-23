"""Join shards into one article table and resolve every link target (redirects included) to an article row."""
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, gzip, time, glob, os, sys
from hashlib import blake2b
D='work'; E=D+'/ext'
def h64(s): return int.from_bytes(blake2b(s.encode(),digest_size=8).digest(),'little')
t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
tabs=[pq.read_table(f'{E}/meta_{k}.parquet').append_column('shard',pa.array(np.full(pq.read_metadata(f'{E}/meta_{k}.parquet').num_rows,k,np.int16))) for k in range(86)]
rows=[t.num_rows for t in tabs]; base=np.concatenate([[0],np.cumsum(rows)])
T=pa.concat_tables(tabs); del tabs
N=T.num_rows; log('rows',N)
pid=T.column('id').to_numpy(); mod=T.column('mod').to_pandas().fillna(0).to_numpy()
# keep the newest copy of duplicated pages
o=np.lexsort((mod,pid)); last=np.r_[pid[o][1:]!=pid[o][:-1],True]
keep=np.zeros(N,bool); keep[o[last]]=True
log('unique articles',keep.sum())
canon=np.empty(N,np.int64); canon[o]=np.maximum.accumulate(np.where(last,0,0)); 
srt=pid[o]; kept_rows=o[last]; kept_ids=srt[last]           # sorted by page id
names=T.column('name').to_pylist()
H=np.fromiter((h64(names[i].replace(' ','_')) for i in kept_rows),np.uint64,len(kept_rows)); log('hashed names')
hs=[H]; rs=[kept_rows.astype(np.int32)]; pr=[np.zeros(len(H),np.int8)]
tt=[];ti=[]
with gzip.open(D+'/click/titlemap_en.tsv.gz','rt',encoding='utf8') as f:
    next(f)
    for ln in f:
        a=ln.rstrip('\n').split('\t'); tt.append(h64(a[0].replace(' ','_'))); ti.append(int(a[1]))
tt=np.array(tt,np.uint64); ti=np.array(ti,np.int64); log('title map',len(tt))
j=np.searchsorted(kept_ids,ti); j[j==len(kept_ids)]=0; ok=kept_ids[j]==ti
hs.append(tt[ok]); rs.append(kept_rows[j[ok]].astype(np.int32)); pr.append(np.ones(ok.sum(),np.int8)); log('title map joined',ok.mean())
h=np.concatenate(hs); r=np.concatenate(rs); p=np.concatenate(pr)
o=np.lexsort((p,h)); h=h[o]; r=r[o]; f=np.r_[True,h[1:]!=h[:-1]]; h=h[f]; r=r[f]
np.savez(D+'/hash2row.npz',h=h,r=r); log('hash table',len(h))
# compact ids: row -> node
node=np.full(N,-1,np.int32); node[np.sort(kept_rows)]=np.arange(len(kept_rows),dtype=np.int32)
T=T.filter(pa.array(keep)); pq.write_table(T,D+'/articles.parquet',compression='zstd'); log('articles written',T.num_rows)
np.savez(D+'/rowmap.npz',base=base,node=node)
