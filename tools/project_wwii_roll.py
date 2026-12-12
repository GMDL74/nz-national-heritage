#!/usr/bin/env python3
"""Auckland Museum CC BY 4.0 WWII roll: minimal name/locator finding aid.
Only source-listed deceased names and archival row pointers. Never export next of kin,
notes, addresses, or other original columns. No inferred identities or reviewed claims.
"""
import argparse, collections, csv, hashlib, io, json, pathlib, re, subprocess, tempfile, unicodedata, zipfile
from xml.etree import ElementTree as ET
URL="https://zenodo.org/records/3975227/files/Roll-of-Honour-Auckland-Province-1939-1945-MS-1993-139.xlsx?download=1"
SHA="054afd65d9611ae7c09e934210ef48f3fb2f734963935d04f3ce3fcbb8f19369"
NS="{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
def normal(s): return " ".join(s.strip().casefold().split())
def name_ok(s): return 0<len(s)<=100 and any(c.isalpha() for c in s) and all(unicodedata.category(c).startswith(("L","M")) or c in " -'’." for c in s)
def rows(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if sum(m.file_size for m in z.infolist())>100000000: raise ValueError("expanded limit")
        def xml(p):
            raw=z.read(p)
            if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper(): raise ValueError("XML declarations")
            return ET.fromstring(raw)
        shared=[]
        if "xl/sharedStrings.xml" in z.namelist(): shared=["".join(t.text or "" for t in e.iter(NS+"t")) for e in xml("xl/sharedStrings.xml").iter(NS+"si")]
        for row in xml("xl/worksheets/sheet1.xml").iter(NS+"row"):
            out={}
            for c in row.findall(NS+"c"):
                col=re.sub(r"[0-9]","",c.get("r",""))
                v=c.findtext(NS+"v","")
                if c.get("t")=="s": v=shared[int(v)]
                elif c.get("t")=="inlineStr": v="".join(t.text or "" for t in c.iter(NS+"t"))
                out[col]=v.strip()
            if any(out.values()): yield int(row.get("r")),out
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",type=pathlib.Path,required=True);a=p.parse_args()
    with tempfile.TemporaryDirectory() as d:
        f=pathlib.Path(d)/"source.xlsx"
        subprocess.run(["curl","--fail","--silent","--show-error","--proto","=https","--max-filesize","2000000","--connect-timeout","15","--max-time","90","--output",str(f),URL],check=True)
        data=f.read_bytes()
    if len(data)!=383973 or hashlib.sha256(data).hexdigest()!=SHA: raise ValueError("pinned source changed")
    source=list(rows(data));header=source[0][1]
    if source[0][0]!=1 or any(normal(header.get(k,""))!=v for k,v in {"D":"service no.","E":"rank","F":"last name","G":"first name","I":"unit","J":"next of kin"}.items()): raise ValueError("source schema changed")
    if len(source)!=4677: raise ValueError("populated source row count changed")
    if not ("cenotaph" in normal(header.get("C","")) and "sequence" in normal(header.get("A",""))): raise ValueError("locator header changed")
    included=[];excluded=collections.Counter()
    for n,r in source[1:]:
        sn,gn,cid,seq=(r.get(k,"") for k in ("F","G","C","A"))
        if not re.fullmatch(r"[0-9]{1,8}",seq): excluded["non_numeric_sequence"]+=1;continue
        if not re.fullmatch(r"(?:C[0-9]{1,10}|[0-9]{1,10})",cid): excluded["unmatched_or_invalid_locator"]+=1;continue
        if not name_ok(sn) or not name_ok(gn): excluded["name_format"]+=1;continue
        included.append({"worksheet_row":n,"sequence":seq,"cenotaph_id":cid,"surname":sn,"given_names":gn})
    if len(included)+sum(excluded.values())!=4676 or len({r["worksheet_row"] for r in included})!=len(included) or len(included)<4000: raise ValueError("projection reconciliation failed")
    a.output.mkdir(parents=True,exist_ok=True)
    payload=json.dumps(included,ensure_ascii=False,indent=2)+"\n"
    (a.output/"wwii-roll-finding-aid.json").write_text(payload,encoding="utf-8")
    with (a.output/"wwii-roll-finding-aid.csv").open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=["worksheet_row","sequence","cenotaph_id","surname","given_names"]);w.writeheader();w.writerows(included)
    meta={"source":"Auckland War Memorial Museum, Roll of Honour, Auckland Province 1939-1945, MS-1993-139, Zenodo v1","doi":"10.5281/zenodo.3975227","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":SHA,"projection_sha256":hashlib.sha256(payload.encode()).hexdigest(),"source_populated_rows_including_header":len(source),"publisher_reported_entries":4668,"included":len(included),"excluded":dict(excluded),"distinct_cenotaph_ids":len({r["cenotaph_id"] for r in included}),"scope":"Source-listed names and locators only; not verified identities. Next of kin and all other columns excluded. Source transcription may contain errors. Candidate finding aid for separate review, not released historical records."}
    (a.output/"manifest.json").write_text(json.dumps(meta,indent=2)+"\n")
    print(json.dumps(meta,sort_keys=True))
if __name__=="__main__": main()
