"""Generate a private, evidence-linked research review queue from the licensed POW projections.
No external requests, public reports, master writes or automatic identity decisions.
"""
import argparse, hashlib, json, os, pathlib, re
from collections import defaultdict,Counter
from audit_public_name_overlap import ROOT,SOURCES,load,compare_initials
from research_staging import private_path

PINS={"pow":"0bdd9b501bf5e29b52ab2c513f2fc26c8abb3ce0ac408b23520d88f7caa9a803","german-pow":"7faa45ad6d3f42fb8624560baa04d02f2a90a1df695a180965fd73f0f7618a7e"}
PROVIDERS={"pow":"https://zenodo.org/records/3860962","german-pow":"https://zenodo.org/records/3955186"}
PRIORITY={"ambiguous":1,"different_surname":1,"surname_only":2,"initials_prefix":3}
def projection(path,stem):
    data=json.loads(path.read_text(encoding="utf-8"))
    rows=load(path)
    sha=hashlib.sha256(json.dumps(rows,ensure_ascii=True,separators=(",",":")).encode()).hexdigest()
    if sha!=data["rows_sha256"]:raise ValueError("projection digest mismatch")
    if sha!=PINS[stem]:raise ValueError("unreviewed projection revision")
    if data["source"]["url"]!=PROVIDERS[stem]:raise ValueError("source changed")
    return rows,sha
def queue(a,b,pins):
    def group(rows):
        result=defaultdict(list)
        for row in rows:
            if not re.fullmatch(r"C?[1-9][0-9]{0,9}",row[0]):raise ValueError("invalid identifier")
            result[row[0]].append(row)
        return result
    x,y=group(a),group(b)
    cases=[]
    for identifier in sorted(x.keys()&y.keys()):
        categories=compare_initials(x[identifier],y[identifier])["categories"]
        category=next(k for k,v in categories.items() if v)
        if category not in PRIORITY:continue
        evidence=[]
        for stem,rows in (("pow",x[identifier]),("german-pow",y[identifier])):
            for i,ordinal,surname,given in rows:
                evidence.append({"source":stem,"provider":PROVIDERS[stem],"source_row":ordinal,"surname":surname,"initials" if stem=="pow" else "given_names":given,"projection_sha256":pins[stem]})
        case_id="pow-"+hashlib.sha256((identifier+"|"+pins["pow"]+"|"+pins["german-pow"]).encode()).hexdigest()[:24]
        cases.append({"case_id":case_id,"priority":PRIORITY[category],"reason":category,"status":"unreviewed","identifier":identifier,"evidence":evidence,"catalogue_lead":"https://www.aucklandmuseum.com/war-memorial/online-cenotaph/record/"+identifier,"review_tasks":["Inspect original provider source rows and catalogue record; record exact citations.","Establish whether the sources share a transcription origin; do not count dependent sources as independent confirmation.","Seek independent historical evidence for identity and relevant dated events where available.","Record alternative explanations, unresolved evidence, and a human review decision before publication."],"verified_identity":None,"verified_dates":[],"review_decision":None})
    return sorted(cases,key=lambda r:(r["priority"],r["case_id"]))
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--private-output",required=True);args=p.parse_args()
    out=private_path(args.private_output)
    # Never overwrite prior private reviews. No case content sent to stdout.
    os.umask(0o077)
    a,pa=projection(ROOT/SOURCES["pow"],"pow");b,pb=projection(ROOT/SOURCES["german-pow"],"german-pow")
    cases=queue(a,b,{"pow":pa,"german-pow":pb})
    with out.open("x",encoding="utf-8") as f:
        json.dump({"classification":"Private unreviewed research leads; not publishable findings","source_pins":{"pow":pa,"german-pow":pb},"cases":cases},f,ensure_ascii=False,indent=2)
    print(json.dumps({"cases":len(cases),"categories":dict(Counter(c["reason"] for c in cases)),"identity_decisions":0},sort_keys=True))
if __name__=="__main__":main()
