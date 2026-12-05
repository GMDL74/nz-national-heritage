"""Package reviewed-record-derived educational and institutional candidates.

No publication, submission, adoption or curriculum approval is implied.
"""
import argparse, hashlib, json, subprocess, sys, zipfile
from pathlib import Path
from package_release import write_zip
ROOT=Path(__file__).resolve().parents[1]
def enc(v): return (json.dumps(v,ensure_ascii=False,indent=2,sort_keys=True)+'\n').encode()
def read(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def build(output,name,files):
    files['SHA256SUMS']=''.join(hashlib.sha256(b).hexdigest()+'  '+p+'\n' for p,b in sorted(files.items())).encode()
    target=output/name
    write_zip(target,files)
    with zipfile.ZipFile(target) as z:
        if z.testzip() is not None or set(z.namelist())!=set(files): raise ValueError('Package member failure')
        for p,b in files.items():
            if z.read(p)!=b: raise ValueError('Readback failure '+p)
        for line in z.read('SHA256SUMS').decode().splitlines():
            digest,p=line.split('  ',1)
            if hashlib.sha256(z.read(p)).hexdigest()!=digest: raise ValueError('Checksum failure '+p)
    repeat=output/(name+'.repeat')
    try:
        write_zip(repeat,files)
        if repeat.read_bytes()!=target.read_bytes(): raise ValueError('Non-reproducible resource package')
    finally: repeat.unlink(missing_ok=True)
    print('PASS: '+name+' — '+str(len(files))+' members, SHA-256 '+hashlib.sha256(target.read_bytes()).hexdigest())
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',required=True,type=Path)
    output=parser.parse_args().output.resolve()
    if output.is_relative_to(ROOT): raise SystemExit('Output must be outside public repository.')
    subprocess.run([sys.executable,str(ROOT/'tools/validate.py')],check=True)
    subprocess.run(['node',str(ROOT/'tools/generate.cjs'),'--check'],check=True)
    output.mkdir(parents=True,exist_ok=True)
    version=read('data/release.json')['dataset_version']
    teaching=read('data/teaching-resources.json')
    rows={r['id']:r for r in read('data/records.json')}
    scope=read('data/verification-scope.json')
    paths=read('data/record-paths.json')
    base=read('data/release.json')['site_url']
    for pack in teaching['packs']:
        ids=pack['record_ids']
        lesson='# '+pack['title']+'\n\n'+pack['description']+'\n\n'+pack['level']+' | '+pack['duration']+'\n\n'+pack['sensitivity']+'\n\n## Learning objectives\n\n'+'\n'.join('- '+x for x in pack['objectives'])+'\n\n## Read the evidence\n'
        evidence=[]
        for id in ids:
            r=rows[id]
            evidence.append({**r,'verification_scope':scope[id],'canonical_url':base+'records/'+paths[id]+'.html'})
            lesson+='\n### '+r['title']+'\n\n'+r['summary']+'\n\nVerification limits: '+scope[id]+'\n\n'+base+'records/'+paths[id]+'.html\n'
        lesson+='\n## Student worksheet\n'
        for title,task in pack['tasks']: lesson+='\n### '+title+'\n\n'+task+'\n\nResponse: ______________________________________________\n'
        notes='# Teacher notes\n\n'+ '\n'.join('- '+x for x in pack['teacher_notes'])+'\n\nReview suitability before use. No classroom testing or curriculum endorsement claimed.\n'
        files={'README.txt':('Teaching activity candidate. Dataset '+version+'. Teacher review outstanding. Original factual summaries and source references only; no blanket licence or curriculum endorsement asserted. Verify SHA256SUMS.\n').encode(),'student-worksheet.md':lesson.encode(),'teacher-notes.md':notes.encode(),'evidence.json':enc(evidence)}
        build(output,'teaching-'+pack['id']+'-v'+version+'-candidate.zip',files)
    for dossier in read('data/institutional-candidates.json'):
        if dossier['external_submission'] is not None or dossier['external_acceptance'] is not None: raise ValueError('External outcome must be handled through a reviewed contribution record')
        body='# Institutional review candidate — '+dossier['collection']+'\n\n'+dossier['purpose']+'\n\nDataset '+version+'\n'
        for r in dossier['records']:
            body+='\n## '+r['id']+' — '+r['title']+'\n\n'+r['summary']+'\n\n'+r['date_type']+': '+r['date']+'\n\nVerification scope: '+r['verification_scope']+'\n\n'+r['canonical_url']+'\n\n'
            for s in r['sources']: body+='- '+s['source_id']+' | '+s['title']+' | '+s['locator']+' | '+s['url']+'\n'
            body+='\nAttribution: '+r['attribution']+'\n\nReuse: '+r['reuse_notice']+'\n'
        letter='Dear collections or research team,\n\nWe have prepared the attached evidence-linked finding aid for your consideration. It comprises existing reviewed factual summaries and source locators. We are not asserting a newly discovered record, a catalogue error, or institutional endorsement. If the material is relevant to your collections, we would welcome guidance on appropriate review or reuse procedures. We recognise all applicable rights and access requirements.\n\nIndependent New Zealand National Heritage initiative\n'+base+'\n\nDRAFT ONLY — identify the appropriate recipient and obtain owner approval before sending.\n'
        files={'README.txt':('Candidate for institutional review. Not submitted or accepted. Review recipient, purpose, rights and approval before any external contact. No original scans or private data included. Verify SHA256SUMS.\n').encode(),'evidence-dossier.md':body.encode(),'evidence.json':enc(dossier),'draft-cover-letter.txt':letter.encode()}
        build(output,'institutional-'+dossier['collection']+'-v'+version+'-candidate.zip',files)
if __name__=='__main__': main()
