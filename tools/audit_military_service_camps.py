"""Aggregate-only German captivity and WWII POW service/camp research preflight.
No person-level rows, addresses, aliases, camp free text, or inferred identities exported.
"""
import argparse,collections,csv,hashlib,io,json,pathlib,re,unicodedata,zipfile
from xml.etree import ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
PINS={'german-pow':'a390fe4000de93873c6f119865ddbb9f3faa28dad44323fd68d5e33e066719c4','pow':'005404b5762adc1e9d72fd9dd6c92af1317d207af4f23e88587544bb72aa3f37'}
NS='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
def norm(x):return ''.join(c for c in unicodedata.normalize('NFKD',x.casefold()) if not unicodedata.combining(c)).strip()
def number(v):
    # Keep punctuation and prefixes; never conflate POW numbers with army numbers.
    v=v.strip()
    if len(v)>32 or not re.fullmatch(r'[A-Za-z0-9 /.-]+',v) or not any(c.isascii() and c.isdigit() for c in v):return ''
    return v.lower().replace(' ','')
def camp(v):
    v=v.strip()
    if not v:return 'empty',None
    if re.fullmatch(r'[0-9]{1,4}',v):return 'numeric_code',v
    if re.fullmatch(r'[IVXLCDM]{1,6}[ -]?[A-Z]?',v,re.I):return 'roman_or_roman_letter_code',v.upper()
    if re.fullmatch(r'[A-Za-z]{1,6}[ -]?[0-9]{1,4}[A-Za-z]?',v):return 'letter_number_code',v.upper()
    if re.fullmatch(r'[0-9]{1,4}[ -]?[A-Za-z]{1,4}',v):return 'number_letter_code',v.upper()
    return 'qualified_or_unresolved',None
def check_source(path,kind):
    p=pathlib.Path(path).resolve()
    if ROOT in (p,*p.parents) or p.stat().st_size>2000000:raise ValueError('source path or size')
    data=p.read_bytes()
    if hashlib.sha256(data).hexdigest()!=PINS[kind]:raise ValueError('source digest changed')
    return data
def german(data):
    reader=csv.reader(io.StringIO(data.decode('utf-8-sig'),newline=''));h=next(reader)
    if len(h)!=12 or any(h[i].strip().casefold()!=v for i,v in {2:'camp.no - this relates to the event field',3:'prisoner of war number',5:'rank',6:'army no.',8:'online cenotaph number',9:'online cenotaph last name',10:'online cenotaph first names'}.items()):raise ValueError('German schema changed')
    rr=[(i,r) for i,r in enumerate(reader,2) if any(r)]
    if len(rr)!=6370 or any(len(r)!=12 for _,r in rr):raise ValueError('German row count')
    return rr
