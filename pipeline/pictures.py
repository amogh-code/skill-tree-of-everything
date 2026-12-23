"""First free picture inside the article, for ideas whose article has no lead picture."""
import pyarrow.parquet as pq, pyarrow as pa, pyarrow.compute as pc, glob, json, re, sys
from multiprocessing import Pool
D='work'
T=pq.read_table(D+'/ideas.parquet',columns=['id','img']); need=pa.array([i for i,g in zip(T.column('id').to_pylist(),T.column('img').to_pylist()) if not g or '/wikipedia/commons/' not in g])
PIC=re.compile(r'\{"content_url"\s*:\s*"https://upload\.wikimedia\.org/wikipedia/commons/(thumb/)?([0-9a-f]/[0-9a-f]{2}/[^"/]+)(?:/[^"]*)?"(.{0,900}?)\}',re.S); NUM=re.compile(r'"(width|height)"\s*:\s*(\d+)')
BAD=re.compile(r'(logo|icon|symbol_|wikt|question_book|portal|edit-clear|ambox|folder_hexagonal|flag_of|star_full|increase|decrease|speaker|audio|crystal_clear|nuvola|_stub|disambig)',re.I)
def one(f):
    out={}; p=pq.ParquetFile(f); idt=p.schema_arrow.field('identifier').type; want=need.cast(idt)
    for g in range(p.num_row_groups):
        ids=p.read_row_group(g,columns=['identifier']).column(0); m=pc.is_in(ids,value_set=want)
        if not pc.any(m).as_py(): continue
        t=p.read_row_group(g,columns=['sections']).column(0).filter(m); k=ids.filter(m).to_pylist()
        for i,s in zip(k,t.to_pylist()):
            s=s if isinstance(s,str) else json.dumps(s,default=str,ensure_ascii=False)
            for h in PIC.finditer(s or ''):
                q=h[2]; d=dict(NUM.findall(h[3])); w=int(d.get('width',0)); e=int(d.get('height',0))
                if BAD.search(q) or not re.search(r'\.(jpe?g|png|svg|gif|tiff?|webp)$',q,re.I) or min(w,e)<60 or max(w,e)>5*min(w,e): continue
                out[int(i)]=q; break
    print(f[-12:],len(out),flush=True); return out
if __name__=='__main__':
    r={}
    with Pool(4) as P:
        for o in P.imap_unordered(one,sorted(glob.glob(D+'/raw/*.parquet'))): r.update(o)
    json.dump(r,open(D+'/more_pictures.json','w')); print('found',len(r),'of',len(need))
