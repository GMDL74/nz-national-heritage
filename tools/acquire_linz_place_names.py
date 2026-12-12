#!/usr/bin/env python3
"""LINZ open gazetteer, all attributes; private staging with reproducible provenance."""
import argparse,datetime,hashlib,json,pathlib,sqlite3,time,urllib.parse,urllib.request
URL="https://services.arcgis.com/xdsHIIxuCWByZiCB/ArcGIS/rest/services/LINZ_NZ_Place_Names/FeatureServer/0"
def fetch(path,params):
    url=URL+path+"?"+urllib.parse.urlencode(params)
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage research (open data)"}),timeout=60) as f:
        if urllib.parse.urlsplit(f.geturl()).hostname!="services.arcgis.com":raise ValueError("unexpected endpoint")
        raw=f.read(30_000_001)
    if len(raw)>30_000_000:raise ValueError("response limit")
    obj=json.loads(raw)
    if "error" in obj:raise ValueError("provider error "+str(obj["error"].get("code")))
    return obj,raw
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",required=True,type=pathlib.Path);a=p.parse_args();root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private destination only")
    root.mkdir(parents=True,exist_ok=False)
    meta,raw=fetch("",{"f":"json"});(root/"layer-metadata.json").write_bytes(raw)
    assert meta["name"]=="LINZ NZ Place Names" and meta["objectIdField"]=="OBJECTID"
    idsobj,raw=fetch("/query",{"where":"1=1","returnIdsOnly":"true","f":"json"});(root/"object-ids.json").write_bytes(raw)
    ids=sorted(idsobj["objectIds"]);assert len(ids)==len(set(ids)) and 1000<len(ids)<100000
    db=sqlite3.connect(root/"linz-place-names.sqlite")
    db.executescript("CREATE TABLE place(object_id INTEGER PRIMARY KEY,name_id INTEGER,name TEXT,status TEXT,feature_type TEXT,region TEXT,land_district TEXT,latitude REAL,longitude REAL,source_json TEXT NOT NULL);CREATE TABLE response(batch INTEGER PRIMARY KEY,sha256 TEXT,row_count INTEGER,filename TEXT);")
    chunks=root/"responses";chunks.mkdir()
    for i in range(0,len(ids),500):
        requested=ids[i:i+500]
        obj,raw=fetch("/query",{"where":"1=1","orderByFields":"OBJECTID ASC","resultOffset":i,"resultRecordCount":len(requested),"outFields":"*","returnGeometry":"true","outSR":"4326","f":"json"})
        features=obj["features"]
        assert not obj.get("exceededTransferLimit") and sorted(x["attributes"]["OBJECTID"] for x in features)==requested
        name=f"response-{i//500:03d}.json";(chunks/name).write_bytes(raw)
        for f in features:
            x=f["attributes"]
            db.execute("INSERT INTO place VALUES(?,?,?,?,?,?,?,?,?,?)",(x["OBJECTID"],x.get("name_id"),x.get("name"),x.get("status"),x.get("feat_type"),x.get("region"),x.get("land_district"),x.get("crd_latitude"),x.get("crd_longitude"),json.dumps(f,ensure_ascii=False)))
        db.execute("INSERT INTO response VALUES(?,?,?,?)",(i//500,hashlib.sha256(raw).hexdigest(),len(features),"responses/"+name));db.commit();time.sleep(.5)
    end,_=fetch("/query",{"where":"1=1","returnIdsOnly":"true","f":"json"})
    final,_=fetch("",{"f":"json"})
    assert sorted(end["objectIds"])==ids and final.get("editingInfo")==meta.get("editingInfo"),"Provider changed during acquisition"
    assert db.execute("SELECT count(*) FROM place").fetchone()[0]==len(ids)
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    db.executescript("CREATE INDEX place_name ON place(name COLLATE NOCASE); CREATE INDEX place_name_id ON place(name_id); CREATE INDEX place_feature ON place(feature_type);")
    report={"provider":"Toitu Te Whenua LINZ / New Zealand Geographic Board","source":URL,"catalogue":"https://data.linz.govt.nz/layer/51681-nz-place-names-nzgb/","licence":"CC BY 4.0","retrieved_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"source_rows":len(ids),"distinct_name_ids":db.execute("SELECT count(DISTINCT name_id) FROM place").fetchone()[0],"response_count":db.execute("SELECT count(*) FROM response").fetchone()[0],"integrity":"ok","status_counts":dict(db.execute("SELECT coalesce(status,'[null]'),count(*) FROM place GROUP BY status")),"scope":"Private staging; cultural review before publishing; no historical identity inference"}
    db.commit();db.close()
    (root/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=="__main__":main()
