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

# Header labels are emitted only if they match a fixed vocabulary, never source values.
FIELDS = {
    'name','names','full name','surname','last name','family name','forename','forenames',
    'first name','given name','given names','initials','rank','unit','regiment','corps',
    'service number','service no','service no.','service #','number','serial number',
    'cenotaph','cenotaph id','cenotaph link','cenotaph url','cenotaph record','record id',
    'date of death','death date','date died','date of birth','birth date','age','year',
    'date','place of death','cemetery','memorial','burial','honours','awards','medals',
    'embarkation','embarkation date','date of embarkation','embarkation unit','ship',
    'occupation','address','next of kin','relationship','residence','district',
    'camp','camp number','pow number','prisoner number','prisoner of war number',
    'nationality','force','service','branch','notes','remarks','source','page','volume',
    'url','link','id','reference','source reference','place of birth','birth place'
}
def labels(cells):
    result={}
    for index,value in enumerate(cells):
        v=' '.join(str(value).casefold().strip().split())
        if v in FIELDS: result[str(index+1)]=v
    return result

def header_profile(data,filename):
    if filename.endswith('.csv'):
        reader=csv.reader(io.StringIO(data.decode('utf-8-sig'),newline=''))
        row=next(reader)
        known=labels(row)
        return {'header_columns':len(row),'recognised_labels':known,'unmapped_columns':len(row)-len(known)}
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if len(z.infolist())>1000 or sum(m.file_size for m in z.infolist())>100000000: raise ValueError('expanded limit')
        def xml(name):
            raw=z.read(name)
            if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper(): raise ValueError('unsupported XML')
            return ET.fromstring(raw)
        shared=[]
        if 'xl/sharedStrings.xml' in z.namelist():
            shared=[''.join(t.text or '' for t in si.iter(NS+'t')) for si in xml('xl/sharedStrings.xml').iter(NS+'si')]
        best={}
        for row in list(xml('xl/worksheets/sheet1.xml').iter(NS+'row'))[:12]:
            values=['']*128
            for c in row.findall(NS+'c'):
                address=c.get('r','')
                prefix=''.join(x for x in address if x.isalpha())
                col=0
                for x in prefix: col=26*col+ord(x)-64
                if not 1<=col<=128: continue
                val=c.findtext(NS+'v','')
                if c.get('t')=='s':
                    val=shared[int(val)] if val.isdigit() and int(val)<len(shared) else ''
                elif c.get('t')=='inlineStr': val=''.join(t.text or '' for t in c.iter(NS+'t'))
                values[col-1]=val
            known=labels(values)
            if len(known)>len(best.get('recognised_labels',{})):
                populated=sum(bool(v) for v in values)
                best={'candidate_header_row':int(row.get('r','0')),'populated_header_cells':populated,'recognised_labels':known,'unmapped_columns':populated-len(known)}
        return best or {'recognised_labels':{},'manual_mapping_required':True}

def nominal_locator_profile(data):
    """Aggregate only volume/page references; never emit personnel fields."""
    import re
    from collections import Counter
    if hashlib.sha256(data).hexdigest()!='bf1b17b0569af2c3290cbe4916cb4b3bfa5e1ebbfda549a03b38013df94646a8':
        raise ValueError('nominal source digest changed')
    rows=csv.reader(io.StringIO(data.decode('utf-8-sig'),newline=''))
    header=next(rows)
    if len(header)!=19 or header[1].strip().casefold()!='volume' or header[2].strip().casefold()!='page':
        raise ValueError('nominal locator schema changed')
    counts=Counter(); formats=Counter(); total=0
    for row in rows:
        if not any(row):continue
        total+=1
        if len(row)!=19:raise ValueError('nominal row width changed')
        v,p=(row[i].strip() for i in (1,2))
        if re.fullmatch(r'[0-9]{1,3}',v) and re.fullmatch(r'[0-9]{1,5}',p) and 1<=int(v)<=16 and 1<=int(p)<=10000:
            counts[(int(v),int(p))]+=1
        else:
            formats[('empty' if not v else 'numeric' if v.isascii() and v.isdigit() else 'other')+'/'+('empty' if not p else 'numeric' if p.isascii() and p.isdigit() else 'other')]+=1
    if total!=124630:raise ValueError('nominal row count changed')
    refs=[[v,p,n] for (v,p),n in sorted(counts.items())]
    digest=hashlib.sha256(json.dumps(refs,separators=(',',':')).encode()).hexdigest()
    if len(refs)!=3210 or sum(counts.values())!=124630 or formats or digest!='ee384efc81d6ad31bafd69ed433b3ff8a012c40c59a3fd48319ce78ef78c559a':
        raise ValueError('locator candidate changed')
    # Public, nonpersonal volume/page/count transport; no source rows or names.
    for offset in range(0,len(refs),200):
        print('PUBLIC_NOMINAL_LOCATOR_CHUNK '+json.dumps({'offset':offset,'triples':refs[offset:offset+200]},separators=(',',':')))
    print('PUBLIC_NOMINAL_LOCATOR_DIGEST '+digest)

    return {'source_rows':total,'included_rows':sum(counts.values()),'excluded_rows':sum(formats.values()),'excluded_format_counts':dict(formats),'distinct_volume_pages':len(refs),'volume_counts':{str(v):sum(n for a,p,n in refs if a==v) for v in sorted({a for a,p,n in refs})},'reference_digest':hashlib.sha256(json.dumps(refs,separators=(',',':')).encode()).hexdigest()}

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
                report['schema_profile']=header_profile(data,s['file'])
                if s['id']=='2nzef-nominal-rolls':report['locator_profile']=nominal_locator_profile(data)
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