def pow_rows(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if len(z.infolist())>1000 or sum(x.file_size for x in z.infolist())>100000000:raise ValueError('workbook limits')
        def xml(path):
            b=z.read(path)
            if b'<!DOCTYPE' in b.upper() or b'<!ENTITY' in b.upper():raise ValueError('unsupported XML')
            return ET.fromstring(b)
        shared=[''.join(t.text or '' for t in si.iter(NS+'t')) for si in xml('xl/sharedStrings.xml').iter(NS+'si')] if 'xl/sharedStrings.xml' in z.namelist() else []
        def cells(row):
            vals=['']*14
            for c in row.findall(NS+'c'):
                m=re.fullmatch(r'([A-N])[0-9]+',c.get('r',''))
                if not m:continue
                v=c.findtext(NS+'v','')
                if c.get('t')=='s':v=shared[int(v)]
                elif c.get('t')=='inlineStr':v=''.join(t.text or '' for t in c.iter(NS+'t'))
                vals[ord(m[1])-65]=v.strip()
            return vals
        rr=[(int(r.get('r','0')),cells(r)) for r in xml('xl/worksheets/sheet1.xml').iter(NS+'row')]
        rr=[(i,r) for i,r in rr if any(r)]
    (hrow,h),*rows=rr
    if hrow!=1 or len(rows)!=6587 or any(h[i].strip().casefold()!=v for i,v in {2:'servicenumber',3:'updated number',4:'rank',7:'unit',11:'confirmed cenotaph id',12:'confirmed last name',13:'confirmed initials'}.items()):raise ValueError('POW schema changed')
    return rows
def public_rows(name):
    return json.loads((ROOT/'data'/name).read_bytes())['rows']
def nominal_groups():
    d=ROOT/'data/nominal-personnel-v1';m=json.loads((d/'manifest.json').read_bytes())
    all_rows=[]
    for s in m['shards']:
        raw=(d/s['file']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=s['sha256']:raise ValueError('nominal shard digest')
        all_rows.extend(json.loads(raw))
    if len(all_rows)!=104461 or hashlib.sha256(json.dumps(sorted(all_rows,key=lambda r:r[2]),ensure_ascii=True,separators=(',',':')).encode()).hexdigest()!='c34ed776e9b8b681c3b53a34ee05e91352636b40f0185daba0677b05dae4da93':raise ValueError('nominal projection changed')
    groups=collections.defaultdict(list)
    for r in all_rows:
        n=number(r[5])
        if n:groups[n].append(r)
    return groups
def compatibility(surname,given,matches,initials=False):
    if not matches:return 'no_number_match'
    compatible=[]
    for r in matches:
        if norm(surname)!=norm(r[3]):continue
        if initials:
            x=re.sub(r'[^a-z]','',norm(given));y=''.join(w[0] for w in re.findall(r'[a-z]+',norm(r[4])))
            if x and x==y:compatible.append('surname_initials')
        elif norm(given)==norm(r[4]):compatible.append('surname_given_names')
    if compatible:return 'compatible_name_and_number'
    if any(norm(surname)==norm(r[3]) for r in matches):return 'surname_only'
    return 'different_surname'
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--german',required=True);p.add_argument('--pow',required=True);a=p.parse_args()
    g=german(check_source(a.german,'german-pow'));w=pow_rows(check_source(a.pow,'pow'));nom=nominal_groups()
    gn={(r[0],r[1]):r for r in public_rows('german-pow-name-index-v1.json')}
    wn={(r[0],r[1]):r for r in public_rows('pow-name-index-v1.json')}
    counts=collections.Counter();shape=collections.Counter();codes=collections.Counter();gg=collections.defaultdict(set);ww=collections.defaultdict(set);g_match=collections.Counter();p_match=collections.Counter()
    for i,r in g:
        kind,code=camp(r[2]);shape[kind]+=1
        if code:codes[code]+=1
        n=number(r[6]);key=(r[8].strip(),i)
        if n and key in gn:
            gg[key[0]].add(n);z=gn[key];g_match[compatibility(z[2],z[3],nom.get(n,[]))]+=1
        else:g_match['unusable_number_or_name_locator']+=1
    for i,r in w:
        original,updated=number(r[2]),number(r[3]);key=(r[11].strip(),i)
        if original and updated:counts['equal_numbers' if original==updated else 'different_numbers']+=1
        elif original:counts['original_only']+=1
        elif updated:counts['updated_only']+=1
        else:counts['neither_eligible']+=1
        # Conflicts are retained for review, never arbitrarily pick one.
        n=updated or original
        if original and updated and original!=updated:p_match['conflicting_source_numbers']+=1;continue
        if n and key in wn:
            ww[key[0]].add(n);z=wn[key];p_match[compatibility(z[2],z[3],nom.get(n,[]),True)]+=1
        else:p_match['unusable_number_or_name_locator']+=1
    cross=collections.Counter()
    for k in gg.keys()&ww.keys():
        a,b=gg[k],ww[k]
        if len(a)!=1 or len(b)!=1:cross['multiple_source_numbers']+=1
        else:cross['equal_service_number' if a==b else 'different_service_number']+=1
    assert sum(shape.values())==6370 and sum(g_match.values())==6370 and sum(counts.values())==sum(p_match.values())==6587
    print(json.dumps({'classification':'Aggregate research leads; no identity, camp location, independent corroboration or historical discrepancy established','german_rows':len(g),'pow_rows':len(w),'german_camp_code_formats':dict(shape),'distinct_candidate_camp_codes':len(codes),'camp_code_eligible_rows':sum(codes.values()),'pow_original_updated_number_consistency':dict(counts),'german_to_nominal':dict(g_match),'pow_to_nominal':dict(p_match),'shared_cenotaph_service_number_comparison':dict(cross),'person_level_rows_exported':False},sort_keys=True))
if __name__=='__main__':main()
