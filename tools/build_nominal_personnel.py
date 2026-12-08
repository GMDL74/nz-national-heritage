"""Build a review candidate of sharded nominal-roll personnel indexes.
Source-pinned, allowlisted historical fields only. Never copy raw source into the repository.
"""
import argparse,csv,hashlib,io,json,pathlib,re,unicodedata
from collections import Counter,defaultdict
SOURCE_SHA="bf1b17b0569af2c3290cbe4916cb4b3bfa5e1ebbfda549a03b38013df94646a8"
ROW_SHA="c34ed776e9b8b681c3b53a34ee05e91352636b40f0185daba0677b05dae4da93"
SOURCE={"doi":"10.5281/zenodo.3530901","url":"https://zenodo.org/records/3530901","credit":"New Zealand Army, 2nd Expeditionary Force; Government Printer; Auckland War Memorial Museum (hosting institution)","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":SOURCE_SHA,"changes":"Selected original surname, forename, army number, rank, unit and archival locators only. Other fields withheld."}
FIELDS=["volume","page","logical_csv_ordinal","surname","forename","army_number","rank","unit"]
ROOT=pathlib.Path(__file__).resolve().parents[1]
def sha(data):return hashlib.sha256(data).hexdigest()
def canonical(value):return json.dumps(value,ensure_ascii=True,separators=(",",":")).encode("ascii")
def norm(v):return "".join(c for c in unicodedata.normalize("NFKD",v.casefold()) if not unicodedata.combining(c))
def name_ok(v):return 0<len(v)<=100 and any(c.isalpha() for c in v) and all(unicodedata.category(c).startswith(("L","M")) or c in " -'’." for c in v)
def opt(v,limit,pattern):return v if len(v)<=limit and re.fullmatch(pattern,v) and any(c.isalnum() for c in v) else ""
def project(data):
    if sha(data)!=SOURCE_SHA:raise ValueError("unreviewed source revision")
    reader=csv.reader(io.StringIO(data.decode("utf-8-sig"),newline=""))
    header=next(reader)
    expected={1:"volume",2:"page",3:"surname",4:"forename",5:"army no.",6:"rank",8:"unit"}
    if len(header)!=19 or any(header[i].strip().casefold()!=v for i,v in expected.items()):raise ValueError("source schema changed")
    rows=[];rejects=Counter();coverage=Counter();total=0
    for ordinal,r in enumerate(reader,2):
        if not any(r):continue
        total+=1
        if len(r)!=19:raise ValueError("source row width changed")
        v,p=(r[i].strip() for i in (1,2))
        if not re.fullmatch(r"[0-9]{1,3}",v) or not re.fullmatch(r"[0-9]{1,5}",p) or not (1<=int(v)<=16 and 1<=int(p)<=10000):raise ValueError("invalid locator")
        v,p=int(v),int(p);coverage[v,p]+=1
        surname,given=(r[i].strip() for i in (3,4))
        if not name_ok(surname):rejects["surname_format"]+=1;continue
        if not name_ok(given):rejects["given_format"]+=1;continue
        rows.append([v,p,ordinal,surname,given,opt(r[5].strip(),32,r"[A-Za-z0-9 /.-]+"),opt(r[6].strip(),40,r"[A-Za-z0-9 /.'’-]+"),opt(r[8].strip(),120,r"[A-Za-z0-9 /.,&()'’-]+")])
    triples=[[v,p,n] for (v,p),n in sorted(coverage.items())]
    if total!=124630 or sha(canonical(triples))!="ee384efc81d6ad31bafd69ed433b3ff8a012c40c59a3fd48319ce78ef78c559a":raise ValueError("source locator coverage changed")
    if len(rows)!=104461 or dict(rejects)!={"given_format":129,"surname_format":20040} or sha(canonical(rows))!=ROW_SHA:raise ValueError("unreviewed personnel projection")
    return rows
def shard_key(row):
    value=norm(row[3]).lstrip(" -'.’")
    return value[0] if value and "a"<=value[0]<="z" else "other"
def write_candidate(rows,out):
    out=pathlib.Path(out).resolve()
    if ROOT in (out,*out.parents):raise ValueError("candidate output must be outside checkout")
    out.mkdir(parents=True,exist_ok=False)
    groups=defaultdict(list)
    for row in rows:groups[shard_key(row)].append(row)
    shards=[];lookup=defaultdict(set)
    for key,group in sorted(groups.items()):
        filename="surname-"+key+".json"
        payload=canonical(group)+b"\n"
        (out/filename).write_bytes(payload)
        shards.append({"key":key,"file":filename,"rows":len(group),"sha256":sha(payload)})
        for r in group:
            if r[5]:lookup[norm(r[5]).replace(" ","")].add(key)
    number_index={k:sorted(v) for k,v in sorted(lookup.items())}
    index=canonical(number_index)+b"\n"
    (out/"army-number-shards.json").write_bytes(index)
    manifest={"classification":"Institutional nominal-roll finding aid; source-listed fields, not verified biographies","version":"1.0.0","source":SOURCE,"fields":FIELDS,"source_rows":124630,"included":len(rows),"excluded":124630-len(rows),"projection_sha256":ROW_SHA,"shards":shards,"army_number_index":{"file":"army-number-shards.json","sha256":sha(index),"distinct_numbers":len(number_index)}}
    (out/"manifest.json").write_bytes(canonical(manifest)+b"\n")
    assert sum(s["rows"] for s in shards)==len(rows)
    print(json.dumps({"rows":len(rows),"shards":len(shards),"number_keys":len(number_index),"candidate_only":True}))
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--source",required=True);p.add_argument("--output",required=True);a=p.parse_args()
    path=pathlib.Path(a.source).resolve()
    if ROOT in (path,*path.parents) or path.stat().st_size>45000000:raise ValueError("source must be bounded and outside checkout")
    write_candidate(project(path.read_bytes()),a.output)
if __name__=="__main__":main()
