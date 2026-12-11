#!/usr/bin/env python3
"""Bounded private study acquisition of explicitly offered NZ official histories."""
import argparse,hashlib,json,pathlib,time,urllib.parse,urllib.request,zipfile,io
from html.parser import HTMLParser
BASE="https://www.22battalion.org.nz/publications/publications-all.php"
HOSTS={"www.22battalion.org.nz","22battalion.org.nz"}
TARGETS={"22 battalion","28 (maori) battalion","crete","to greece","the relief of tobruk","alam halfa and alamein","italy volume i","italy volume ii","prisoners of war","problems of 2nzef","the pacific","royal nz air force"}
class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[];self.href=None;self.words=[]
    def handle_starttag(self,t,a):
        if t=="a":self.href=dict(a).get("href");self.words=[]
    def handle_data(self,s):
        if self.href:self.words.append(s)
    def handle_endtag(self,t):
        if t=="a" and self.href:self.links.append(("".join(self.words).strip(),self.href));self.href=None
def permitted(url):
    p=urllib.parse.urlsplit(url);return p.scheme=="https" and p.hostname in HOSTS and not p.username and not p.password
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not permitted(newurl):raise ValueError("unreviewed redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(url,limit):
    if not permitted(url):raise ValueError("unreviewed host")
    with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage historical personal-study acquisition"}),timeout=45) as f:
        data=f.read(limit+1)
    if not data or len(data)>limit:raise ValueError("size limit")
    return data
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",required=True,type=pathlib.Path);a=p.parse_args();root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private output only")
    root.mkdir(parents=True,exist_ok=False)
    raw=fetch(BASE,2_000_000);parser=Links();parser.feed(raw.decode("utf-8-sig",errors="replace"))
    urls=sorted(set(urllib.parse.urljoin(BASE,u) for label,u in parser.links if label.lower()=="epub" and u.lower().split("?")[0].endswith(".epub")))
    if not 10<=len(urls)<=60:raise ValueError("unexpected catalogue size")
    (root/"catalogue.json").write_text(json.dumps({"url":BASE,"sha256":hashlib.sha256(raw).hexdigest(),"epub_urls":urls},indent=2))
    # Use exact file names from the offered catalogue; select a first bounded batch.
    wanted={"22battalion","28battalion","crete","greece","tobruk","alamein","italy1","italy2","prisoners","problems","pacific","rnzaf"}
    selected=[u for u in urls if pathlib.PurePosixPath(urllib.parse.urlsplit(u).path).stem.casefold() in wanted]
    # If provider names differ, preserve catalogue and explicitly report omissions.
    report=[];total=0
    for u in selected:
        name=pathlib.PurePosixPath(urllib.parse.urlsplit(u).path).name
        try:
            data=fetch(u,min(24_000_000,120_000_000-total))
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                if sum(i.file_size for i in z.infolist())>200_000_000 or z.read("mimetype").strip()!=b"application/epub+zip" or "META-INF/container.xml" not in z.namelist():raise ValueError("invalid EPUB")
                if z.testzip() is not None:raise ValueError("corrupt EPUB")
            (root/name).write_bytes(data);total+=len(data)
            report.append({"file":name,"url":u,"status":"acquired","bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()})
        except Exception as e:
            report.append({"file":name,"url":u,"status":"failed","reason":str(e)[:200]})
            if getattr(e,"code",None) in (401,403,429):break
        time.sleep(2)
    result={"scope":"Private personal noncommercial study only. No public or commercial reuse clearance.","rights":"https://www.22battalion.org.nz/disclaimer.php","catalogue_urls":len(urls),"selected_urls":len(selected),"files":report,"bytes":total}
    (root/"report.json").write_text(json.dumps(result,indent=2));print(json.dumps(result))
if __name__=="__main__":main()
