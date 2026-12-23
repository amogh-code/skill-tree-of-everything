"""Final idea list and the link / click graph restricted to those ideas."""
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, json, re, time
D='work'; t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
z=np.load(D+'/pick1.npz'); ids,imp,sub,fix=z['ids'],z['imp'],z['sub'],z['fix']
A=pq.read_table(D+'/articles.parquet'); mk=np.zeros(A.num_rows,bool); mk[ids]=True; assert (np.diff(ids)>0).all(); T=A.filter(pa.array(mk)).combine_chunks(); del A; name=T.column('name').to_pylist(); desc=[x or '' for x in T.column('desc').to_pylist()]
ADULT=re.compile(r'porn|fetish|\bsex(ual)? (position|act|toy|practice|club|shop)|erotic|masturbat|bdsm|\bbondage\b|orgasm|ejaculat|\banal\b|oral sex|fellatio|cunnil|prostitut|strip ?tease|stripper|brothel|incest|paraphil|sadomaso|hentai|\bnud(e|ity|ism)\b|voyeur|upskirt|creampie|gangbang|swinging \(|dildo|\brap(e|ist)\b|suicide method|child sexual',re.I)
CORP=re.compile(r"\b(company|corporation|social (media|network)|networking service|website|web browser|search engine|streaming service|video[- ]sharing|messaging (app|service)|mobile app|space telescope|spacecraft|space probe|retailer|conglomerate|airline|street gang|terrorist organi|militant (group|organi)|intelligence agency|government agency|constitutional monarchy|country in|sovereign state|tv channel|broadcaster)\b",re.I)
KEEP=re.compile(r'\b(type|kind|form|class|concept|method|system|technolog|practice|process|field|study) of|in general|generic',re.I)
ok=np.array([not(ADULT.search(n) or ADULT.search(d) or (CORP.search(d) and not KEEP.search(d))) for n,d in zip(name,desc)])
log('blocked',(~ok).sum(), [n for n,k in zip(name,ok) if not k][:400:12])
im=np.where(ok,imp,-1); order=np.argsort(-im)[:min(ok.sum(),115000)]; order.sort()
ids=ids[order]; T=T.take(pa.array(order)); sub=sub[order]; fix=fix[order]; imp=imp[order]; n=len(ids); log('ideas',n,'min importance',imp.min())
N=7182883; c=np.full(N,-1,np.int32); c[ids]=np.arange(n,dtype=np.int32)
acc=[]; full_in=np.load(D+'/indeg.npy')[ids]; full_out=np.zeros(n,np.int64)
for k in range(86):
    z=np.load(f'{D}/ext/res_{k}.npz'); s=c[z['s']]; q=s>=0; full_out+=np.bincount(s[q],minlength=n); t=c[z['t']]; q&=t>=0
    acc.append([s[q],t[q]]+[z[f][q] for f in ('pos','sec','off','cnt')])
E=[np.concatenate(x) for x in zip(*acc)]; o=np.lexsort((E[1],E[0])); E=[e[o] for e in E]; log('links between ideas',len(o))
a=[];b=[];w=[]
for m in ('2026-06','2026-04','2025-03'):
    z=np.load(f'{D}/click/pairs-{m}.npz'); s=c[z['a']]; t=c[z['b']]; q=(s>=0)&(t>=0); a.append(s[q]);b.append(t[q]);w.append(z['n'][q])
key=np.concatenate(a).astype(np.int64)*n+np.concatenate(b); w=np.concatenate(w); u,inv=np.unique(key,return_inverse=True); cw=np.bincount(inv,weights=w)
log('click pairs',len(u),int(cw.sum()))
pop=np.load(D+'/pop.npy')[ids]
np.savez(D+'/cgraph.npz',ids=ids,imp=imp,sub=sub,fix=fix,s=E[0],t=E[1],pos=E[2],sec=E[3],off=E[4],cnt=E[5],full_in=full_in,full_out=full_out,ck=u,cw=cw,pop=pop)
pq.write_table(T,D+'/ideas.parquet')
