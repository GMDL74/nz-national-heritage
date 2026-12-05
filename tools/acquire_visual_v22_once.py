import urllib.request, hashlib, io, json, base64
from PIL import Image,ImageOps
name="New_Zealand-1842.jpg"
h=hashlib.md5(name.encode()).hexdigest()
url="https://upload.wikimedia.org/wikipedia/commons/"+h[0]+"/"+h[:2]+"/"+name
with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"NZNationalHeritageResearch/1.0 (nznationalheritage@gmail.com)"}),timeout=40) as r:data=r.read(8*1024*1024+1)
assert len(data)<=8*1024*1024
with Image.open(io.BytesIO(data)) as im:
 assert im.format=="JPEG" and im.size==(900,600)
 im.load();view=ImageOps.exif_transpose(im).convert("RGB")
def emit(id,meta,b):
 print("V22_META "+json.dumps(dict(meta,id=id,sha256=hashlib.sha256(b).hexdigest(),bytes=len(b))))
 b64=base64.b64encode(b).decode()
 for i in range(0,len(b64),3500):print("V22_PART "+json.dumps({"id":id,"offset":i,"content":b64[i:i+3500]}))
out=io.BytesIO();view.save(out,format="JPEG",quality=85,optimize=True);large=out.getvalue()
emit("mount-lifesaving-2008",dict(original_url=url,original_sha256=hashlib.sha256(data).hexdigest(),width=view.width,height=view.height),large)
with Image.open(io.BytesIO(large)) as im:
 view=im.convert("RGB");view.thumbnail((640,640),Image.Resampling.LANCZOS)
out=io.BytesIO();view.save(out,format="WEBP",quality=78,method=6)
emit("small-mount-lifesaving-2008",dict(source_sha256=hashlib.sha256(large).hexdigest(),width=view.width,height=view.height),out.getvalue())
print("V22_COMPLETE 2")
