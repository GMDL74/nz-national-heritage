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
    # Header schema diagnostic only. No individual name, service number, address,
    # next-of-kin, or other personnel field is emitted by this preflight.
    print(json.dumps({'nominal_header_labels':{str(i+1):v.strip() if re.fullmatch(r"[A-Za-z0-9 ._()/&:#,–'’-]{1,120}",v.strip()) else '[unrecognised header label]' for i,v in enumerate(header)}},sort_keys=True))
    # Strict field selection. No street addresses, next of kin, marital status,
    # occupation or enlistment place leaves this diagnostic. No personnel rows printed.
    import unicodedata
    expected={3:'surname',4:'forename',5:'army no.',6:'rank',7:'rank full',8:'unit',9:'unit full'}
    if any(header[i].strip().casefold()!=label for i,label in expected.items()):
        raise ValueError('nominal personnel schema changed')
    eligible=[]; rejects=Counter(); field_stats={k:Counter() for k in ('army_number','rank','unit')}
    def name_ok(v):
        return 0<len(v)<=100 and any(c.isalpha() for c in v) and all(unicodedata.category(c).startswith(('L','M')) or c in " -'’." for c in v)
    def optional_field(v,limit,pattern):
        if not v:return '', 'empty'
        if len(v)<=limit and re.fullmatch(pattern,v) and any(c.isalnum() for c in v):return v,'eligible'
        return '', 'withheld'
    counts=Counter(); formats=Counter(); total=0
    for ordinal,row in enumerate(rows,2):
        if not any(row):continue
        total+=1
        if len(row)!=19:raise ValueError('nominal row width changed')
        v,p=(row[i].strip() for i in (1,2))
        if re.fullmatch(r'[0-9]{1,3}',v) and re.fullmatch(r'[0-9]{1,5}',p) and 1<=int(v)<=16 and 1<=int(p)<=10000:
            counts[(int(v),int(p))]+=1
            surname,given=(row[i].strip() for i in (3,4))
            if not name_ok(surname):rejects['surname_format']+=1
            elif not name_ok(given):rejects['given_format']+=1
            else:
                number,nstate=optional_field(row[5].strip(),32,r"[A-Za-z0-9 /.-]+")
                rank,rstate=optional_field(row[6].strip(),40,r"[A-Za-z0-9 /.'’-]+")
                unit,ustate=optional_field(row[8].strip(),120,r"[A-Za-z0-9 /.,&()'’-]+")
                for k,st in (('army_number',nstate),('rank',rstate),('unit',ustate)):field_stats[k][st]+=1
                eligible.append([int(v),int(p),ordinal,surname,given,number,rank,unit])
        else:
            formats[('empty' if not v else 'numeric' if v.isascii() and v.isdigit() else 'other')+'/'+('empty' if not p else 'numeric' if p.isascii() and p.isdigit() else 'other')]+=1
    if total!=124630:raise ValueError('nominal row count changed')
    refs=[[v,p,n] for (v,p),n in sorted(counts.items())]
    digest=hashlib.sha256(json.dumps(refs,separators=(',',':')).encode()).hexdigest()
    if len(refs)!=3210 or sum(counts.values())!=124630 or formats or digest!='ee384efc81d6ad31bafd69ed433b3ff8a012c40c59a3fd48319ce78ef78c559a':
        raise ValueError('locator candidate changed')
    if len(eligible)+sum(rejects.values())!=total or len({r[2] for r in eligible})!=len(eligible):
        raise ValueError('nominal projection count mismatch')
    print(json.dumps({'nominal_personnel_preflight':{'source_rows':total,'eligible':len(eligible),'excluded':dict(rejects),'distinct_nonempty_army_numbers':len({r[5] for r in eligible if r[5]}),'field_stats':{k:dict(v) for k,v in field_stats.items()},'projection_sha256':hashlib.sha256(json.dumps(eligible,ensure_ascii=True,separators=(',',':')).encode()).hexdigest(),'projected_fields':['volume','page','logical_csv_ordinal','surname','forename','army_number','rank','unit'],'personnel_rows_exported':False}},sort_keys=True))
    # Public, nonpersonal volume/page/count transport; no source rows or names.
    for offset in range(0,len(refs),200):
        print('PUBLIC_NOMINAL_LOCATOR_CHUNK '+json.dumps({'offset':offset,'triples':refs[offset:offset+200]},separators=(',',':')))
    print('PUBLIC_NOMINAL_LOCATOR_DIGEST '+digest)

    return {'source_rows':total,'included_rows':sum(counts.values()),'excluded_rows':sum(formats.values()),'excluded_format_counts':dict(formats),'distinct_volume_pages':len(refs),'volume_counts':{str(v):sum(n for a,p,n in refs if a==v) for v in sorted({a for a,p,n in refs})},'reference_digest':hashlib.sha256(json.dumps(refs,separators=(',',':')).encode()).hexdigest()}

