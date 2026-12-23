"""Write the files the page loads."""
import numpy as np, json, gzip, re, os, collections, pyarrow.parquet as pq, unicodedata
D='work'; O='data'; os.makedirs(O+'/ideas',exist_ok=True)
T=pq.read_table(D+'/ideas.parquet'); name=T.column('name').to_pylist(); desc=T.column('desc').to_pylist(); ab=T.column('abstract').to_pylist(); s1=T.column('s1').to_numpy(); img=T.column('img').to_pylist(); n=len(name)
f=np.load(D+'/final.npz'); W=np.load(D+'/needs.npz'); L=np.load(D+'/layout.npz'); G=np.load(D+'/cgraph.npz'); M=len(L['x'])
# ideas are renumbered by importance, so the first ones are the best known
o=np.argsort(-G['imp'],kind='stable'); new=np.empty(n,np.int64); new[o]=np.arange(n)
mp=np.r_[new,np.arange(n,M)]; x=np.empty(M);y=np.empty(M);p=np.empty(M,np.int64); 
lx,ly=L['x'].astype(float),L['y'].astype(float); up=np.clip((ly+.75)/.6,0,1)  # a soft warp, so that no border between subjects is ruler-straight
wx=.05*np.sin(4.1*ly+1.2*lx+.6)+.026*np.sin(9.3*ly-3.1*lx+2)+.012*np.sin(19*ly+7*lx); wy=.045*np.sin(4.7*lx+1.1)+.022*np.sin(10.1*lx+4*ly+.5)+.01*np.sin(21*lx-6*ly)
x[mp]=lx+up*wx+.035*np.sin((ly+1)*5.2)*(1-up);y[mp]=ly+up*wy;p[mp]=np.where(L['p']>=0,mp[L['p']],-1)
A=new[W['EA']];B=new[W['EB']];S=W['ES']; q=np.lexsort((-S,A)); A,B,S=A[q],B[q],S[q]; deg=np.bincount(A,minlength=n)
u16=lambda v,lo,hi:np.clip((v-lo)/(hi-lo)*65535,0,65535).round().astype('<u2')
imp=G['imp'][o]; parts=[np.array([0x33454554,n,M,len(A)],'<u4'),u16(x,-1.5,1.5),u16(y,-1.2,1.2),(p+1).astype('<u4')]
links=B.astype('<u4').tobytes()+deg.astype(np.uint8).tobytes()+np.clip(S*255,1,255).round().astype(np.uint8).tobytes()
b=b''.join(a.tobytes() for a in parts)+b''.join(a.tobytes() for a in (f['sub'][o],np.clip(f['mins'][o]*8,1,255).round().astype(np.uint8),np.clip((imp-imp.min())/(imp.max()-imp.min())*255,0,255).astype(np.uint8)))
def gz(path,b):
    with open(path,'wb') as h, gzip.GzipFile('',mode='wb',fileobj=h,mtime=0,compresslevel=9) as g: g.write(b)
    print(path,len(b)/1e6,'->',os.path.getsize(path)/1e6)
gz(O+'/tree.bin',b); gz(O+'/links.bin',links)
# other names people use, from Wikipedia redirects
ids=G['ids']; pid=T.column('id').to_pylist(); id2=dict(zip(pid,range(n))); al=collections.defaultdict(list)
fold=lambda s:re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip()
with gzip.open(D+'/click/titlemap_en.tsv.gz','rt',encoding='utf8') as h:
    next(h)
    for ln in h:
        a=ln.rstrip('\n').split('\t')
        if a[2]=='D': continue
        i=id2.get(int(a[1]))
        if i is not None and len(a[0])<34 and '/' not in a[0]: al[i].append(a[0].replace('_',' '))
lines=[]
for i in o.tolist():
    base=fold(name[i]); seen={base}; out=[]
    for s in sorted(al.get(i,()),key=len):
        k=fold(s)
        if len(k)<2 or any(k in z or z in k and len(z)>len(k)*.7 for z in seen): continue
        seen.add(k); out.append(s)
        if len(out)>=(6 if new[i]<30000 else 2): break
    lines.append('\t'.join([name[i]]+out))
gz(O+'/names.bin','\n'.join(lines).encode())
def clean(s): 
    s=re.sub(r'\{\\displaystyle.*?\}\s*(?=[^}]|$)','',s or ''); s=re.sub(r'\.mw-parser.*','',s); s=re.sub(r'\s*\([^()]{0,160}\)','',s,count=2); return re.sub(r'\s+',' ',s).strip()
def pic(u):
    if not u or '/wikipedia/commons/' not in u: return ''
    q=u.split('/wikipedia/commons/')[1]; return '' if not re.search(r'\.(jpe?g|png|svg|gif|tiff?|webp)$',q,re.I) else q
MORE={int(k):v for k,v in json.load(open(D+'/more_pictures.json')).items()}
nimg=0
rows=[]
for i in o.tolist():
    k=int(s1[i]); t=clean((ab[i] or '')[:k+1 if k>0 else 300]); 
    if len(t)>240: t=t[:240].rsplit(' ',1)[0]+'…'
    d=clean(desc[i]); d=d[:1].upper()+d[1:]; g=pic(img[i]) or MORE.get(pid[i],''); nimg+=bool(g); rows.append([d,t,g])
for a in range(0,n,100): json.dump(rows[a:a+100],open(f'{O}/ideas/{a//100}.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print('ideas',n,'with a free picture',nimg); json.dump(dict(ideas=n,links=len(A),pictures=nimg),open(O+'/about.json','w'))

RIPE=['Black hole','DNA','Calculus','Quantum mechanics','Photosynthesis','Jazz','Inflation','Machine learning','French Revolution','Immune system','Dream','Earthquake','Internet','Evolution','General relativity','Vaccine','Roman Empire','Chess','Volcano','Consciousness','Democracy','Piano','Algebra','Bacteria','Brain','Supernova','Dinosaur','Game theory','Philosophy','Coffee','Bridge','Encryption','Yoga','Renaissance','Probability','Nuclear fusion','Memory','Perspective (graphical)']
nm=[name[i] for i in o]; at={s:i for i,s in enumerate(nm)}; json.dump([[at[r],r,rows[at[r]][2]] for r in RIPE if r in at and rows[at[r]][2]],open(O+'/ripe.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print('no ripe picture',[r for r in RIPE if r not in at or not rows[at[r]][2]])
use=np.bincount(B,minlength=n); print('most leaned on',[(nm[i],int(use[i])) for i in np.argsort(-use)[:12]]); print('bbox',x.min(),x.max(),y.min(),y.max())
print(rows[:0],[lines[i] for i in (5,50,500,5000)])
