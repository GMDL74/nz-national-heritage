"""Build a deterministic preservation candidate from existing public exports only."""
import argparse, hashlib, json, subprocess, sys, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FILES=('data/records.json','data/records.csv','data/collections.json','data/verification-scope.json','data/record-paths.json','data/release.json','data/public-coverage.json','docs/data-dictionary.md')
def enc(v): return (json.dumps(v,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()
def make():
    release=json.loads((ROOT/'data/release.json').read_text(encoding='utf-8'))
    rows=json.loads((ROOT/'data/records.json').read_text(encoding='utf-8'))
    files={p:(ROOT/p).read_bytes() for p in FILES}
    files['README.txt']=('New Zealand National Heritage — public dataset candidate\nVersion '+release['dataset_version']+'\nReviewed summaries: '+str(len(rows))+'\nIndependent initiative. No blanket licence or registered DOI asserted. Confirm rights, contributors and owner approval before deposit.\nVerify SHA256SUMS. Cite record IDs and dataset version.\n'+release['site_url']+'\n').encode()
    files['rights-register.json']=enc([{'id':r['id'],'attribution':r['attribution'],'reuse_notice':r['reuse_notice'],'sources':[{'source_id':s['source_id'],'url':s['url']} for s in r['sources']]} for r in rows])
    files['deposit-draft.json']=enc({'title':'New Zealand National Heritage: reviewed historical record summaries','version':release['dataset_version'],'resource_type':'dataset','description':'Reviewed factual summaries with source references and verification limits.','record_count':len(rows),'project_url':release['site_url'],'doi':None,'licence':None,'status':'Candidate: contributor, rights and publication approval required.'})
    files['SHA256SUMS']=''.join(hashlib.sha256(v).hexdigest()+'  '+p+'\n' for p,v in sorted(files.items())).encode()
    return release,files
def write_zip(target,files):
    with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for p,b in sorted(files.items()):
            info=zipfile.ZipInfo(p,date_time=(1980,1,1,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            info.external_attr=0o100644 << 16
            z.writestr(info,b,compresslevel=9)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    output=parser.parse_args().output.resolve()
    if output.is_relative_to(ROOT): raise SystemExit('Output must be outside public repository.')
    subprocess.run([sys.executable,str(ROOT/'tools/validate.py')],check=True)
    subprocess.run(['node',str(ROOT/'tools/generate.cjs'),'--check'],check=True)
    release,files=make()
    output.mkdir(parents=True,exist_ok=True)
    target=output/('nz-national-heritage-dataset-v'+release['dataset_version']+'-candidate.zip')
    write_zip(target,files)
    with zipfile.ZipFile(target) as z:
        if set(z.namelist())!=set(files) or z.testzip() is not None: raise ValueError('ZIP member mismatch')
        for p,b in files.items():
            if z.read(p)!=b: raise ValueError('ZIP content mismatch '+p)
        for line in z.read('SHA256SUMS').decode().splitlines():
            digest,p=line.split('  ',1)
            if hashlib.sha256(z.read(p)).hexdigest()!=digest: raise ValueError('Checksum mismatch '+p)
    second=output/(target.name+'.repeat')
    try:
        write_zip(second,files)
        if second.read_bytes()!=target.read_bytes(): raise ValueError('Non-reproducible ZIP')
    finally: second.unlink(missing_ok=True)
    print('PASS: deterministic preservation candidate, '+str(len(files))+' members, SHA-256 '+hashlib.sha256(target.read_bytes()).hexdigest())
if __name__=='__main__': main()
