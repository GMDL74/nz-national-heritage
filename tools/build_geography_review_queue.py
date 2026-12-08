"""Private historical geography label review queue. Never geocodes or publishes labels.
Exact source labels are candidates, not established historical places.
"""
import argparse,collections,hashlib,html,io,json,os,pathlib,re,unicodedata,zipfile
from xml.etree import ElementTree as ET
from audit_military_service_camps import check_source,german,camp,PINS,ROOT
from build_rnzaf_source_days import PIN,NS
from research_staging import private_path
def birthplace_rows(data):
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
        if header_row!=1 or len(indexed_rows)!=3967 or any(' '.join(header[i].casefold().split())!=v for i,v in {1:'online cenotaph id',22:'born place'}.items()):raise ValueError('source schema changed')
    return indexed_rows

def place(v):
    original=v.strip()
    if not original:return 'empty',None
    decoded=html.unescape(original).strip()
    if any(c in decoded for c in '<>@') or any(unicodedata.category(c).startswith('C') for c in decoded):return 'markup_or_control_review',None
    if len(decoded)>100:return 'long_text_review',None
    if any(c.isdigit() for c in decoded):return 'number_or_address_review',None
    if not all(unicodedata.category(c).startswith(('L','M')) or c in " ,.-'’()" for c in decoded) or not any(c.isalpha() for c in decoded):return 'non_place_format_review',None
    if re.search(r'\b(?:street|road|avenue|lane|drive|terrace|apartment|house|unknown|possibly|probably|circa)\b',decoded,re.I) or '(' in decoded or ')' in decoded:return 'address_or_qualified_review',None
    return 'bounded_place_label_candidate',decoded
def group_labels(rows,col,kind,interpret,pin,url):
    counts=collections.Counter();groups=collections.defaultdict(lambda:{'variants':collections.Counter(),'source_rows':[]})
    for ordinal,r in rows:
        reason,label=interpret(r[col]);counts[reason]+=1
        if label is None:continue
        key=unicodedata.normalize('NFC',label).casefold()
        item=groups[key];item['variants'][label]+=1;item['source_rows'].append(ordinal)
    out=[]
    for key,item in groups.items():
        cid=kind+'-'+hashlib.sha256((pin+'|'+key).encode()).hexdigest()[:24]
        out.append({'case_id':cid,'kind':kind,'source_url':url,'source_sha256':pin,'source_field_column':col+1,'source_label_variants':dict(sorted(item['variants'].items())),'source_row_ordinals':sorted(item['source_rows']),'occurrences':len(item['source_rows']),'status':'unreviewed','review_tasks':['Consult original source field and establish the historical meaning of the label.','Find authoritative place or camp references with precise citation, date scope and rights.','Distinguish duplicate names, changed boundaries, historical names, main camps and subcamps; do not infer location from spelling or code alone.','Record alternatives and location precision; check cultural and privacy safeguards before release.'],'gazetteer_candidates':[],'reviewed_coordinates':None,'review_decision':None})
    return sorted(out,key=lambda r:(-r['occurrences'],r['case_id'])),dict(counts)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--rnzaf',required=True);p.add_argument('--german',required=True);p.add_argument('--private-output',required=True);a=p.parse_args()
    src=private_path(a.rnzaf);out=private_path(a.private_output)
    if src.stat().st_size>2000000:raise ValueError('source limit')
    b,bc=group_labels(birthplace_rows(src.read_bytes()),22,'birthplace',place,PIN,'https://zenodo.org/records/8180504')
    c,cc=group_labels(german(check_source(a.german,'german-pow')),2,'captivity-camp',camp,PINS['german-pow'],'https://zenodo.org/records/3955186')
    if len(b)!=724 or len(c)!=41 or sum(x['occurrences'] for x in b)!=3939 or sum(x['occurrences'] for x in c)!=6284:raise ValueError('geography projection changed from diagnostic')
    if bc!={'bounded_place_label_candidate':3939,'empty':23,'address_or_qualified_review':2,'non_place_format_review':3} or cc!={'numeric_code':2158,'letter_number_code':342,'number_letter_code':3784,'empty':12,'qualified_or_unresolved':74}:raise ValueError('source shape changed')
    os.umask(0o077)
    with out.open('x',encoding='utf-8') as f:json.dump({'classification':'Private unreviewed geography labels; not approved for publication','cases':b+c},f,ensure_ascii=False,indent=2)
    print(json.dumps({'review_groups':len(b)+len(c),'birthplace_groups':len(b),'camp_groups':len(c),'birthplace_source_rows':3939,'camp_source_rows':6284,'reviewed_coordinates':0,'place_labels_exported_to_stdout':False},sort_keys=True))
if __name__=='__main__':main()
