"""Acquire three reviewed sources and prepare smaller faithful display derivatives."""
import urllib.request,urllib.parse,hashlib,io,base64,json
from pathlib import Path
from PIL import Image,ImageOps
root=Path('.')
items=[
("warner-letter-1915","Letter_from_William_Henry_Warner_(WW1_Soldier)_to_his_parents_-_April_1915_(17325645205).jpg",(5162,2666)),
("korea-service-medal","Medal,_campaign_(AM_1996.185.11-9).jpg",(1584,1788)),
("parnell-korea-memorial","Korean_War_memorial,_Parnell,_2014_3003-0763.jpg",(1632,1224)),
]
def emit(meta,data):
    print("V21_META "+json.dumps(dict(meta,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data))))
    enc=base64.b64encode(data).decode()
    for offset in range(0,len(enc),3500):
        print("V21_PART "+json.dumps({"id":meta["id"],"offset":offset,"base64":enc[offset:offset+3500]}))
def render(im,limit,fmt):
    view=im.copy();view.thumbnail((limit,limit),Image.Resampling.LANCZOS)
    out=io.BytesIO()
    if fmt=="JPEG":view.save(out,format=fmt,quality=86,optimize=True)
    else:view.save(out,format=fmt,quality=78,method=6)
    return view.size,out.getvalue()
existing=json.loads((root/'data/editorial-visuals.json').read_text())+json.loads((root/'data/photograph-gallery.json').read_text())
for p in existing:
    data=(root/p['file']).read_bytes()
    assert hashlib.sha256(data).hexdigest()==p['sha256']
    with Image.open(io.BytesIO(data)) as img:
        img.load();view=ImageOps.exif_transpose(img).convert("RGB")
    (w,h),small=render(view,640,"WEBP")
    emit({"id":"small-"+p['id'],"source_id":p['id'],"source_sha256":p['sha256'],"width":w,"height":h},small)
for ident,name,expected in items:
    h=hashlib.md5(name.encode()).hexdigest()
    url="https://upload.wikimedia.org/wikipedia/commons/"+h[0]+"/"+h[:2]+"/"+urllib.parse.quote(name,safe="()_,.-")
    req=urllib.request.Request(url,headers={"User-Agent":"NZNationalHeritageResearch/1.0 (nznationalheritage@gmail.com)"})
    with urllib.request.urlopen(req,timeout=50) as r:data=r.read(20*1024*1024+1)
    assert len(data)<=20*1024*1024
    with Image.open(io.BytesIO(data)) as img:
        assert img.format=="JPEG" and img.size==expected,(ident,img.format,img.size)
        img.load();view=ImageOps.exif_transpose(img).convert("RGB")
    (w,h),large=render(view,1200,"JPEG")
    sha=hashlib.sha256(large).hexdigest()
    emit({"id":ident,"original_url":url,"original_sha256":hashlib.sha256(data).hexdigest(),"width":w,"height":h},large)
    with Image.open(io.BytesIO(large)) as im:
        (w,h),small=render(im.convert("RGB"),640,"WEBP")
    emit({"id":"small-"+ident,"source_id":ident,"source_sha256":sha,"width":w,"height":h},small)
print("V21_COMPLETE "+str(len(existing)+2*len(items)))
