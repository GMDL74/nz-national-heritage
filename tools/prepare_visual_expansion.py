#!/usr/bin/env python3
"""Fetch exactly the allowlisted Commons candidates into a review package.
Does not change public pages, publish approvals, or modify source photographs."""
import hashlib, html, io, json, re, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"visual-review-package"
OUT.mkdir(exist_ok=True)
UA="NZNationalHeritageVisualReview/1.0 (https://github.com/GMDL74/nz-national-heritage; nznationalheritage@gmail.com)"
def fetch(url, limit):
    request=urllib.request.Request(url,headers={"User-Agent":UA})
    with urllib.request.urlopen(request,timeout=60) as response:
        host=urllib.parse.urlparse(response.geturl()).hostname
        if host not in {"commons.wikimedia.org","upload.wikimedia.org"}:
            raise ValueError("unexpected download host")
        data=response.read(limit+1)
    if len(data)>limit: raise ValueError("response exceeds limit")
    return data
def plain(s):
    return html.unescape(re.sub(r"<[^>]*>"," ",s)).strip()
def digest(b): return hashlib.sha256(b).hexdigest()
def esc(s): return html.escape(str(s),quote=True)
def normalize(s):
    return s.replace("http://","https://").rstrip("/")
def write_derivative(image,path,fmt,size):
    copy=image.copy()
    copy.thumbnail((size,size),Image.Resampling.LANCZOS)
    copy.save(path,format=fmt,quality=87 if fmt=="JPEG" else 82)
    return dict(file=path.name,width=copy.width,height=copy.height,sha256=digest(path.read_bytes()),bytes=path.stat().st_size)
rows=json.loads((ROOT/"docs/visual-expansion-candidates.json").read_text())
report=[]
for row in rows:
    entry=dict(row)
    try:
        query=urllib.parse.urlencode(dict(action="query",titles=row["commons_title"],prop="imageinfo",iiprop="url|size|mime|sha1|extmetadata",format="json",formatversion=2))
        page=json.loads(fetch("https://commons.wikimedia.org/w/api.php?"+query,3_000_000))["query"]["pages"][0]
        if page.get("missing") or "imageinfo" not in page: raise ValueError("file unavailable")
        info=page["imageinfo"][0]
        meta=info["extmetadata"]
        get=lambda k: meta.get(k,{}).get("value","")
        license_url=normalize(get("LicenseUrl"))
        if license_url!=normalize(row["expected_license"]):
            raise ValueError("license mismatch: "+license_url)
        if get("Restrictions").strip(): raise ValueError("additional restrictions: "+plain(get("Restrictions")))
        artist=plain(get("Artist"))
        if not artist: raise ValueError("missing source artist")
        if info["mime"]!="image/jpeg": raise ValueError("unexpected MIME type")
        url=info["url"]
        if urllib.parse.urlparse(url).hostname!="upload.wikimedia.org": raise ValueError("unexpected original host")
        original=fetch(url,40_000_000)
        with Image.open(io.BytesIO(original)) as opened:
            if opened.format!="JPEG": raise ValueError("not a JPEG")
            opened.load()
            image=ImageOps.exif_transpose(opened).convert("RGB")
        if min(image.size)<300: raise ValueError("image too small")
        entry.update(status="ready for visual and rights review",catalogue=info["descriptionurl"],original_url=url,original_sha256=digest(original),source_artist=artist,source_credit=plain(get("Credit")),source_attribution=plain(get("Attribution")),source_description=plain(get("ImageDescription")),source_license=license_url,source_license_label=plain(get("LicenseShortName")),original_width=image.width,original_height=image.height)
        entry["jpeg"]=write_derivative(image,OUT/(row["id"]+".jpg"),"JPEG",1200)
        entry["webp"]=write_derivative(image,OUT/(row["id"]+".webp"),"WEBP",640)
        entry["derivative_note"]="EXIF orientation respected; resized without cropping, re-encoded as JPEG and WebP, no generative changes. Source licence retained."
    except Exception as e:
        entry.update(status="blocked",error=str(e))
        print(row["id"],"BLOCKED",str(e))
    else: print(row["id"],"READY")
    report.append(entry)
    time.sleep(1)
(OUT/"review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
figures=[]
for x in report:
    if x["status"]!="ready for visual and rights review":
        figures.append("<article><h2>"+esc(x["title"])+"</h2><p>Blocked: "+esc(x["error"])+"</p></article>")
        continue
    figures.append('<figure><img src="'+esc(x["jpeg"]["file"])+'" alt="'+esc(x["alt"])+'"><figcaption><h2>'+esc(x["title"])+'</h2><p>'+esc(x["caption"])+'</p><p>'+esc(x["credit"] or x["source_artist"])+'; source artist: '+esc(x["source_artist"])+'</p><p><a href="'+esc(x["catalogue"])+'">Catalogue</a> · <a href="'+esc(x["source_license"])+'">Licence</a></p><p>'+esc(x["derivative_note"])+'</p></figcaption></figure>')
(OUT/"preview.html").write_text('<!doctype html><html lang="en-NZ"><meta charset="utf-8"><title>Candidate visual review — not published</title><style>body{font:16px system-ui;max-width:1100px;margin:auto;padding:20px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}figure{margin:0;border:1px solid #ddd;padding:15px}img{width:100%;height:240px;object-fit:contain}</style><h1>Candidate visual review — not published</h1><p>Verify image subject, credit requirements and cultural/privacy conditions before adding to the public register.</p><main>'+"".join(figures)+'</main></html>')
print(sum(x["status"]=="ready for visual and rights review" for x in report),"of",len(report),"ready for review")
if not any(x["status"]=="ready for visual and rights review" for x in report): raise SystemExit(1)
