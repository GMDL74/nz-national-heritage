"""Review a minimal name-only projection; never emit names in diagnostic output."""
import hashlib,json,pathlib,sys,unicodedata
from collections import Counter
p=pathlib.Path(sys.argv[1]);raw=p.read_bytes()
if hashlib.sha256(raw).hexdigest()!='bbb7c762a4b74512b979d852f20c60c779dd0acfbad0f4074e7a0bdbebeab0fd':raise ValueError('unapproved source projection')
d=json.loads(raw);rows=[];excluded=Counter()
def name_ok(s):
    return isinstance(s,str) and 0<len(s)<=100 and any(c.isalpha() for c in s) and all(unicodedata.category(c).startswith(('L','M')) or c in " -'’." for c in s)
for e in d['entries']:
    if not name_ok(e['last_name']):excluded['surname_format']+=1;continue
    if not name_ok(e['first_name']):excluded['given_format']+=1;continue
    rows.append([e['cenotaph_id'],e['source_row'],e['last_name'],e['first_name']])
assert len(rows)+sum(excluded.values())==7219
assert len({r[1] for r in rows})==len(rows)
digest=hashlib.sha256(json.dumps(rows,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()
if len(rows)!=7196 or len({r[0] for r in rows})!=7178 or dict(excluded)!={'given_format':23} or digest!='aa503b37cbda17688e029028042f87ba754ed7e72124fbd0a37aa525edc98488':raise ValueError('WWI name projection changed')
# Licensed historical Roll of Honour; only dedicated name fields and source locators.
for offset in range(0,len(rows),100):
    print('PUBLIC_WW1_NAME_CHUNK '+json.dumps({'offset':offset,'rows':rows[offset:offset+100]},ensure_ascii=True,separators=(',',':')))
print('PUBLIC_WW1_NAME_DIGEST '+digest)
print(json.dumps({'ww1_name_profile':{'source_rows':7289,'reference_eligible':7219,'named_eligible':len(rows),'distinct_identifiers':len({r[0] for r in rows}),'excluded_from_reference_index':dict(excluded),'name_digest':hashlib.sha256(json.dumps(rows,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()}},sort_keys=True))
