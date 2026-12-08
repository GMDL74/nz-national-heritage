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
def compare_initials(initial_rows,full_rows):
    """Source-aware comparison: declared initials vs given names. Never infer identity."""
    import re
    def group(rows):
        result=defaultdict(list)
        for identifier,ordinal,surname,given in rows:
            result[identifier].append((norm(surname),norm(given)))
        return result
    def initials(value):
        if not re.fullmatch(r"[a-z .'-]+",value):return None
        letters=re.sub(r"[ .'-]","",value)
        return letters if 1<=len(letters)<=8 else None
    def full_initials(value):
        if not re.fullmatch(r"[a-z .'-]+",value):return None
        return "".join(w[0] for w in re.split(r"[ .-]+",value) if w) or None
    counts=dict.fromkeys(("exact_given_text","initials_exact","initials_prefix","surname_only","different_surname","ambiguous"),0)
    a,b=group(initial_rows),group(full_rows)
    for identifier in a.keys()&b.keys():
        categories=set()
        for surname,given in a[identifier]:
            for surname2,given2 in b[identifier]:
                if surname!=surname2:cat="different_surname"
                elif given==given2:cat="exact_given_text"
                else:
                    x,y=initials(given),full_initials(given2)
                    if x and y and x==y:cat="initials_exact"
                    elif x and y and (x.startswith(y) or y.startswith(x)):cat="initials_prefix"
                    else:cat="surname_only"
                categories.add(cat)
        counts[next(iter(categories)) if len(categories)==1 else "ambiguous"]+=1
    assert sum(counts.values())==len(a.keys()&b.keys())
    return {"shared_exact_identifiers":sum(counts.values()),"categories":counts,"classification":"Unreviewed name compatibility; no identity, independence, date or historical error confirmed"}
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
    print(json.dumps({"source_aware_pow_comparison":compare_initials(data["pow"],data["german-pow"])},sort_keys=True))
