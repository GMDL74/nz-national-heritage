#!/usr/bin/env python3
"""Bounded download of four expressly offered NZ Mounted Rifles historical ebooks."""
import argparse, hashlib, json, pathlib, urllib.request, urllib.parse, time
SOURCES=[
("sinai-palestine.pdf","https://www.nzmr.net/pdf/nzsp1.pdf"),
("canterbury-mounted-rifles.pdf","https://www.nzmr.net/cmr/The_history_of_CMR_powles.pdf"),
("wellington-mounted-rifles.pdf","https://www.nzmr.net/pdf/WMR_official_history.pdf"),
("cameliers-palestine.pdf","https://nzmr.net/cameliers/With_the_Cameliers_in_Palestine.pdf")]
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        p=urllib.parse.urlsplit(newurl)
        if p.scheme!="https" or p.hostname not in {"nzmr.net","www.nzmr.net"}: raise ValueError("unexpected redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def main():
    a=argparse.ArgumentParser();a.add_argument("--output",type=pathlib.Path,required=True);root=a.parse_args().output.resolve()
    if any((p/".git").exists() for p in (root,*root.parents)):a.error("private output only")
    root.mkdir(parents=True,exist_ok=False)
    report=[]
    for name,url in SOURCES:
        try:
            with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage independent historical research; bounded ebook download"}),timeout=60) as f:
                data=f.read(30_000_001);final=f.geturl()
            if not 10000<len(data)<=30_000_000 or not data.startswith(b"%PDF-") or b"%%EOF" not in data[-4096:]:raise ValueError("invalid or oversized PDF")
            (root/name).write_bytes(data)
            report.append({"name":name,"url":url,"final_url":final,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),"status":"acquired"})
        except Exception as e:
            report.append({"name":name,"url":url,"status":"failed","reason":str(e)[:200]})
            if getattr(e,"code",None) in (401,403,429):break
        time.sleep(2)
    (root/"report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report))
if __name__=="__main__":main()
