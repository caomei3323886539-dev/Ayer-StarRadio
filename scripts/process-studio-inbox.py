"""Apply explicitly reviewed Studio submissions in an isolated build tree.

The caller supplies a snapshot of the current published catalog and media.
Never run on the live deployment branch; failed builds are discarded.
"""
import argparse, hashlib, json, pathlib, re, shutil, stat, subprocess, tempfile, zipfile
ROOT=pathlib.Path(__file__).resolve().parent
UUID=r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
LIMIT=100*1024*1024
META=2*1024*1024

def require(condition,message):
    if not condition: raise ValueError(message)

def digest(file):
    with file.open('rb') as stream: return hashlib.file_digest(stream,'sha256').hexdigest()

def run(script,work,*args):
    subprocess.run(['node',str(ROOT/script),*map(str,args)],cwd=work,check=True)

def unpack(file,work,ident):
    require(file.stat().st_size<LIMIT,'Release ZIP too large')
    with zipfile.ZipFile(file) as z:
        entries=z.infolist()
        require(len(entries)==3 and len({e.filename for e in entries})==3,'Exactly three unique entries required')
        for e in entries:
            require(not e.is_dir() and not (e.flag_bits&1) and e.compress_type in (zipfile.ZIP_STORED,zipfile.ZIP_DEFLATED),'Unsupported ZIP entry')
            require(stat.S_IFMT(e.external_attr>>16) in (0,stat.S_IFREG),'Nonregular ZIP entry')
            require(0<e.file_size<LIMIT,'Invalid entry size')
        manifest=f'releases/pending/{ident}.json'
        require(manifest in z.namelist() and z.getinfo(manifest).file_size<=META,'Invalid manifest')
        m=json.loads(z.read(manifest))
        require(isinstance(m,dict) and m.get('track_id')==ident and m.get('published') is True,'Explicit approval and matching UUID required')
        require(m.get('audio_ext') in ('mp3','wav') and m.get('cover_ext') in ('png','webp','jpg'),'Unsupported media extension')
        audio=f"music/{ident}.{m['audio_ext']}"
        cover=f"covers/{ident}.{m['cover_ext']}"
        require(set(z.namelist())=={manifest,audio,cover},'Unexpected ZIP path')
        catalog=json.loads((work/'data/tracks.json').read_text())
        require(not any(t['track_id']==ident for t in catalog['tracks']),'Existing track ID cannot be overwritten')
        require(not any((work/p).exists() for p in (audio,cover,manifest)),'Existing file cannot be overwritten')
        for p in (audio,cover,manifest):
            dest=work/p;dest.parent.mkdir(parents=True,exist_ok=True)
            with z.open(p) as src,dest.open('xb') as dst: shutil.copyfileobj(src,dst)
        run('prepare-radio-release.mjs',work)
        (work/manifest).unlink()

def process(work,inbox):
    pending=work/'releases/pending'
    require(not pending.exists() or not any(pending.glob('*.json')),'Legacy pending manifests must be reviewed separately')
    catalog=work/'data/tracks.json'
    doc=json.loads(catalog.read_text())
    ledger=doc.get('studio_release_ledger',{})
    require(isinstance(ledger,dict) and all(isinstance(k,str) and isinstance(v,str) and re.fullmatch(r'[a-f0-9]{64}',v) for k,v in ledger.items()),'Invalid published submission ledger')
    # A previously published filename is immutable. A new metadata revision
    # gets a unique filename so past reviewed submissions remain auditable.
    for f in sorted(inbox.iterdir()) if inbox.exists() else []:
        if f.name=='README.md': continue
        require(f.is_file() and not f.is_symlink(),'Only regular submission files allowed')
        release=re.fullmatch(r'radio-release-('+UUID+r')\.zip',f.name)
        change=re.fullmatch(r'radio-metadata-('+UUID+r')(?:-[0-9a-f]{12})?\.json',f.name)
        require(release or change,'Invalid submission filename: '+f.name)
        require(f.stat().st_size<(LIMIT if release else META),'Submission exceeds size limit')
        sha=digest(f)
        if f.name in ledger:
            require(ledger[f.name]==sha,'Published submission changed: '+f.name)
            print('ALREADY PUBLISHED: '+f.name);continue
        if release: unpack(f,work,release.group(1))
        else:
            m=json.loads(f.read_text())
            require(isinstance(m,dict) and m.get('track_id')==change.group(1),'Metadata filename UUID mismatch')
            run('apply-radio-metadata-change.mjs',work,f.resolve())
        ledger[f.name]=sha
        doc=json.loads(catalog.read_text());doc['studio_release_ledger']=ledger
        catalog.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
        print('SUBMISSION ACCEPTED: '+f.name)
    print('SUBMISSION QUEUE PASS: '+str(len(ledger))+' reviewed package records')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--work',required=True,type=pathlib.Path);p.add_argument('--inbox',required=True,type=pathlib.Path)
    args=p.parse_args();process(args.work.resolve(),args.inbox.resolve())
