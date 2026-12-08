"""Retrieve selected institutional historical datasets for integrity checks; report integrity and shape only.
No raw artifacts, record text, master writes, or public export.
"""
import csv, hashlib, io, json, pathlib, subprocess, tempfile, zipfile, sys
from urllib.parse import quote
from xml.etree import ElementTree as ET

SOURCES = json.loads((pathlib.Path(__file__).parent/'zenodo-pilot-sources.json').read_text(encoding='utf-8'))
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'

def shape(data, filename):
    if filename.endswith('.csv'):
        rows=csv.reader(io.StringIO(data.decode('utf-8-sig'),newline=''))
        header=next(rows)
        count=0; ragged=0
        for row in rows:
            if not any(row): continue
            count+=1
            ragged+=len(row)!=len(header)
            if count>1000000: raise ValueError('row limit')
        return {'data_rows':count,'columns':len(header),'ragged_rows':ragged}
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        members=z.infolist()
        if len(members)>1000 or sum(m.file_size for m in members)>100000000: raise ValueError('expanded limit')
        sheets=[]
        for m in members:
            if m.filename.startswith('xl/worksheets/sheet') and m.filename.endswith('.xml'):
                with z.open(m) as f:
                    populated=0
                    for event,node in ET.iterparse(f,events=('end',)):
                        if node.tag==NS+'row':
                            if any(c.find(NS+'v') is not None or c.find(NS+'is') is not None for c in node):
                                populated+=1
                            node.clear()
                    sheets.append(populated)
        if not sheets: raise ValueError('no sheets')
        return {'worksheet_count':len(sheets),'populated_rows_by_sheet_including_headers':sheets}

def main():
    selected=set(sys.argv[1:])
    if selected and not selected.issubset({s['id'] for s in SOURCES}): raise SystemExit('Unknown source ID')
    results=[]
    with tempfile.TemporaryDirectory() as d:
        for s in SOURCES:
            if selected and s['id'] not in selected: continue
            report={'id':s['id'],'doi':'10.5281/zenodo.'+s['record'],'licence':s['license'],'reported_entries':s['expected'],'public_export':False}
            path=pathlib.Path(d)/'source'
            path.unlink(missing_ok=True)
            url='https://zenodo.org/records/'+s['record']+'/files/'+quote(s['file'],safe='')+'?download=1'
            try:
                r=subprocess.run(['curl','--silent','--show-error','--proto','=https','--max-filesize',str(s['limit']),'--connect-timeout','15','--max-time','90','--output',str(path),'--write-out','%{http_code}',url],capture_output=True,timeout=100)
                report['http_status']=r.stdout.decode('ascii',errors='ignore') if r.stdout in [str(x).encode() for x in range(100,600)] else 'unknown'
                if r.returncode or report['http_status']!='200': raise ValueError('download unavailable')
                with path.open('rb') as f: data=f.read(s['limit']+1)
                report['bytes']=len(data)
                if len(data)>s['limit']: raise ValueError('size limit')
                report['sha256']=hashlib.sha256(data).hexdigest()
                report['md5_matches']=hashlib.md5(data,usedforsecurity=False).hexdigest()==s['md5']
                if not report['md5_matches']: raise ValueError('provider digest mismatch')
                report.update(shape(data,s['file']))
                report['status']='integrity_and_structure_passed'
            except Exception as e:
                report['status']='needs_review'
                report['reason']=str(e) if type(e) is ValueError and str(e) in ('download unavailable','size limit','provider digest mismatch','row limit','expanded limit','no sheets') else type(e).__name__
            finally:
                path.unlink(missing_ok=True)
            results.append(report)
            print(json.dumps(report,sort_keys=True),flush=True)
    return 0 if all(x['status']=='integrity_and_structure_passed' for x in results) else 1

if __name__=='__main__': raise SystemExit(main())
