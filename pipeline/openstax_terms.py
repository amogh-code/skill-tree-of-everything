"""Every CC BY OpenStax book -> ordered list of (book, position, term, definition) from glossaries and bold <term>s."""
import os, re, glob, json, html
from lxml import etree
R='work/openstax'
NS={'c':'http://cnx.rice.edu/cnxml'}
def txt(e): return re.sub(r'\s+',' ',''.join(e.itertext())).strip()
out=[]; books=[]
for repo in sorted(os.listdir(R)):
    for col in sorted(glob.glob(f'{R}/{repo}/collections/*.collection.xml')):
        s=open(col,encoding='utf8').read()
        if 'licenses/by/4.0' not in s: continue
        slug=re.search(r'<md:slug>([^<]+)',s); slug=slug.group(1) if slug else os.path.basename(col).split('.')[0]
        if 'ap-courses' in slug or 'corequisite' in slug: continue
        title=html.unescape(re.search(r'<md:title>([^<]+)',s).group(1))
        mods=re.findall(r'<(?:col:)?module[^>]*document="([^"]+)"',s)
        nterm=0
        for pos,m in enumerate(mods):
            p=f'{R}/{repo}/modules/{m}/index.cnxml'
            if not os.path.exists(p): continue
            try: d=etree.parse(p,etree.XMLParser(recover=True,resolve_entities=False,no_network=True)).getroot()
            except Exception: continue
            mt=d.find('c:title',NS); mt=txt(mt) if mt is not None else ''
            seen=set()
            for q in d.iterfind('.//c:definition',NS):
                t=q.find('c:term',NS); me=q.find('c:meaning',NS)
                if t is None: continue
                T=txt(t); seen.add(T.lower()); nterm+=1
                out.append(dict(book=slug,pos=pos,mod=m,mt=mt,term=T,mean=txt(me) if me is not None else '',g=1))
            for t in d.iterfind('.//c:content//c:term',NS):
                T=txt(t)
                if 2<len(T)<60 and T.lower() not in seen:
                    seen.add(T.lower()); nterm+=1
                    out.append(dict(book=slug,pos=pos,mod=m,mt=mt,term=T,mean='',g=0))
        books.append((slug,title,len(mods),nterm))
json.dump(dict(books=books,terms=out),open('work/openstax_terms.json','w'))
for b in books: print(*b,sep=' | ')
print(len(out),'terms',sum(1 for o in out if o['mean']),'with definitions')
