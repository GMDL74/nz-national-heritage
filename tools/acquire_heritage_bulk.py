#!/usr/bin/env python3
"""Bounded first batch of institutional bulk downloads; private staging only."""
import argparse, hashlib, json, pathlib, re, urllib.request, urllib.parse, time
from html.parser import HTMLParser
PAGES=[
"https://natlib.govt.nz/bin/z/about-us/open-data/papers-past-metadata/papers-past-newspaper-open-data-pilot/json-papers-past-newspaper-open-data",
"https://natlib.govt.nz/about-us/open-data/papers-past-metadata/papers-past-newspaper-open-data-pilot/json-papers-past-newspaper-open-data",
"https://natlib.govt.nz/teaching-and-learning-resources/te-kupenga-stories-of-aotearoa-nz/about-us/open-data/papers-past-metadata/papers-past-newspaper-open-data-pilot/json-papers-past-newspaper-open-data"]
SUFF="https://nzhistory.govt.nz/sites/default/files/documents/1892-womens-suffrage-petition.xls"
class Links(HTMLParser):
    def __init__(self): super().__init__();self.items=[];self.url=None;self.words=[]
    def handle_starttag(self,t,a):
        if t=="a": self.url=dict(a).get("href");self.words=[]
    def handle_data(self,s):
        if self.url:self.words.append(s)
    def handle_endtag(self,t):
        if t=="a" and self.url:
            self.items.append((" ".join("".join(self.words).split()),self.url));self.url=None
def allowed(url):
    p=urllib.parse.urlsplit(url);h=p.hostname or ""
    return p.scheme=="https" and not p.username and not p.password and (h in {"nzhistory.govt.nz","natlib.govt.nz"} or h.endswith(".natlib.govt.nz") or h.endswith(".nzhistory.govt.nz"))
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not allowed(newurl): raise ValueError("redirect to unreviewed host")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(url,limit):
    if not allowed(url): raise ValueError("unreviewed download host")
    opener=urllib.request.build_opener(Redirect())
    with opener.open(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage independent research / bulk download pilot"}),timeout=60) as f:
        data=f.read(limit+1);final=f.geturl();ctype=f.headers.get("Content-Type","")
    if not data or len(data)>limit: raise ValueError("download size limit")
    return data,final,ctype
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",required=True,type=pathlib.Path);a=p.parse_args();root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private output must be outside checkout")
    root.mkdir(parents=True,exist_ok=True);report=[]
    def save(name,url,limit,kind):
        try:
            data,final,ctype=fetch(url,limit)
            if kind=="xls" and not data.startswith((bytes.fromhex("d0cf11e0a1b11ae1"),b"PK\x03\x04")):raise ValueError("not an Excel document")
            if kind=="archive" and not data.startswith((b"\x1f\x8b",b"PK\x03\x04")) and data[257:262]!=b"ustar":raise ValueError("not an archive")
            if kind=="csv" and ("html" in ctype.lower() or b"<html" in data[:2000].lower()):raise ValueError("not a CSV")
            (root/name).write_bytes(data);report.append({"name":name,"url":url,"final_url":final,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),"status":"acquired","publication":"private review required"})
        except Exception as e:report.append({"name":name,"url":url,"status":"failed","reason":str(e)[:300]})
    save("1892-womens-suffrage-petition.xls",SUFF,20_000_000,"xls")
    for page in PAGES:
        try:
            raw,final,_=fetch(page,8_000_000);parser=Links();parser.feed(raw.decode("utf-8",errors="replace"))
            links=[{"label":label,"url":urllib.parse.urljoin(final,url)} for label,url in parser.items if label.lower().startswith("download") or "json export readme" in label.lower()]
            if len(links)<10:raise ValueError("bulk download catalogue not found")
            (root/"papers-past-download-catalogue.json").write_text(json.dumps({"source":final,"links":links},indent=2),encoding="utf-8")
            report.append({"name":"Papers Past catalogue","url":final,"status":"catalogued","links":len(links)})
            for term in ["Auckland Chronicle and New Zealand Colonist","New Zealand Colonist and Port Nicholson Advertiser","New Zealand Herald and Auckland Gazette"]:
                matches=[x for x in links if x["label"].lower()=="download "+term.lower()]
                if len(matches)==1:
                    name=term.lower().replace(" ","-")+".archive"
                    save(name,matches[0]["url"],12_000_000,"archive");time.sleep(1)
            break
        except Exception as e:report.append({"name":"Papers Past catalogue","url":page,"status":"failed","reason":str(e)[:300]})
    (root/"acquisition-report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps([{"name":x["name"],"status":x["status"],"bytes":x.get("bytes"),"links":x.get("links"),"reason":x.get("reason")} for x in report]))
if __name__=="__main__":main()
