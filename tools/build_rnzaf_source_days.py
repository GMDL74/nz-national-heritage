"""Reproduce the source-consistent RNZAF death-day projection, not independently verified biographies."""
import argparse,collections,csv,datetime,hashlib,io,json,pathlib,re,zipfile
from xml.etree import ElementTree as ET
Counter=collections.Counter
NS='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ROOT=pathlib.Path(__file__).resolve().parents[1]
PIN='0d566905db83d3ea580ca4a7de0a3d506686c9e7ba7bc1d5ce3f4b8f928bf30b'
DIGEST='0fdbd08f927f554a2e66052a7d057a166e4eb7ffeb7e2a79799881003e54898e'
COUNTS={'eligible_consistent_source_day':3433,'no_complete_formatted_day':533,'no_eligible_cenotaph_locator':1}
YEARS={'1915':1,'1916':1,'1920':1,'1922':1,'1939':20,'1940':181,'1941':377,'1942':881,'1943':864,'1944':785,'1945':299,'1946':17,'1947':3,'1948':2}
def fmt(v):
    if re.fullmatch(r'C[1-9][0-9]{0,9}',v):return 'C-prefixed'
    if re.fullmatch(r'[1-9][0-9]{0,9}',v):return 'numeric'
    return 'other'
def canonical(v):return json.dumps(v,ensure_ascii=True,separators=(',',':')).encode()
def project(data):
    if hashlib.sha256(data).hexdigest()!=PIN:raise ValueError('unreviewed source revision')
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if len(z.infolist())>1000 or sum(m.file_size for m in z.infolist())>100000000:raise ValueError('workbook limits')
        def xml(name):
            raw=z.read(name)
            if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():raise ValueError('unsupported XML')
            return ET.fromstring(raw)
        shared=[]
        if 'xl/sharedStrings.xml' in z.namelist():
            shared=[''.join(t.text or '' for t in si.iter(NS+'t')) for si in xml('xl/sharedStrings.xml').iter(NS+'si')]
        def cells(row):
            values=['']*47
            for c in row.findall(NS+'c'):
                m=re.fullmatch(r'([A-Z]{1,3})[0-9]+',c.get('r',''))
                if not m:continue
                i=0
                for a in m[1]:i=i*26+ord(a)-64
                if not 1<=i<=47:continue
                value=c.findtext(NS+'v','')
                if c.get('t')=='s':value=shared[int(value)]
                elif c.get('t')=='inlineStr':value=''.join(t.text or '' for t in c.iter(NS+'t'))
                values[i-1]=value.strip()
            return values
        indexed=[(int(row.get('r','0')),cells(row)) for row in xml('xl/worksheets/sheet1.xml').iter(NS+'row')]
        indexed=[(i,r) for i,r in indexed if any(r)]
        (header_row,header),*indexed_rows=indexed
        if header_row!=1 or len(indexed_rows)!=3967 or any(' '.join(header[i].casefold().split())!=v for i,v in {1:'online cenotaph id',23:'death date',24:'death date'}.items()):raise ValueError('source schema changed')
    import datetime
    from decimal import Decimal,InvalidOperation
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        def safe_xml(name):
            raw=z.read(name)
            if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():raise ValueError('unsupported XML')
            return ET.fromstring(raw)
        wb=safe_xml('xl/workbook.xml');pr=wb.find(NS+'workbookPr')
        flag=pr.get('date1904','0') if pr is not None else '0'
        if flag not in ('0','1','true','false'):raise ValueError('unknown date system')
        is1904=flag in ('1','true')
        st=safe_xml('xl/styles.xml')
        custom={int(x.get('numFmtId')):x.get('formatCode','') for x in st.iter(NS+'numFmt')}
        xfs=st.find(NS+'cellXfs')
        formats=[int(x.get('numFmtId','0')) for x in xfs.findall(NS+'xf')]
        cells_by_address={c.get('r'):c for c in safe_xml('xl/worksheets/sheet1.xml').iter(NS+'c') if c.get('r')}
    def style_kind(n):
        if n in (14,15,22):return 'complete_builtin_day'
        if n in (16,17,18,19,20,21,45,46,47):return 'partial_or_time_builtin'
        if n not in custom:return 'other_builtin_or_unknown'
        fmt=custom[n].lower()
        # Remove quoted/escaped literals. Reject conditional, multi-section,
        # elapsed-time and locale-dependent formats rather than guess.
        if '[' in fmt or ']' in fmt or ';' in fmt:return 'qualified_custom'
        fmt=re.sub(r'"[^"]*"|\\.', '',fmt)
        if re.search(r'y{2,4}',fmt) and re.search(r'd{1,2}',fmt) and re.search(r'm{1,4}',fmt):return 'complete_custom_day'
        return 'other_custom'
    def parse_cell(row,col,value):
        if not value:return None,'empty'
        c=cells_by_address.get(col+str(row))
        if c is None:return None,'missing_cell'
        if c.find(NS+'f') is not None:return None,'formula_withheld'
        kind=c.get('t','n')
        if kind=='d':
            try:
                d=datetime.date.fromisoformat(value[:10])
                if value!=d.isoformat() and value not in (d.isoformat()+'T00:00:00',d.isoformat()+'T00:00:00Z'):return None,'qualified_iso'
                return (d,'typed_iso_day') if 1800<=d.year<=2026 else (None,'outside_range')
            except ValueError:return None,'invalid_iso'
        if kind not in ('n',''):return None,'text_or_other_type'
        idx=int(c.get('s','0'))
        if not 0<=idx<len(formats):return None,'unknown_style'
        sk=style_kind(formats[idx])
        if sk not in ('complete_builtin_day','complete_custom_day'):return None,sk
        try:
            n=Decimal(value)
            if not n.is_finite() or n!=n.to_integral_value() or not 0<=n<=50000:return None,'fractional_or_out_of_range_serial'
            i=int(n)
            if not is1904 and i==60:return None,'fictitious_excel_leap_day'
            base=datetime.date(1904,1,1) if is1904 else datetime.date(1899,12,31)
            d=base+datetime.timedelta(days=i if is1904 or i<60 else i-1)
            return (d,sk) if 1800<=d.year<=2026 else (None,'outside_range')
        except (ValueError,InvalidOperation,OverflowError):return None,'invalid_serial'
    # Column X is unformatted in this pinned workbook; Y supplies the date style.
    # Equal underlying numeric cells support faithful transcription, not
    # independent historical confirmation. No birth year is inferred from styles.
    def numeric_match(row,a,b):
        ca=cells_by_address.get('X'+str(row));cb=cells_by_address.get('Y'+str(row))
        if ca is None or cb is None or any(c.get('t','n') not in ('n','') or c.find(NS+'f') is not None for c in (ca,cb)):return False
        try:
            x,y=Decimal(a),Decimal(b)
            return x.is_finite() and y.is_finite() and x==y and x==x.to_integral_value()
        except InvalidOperation:return False
    matched_events=[];raw_agreement=Counter();years=Counter()
    counts={k:Counter() for k in ('birth','death_1','death_2')};agreement=Counter();events=[]
    for ordinal,r in indexed_rows:
        birth,bc=parse_cell(ordinal,'V',r[21]);a,ac=parse_cell(ordinal,'X',r[23]);b,dc=parse_cell(ordinal,'Y',r[24])
        for k,c in (('birth',bc),('death_1',ac),('death_2',dc)):counts[k][c]+=1
        if a and b:
            agreement['equal_day' if a==b else 'different_day']+=1
            if a==b and fmt(r[1]) in ('C-prefixed','numeric'):events.append([r[1],ordinal,a.isoformat()])
        elif a or b:agreement['one_resolved_day']+=1
        else:agreement['neither_resolved_day']+=1
        if b:
            if not numeric_match(ordinal,r[23],r[24]):raw_agreement['formatted_day_without_equal_numeric_duplicate']+=1
            elif not 1900<=b.year<=2026:raw_agreement['outside_historical_day_range']+=1
            elif fmt(r[1]) not in ('C-prefixed','numeric'):raw_agreement['no_eligible_cenotaph_locator']+=1
            else:
                raw_agreement['eligible_consistent_source_day']+=1
                matched_events.append([r[1],ordinal,b.isoformat()])
                years[str(b.year)]+=1
        else:raw_agreement['no_complete_formatted_day']+=1
    if sum(raw_agreement.values())!=3967 or len({r[1] for r in matched_events})!=len(matched_events):raise ValueError('date projection accounting')


    if not (dict(raw_agreement)==COUNTS and dict(years)==YEARS and len(matched_events)==3433 and hashlib.sha256(canonical(matched_events)).hexdigest()==DIGEST):
        raise ValueError('source-day projection changed')
    reference=json.loads((ROOT/'data/rnzaf-reference-locators-v1.json').read_bytes())
    locators={tuple(r) for r in reference['pairs']}
    if any((r[0],r[1]) not in locators for r in matched_events):raise ValueError('archival locator join changed')
    # Validate against existing reviewed name index, allowing the single excluded name.
    names=json.loads((ROOT/'data/rnzaf-name-index-v1.json').read_bytes())
    pairs={(r[0],r[1]) for r in names['rows']}
    if sum((r[0],r[1]) not in pairs for r in matched_events)>1:raise ValueError('reference join changed')
    return matched_events
