"""Cross-check public licensed name indexes; aggregate diagnostics only.
A common identifier is an archival reference lead, never proof of identity.
"""
import itertools,json,pathlib,sys
from collections import defaultdict
from research_staging import norm
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCES={"ww1":"data/ww1-name-index-v1.json","rnzaf":"data/rnzaf-name-index-v1.json","pow":"data/pow-name-index-v1.json","german-pow":"data/german-pow-name-index-v1.json"}
def groups(rows,field):
    out=defaultdict(set)
    for identifier,ordinal,surname,given in rows:
        name=norm(surname+" "+given)
        if field=="id":out[identifier].add(name)
        else:out[name].add(identifier)
    return out
def compare(a,b):
    x,y=groups(a,"id"),groups(b,"id")
    shared=x.keys()&y.keys()
    agreed=sum(bool(x[k]&y[k]) for k in shared)
    nx,ny=groups(a,"name"),groups(b,"name")
    names=nx.keys()&ny.keys()
    return {"rows_a":len(a),"rows_b":len(b),"shared_exact_identifiers":len(shared),"shared_identifiers_with_at_least_one_normalized_name_match":agreed,"shared_identifiers_without_normalized_name_match":len(shared)-agreed,"shared_normalized_names":len(names),"shared_names_without_common_identifier":sum(not bool(nx[k]&ny[k]) for k in names),"classification":"Unreviewed aggregate candidate diagnostics; no identity or date decisions; POW initials are not full given names"}
def load(path):
    d=json.loads(path.read_text(encoding="utf-8"))
    rows=d["rows"]
    if not isinstance(rows,list) or len(rows)>250000:raise ValueError("invalid rows")
    if any(not isinstance(r,list) or len(r)!=4 or not isinstance(r[0],str) or not isinstance(r[1],int) or any(not isinstance(s,str) or not s.strip() or len(s)>100 for s in r[2:]) for r in rows):raise ValueError("invalid projection")
    if len({(r[0],r[1]) for r in rows})!=len(rows):raise ValueError("duplicate source pairs")
    return rows
if __name__=="__main__":
    data={k:load(ROOT/v) for k,v in SOURCES.items()}
    for a,b in itertools.combinations(data,2):
        print(json.dumps({"source_a":a,"source_b":b,**compare(data[a],data[b])},sort_keys=True))
