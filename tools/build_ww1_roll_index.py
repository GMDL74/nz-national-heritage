"""Create a minimal source-reference projection from the pinned WWI Roll of Honour.
No next-of-kin, supplementary sheet, raw workbook, unmatched entries or private master.
"""
import argparse, hashlib, io, json, pathlib, re, subprocess, tempfile, unicodedata, zipfile
from collections import Counter
from xml.etree import ElementTree as ET

URL='https://zenodo.org/records/4456159/files/Roll%20of%20Honour%2C%20Auckland%20Province%201914-1918-MS-2016-2.xlsx?download=1'
SHA='965d6896fb78410429e6ca636051fd6c66192ba20fa6a00bb366c263994173e6'
NS='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
HEADERS=['Sequence','Filename','Online Cenotaph ID','Service No.','Rank','Last name','First name','Honours (if applicable)','Unit','Next of kin']
FIELDS=('source_row','cenotaph_id','service_number','last_name','first_name','unit')
def norm(s): return ' '.join(s.strip().casefold().split())
def safe_text(s,maxlen):
    return len(s)<=maxlen and all(unicodedata.category(c)[0] in 'LMN' or c in " .,'’-()/&" for c in s)
def sheet_rows(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if len(z.infolist())>1000 or sum(m.file_size for m in z.infolist())>100000000: raise ValueError('workbook limits')
        def xml(name):
            raw=z.read(name)
            if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():raise ValueError('unsafe XML')
            return ET.fromstring(raw)
        shared=[]
        if 'xl/sharedStrings.xml' in z.namelist():
            shared=[''.join(t.text or '' for t in si.iter(NS+'t')) for si in xml('xl/sharedStrings.xml').iter(NS+'si')]
        for row in xml('xl/worksheets/sheet1.xml').iter(NS+'row'):
            cells=['']*10; formulas=set()
            for c in row.findall(NS+'c'):
                m=re.fullmatch(r'([A-J])\d+',c.get('r',''))
                if not m:continue
                idx=ord(m.group(1))-65
                if c.find(NS+'f') is not None:formulas.add(idx)
                value=c.findtext(NS+'v','')
                if c.get('t')=='s':value=shared[int(value)]
                elif c.get('t')=='inlineStr':value=''.join(t.text or '' for t in c.iter(NS+'t'))
                cells[idx]=value.strip()
            if any(cells):yield int(row.get('r','0')),cells,formulas
def id_shape(s):
    if not s:return 'empty'
    if re.fullmatch(r'[1-9][0-9]{0,9}',s):return 'numeric'
    if re.fullmatch(r'C[1-9][0-9]{0,9}',s):return 'C-prefixed'
    if re.fullmatch(r'P[0-9]{1,10}',s,re.I):return 'P-prefixed'
    if re.fullmatch(r'[A-Za-z]{1,8}[0-9]{1,10}',s):return 'other-alpha-prefix'
    if re.fullmatch(r'[0-9]+\.0+',s):return 'numeric-decimal'
    if re.fullmatch(r'https?://(?:www\.)?aucklandmuseum\.com/war-memorial/online-cenotaph/record/[^/?#]+/?',s,re.I):return 'museum-record-url'
    if s.casefold() in ('unmatched','no match','not found','n/a','unknown','none','-'):return 'explicit-unmatched'
    if re.fullmatch(r'[A-Za-z0-9 ,;/-]+',s):return 'other-text'
    return 'other-format'

def project(rows):
    rows=iter(rows); row,header,formulas=next(rows)
    # Verify exact observed labels for selected fields and the neighbouring anchors.
    # Rank is deliberately omitted until its unrecognised header is reviewed.
    anchors={0:'sequence',1:'filename',2:'online cenotaph id',3:'service no.',5:'last name',6:'first name',7:'honours (if applicable)',8:'unit',9:'next of kin'}
    if row!=1 or formulas or len(header)!=10 or any(norm(header[i])!=v for i,v in anchors.items()):
        raise ValueError('header mapping requires review')
    entries=[]; skipped=Counter(); seen=set(); count=0; shapes=Counter()
    for row,c,formulas in rows:
        count+=1
        shapes[id_shape(c[2])]+=1
        if row<=1 or row in seen:raise ValueError('invalid row numbering')
        seen.add(row)
        if formulas.intersection({2,3,5,6,8}):skipped['formula_in_selected_field']+=1;continue
        # Accept numeric and museum-documented C-prefixed identifiers only; preserve original value.
        if not re.fullmatch(r'C?[1-9][0-9]{0,9}',c[2]):skipped['unmatched_or_unrecognised_cenotaph_id']+=1;continue
        if not c[5] or not all(safe_text(c[i],limit) for i,limit in [(3,48),(5,100),(6,120),(8,180)]):
            skipped['field_requires_review']+=1;continue
        entries.append(dict(zip(FIELDS,[row,c[2],c[3],c[5],c[6],c[8]])))
    print(json.dumps({'identifier_shapes':dict(shapes)},sort_keys=True))
    if count!=7289:raise ValueError('unexpected primary worksheet row count')
    if not entries:raise ValueError('no eligible matched entries')
    return {'classification':'Institutional historical source references; not independently verified project records','version':'1.0.0','source':{'doi':'10.5281/zenodo.4456159','url':'https://zenodo.org/records/4456159','credit':'Victoria Passau; Auckland War Memorial Museum','licence':'CC BY 4.0','licence_url':'https://creativecommons.org/licenses/by/4.0/','source_sha256':SHA,'changes':'Selected fields from primary worksheet; omitted rank pending header review, next of kin, honours, filenames and supplementary sheet; excluded unmatched and flagged rows; preserved duplicate source rows.'},'counts':{'source_rows':count,'included':len(entries),'excluded':dict(skipped),'distinct_cenotaph_ids':len({e['cenotaph_id'] for e in entries})},'entries':entries}
def verify_candidate(result):
    # Pin source-derived population and deterministic digest for later review.
    expected={'source_rows':7289,'included':7219,'excluded':{'field_requires_review':5,'unmatched_or_unrecognised_cenotaph_id':65},'distinct_cenotaph_ids':7201}
    if result['counts']!=expected:raise ValueError('candidate population changed')
    if any(set(e)!=set(FIELDS) for e in result['entries']):raise ValueError('candidate field drift')
    content=(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf-8')
    if hashlib.sha256(content).hexdigest()!='bbb7c762a4b74512b979d852f20c60c779dd0acfbad0f4074e7a0bdbebeab0fd':raise ValueError('candidate digest changed')
    return content

def main():
    p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,required=True);a=p.parse_args()
    if a.output.resolve().is_relative_to(pathlib.Path(__file__).resolve().parents[1]):raise SystemExit('Use temporary output outside repository')
    with tempfile.TemporaryDirectory() as tmp:
        file=pathlib.Path(tmp)/'source.xlsx'
        r=subprocess.run(['curl','--silent','--show-error','--proto','=https','--max-filesize','2000000','--connect-timeout','15','--max-time','60','--output',str(file),'--write-out','%{http_code}',URL],capture_output=True)
        if r.returncode or r.stdout!=b'200':raise SystemExit('Source unavailable')
        data=file.read_bytes()
        if len(data)!=559353 or hashlib.sha256(data).hexdigest()!=SHA:raise SystemExit('Source integrity mismatch')
        result=project(sheet_rows(data))
    a.output.mkdir(parents=True,exist_ok=True)
    target=a.output/'ww1-roll-index-candidate.json'
    if target.exists():raise SystemExit('Refusing overwrite')
    target.write_bytes(verify_candidate(result))
    print(json.dumps({'counts':result['counts'],'candidate_sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'status':'candidate_requires_review'},sort_keys=True))
if __name__=='__main__':main()
