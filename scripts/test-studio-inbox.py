import hashlib,json,pathlib,shutil,subprocess,tempfile,zipfile
base=pathlib.Path.cwd()
processor=base/'scripts/process-studio-inbox.py'
fixture=base/'dist-radio-pages/studio-test-results'
original=json.loads((base/'data/tracks.json').read_text())
patch=json.loads((fixture/'metadata.json').read_text())
with zipfile.ZipFile(fixture/'release.zip') as z:
    manifest=next(n for n in z.namelist() if n.startswith('releases/pending/'))
    track=json.loads(z.read(manifest))
    entries={n:z.read(n) for n in z.namelist()}
ident=track['track_id']
name=f'radio-release-{ident}.zip'
change=f"radio-metadata-{patch['track_id']}-123456789abc.json"
def invoke(work,inbox,ok=True):
    result=subprocess.run(['python3',str(processor),'--work',str(work),'--inbox',str(inbox)],capture_output=True,text=True)
    if ok and result.returncode: raise RuntimeError(result.stdout+result.stderr)
    if not ok: assert result.returncode!=0,result.stdout
    return result
def make(root):
    work=root/'work';inbox=root/'inbox'
    (work/'data').mkdir(parents=True);inbox.mkdir()
    (work/'data/tracks.json').write_text(json.dumps(original))
    return work,inbox
def savezip(path,items):
    with zipfile.ZipFile(path,'w') as z:
        for n,b in items: z.writestr(n,b)
def snapshot(work):return (work/'data/tracks.json').read_bytes()
with tempfile.TemporaryDirectory() as d:
    work,inbox=make(pathlib.Path(d))
    shutil.copyfile(fixture/'release.zip',inbox/name)
    (inbox/change).write_text(json.dumps(patch))
    invoke(work,inbox)
    after=json.loads(snapshot(work));byid={t['track_id']:t for t in after['tracks']}
    assert len(after['tracks'])==len(original['tracks'])+1
    for old in original['tracks']:
        t=byid[old['track_id']]
        if old['track_id']==patch['track_id']:
            assert all(t[k]==old[k] for k in ['track_id','audio','cover','published','published_at'])
            assert all(t[k]==v for k,v in patch['changes'].items())
        else: assert t==old
    assert byid[ident]['title']==track['title']
    for f in [name,change]:assert after['studio_release_ledger'][f]==hashlib.sha256((inbox/f).read_bytes()).hexdigest()
    saved=snapshot(work);invoke(work,inbox);assert snapshot(work)==saved
    (inbox/change).write_text('{}');invoke(work,inbox,False);assert snapshot(work)==saved
    print('INBOX REPLAY PASS: real Studio ZIP + metadata, preserved IDs, duplicate skip, immutable digest')
for kind in ['traversal','extra','duplicate','unapproved','mismatch','stale','forbidden','symlink']:
    with tempfile.TemporaryDirectory() as d:
        root=pathlib.Path(d);work,inbox=make(root);before=snapshot(work)
        if kind=='traversal':
            items=list(entries.items());items[0]=('../escape.wav',items[0][1]);savezip(inbox/name,items)
        elif kind=='extra':savezip(inbox/name,[*entries.items(),('private.txt',b'no')])
        elif kind=='duplicate':savezip(inbox/name,[*entries.items(),(manifest,entries[manifest])])
        elif kind in ['unapproved','mismatch']:
            bad=dict(track);bad['published']=False if kind=='unapproved' else True
            if kind=='mismatch':bad['track_id']='00000000-0000-4000-8000-000000000099'
            savezip(inbox/name,[(n,json.dumps(bad).encode() if n==manifest else b) for n,b in entries.items()])
        elif kind=='symlink':
            with zipfile.ZipFile(inbox/name,'w') as z:
                for n,b in entries.items():
                    info=zipfile.ZipInfo(n);info.create_system=3
                    info.external_attr=(0o120777 if n!=manifest else 0o100644)<<16
                    z.writestr(info,b)
        else:
            bad=dict(patch)
            if kind=='stale':bad['expected']={}
            else:bad['changes']={'audio':{}}
            (inbox/change).write_text(json.dumps(bad))
        invoke(work,inbox,False);assert snapshot(work)==before
        assert not (root/'escape.wav').exists()
print('INBOX SECURITY PASS: traversal, extra entries, duplicates, unapproved, mismatched UUID, stale, forbidden and symlink rejected')
