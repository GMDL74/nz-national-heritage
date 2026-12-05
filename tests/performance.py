"""Summarise actual Lighthouse laboratory results, not field performance."""
import json, sys
from pathlib import Path
root=Path(sys.argv[1])
reports=sorted(root.glob('*.report.json'))
if len(reports)!=6: raise SystemExit('Expected six Lighthouse reports; got '+str(len(reports)))
results=[]
for p in reports:
    r=json.loads(p.read_text())
    if r.get('runtimeError'): raise SystemExit(str(r['runtimeError']))
    scores={k:round(v['score']*100) for k,v in r['categories'].items() if v.get('score') is not None}
    for k in ('performance','accessibility','best-practices','seo'):
        if k not in scores: raise ValueError('Missing '+k+' in '+p.name)
    audits=r['audits']
    lcp=round(audits['largest-contentful-paint']['numericValue'])
    cls=round(audits['cumulative-layout-shift']['numericValue'],4)
    row={'report':p.name,'scores':scores,'LCP_ms':lcp,'CLS':cls}
    results.append(row)
    print(json.dumps(row))
    if scores['performance']<95 or scores['seo']<95 or scores['accessibility']<100 or scores['best-practices']<100 or lcp>2500 or cls>0.1:
        print('TARGET NOT MET: '+p.name+'; inspect report before release')
(root/'summary.json').write_text(json.dumps(results,indent=2)+'\n')
print('PASS: six Lighthouse reports collected; target exceptions are reported separately. Lab measurements are not real-user metrics.')
