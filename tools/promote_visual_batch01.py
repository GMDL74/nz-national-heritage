"""Promote only reviewed, byte-matched medal images on a candidate branch."""
import hashlib,json,pathlib,sys,shutil
root=pathlib.Path(__file__).resolve().parents[1]
out=pathlib.Path(sys.argv[1])
expected=json.loads((root/"docs/visual-batch01-approved.json").read_text())
manifest={p["id"]:p for p in json.loads((out/"candidate-manifest.json").read_text())}
def get(name): return json.loads((root/name).read_text())
def put(name,v): (root/name).write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n")
visuals=get("data/editorial-visuals.json")
responsive=get("data/responsive-visuals.json")
assert len(expected)==2
assert {p["id"] for p in expected}=={"grant-lifesaving-medal-1929","cumming-british-war-medal"}
for review in expected:
    id=review["id"]; p=manifest[id]
    for suffix,k in [(".original.jpg","original_sha256"),(".jpg","sha256"),(".webp","webp_sha256")]:
        actual=hashlib.sha256((out/(id+suffix)).read_bytes()).hexdigest()
        assert actual==p[k]==review[k], "Acquired bytes differ from visually inspected copy"
    assert p["rights_url"]=="https://creativecommons.org/licenses/by/4.0/"
    assert not any(v["id"]==id for v in visuals+responsive)
    dest="assets/editorial/"+id+".jpg"
    mobile="assets/responsive/"+id+".webp"
    shutil.copyfile(out/(id+".jpg"),root/dest)
    shutil.copyfile(out/(id+".webp"),root/mobile)
    v={k:p[k] for k in ["id","title","catalogue","rights_url","collections","records","kind","original_url","original_sha256","sha256","width","height","derivative_note"]}
    v.update({k:review[k] for k in ["date","caption","credit","alt"]})
    v.update(file=dest,rights="CC BY 4.0; resized, re-encoded reproductions.",publication_status="approved")
    visuals.append(v)
    responsive.append(dict(id=id,file=mobile,sha256=p["webp_sha256"],source_sha256=p["sha256"],width=p["webp_width"],height=p["webp_height"],bytes=p["webp_bytes"],derivative_note="Resized without cropping; WebP display derivative of registered JPEG; source rights retained."))
put("data/editorial-visuals.json",visuals)
put("data/responsive-visuals.json",responsive)
print("PASS: two reviewed medal photographs promoted; Upham portrait excluded")
