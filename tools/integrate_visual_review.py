"""Integrate the exact, visually reviewed artifact; never import other candidates."""
import hashlib, html, json, re, shutil, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SRC=Path(sys.argv[1])
approved={
"military-group-81949":("990eed47a49b42ec041ddc45e60c56ca4a50cb81e8e83466c7c7d7b86fae3864","d41715ba9f2ae259cfbb9271a4d1f1f99793d5a0d30132ce3917f387f08c9d56"),
"crichton-vc":("254d8450413be6ac1443e89b124f64b7393229c3b139befa896086637945e6f5","07750e9a907179da687c8aa02d8f9f65afe483b24f559a166a28568349888ab7"),
"waiuku-rolls":("035c4604f766436d66ae63c93026bc7768a7786ba874afe53207ea79159c98fe","bafbd82e776011ad6dc022f51a9bfdc2b58f3d14877c6a628ea2f12ecaa55acc"),
"auckland-cenotaph":("c69752569bf9251080b9da79f4c19f0970bf491e427c41b252802f66b1bfcea6","05be5d64ecae1f803380df6ecdad3d42721b1ccf3c27a9333fee312f087d76aa"),
"lyall-bay-lifesaving":("c69c1cd52803120c6b52fda665a278525b67477de3f7b93ca649d829a9030a8a","0b68c78e004edad135bde6049e2a9d3d0913ae2456e9e60e0b523f803ff3890d"),
"war-contingent-letter":("beac4cb2efbe391a7b1a82753bb6aef5f437c60a5ff2898628ce79b2fb0bef49","4b1b0fa627724f751c06a1241245a0f24a8150b81f0288c30d02da4617b02274"),
"historical-classroom":("185f68002940605ffe9397dfe39648bb9f0ed664b71b4ac6077b9cd169c0882c","3d5e5b73a82498c4e73e6e75b397f6be33d7ed9dad9d579eb6528cf45e7ba1b1"),
"whitaker-postcard-1916":("e067c72f2a333660a73bc1e787bc9f101a52781d733be983bd64182d0f383fe9","ab2230e33796534ac57f8eeef2cbceec6dd618451fe50985b69d2d32fb831103"),
"korean-veterans-2013":("845688860137666dc6c5bb9b0c4ea710ad37de9306b7b89444e0fe0823b8b0e7","3ca6a12b50232f018c08cc42a0e422c8831fa2650279e349f5c734b88c77e059"),
"bayliss-badge":("a7cb310c9a9916b0edde511b55c0ee53d43f94cc53cb1fda841ce5b482024187","fff4b1b6c080a5066d0999a91bba89e305fd43845e6e0cdd142c40a89af61282"),
"crossing-party-scott-base":("6c1cfb14bc9fd5fdc233af4a0547036bda2b092155a47051b24b627b5d12f22c","a8152cce2ba416724c393d283bc81e83d16da12880fcd2211efd57caa5684027")}
# Correct labels after inspecting the contact sheet and catalogue metadata.
corrections={
"military-group-81949":("Servicemen receiving refreshments at Wellsford","Tudor Collins photographed uniformed servicemen receiving refreshments outside the Wellsford ladies' rest room and Plunket room. No individual identities are asserted.","Black-and-white photograph of a crowd of uniformed men and women beside a refreshments table."),
"crichton-vc":("James Crichton’s Victoria Cross","Auckland Museum catalogues this Victoria Cross as James Crichton's. The image shows the medal and ribbon, not the case or the action.","Bronze cross suspended from a dark red ribbon against a pale background."),
"war-contingent-letter":("Leonard James Shaw’s letter from Codford, 1916","Shaw wrote to his niece Jessie Osborne from Codford on 11 September 1916, on New Zealand War Contingent Association letterhead. This image shows a handwritten page, not necessarily the letterhead.","A handwritten page of a First World War letter."),
"whitaker-postcard-1916":("Frank Whitaker’s postcard home, 1916","Auckland Museum records that Rifleman Frank S. Whitaker sent this card to his son on 14 November 1916. The image shows the handwritten reverse of the embroidered card.","Handwritten message on the reverse of a historical postcard."),
"bayliss-badge":("Graham George Bayliss — RNZAF badge","Auckland Museum associates the Royal New Zealand Air Force badge with Squadron Leader Graham George Bayliss. It illustrates service material culture, not a particular conflict or action.","Embroidered wings, crown and NZ letters on dark cloth."),
"crossing-party-scott-base":("Trans-Antarctic crossing party at Scott Base","Archives New Zealand catalogues this photograph as the crossing party just after arrival at Scott Base, associated with the Commonwealth Trans-Antarctic Expedition. Individual identities are not asserted.","Expedition members gathered beside an orange tracked vehicle."),
"korean-veterans-2013":("New Zealand Korean War remembrance visit, 2013","New Zealand veterans and the delegation visited the National Cemetery of Korea on 26 July 2013. A public ceremony, not a photograph of any specific oral history interviewee.","A delegation and ceremonial personnel assembled in front of a traditional gateway.")}
def esc(s): return html.escape(str(s),quote=True)
def read(p): return json.loads((ROOT/p).read_text())
def write(p,x): (ROOT/p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+"\n")
def hashfile(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def put(p,s): (ROOT/p).write_text(s,encoding="utf-8")
def fig(x, prefix="", gallery=False):
    i=x["id"]; f=x["file"]; rf="assets/responsive/"+i+".webp"
    idattr=' id="visual-'+i+'"' if gallery else ''
    cls="editorial-figure "+("editorial-gallery" if gallery else "editorial-card")
    if x["height"]>x["width"]: cls+=" editorial-portrait"
    link='<p class="visual-collection-links">Explore <a href="collections/'+x["collections"][0]+'.html">'+esc(x["collection_title"])+'</a></p>' if gallery else ""
    return '<!-- BEGIN EDITORIAL VISUAL --><figure class="'+cls+'"'+idattr+'><a href="'+prefix+f+'"><picture><source type="image/webp" media="(max-width: 760px)" srcset="'+prefix+rf+'"><img src="'+prefix+f+'" width="'+str(x["width"])+'" height="'+str(x["height"])+'" alt="'+esc(x["alt"])+'" loading="lazy" decoding="async"></picture></a><figcaption><strong>'+esc(x["title"])+'</strong><p>'+esc(x["caption"])+'</p><span class="editorial-credit">'+esc(x["credit"])+'</span> <a href="'+esc(x["catalogue"])+'">Source</a> · <a href="'+esc(x["rights_url"])+'">'+esc(x["rights"])+'</a><p>'+esc(x["derivative_note"])+'</p>'+link+'</figcaption></figure><!-- END EDITORIAL VISUAL -->'
manifest={x["id"]:x for x in json.loads((SRC/"review.json").read_text())}
editorial=read("data/editorial-visuals.json"); responsive=read("data/responsive-visuals.json")
cols=read("data/collections.json")
titles={c["id"]:c.get("title",c.get("name",c["id"])) for c in cols}
new={}
for i, hashes in approved.items():
    x=manifest[i]; assert x["status"]=="ready for visual and rights review"
    assert x["source_license"].rstrip("/") == x["expected_license"].rstrip("/")
    j,w=x["jpeg"],x["webp"]
    assert hashfile(SRC/j["file"])==j["sha256"]==hashes[0]
    assert hashfile(SRC/w["file"])==w["sha256"]==hashes[1]
    for variant,dest in [(j,"assets/editorial/"+i+".jpg"),(w,"assets/responsive/"+i+".webp")]:
        assert not (ROOT/dest).exists()
        shutil.copyfile(SRC/variant["file"], ROOT/dest)
    t,c,a=corrections.get(i,(x["title"],x["caption"],x["alt"]))
    credit="; ".join(dict.fromkeys(s for s in [x["source_artist"],x.get("credit"),x.get("source_attribution")] if s))
    rights=x["source_license_label"]+"; resized, re-encoded reproductions; source licence retained."
    item=dict(id=i,title=t,date="1916-09-11" if i=="war-contingent-letter" else x["date"],caption=c,alt=a,credit=credit,catalogue=x["catalogue"],rights=rights,rights_url=x["source_license"],collections=[x["collection"]],records=[],kind="archival document" if i in ("war-contingent-letter","whitaker-postcard-1916") else "museum object photograph" if i in ("crichton-vc","bayliss-badge") else "photograph",file="assets/editorial/"+i+".jpg",original_url=x["original_url"],original_sha256=x["original_sha256"],sha256=j["sha256"],width=j["width"],height=j["height"],derivative_note=x["derivative_note"],publication_status="approved")
    assert not any(y["id"]==i for y in editorial)
    editorial.append(item)
    responsive.append(dict(id=i,file="assets/responsive/"+i+".webp",sha256=w["sha256"],source_sha256=j["sha256"],width=w["width"],height=w["height"],bytes=w["bytes"],derivative_note="Resized without cropping; WebP display derivative of registered JPEG; source rights retained."))
    new[x["collection"]]=dict(item,collection_title=titles[x["collection"]])
write("data/editorial-visuals.json",editorial);write("data/responsive-visuals.json",responsive)
p=ROOT/"collections.html";s=p.read_text()
def replace(m):
    inner=m.group(1);slug=re.search(r'collections/([^"]+)\.html',inner).group(1)
    if slug not in new:return m.group(0)
    inner=re.sub(r'<!-- BEGIN EDITORIAL VISUAL -->[\s\S]*?<!-- END EDITORIAL VISUAL -->',"",inner,count=1)
    return '<article class="collection">'+fig(new[slug])+inner+'</article>'
s=re.sub(r'<article class="collection">([\s\S]*?)</article>',replace,s)
cards=re.findall(r'<article class="collection">([\s\S]*?)</article>',s)
assert len(cards)==13 and len({re.search(r'<img src="([^"]+)',c).group(1) for c in cards})==13
put("collections.html",s)
for slug,x in new.items():
    path="collections/"+slug+".html";s=(ROOT/path).read_text()
    anchor="<!-- BEGIN GENERATED COLLECTION RECORDS -->"
    assert anchor in s
    put(path,s.replace(anchor,fig(x,"../")+anchor,1))
p=ROOT/"visual-archive.html";s=p.read_text()
anchor='</div><p><a href="data/editorial-visuals.json">'
assert anchor in s
s=s.replace(anchor,"".join(fig(x,gallery=True) for x in new.values())+anchor,1)
# Extend the existing in-page index.
s=re.sub(r'(<li><a href="#visual-cape-hallett-northwind-arneb">[^<]+</a></li>)',lambda m:m.group(0)+"".join('<li><a href="#visual-'+x["id"]+'">'+esc(x["title"])+'</a></li>' for x in new.values()),s,count=1)
put("visual-archive.html",s)
print("Integrated",len(new),"visually reviewed assets; thirteen distinct collection card images.")
