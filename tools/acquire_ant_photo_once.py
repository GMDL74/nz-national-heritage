"""Acquire two specific publicly reusable photographs; no repository write access."""
import urllib.request,urllib.parse,hashlib,io,base64,json
from PIL import Image,ImageOps
items=[
("scott-base-2006","Scott_Base,_Antarctica,_Jan_2006.jpg",(1878,1075)),
("cape-hallett-northwind-arneb","Lot_2282-10_(22059334665).jpg",(2432,1892)),
]
for ident,name,expected in items:
    h=hashlib.md5(name.encode()).hexdigest()
    url="https://upload.wikimedia.org/wikipedia/commons/"+h[0]+"/"+h[:2]+"/"+urllib.parse.quote(name,safe="()_,.-")
    req=urllib.request.Request(url,headers={"User-Agent":"NZNationalHeritageResearch/1.0 (nznationalheritage@gmail.com)"})
    with urllib.request.urlopen(req,timeout=40) as r:
        data=r.read(8*1024*1024+1)
    if len(data)>8*1024*1024:raise ValueError("Oversized source")
    with Image.open(io.BytesIO(data)) as im:
        if im.format!="JPEG" or im.size!=expected:raise ValueError("Source dimensions or format differ: "+ident)
        im.load()
        view=ImageOps.exif_transpose(im).convert("RGB")
        view.thumbnail((1000,1000),Image.Resampling.LANCZOS)
        out=io.BytesIO();view.save(out,format="JPEG",quality=82,optimize=True)
        width,height=view.size
    rendered=out.getvalue()
    print("PHOTO_META "+json.dumps({"id":ident,"source_url":url,"original_sha256":hashlib.sha256(data).hexdigest(),"sha256":hashlib.sha256(rendered).hexdigest(),"width":width,"height":height,"bytes":len(rendered)}))
    enc=base64.b64encode(rendered).decode()
    for offset in range(0,len(enc),3500):
        print("PHOTO_PART "+json.dumps({"id":ident,"offset":offset,"base64":enc[offset:offset+3500]}))
print("PHOTO_COMPLETE 2")
