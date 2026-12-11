"""Summarise complete Lighthouse laboratory results, not field performance."""
import json, sys, statistics
from pathlib import Path

def plan():
    record=next(iter(json.loads((Path(__file__).resolve().parents[1]/'data/record-paths.json').read_text()).values()))
    pages=['index.html','search.html','records/'+record+'.html','collections.html','exhibitions.html','people.html','timelines.html','maps.html','visual-archive.html','publications.html','learning.html','teaching-gallantry.html','collections/forgotten-conflicts.html','guides/lost-voices-south-african-war.html','guides/family-research.html','guides/oral-history-care.html','collections/document-recovery.html','collections/service-memory.html','collections/record-restoration.html']
    return [(p,m,r,p.replace('/','-')+'-'+m+('-r'+str(r) if r>1 else '')+'.report.json') for p in pages for m in ('mobile','desktop') for r in range(1,4 if m=='mobile' and p in ('index.html','search.html') else 2)]

matrix=plan()
if sys.argv[1]=='--plan':
    for page,mode,run,name in matrix:
        print(page+'\t'+mode+'\t'+str(run)+'\t'+name)
    sys.exit(0)
root=Path(sys.argv[1])
expected={name:(page,mode,run) for page,mode,run,name in matrix}
reports=sorted(root.glob('*.report.json'))
actual={p.name for p in reports}
if actual!=set(expected):
    raise SystemExit('Report matrix mismatch: missing '+str(sorted(set(expected)-actual))+'; unexpected '+str(sorted(actual-set(expected))))
results=[]
for p in reports:
    r=json.loads(p.read_text())
    page,mode,run=expected[p.name]
    if not r.get('requestedUrl','').endswith('/nz-national-heritage/'+page): raise ValueError('Wrong requested URL: '+p.name)
    if r.get('configSettings',{}).get('formFactor')!=mode: raise ValueError('Wrong form factor: '+p.name)
    if r.get('runtimeError'): raise SystemExit(str(r['runtimeError']))
    scores={k:round(v['score']*100) for k,v in r['categories'].items() if v.get('score') is not None}
    for k in ('performance','accessibility','best-practices','seo'):
        if k not in scores: raise ValueError('Missing '+k+' in '+p.name)
    audits=r['audits']
    lcp=round(audits['largest-contentful-paint']['numericValue'])
    cls=round(audits['cumulative-layout-shift']['numericValue'],4)
    row={'page':page,'mode':mode,'run':run,'report':p.name,'scores':scores,'LCP_ms':lcp,'CLS':cls,'TBT_ms':round(audits['total-blocking-time']['numericValue'])}
    exceptions=[]
    for category,detail in r['categories'].items():
        for ref in detail.get('auditRefs',[]):
            audit=audits.get(ref['id'],{})
            score=audit.get('score')
            if ref.get('weight',0)>0 and score is not None and score<1:
                exceptions.append({'category':category,'audit':ref['id'],'title':audit.get('title'),'score':score,'displayValue':audit.get('displayValue')})
    row['console_errors']=[{k:str(v)[:500] for k,v in item.items()} for item in audits.get('errors-in-console',{}).get('details',{}).get('items',[])]
    row['exceptions']=exceptions
    row['target_failures']=[k for k,t in [('performance',95),('seo',95),('accessibility',100),('best-practices',100)] if scores[k]<t]
    if lcp>2500: row['target_failures'].append('LCP')
    if cls>0.1: row['target_failures'].append('CLS')
    if row['TBT_ms']>200: row['target_failures'].append('TBT')
    if row['console_errors']: row['target_failures'].append('console_errors')
    results.append(row)
    print(json.dumps(row))
    if row['target_failures']:
        print('TARGET NOT MET: '+p.name+'; inspect report before release')
(root/'summary.json').write_text(json.dumps(results,indent=2)+'\n')
groups=[]
for page,mode in dict.fromkeys((r['page'],r['mode']) for r in results):
    g=[r for r in results if r['page']==page and r['mode']==mode]
    vals={k:[r['scores'][k] for r in g] for k in ('performance','accessibility','best-practices','seo')}
    vals.update({k:[r[k] for r in g] for k in ('LCP_ms','CLS','TBT_ms')})
    groups.append({'page':page,'mode':mode,'runs':len(g),'measurements':{k:{'min':min(v),'median':statistics.median(v),'max':max(v)} for k,v in vals.items()},'target_exception_reports':[r['report'] for r in g if r['target_failures']]})
(root/'grouped-summary.json').write_text(json.dumps(groups,indent=2)+'\n')
print('PASS: '+str(len(results))+' Lighthouse reports collected; '+str(sum(bool(r['target_failures']) for r in results))+' reports have target exceptions. Laboratory results are not real-user metrics; exceptions require review.')
