"""Read-only acquisition of three specifically reviewed archival assets."""
import urllib.request,urllib.parse,hashlib,io,base64,json
from PIL import Image,ImageOps
items=[
("sixth-contingent-1901","Sixth_New_Zealand_Contingent_marching_down_Wellesley_Street,_Auckland.jpg",(988,741)),
("hardham-1920","William_James_Hardham,_by_Harry_Linley_Richardson,_1920_(12090911874).jpg",(1280,1803)),
("merchant-navy-1940","Portrait_of_two_men_on_a_ship_(AM_79111-1).jpg",(1275,1042)),
]
for ident,name,expected in items:
    h=hashlib.md5(name.encode()).hexdigest()
    url="https://upload.wikimedia.org/wikipedia/commons/"+h[0]+"/"+h[:2]+"/"+urllib.parse.quote(name,safe="()_,.-")
    req=urllib.request.Request(url,headers={"User-Agent":"NZNationalHeritageResearch/1.0 (nznationalheritage@gmail.com)"})
    with urllib.request.urlopen(req,timeout=40) as r: data=r.read(12*1024*1024+1)
    if len(data)>12*1024*1024:raise ValueError("Oversized source")
    with Image.open(io.BytesIO(data)) as im:
        if im.format!="JPEG" or im.size!=expected:raise ValueError("Source dimensions or format differ: "+ident)
        im.load(); view=ImageOps.exif_transpose(im).convert("RGB")
        view.thumbnail((1200,1200),Image.Resampling.LANCZOS)
        out=io.BytesIO();view.save(out,format="JPEG",quality=84,optimize=True)
        width,height=view.size
    rendered=out.getvalue()
    print("VISUAL_META "+json.dumps({"id":ident,"original_url":url,"original_sha256":hashlib.sha256(data).hexdigest(),"sha256":hashlib.sha256(rendered).hexdigest(),"width":width,"height":height,"bytes":len(rendered)}))
    enc=base64.b64encode(rendered).decode()
    for offset in range(0,len(enc),3500):
        print("VISUAL_PART "+json.dumps({"id":ident,"offset":offset,"base64":enc[offset:offset+3500]}))
print("VISUAL_COMPLETE 3")
