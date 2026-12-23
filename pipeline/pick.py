"""Choose the ideas that go into the tree and give each one a subject."""
import numpy as np, pyarrow.parquet as pq, json, re, time, collections
import classify_feats as cf
D='work'; t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
T=pq.read_table(D+'/slim.parquet'); R=T.column('row').to_numpy(); S=np.full(len(R),-99,np.float32); r2s=np.full(7182883,-1,np.int32); r2s[R]=np.arange(len(R))
for k in range(4): z=np.load(D+f'/score_{k}.npz'); S[r2s[z['r']]]=z['s']
F=np.full(7182883,-99,np.float32); F[R]=S; np.save(D+'/concept_score.npy',F)
indeg=np.load(D+'/indeg.npy')[R]; pop=np.load(D+'/pop.npy')[R]; V=json.load(open(D+'/vital.json'))
cf.name=T.column('name').to_pylist(); cf.desc=T.column('desc').to_pylist(); cf.ab=T.column('abstract').to_pylist(); cf.ib=T.column('infobox').to_pylist(); chars=T.column('chars').to_numpy()
name,desc,ab,ib=cf.name,cf.desc,cf.ab,cf.ib
row={n:i for i,n in enumerate(name)}; log('loaded')
SUB=['Mathematics','Physics','Space','Chemistry','Earth','Life','Medicine','Computing','Engineering','Mind','Society','Economics','Philosophy','Language','Arts','History','Everyday']
def subject(v):
    t=v['topic']; s=(v.get('section') or '')
    if t=='Mathematics': return 0
    if t=='Physical sciences':
        if re.search(r'astro|planet|star|cosmolog|space|galax|solar|moon|constell|celest|telescop|nebula|comet|orbit',s,re.I): return 2
        if s in HP.get('Astronomy',()): return 2
        if s in HP.get('Chemistry',()): return 3
        if s in HP.get('Earth science',()): return 4
        return 1
    if t=='Biology and health sciences': return 6 if s in HP.get('Health',()) else 5
    if t=='Technology': return 7 if s in HP.get('Computing and communication',()) else 8
    if t=='Society and social sciences':
        if re.search(r'econom|business|financ|trade|market|compan|employment|industr|money|account|bank|tax|management',s,re.I): return 11
        if re.search(r'psycholog|emotion|mental|cognit|interpersonal|sexual|personality|behav|trait',s,re.I): return 9
        if re.search(r'language|linguist|grammar|writing|alphabet|communicat|phon|morpholog|syntax|semantic',s,re.I): return 13
        return 10
    if t=='Philosophy and religion': return 12
    if t=='Arts': return 13 if re.search(r'litera|poet|fiction|narrat|drama|writing|prose|novel|book',s,re.I) else 14
    if t=='History': return 15
    if t=='Everyday life': return 16
    return -1
HP={}
h=json.load(open(D+'/vital/Topic hierarchy.json'))
def arts(n): 
    o=list(n.get('article_list',[])) if isinstance(n,dict) else []
    if isinstance(n,dict):
        for k,v in n.items():
            if k!='article_list': o+=arts(v)
    return o
PATH={}
for t in h:
    for k,v in h[t].items():
        if k=='article_list': continue
        for a in arts(v): PATH[a]=k
def subj_of(n,v):
    global HP
    k=PATH.get(n); s=v.get('section') or ''; HP={k:(s,)} if k else {}
    return subject(v)