def build(data):
    rows=project(data)
    source={'doi':'10.5281/zenodo.8180504','url':'https://zenodo.org/records/8180504','credit':'Royal New Zealand Air Force; Archives New Zealand and Auckland War Memorial Museum (transcription collaboration)','licence':'CC BY 2.0','licence_url':'https://creativecommons.org/licenses/by/2.0/','source_sha256':PIN,'changes':'Selected exact source-listed death days from formatted column Y with equal integral numeric cell in column X, linked to original Online Cenotaph identifier and worksheet row. No birth, address, place or free-text fields reproduced.'}
    return {'classification':'Institutional source-listed death-date finding aid; not independently verified events or casualty totals','version':'1.0.0','source':source,'counts':{'source_rows':3967,'included':3433,'excluded':534},'fields':['cenotaph_id','worksheet_row','source_listed_death_date'],'year_counts':YEARS,'rows_sha256':DIGEST,'rows':rows}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True);p.add_argument('--output',required=True);a=p.parse_args()
    src=pathlib.Path(a.source).resolve();out=pathlib.Path(a.output).resolve()
    if ROOT in (src,*src.parents) or ROOT in (out,*out.parents) or src.stat().st_size>2000000:raise ValueError('source and output must be bounded and outside checkout')
    d=build(src.read_bytes());out.mkdir(parents=True,exist_ok=False)
    (out/'rnzaf-source-days-v1.json').write_bytes(canonical(d)+b'\n')
    with (out/'rnzaf-source-days-v1.csv').open('w',encoding='utf-8',newline='') as f:
        w=csv.writer(f,lineterminator='\n');w.writerow(d['fields']);w.writerows(d['rows'])
    print(json.dumps({'included':d['counts']['included'],'excluded':d['counts']['excluded'],'digest':DIGEST,'years':YEARS,'publication_candidate_only':True}))
if __name__=='__main__':main()
