"""Produce only publicly referenced archival identifiers and worksheet row locators.
No names, service numbers, units, free text, or other candidate fields are exported.
"""
import hashlib,json,re,sys
from pathlib import Path
EXPECTED='bbb7c762a4b74512b979d852f20c60c779dd0acfbad0f4074e7a0bdbebeab0fd'
raw=Path(sys.argv[1]).read_bytes()
if hashlib.sha256(raw).hexdigest()!=EXPECTED:raise SystemExit('Candidate digest mismatch')
data=json.loads(raw)
pairs=[[e['cenotaph_id'],e['source_row']] for e in data['entries']]
if len(pairs)!=7219 or len({x[0] for x in pairs})!=7201 or len({x[1] for x in pairs})!=7219:raise SystemExit('Reference count mismatch')
if any(not isinstance(i,str) or not re.fullmatch(r'C?[1-9][0-9]{0,9}',i) or type(r) is not int or not 2<=r<=10000 for i,r in pairs):raise SystemExit('Unexpected reference format')
# Public reference-only transport, no native workbook or candidate data.
for start in range(0,len(pairs),200):
    print('PUBLIC_REFERENCE_CHUNK '+json.dumps({'offset':start,'pairs':pairs[start:start+200]},separators=(',',':')))
print('PUBLIC_REFERENCE_DIGEST '+hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest())
