"""Three months of the public Wikipedia clickstream -> (from article, to article, clicks) and readers per article."""
import numpy as np, pyarrow as pa, pyarrow.csv as pc, pyarrow.compute as C, time, sys, os
from hashlib import blake2b
D='work'
def h64(s): return int.from_bytes(blake2b(s.encode(),digest_size=8).digest(),'little')
z=np.load(D+'/hash2row.npz'); HH=z['h']; NR=np.load(D+'/rowmap.npz')['node'][z['r']]
def look(strs):
    h=np.fromiter((h64(x) for x in strs),np.uint64,len(strs)); j=np.searchsorted(HH,h); j[j==len(HH)]=0
    return np.where(HH[j]==h,NR[j],-1)
def run(m):
    t=time.time()
    r=pc.open_csv(D+f'/click/cs-{m}.tsv.gz',read_options=pc.ReadOptions(column_names=['p','c','y','n'],block_size=1<<26),parse_options=pc.ParseOptions(delimiter='\t',quote_char=False),convert_options=pc.ConvertOptions(column_types={'p':pa.string(),'c':pa.string(),'y':pa.dictionary(pa.int32(),pa.string()),'n':pa.int64()}))
    A=[];B=[];N=[];IA=[];IN=[]
    cache={}
    for b in r:
        b=pa.table(b) if isinstance(b,pa.RecordBatch) else b
        b=pa.Table.from_batches([b]) if not isinstance(b,pa.Table) else b
        n=b.column('n').to_numpy()
        def ids(col):
            d=b.column(col).combine_chunks(); d=d.dictionary_encode() if not isinstance(d,pa.ChunkedArray) else d.chunk(0).dictionary_encode()
            return look(d.dictionary.to_pylist())[d.indices.to_numpy()]
        c=ids('c'); IA.append(c[c>=0]); IN.append(n[c>=0])
        lk=C.equal(b.column('y').cast(pa.string()),'link').to_numpy()
        p=ids('p'); ok=lk&(p>=0)&(c>=0)&(p!=c); A.append(p[ok]); B.append(c[ok]); N.append(n[ok])
    a=np.concatenate(A);b=np.concatenate(B);n=np.concatenate(N)
    np.savez(D+f'/click/pairs-{m}.npz',a=a.astype(np.int32),b=b.astype(np.int32),n=n.astype(np.int32),pop=np.bincount(np.concatenate(IA),weights=np.concatenate(IN),minlength=NR.max()+1).astype(np.int64))
    print(m,len(a),n.sum(),round(time.time()-t,1),flush=True)
for m in sys.argv[1:]: run(m)