def historical_reference_profile(data,source_id):
    """Inspect known archival locator headers and identifier formats without exposing personnel data."""
    import re
    from collections import Counter
    from urllib.parse import urlsplit
    pins={'pow-roll':'005404b5762adc1e9d72fd9dd6c92af1317d207af4f23e88587544bb72aa3f37','rnzaf-biographies':'0d566905db83d3ea580ca4a7de0a3d506686c9e7ba7bc1d5ce3f4b8f928bf30b','german-pow':'a390fe4000de93873c6f119865ddbb9f3faa28dad44323fd68d5e33e066719c4'}
    if hashlib.sha256(data).hexdigest()!=pins[source_id]:raise ValueError('source digest changed')
    def norm(v):return ' '.join(v.casefold().split())
    def fmt(v):
        if not v:return 'empty'
        if re.fullmatch(r'C[1-9][0-9]{0,9}',v):return 'C-prefixed'
        if re.fullmatch(r'[1-9][0-9]{0,9}',v):return 'numeric'
        if re.fullmatch(r'https://(?:www\.)?aucklandmuseum\.com/war-memorial/online-cenotaph/record/C?[1-9][0-9]{0,9}/?',v):return 'museum-record-url'
        if re.fullmatch(r'[A-Za-z]{1,8}[0-9]{1,10}',v):return 'other-prefix'
        return 'other'
    if source_id=='german-pow':
        reader=csv.reader(io.StringIO(data.decode('utf-8-sig'),newline=''))
        header=next(reader);indexed_rows=[(i,r) for i,r in enumerate(reader,2) if any(r)];rows=[r for i,r in indexed_rows]
        if len(header)!=12 or norm(header[3])!='prisoner of war number' or len([r for r in rows if any(r)])!=6370:raise ValueError('source header changed')
    else:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if len(z.infolist())>1000 or sum(m.file_size for m in z.infolist())>100000000:raise ValueError('workbook limits')
            def xml(name):
                raw=z.read(name)
                if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():raise ValueError('unsupported XML')
                return ET.fromstring(raw)
            shared=[]
            if 'xl/sharedStrings.xml' in z.namelist():
                shared=[''.join(t.text or '' for t in si.iter(NS+'t')) for si in xml('xl/sharedStrings.xml').iter(NS+'si')]
            width=14 if source_id=='pow-roll' else 47
            def cells(row):
                values=['']*width
                for c in row.findall(NS+'c'):
                    m=re.fullmatch(r'([A-Z]{1,3})[0-9]+',c.get('r',''))
                    if not m:continue
                    i=0
                    for a in m[1]:i=i*26+ord(a)-64
                    if not 1<=i<=width:continue
                    value=c.findtext(NS+'v','')
                    if c.get('t')=='s':value=shared[int(value)]
                    elif c.get('t')=='inlineStr':value=''.join(t.text or '' for t in c.iter(NS+'t'))
                    values[i-1]=value.strip()
                return values
            indexed=[(int(row.get('r','0')),cells(row)) for row in xml('xl/worksheets/sheet1.xml').iter(NS+'row')]
            indexed=[(i,r) for i,r in indexed if any(r)]
            (header_row,header),*indexed_rows=indexed
            rows=[r for i,r in indexed_rows]
            anchors={4:'rank',6:'initials',7:'unit'} if source_id=='pow-roll' else {10:'surname',23:'death date',24:'death date'}
            if any(norm(header[i])!=v for i,v in anchors.items()):raise ValueError('source header changed')
            if len(rows)!=(6587 if source_id=='pow-roll' else 3967):raise ValueError('source count changed')
    # Workbook date styles are authoritative evidence of the intended cell format.
    # Numeric values without an explicit complete date style are NOT converted.
    style_profile=None
    if source_id=='rnzaf-biographies':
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
        print(json.dumps({'rnzaf_source_day_preflight':{'source_rows':3967,'counts':dict(raw_agreement),'eligible':len(matched_events),'year_counts':dict(sorted(years.items())),'digest':hashlib.sha256(json.dumps(matched_events,ensure_ascii=True,separators=(',',':')).encode()).hexdigest(),'rows_exported':False,'scope':'Column Y complete date style and matching integral underlying numeric value in X; source consistency only, not independent verification.'}},sort_keys=True))

        style_profile={'date_system':'1904' if is1904 else '1900','cell_format_counts':{k:dict(v) for k,v in counts.items()},'duplicate_death_date_agreement':dict(agreement),'eligible_equal_death_date_reference_rows':len(events),'candidate_digest':hashlib.sha256(json.dumps(events,ensure_ascii=True,separators=(',',':')).encode()).hexdigest(),'person_level_rows_exported':False}
    # Birthplace fields may contain spreadsheet transcription markup. Evaluate
    # format only; never expose personal addresses, place strings or source rows.
    if source_id=='rnzaf-biographies':
        import html,unicodedata
        counts=Counter();unique=set();lengths=Counter();tags=Counter()
        for ordinal,r in indexed_rows:
            original=r[22].strip()
            if not original:counts['empty']+=1;continue
            decoded=html.unescape(original).strip()
            if decoded!=original:tags['entity_decoded']+=1
            # Do not strip arbitrary markup: markup can carry meaning or qualifiers.
            # Control characters, addresses, identifiers and free text are withheld.
            if any(c in decoded for c in '<>@') or any(unicodedata.category(c).startswith('C') for c in decoded):
                counts['markup_or_control_review']+=1;continue
            if len(decoded)>100:counts['long_text_review']+=1;continue
            if any(c.isdigit() for c in decoded):counts['number_or_address_review']+=1;continue
            if not all(unicodedata.category(c).startswith(('L','M')) or c in " ,.-'’()" for c in decoded) or not any(c.isalpha() for c in decoded):
                counts['non_place_format_review']+=1;continue
            if re.search(r'\b(?:street|road|avenue|lane|drive|terrace|apartment|house|unknown|possibly|probably|circa)\b',decoded,re.I) or '(' in decoded or ')' in decoded:
                counts['address_or_qualified_review']+=1;continue
            counts['bounded_place_label_candidate']+=1
            unique.add(unicodedata.normalize('NFC',decoded).casefold())
            lengths['one_component' if ',' not in decoded else 'multiple_components']+=1
        assert sum(counts.values())==3967
        print(json.dumps({'rnzaf_birthplace_preflight':{'counts':dict(counts),'distinct_candidate_labels':len(unique),'component_counts':dict(lengths),'entity_format_counts':dict(tags),'cell_values_exported':False,'classification':'Unreviewed label candidates only; no geographical coordinates, address export, identity or historical location established'}},sort_keys=True))
    # Date/location enrichment preflight only. No cell values or names are logged.
    import datetime
    def date_shape(value):
        v=value.strip()
        if not v:return 'empty'
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}(?:T00:00:00(?:Z)?)?',v):
            try:
                d=datetime.date.fromisoformat(v[:10])
                return 'iso_day_in_historical_range' if 1800<=d.year<=2026 else 'iso_day_outside_range'
            except ValueError:return 'invalid_iso_day'
        if re.fullmatch(r'\d{4}',v):return 'four_digit_value_not_interpreted'
        if re.fullmatch(r'\d+(?:\.\d+)?',v):return 'numeric_possible_spreadsheet_serial'
        if re.fullmatch(r'\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}',v):return 'numeric_date_order_unconfirmed'
        if re.fullmatch(r'\d{1,2}[ -][A-Za-z]{3,9}[ -]\d{4}',v):return 'named_month_unparsed'
        return 'other_or_qualified'
    def place_shape(v):
        v=v.strip()
        if not v:return 'empty'
        if len(v)>120:return 'long_or_narrative'
        if any(c.isdigit() for c in v):return 'contains_number_review'
        if any(c in v for c in '\\n\\r@<>'):return 'contains_control_or_markup'
        return 'bounded_text_review'
    # Match explicit source headers only; do not treat generic addresses, notes or
    # next-of-kin fields as event locations. Report shape counts, never cell contents.
    dates={};places={};service={}
    for j,label in enumerate(header):
        h=norm(label)
        if re.search(r'\b(?:date|year)\b',h) and not any(w in h for w in ('next of kin','address','entry','update','access')):
            dates[str(j+1)]={'label':h,'formats':dict(Counter(date_shape(r[j]) for r in rows))}
        if re.search(r'\b(?:place|location|cemetery|camp|burial|enlistment)\b',h) and not any(w in h for w in ('address','next of kin','residence','home','nok')):
            places[str(j+1)]={'label':h,'formats':dict(Counter(place_shape(r[j]) for r in rows))}
        if h in ('service number','army no.','army number','regimental number','service no.','rank','unit'):
            service[str(j+1)]={'label':h,'populated':sum(bool(r[j].strip()) for r in rows)}
    # Duplicate death-date fields can be compared only where both are exact ISO days.
    agreement=None
    if source_id=='rnzaf-biographies':
        pair=Counter()
        for r in rows:
            a,b=r[23],r[24]
            if date_shape(a)==date_shape(b)=='iso_day_in_historical_range':
                pair['equal_iso_day' if a[:10]==b[:10] else 'different_iso_day']+=1
            else:pair['not_both_exact_iso_days']+=1
        agreement=dict(pair)
    enrichment={'source_rows':len(rows),'workbook_date_style_profile':style_profile,'date_field_profile':dates,'place_field_profile':places,'service_field_profile':service,'duplicate_death_date_profile':agreement,'cell_values_exported':False,'interpretation':'Format assessment only. No dates or locations verified or approved for publication.'}
    if source_id in ('pow-roll','german-pow'):
        # Pinned workbook/CSV and independently confirmed header anchors above.
        # Emit header labels only, never personnel rows or free text from data cells.
        if source_id=='pow-roll' and header_row!=1:raise ValueError('header row changed')
        print(json.dumps({'source_id':source_id,'header_labels':{str(i+1):v if re.fullmatch(r'[A-Za-z0-9 ._()/&:#,–\u2019\-\n\r]{1,120}',v) else '[unrecognised header label]' for i,v in enumerate(header)}},sort_keys=True))
    allowed={'online cenotaph id','online cenotaph','online cenotaph identifier','cenotaph id','cenotaph','cenotaph url','online cenotaph url','cenotaph link','online cenotaph link','volume','page','volume no','page no','volume number','page number','camp','camp no','camp number','pow camp','pow camp number','prisoner of war camp','camp name','camp location','camp type'}
    labels={str(i+1):norm(v) for i,v in enumerate(header) if norm(v) in allowed}
    result={'source_rows':len([r for r in rows if any(r)]),'locator_header_labels':labels,'identifier_formats':{}}
    for k,v in labels.items():
        if 'cenotaph' in v:result['identifier_formats'][k]=dict(Counter(fmt(r[int(k)-1].strip()) for r in rows if any(r)))
    if source_id in ('pow-roll','german-pow'):
        # Exact labels established in run 48024892004. Only archive IDs and row locators.
        col,label=(11,'confirmed cenotaph id') if source_id=='pow-roll' else (8,'online cenotaph number')
        if norm(header[col])!=label:raise ValueError('locator schema changed')
        if source_id=='german-pow' and any(len(r)!=12 for i,r in indexed_rows):raise ValueError('source row width changed')
        pairs=[[r[col].strip(),i] for i,r in indexed_rows if fmt(r[col].strip()) in ('C-prefixed','numeric')]
        if len({p[1] for p in pairs})!=len(pairs) or any(not 2<=p[1]<=10000 for p in pairs):raise ValueError('locator rows invalid')
        digest=hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()
        # Pinned minimal reference-only export, confirmed by run 48025139222.
        expected={'pow-roll':(6580,6576,'11f91c1cf0029b6ad2ee7b25b9e71574afe6ac4ba218bfb23278423407f2b675'),'german-pow':(6368,6365,'8823d625c3380ba9a282bd08c13272843589f9bf6403f98a134262366ad9050d')}
        if (len(pairs),len({p[0] for p in pairs}),digest)!=expected[source_id]:raise ValueError('reference projection changed')
        for offset in range(0,len(pairs),200):
            print('PUBLIC_POW_LOCATOR_CHUNK '+json.dumps({'source_id':source_id,'offset':offset,'pairs':pairs[offset:offset+200]},separators=(',',':')))
        print('PUBLIC_POW_LOCATOR_DIGEST '+json.dumps({'source_id':source_id,'digest':digest},separators=(',',':')))
        result['confirmed_locator_profile']={'column':col+1,'formats':dict(Counter(fmt(r[col].strip()) for r in rows)),'included':len(pairs),'excluded':len(rows)-len(pairs),'distinct_ids':len({p[0] for p in pairs}),'digest':digest}
    if source_id in ('pow-roll','german-pow'):
        # Aggregate-only preflight. Dedicated matched name columns, no aliases,
        # next-of-kin, service numbers, notes or other free text exported.
        import unicodedata
        surname_col,given_col,expected_headers=(12,13,('confirmed last name','confirmed initials')) if source_id=='pow-roll' else (9,10,('online cenotaph last name','online cenotaph first names'))
        if (norm(header[surname_col]),norm(header[given_col]))!=expected_headers:
            raise ValueError('name field schema changed')
        def safe_name(v):
            return bool(v and len(v)<=100 and any(c.isalpha() for c in v) and all(unicodedata.category(c).startswith(('L','M')) or c in " -'’." for c in v))
        eligible=[];excluded=Counter();reference_pairs=set(tuple(p) for p in pairs)
        for i,r in indexed_rows:
            identifier=r[col].strip()
            if (identifier,i) not in reference_pairs:excluded['identifier']+=1;continue
            surname,given=(r[surname_col].strip(),r[given_col].strip())
            if not safe_name(surname):excluded['surname_format']+=1;continue
            if not safe_name(given):excluded['given_or_initials_format']+=1;continue
            eligible.append([identifier,i,surname,given])
        if len(eligible)+sum(excluded.values())!=len(rows) or len({r[1] for r in eligible})!=len(eligible):
            raise ValueError('name projection accounting failed')
        # Owner-authorised licensed projection; transport only the exact reviewed name fields and locators.
        name_digest=hashlib.sha256(json.dumps(eligible,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()
        pins={'pow-roll':(6580,6576,'0bdd9b501bf5e29b52ab2c513f2fc26c8abb3ce0ac408b23520d88f7caa9a803',{'identifier':7}),'german-pow':(6366,6363,'7faa45ad6d3f42fb8624560baa04d02f2a90a1df695a180965fd73f0f7618a7e',{'identifier':2,'surname_format':2})}
        if (len(eligible),len({r[0] for r in eligible}),name_digest,dict(excluded))!=pins[source_id]:
            raise ValueError('name projection differs from reviewed preflight')
        for offset in range(0,len(eligible),100):
            print('PUBLIC_POW_NAME_CHUNK '+json.dumps({'source_id':source_id,'offset':offset,'rows':eligible[offset:offset+100]},ensure_ascii=True,separators=(',',':')))
        print('PUBLIC_POW_NAME_DIGEST '+json.dumps({'source_id':source_id,'digest':name_digest}))
        result['name_eligibility_preflight']={'source_rows':len(rows),'reference_rows':len(pairs),'eligible':len(eligible),'distinct_identifiers':len({r[0] for r in eligible}),'excluded':dict(excluded),'surname_column':surname_col+1,'given_or_initials_column':given_col+1,'given_field_type':'initials' if source_id=='pow-roll' else 'given names','projection_digest':hashlib.sha256(json.dumps(eligible,ensure_ascii=True,separators=(',',':')).encode()).hexdigest(),'names_exported':True}
    if source_id=='rnzaf-biographies':
        # Profile only dedicated name fields in the licensed deceased-personnel source.
        # Headers are bounded; never output the source name values during this review.
        import unicodedata
        print(json.dumps({'source_id':source_id,'header_labels':{str(i+1):v if re.fullmatch(r'[A-Za-z0-9 ._()/&:#,–\u2019\-\n\r]{1,120}',v) else '[unrecognised header label]' for i,v in enumerate(header)}},sort_keys=True))
        if norm(header[10])!='surname' or norm(header[11])!='firstnames':raise ValueError('name schema changed')
        given=[11]
        def safe_name(v):
            return bool(v and len(v)<=100 and any(c.isalpha() for c in v) and all(unicodedata.category(c).startswith(('L','M')) or c in " -'’." for c in v))
        eligible=[];excluded=Counter()
        for i,r in indexed_rows:
            if fmt(r[1]) not in ('C-prefixed','numeric'):excluded['identifier']+=1;continue
            if not safe_name(r[10]):excluded['surname_format']+=1;continue
            if len(given)!=1:excluded['given_header_unresolved']+=1;continue
            if not safe_name(r[given[0]]):excluded['given_format']+=1;continue
            eligible.append([r[1],i,r[10],r[given[0]]])
        name_digest=hashlib.sha256(json.dumps(eligible,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()
        if len(eligible)!=3965 or len({p[0] for p in eligible})!=3965 or len({p[1] for p in eligible})!=3965 or name_digest!='885aee6023f659c3e6ea5a972c585af70ba5400e8cd4fc69b67d03895148ab03' or dict(excluded)!={'identifier':1,'given_format':1}:raise ValueError('name projection changed')
        # CC BY 2.0 institutional deceased-personnel source: names and archival locators only.
        for offset in range(0,len(eligible),100):
            print('PUBLIC_RNZAF_NAME_CHUNK '+json.dumps({'offset':offset,'rows':eligible[offset:offset+100]},ensure_ascii=True,separators=(',',':')))
        print('PUBLIC_RNZAF_NAME_DIGEST '+name_digest)
        result['name_projection_profile']={'surname_column':11,'given_name_columns':[i+1 for i in given],'eligible':len(eligible),'excluded':dict(excluded),'digest':hashlib.sha256(json.dumps(eligible,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()}
        if header_row!=1 or norm(header[1])!='online cenotaph id':raise ValueError('locator schema changed')
        pairs=[[r[1],i] for i,r in indexed_rows if fmt(r[1]) in ('C-prefixed','numeric')]
        if len(pairs)!=3966 or len({p[1] for p in pairs})!=3966 or any(not 2<=p[1]<=10000 for p in pairs):raise ValueError('locator count changed')
        digest=hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()
        for offset in range(0,len(pairs),200):
            print('PUBLIC_RNZAF_LOCATOR_CHUNK '+json.dumps({'offset':offset,'pairs':pairs[offset:offset+200]},separators=(',',':')))
        print('PUBLIC_RNZAF_LOCATOR_DIGEST '+digest)
        result['reference_export']={'included':len(pairs),'excluded':len(rows)-len(pairs),'distinct_ids':len({p[0] for p in pairs}),'digest':digest}
    result['enrichment_preflight']=enrichment
    return result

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
                if s['id'] in ('pow-roll','rnzaf-biographies','german-pow'):report['historical_reference_profile']=historical_reference_profile(data,s['id'])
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
