"""Pass 1: one Wikipedia shard -> article metadata + every outgoing link with where it sits in the article."""
import sys, re, os, time, zlib
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, orjson
from urllib.parse import unquote
from hashlib import blake2b

RAW='work/raw'; OUT='work/ext'
PRE='https://en.wikipedia.org/wiki/'; LP=len(PRE)
SKIP=('File:','Category:','Help:','Template:','Wikipedia:','Portal:','Special:','Talk:','Module:','Draft:','User:','MediaWiki:','Image:','Book:')
SEE={'see also'}
END={'references','external links','further reading','notes','bibliography','sources','citations','notes and references','footnotes','works cited','gallery','publications','literature'}
sent=re.compile(r'(?<=[a-z0-9\)\]”"])\.\s+(?=[A-Z“"(])')

def h64(s): return int.from_bytes(blake2b(s.encode(),digest_size=8).digest(),'little')
_cache={}
def key(url):
    """link url -> 64-bit hash of the canonical title (underscores, first letter upper)"""
    v=_cache.get(url)
    if v is not None: return v
    t=url[LP:]
    if 'redlink=1' in t: v=0
    else:
        i=t.find('#'); 
        if i>=0: t=t[:i]
        i=t.find('?')
        if i>=0 and ('action=' in t): t=t[:i]
        if '%' in t: t=unquote(t)
        t=t.replace(' ','_')
        if not t or t.startswith(SKIP): v=0
        else:
            t=t[0].upper()+t[1:]
            v=h64(t)
    if len(_cache)<3_000_000: _cache[url]=v
    return v

def walk(parts,sec,kind,acc,st):
    for p in parts:
        ty=p.get('type')
        if ty=='section':
            nm=(p.get('name') or '').strip().lower()
            st['nsec']+=1
            k=kind
            if nm in SEE: k=2
            elif nm in END: k=3
            hp=p.get('has_parts')
            if hp: walk(hp,sec,k,acc,st)
            continue
        v=p.get('value')
        if v and kind!=3:
            L=len(v); st['chars']+=L
            if ty=='paragraph': st['par']+=1
            if '\\displaystyle' in v: st['math']+=v.count('\\displaystyle')
        lk=p.get('links')
        if lk and kind!=3:
            cur=0
            for l in lk:
                u=l.get('url') or ''
                if not u.startswith(PRE): continue
                h=key(u)
                if not h: continue
                off=65535
                if sec==0 and v:
                    x=l.get('text') or ''
                    q=v.find(x,cur) if x else -1
                    if q<0 and x: q=v.find(x)
                    if q>=0: cur=q+len(x)
                    off=min(65000,st['leadoff']+(q if q>=0 else 0))
                    if st['leadpar']==0 and st['s1']<0:
                        m=sent.search(v,40)
                        st['s1']=(m.start() if m else len(v))
                acc.append((h,st['n'],min(255,sec),kind,off)); st['n']+=1
        if sec==0 and v and ty=='paragraph':
            if st['leadpar']==0 and st['s1']<0:
                m=sent.search(v,40); st['s1']=(m.start() if m else len(v))
            st['leadpar']+=1; st['leadoff']+=len(v)+1
        hp=p.get('has_parts')
        if hp: walk(hp,sec,kind,acc,st)

def run(k):
    t0=time.time()
    out=f'{OUT}/meta_{k}.parquet'
    if os.path.exists(out): return
    f=pq.ParquetFile(f'{RAW}/enwiki_namespace_0_{k}.parquet')
    M={c:[] for c in ('id','name','qid','desc','abstract','infobox','nsec','par','chars','math','s1','nlink','img','mod')}
    S=[];H=[];P=[];SE=[];KI=[];OF=[]
    row=0
    for g in range(f.num_row_groups):
        t=f.read_row_group(g,columns=['identifier','name','main_entity','description','abstract','infoboxes','sections','image','date_modified'])
        c={n:t.column(n).to_pylist() for n in ('identifier','name','main_entity','description','abstract','infoboxes','sections','image')}
        md=t.column('date_modified').cast(pa.int64()).to_pylist()
        for i in range(t.num_rows):
            acc=[]; st=dict(nsec=0,par=0,chars=0,math=0,n=0,leadpar=0,leadoff=0,s1=-1)
            s=c['sections'][i]
            if s:
                try: secs=orjson.loads(s)
                except Exception: secs=[]
                for si,x in enumerate(secs):
                    nm=(x.get('name') or '').strip().lower()
                    kd=2 if nm in SEE else 3 if nm in END else (0 if si==0 else 1)
                    st['nsec']+=1
                    hp=x.get('has_parts')
                    if hp: walk(hp,si,kd,acc,st)
            ib=c['infoboxes'][i]; iname=None
            if ib:
                q=ib.find('"name":"'); 
                if q>=0: iname=ib[q+8:ib.find('"',q+8)][:60]
            me=c['main_entity'][i]; im=c['image'][i]
            M['id'].append(c['identifier'][i]); M['name'].append(c['name'][i]); M['qid'].append(me['identifier'] if me else None)
            M['desc'].append(c['description'][i]); M['abstract'].append((c['abstract'][i] or '')[:900]); M['infobox'].append(iname)
            M['nsec'].append(st['nsec']); M['par'].append(st['par']); M['chars'].append(st['chars']); M['math'].append(st['math']); M['s1'].append(st['s1'])
            M['nlink'].append(len(acc)); M['img'].append(im['content_url'] if im else None); M['mod'].append(md[i])
            if acc:
                a=np.array(acc,dtype=np.uint64)
                S.append(np.full(len(acc),row,np.int32)); H.append(a[:,0]); P.append(np.minimum(a[:,1],65535).astype(np.uint16)); SE.append(a[:,2].astype(np.uint8)); KI.append(a[:,3].astype(np.uint8)); OF.append(a[:,4].astype(np.uint16))
            row+=1
    np.savez(f'{OUT}/links_{k}.npz',src=np.concatenate(S),h=np.concatenate(H),pos=np.concatenate(P),sec=np.concatenate(SE),kind=np.concatenate(KI),off=np.concatenate(OF))
    pq.write_table(pa.table(M),out+'.tmp',compression='zstd'); os.rename(out+'.tmp',out)
    print(k,row,sum(len(x) for x in S),round(time.time()-t0,1),flush=True)

if __name__=='__main__':
    for k in sys.argv[1:]: run(int(k))
