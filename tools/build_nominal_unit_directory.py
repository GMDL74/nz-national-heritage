"""Build deterministic unit and rank research summaries from public nominal-roll projections."""
import hashlib,json,pathlib,collections,sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
DIR=ROOT/'data/nominal-personnel-v1'
def build():
    m=json.loads((DIR/'manifest.json').read_bytes())
    if m['included']!=104461 or m['projection_sha256']!='c34ed776e9b8b681c3b53a34ee05e91352636b40f0185daba0677b05dae4da93':raise ValueError('unexpected projection')
    units={};ranks=collections.Counter();missing=0;total=0;all_rows=[]
    for s in m['shards']:
        key=s['key']
        if len(key)!=1 or key not in 'abcdefghijklmnopqrstuvwxyz' or s['file']!='surname-'+key+'.json':raise ValueError('invalid shard')
        raw=(DIR/s['file']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=s['sha256']:raise ValueError('shard digest')
        rows=json.loads(raw)
        if len(rows)!=s['rows']:raise ValueError('shard count')
        all_rows.extend(rows)
        for v,p,o,surname,given,number,rank,unit in rows:
            total+=1
            ranks[rank]+=1
            if not unit:missing+=1;continue
            u=units.setdefault(unit,{'entries':0,'shards':set(),'ranks':collections.Counter()})
            u['entries']+=1;u['shards'].add(key);u['ranks'][rank]+=1
    if total!=104461 or len({r[2] for r in all_rows})!=total:raise ValueError('count')
    canonical=json.dumps(sorted(all_rows,key=lambda r:r[2]),ensure_ascii=True,separators=(',',':')).encode()
    if hashlib.sha256(canonical).hexdigest()!=m['projection_sha256']:raise ValueError('projection changed')
    return {'classification':'Source-listed unit and rank labels; counts are entries, not unit strength or unique people','projection_sha256':m['projection_sha256'],'source_rows':total,'without_unit':missing,'units':[{'label':k,'entries':v['entries'],'shards':sorted(v['shards']),'ranks':[[r,n] for r,n in sorted(v['ranks'].items())]} for k,v in sorted(units.items())],'ranks':[[r,n] for r,n in sorted(ranks.items())]}
def encoded():return (json.dumps(build(),ensure_ascii=True,separators=(',',':'))+'\n').encode()
if __name__=='__main__':
    p=DIR/'unit-directory.json';data=encoded()
    if '--check' in sys.argv:
        if p.read_bytes()!=data:raise ValueError('unit directory not reproducible')
    else:p.write_bytes(data)
    d=json.loads(data);print(json.dumps({'units':len(d['units']),'ranks':len(d['ranks']),'entries':d['source_rows'],'without_unit':d['without_unit']}))
