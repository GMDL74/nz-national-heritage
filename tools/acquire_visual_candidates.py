"""Prepare three explicit archival image candidates. Never writes into the public site."""
import base64
import hashlib
import io
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request
from PIL import Image

root = pathlib.Path(__file__).resolve().parents[1]
out = pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
candidates = json.loads((root / "docs/visual-acquisition-candidates.json").read_text())
assert len(candidates) == 3
Image.MAX_IMAGE_PIXELS = 40_000_000
manifest = []
for p in candidates:
    assert re.fullmatch(r"[a-z0-9-]+", p["id"]) and p["publication_status"] == "candidate"
    assert p["rights_url"] in ("https://creativecommons.org/licenses/by/4.0/", "https://creativecommons.org/licenses/by-sa/2.0/")
    name = p["filename"].replace(" ", "_")
    assert "/" not in name and "\\" not in name
    digest = hashlib.md5(name.encode()).hexdigest()
    url = "https://upload.wikimedia.org/wikipedia/commons/" + digest[0] + "/" + digest[:2] + "/" + urllib.parse.quote(name)
    req = urllib.request.Request(url, headers={"User-Agent": "NZNationalHeritage/1.0 (archival acquisition; nznationalheritage@gmail.com)"})
    with urllib.request.urlopen(req, timeout=60) as r:
        final = urllib.parse.urlparse(r.geturl())
        assert final.scheme == "https" and final.hostname == "upload.wikimedia.org"
        data = r.read(20_000_001)
    assert 0 < len(data) <= 20_000_000
    assert data[:2] == b"\xff\xd8"
    with Image.open(io.BytesIO(data)) as img:
        assert img.format == "JPEG"
        img.verify()
    with Image.open(io.BytesIO(data)) as img:
        from PIL import ImageOps
        im = ImageOps.exif_transpose(img).convert("RGB")
        original_size = list(im.size)
        im.thumbnail((1200,1200),Image.Resampling.LANCZOS)
        b = io.BytesIO()
        im.save(b,format="JPEG",quality=85,optimize=True)
        jpg = b.getvalue()
        full_size = list(im.size)
        im.thumbnail((640,640),Image.Resampling.LANCZOS)
        b = io.BytesIO()
        im.save(b,format="WEBP",quality=80,method=6)
        webp = b.getvalue()
        small_size = list(im.size)
    (out / (p["id"] + ".original.jpg")).write_bytes(data)
    (out / (p["id"] + ".jpg")).write_bytes(jpg)
    (out / (p["id"] + ".webp")).write_bytes(webp)
    item = {**p,"original_url":url,"original_sha256":hashlib.sha256(data).hexdigest(),"original_size":original_size,"sha256":hashlib.sha256(jpg).hexdigest(),"width":full_size[0],"height":full_size[1],"webp_sha256":hashlib.sha256(webp).hexdigest(),"webp_width":small_size[0],"webp_height":small_size[1],"webp_bytes":len(webp),"derivative_note":"EXIF orientation respected; resized without cropping, converted to RGB and encoded as JPEG and WebP. No generative alteration."}
    manifest.append(item)
    print("ACQUIRED CANDIDATE",p["id"],"original",len(data),"jpeg",len(jpg),"webp",len(webp))
(out / "candidate-manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
print("PASS: acquired",len(manifest),"candidates; original bytes, display copies and hashes retained. Not approved for publication.")