NAME=re.compile(r'^(list of|lists of|outline of|index of|timeline of|glossary of|\d{3,4}s?\b|history of|bibliography of|comparison of)|\((?:film|album|song|band|book|novel|musical|manga|anime|tv series|series|magazine|company|ep|play|video game|opera|character|comics|crater|surname|given name|name|disambiguation|genus|plant|fish|bird|journal|newspaper|website|brand|ship|city|town|river|mythology|TV program|franchise|play|poem|painting|sculpture|mixtape|soundtrack|video|label|constellation)\)$',re.I)
DESC=re.compile(r'\b(species|genus|family|order|subfamily|tribe|class|suborder|breed|cultivar|variety|subspecies|superfamily|infraorder|clade|phylum) of\b|\b(university|college|school|company|corporation|manufacturer|organi[sz]ation|agency|ministry|department|museum|church|cathedral|temple in|village|town|city|river|lake|mountain|island|district|municipality|capital|province|region|county|country|state of|airport|station|railway line|highway|road in|bridge in|building|castle in|palace in|stadium|football club|sports|team|band|album|song|single|film|novel|book|comic|manga|anime|television|tv|sitcom|series|video game|painting|sculpture|magazine|newspaper|journal|website|brand|name\b|surname|disambiguation|battle|siege|treaty|act of|law in|statute|court case|supreme court|legal case|election|political party|ethnic group|people|tribe|dialect|language of|language spoken|topics referred|wikimedia|wikipedia|event|festival|holiday|awards?|competition|tournament|league|championship|season|operating system version|smartphone|aircraft by|car model|automobile|locomotive|warship|submarine|ship|missile|rifle|pistol|asteroid|star in|galaxy in|crater|exoplanet|nasa|spacecraft|satellite|gene|protein-coding|pharmaceutical|medication|chemical compound|drug|deity|goddess|god of|mythical|character|dynasty|empire|kingdom|person|born|biography|american|british|english|french|german|indian|japanese|chinese)\b',re.I)
KEEPD=re.compile(r'\b(theor|concept|field|branch|study|method|techni|process|principle|law of|phenomen|type of|kind of|form of|style|genre|class of|group of|unit|measure|function|equation|algorithm|disease|disorder|condition|system|structure|tool|device|machine|dish|food|drink|instrument|dance|sport|game|craft|practice|movement|philosoph|science|mathemat|physic|chemi|biolog|part of|property|period|era|art form|skill|activity|programming language)',re.I)
vit={row[n]:v for n,v in V.items() if n in row}
STRONG=re.compile(r'\b(algorithms?|methods?|techniques?|theorems?|lemma|statistic\w*|machine learning|mathemat\w*|concepts?|theor(y|ies)|equations?|functions?|polygons?|polyhedr\w*|propert(y|ies) of|measure of|process(es)? (of|by|in)|type of|kind of|form of|branch of|field of|study of|principle|phenomenon|procedure|strategy|approach|geometr\w*|algebra\w*|physic\w*|chemi\w*|programming|software (design|engineering|development)|data structure|notation|conjecture|paradigm|cooking|stitch|knot|martial|dance|musical (form|scale|term)|poetic|rhetoric\w*|fallacy|bias)\b',re.I)
cand=np.flatnonzero(S>-1.6); ok=[]
why=collections.Counter()
for i in cand:
    n=name[i]; d=desc[i] or ''; v=vit.get(i); s=S[i]
    if NAME.search(n): why['name']+=1; continue
    if v is not None and v['topic'] in ('People','Geography') and not (v['topic']=='Geography' and s>2.2 and not DESC.search(d)): why['people/geo']+=1; continue
    if re.search(r'(may|can|might|could|also) (also )?refers? to:?\s*$|may (also )?refer to|Topics referred',(ab[i] or '')[:120]+'|'+d) or 'disambiguation' in d: why['disamb']+=1; continue
    if v is not None and s>0.3 and subj_of(n,v)>=0 and not cf.BADSEC.search(v.get('section') or ''): ok.append(i); continue
    st=bool(STRONG.search(d)) and not re.search(r'\b(film|album|song|book|novel|company|species|genus|university|village|town|court|born|journal|video game|software company|organi[sz]ation|character|award|people|tribe)\b',d,re.I)
    if s<(-1.5 if st else 1.0): why['score']+=1; continue
    if not st and DESC.search(d) and not (KEEPD.search(d) and not re.search(r'\b(species|genus|family|subfamily) of\b|\b(song|film|album|novel|company|village|town|battle|university)\b',d,re.I) and s>1.6): why['desc']+=1; continue
    c=re.sub(r' \(.*','',n)
    caps=sum(1 for x in c.split()[1:] if x[:1].isupper())
    if not d and s<2: why['nodesc']+=1; continue
    if caps>=2 and s<2.5 and not st: why['caps']+=1; continue
    ok.append(i)
ok=np.array(ok); log('after rules',len(ok),why)
imp=np.log1p(indeg[ok])*0.6+np.log1p(pop[ok]/3)*0.8+0.25*S[ok]+np.array([1.5 if i in vit else 0 for i in ok])+0.15*np.log1p(chars[ok])
np.savez(D+'/pick0.npz',ids=R[ok],imp=imp)
o=np.argsort(-imp); 
for q in (0,20000,50000,70000,90000,len(ok)-40): print(q,round(float(imp[o[min(q,len(o)-1)]]),2),[name[i] for i in ok[o[q:q+25]]])
# ---- subjects: one-vs-rest linear models on the same words
tr=[(i,subj_of(name[i],v)) for i,v in vit.items()]; tr=[(i,s) for i,s in tr if s>=0 and not cf.BADSEC.search(vit[i].get('section') or '')]
rng=np.random.default_rng(3); rng.shuffle(tr); ti=np.array([a for a,b in tr]); ty=np.array([b for a,b in tr]); log('subject train',len(ti),np.bincount(ty,minlength=17))
P,I=cf.mat(ti); cut=int(len(ti)*.85); PP,II=cf.mat(ok); out=np.zeros((len(ok),17),np.float32); te=np.zeros((len(ti)-cut,17))
for s in range(17):
    yy=(ty==s).astype(float); w=np.where(yy>0,2.0,1.0)
    W,b=cf.train(P[:cut+1],I,yy[:cut],w[:cut],8,.3,1e-6,cf.NB,1); te[:,s]=cf.score(P[cut:],I,W,b)
    W,b=cf.train(P,I,yy,w,8,.3,1e-6,cf.NB,1); out[:,s]=cf.score(PP,II,W,b)
log('subject accuracy (words only)',(te.argmax(1)==ty[cut:]).mean())
fix=np.full(len(ok),-1); pos={i:k for k,i in enumerate(ok)}
for i,s in tr:
    if i in pos: fix[pos[i]]=s
np.savez(D+'/pick1.npz',ids=R[ok],imp=imp,sub=out,fix=fix)
