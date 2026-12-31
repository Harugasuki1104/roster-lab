"""Build a self-contained app, including a separate exportable matrix document."""
import base64, gzip, hashlib, json, os, re, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
APP=ROOT/'app'
def read(p):return p.read_text(encoding='utf-8-sig')
def compact(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029')
def pdf_modules():
    # Pin the offline reader, leaving the Mozilla builds intact. Decode on demand.
    files={'pdf.min.mjs':'522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42',
           'pdf.worker.min.mjs':'b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31'}
    result=[]
    for name, expected in files.items():
        data=(APP/name).read_bytes().replace(b'\r\n',b'\n')
        if hashlib.sha256(data).hexdigest()!=expected:
            raise ValueError('Unexpected PDF.js asset '+name)
        result.append(base64.b64encode(gzip.compress(data,compresslevel=9,mtime=0)).decode('ascii'))
    return result

def bundled_data():
    """Optional local input. A plain source build stays offline and demo-only."""
    archive=os.environ.get('ROSTERLAB_EMBED')
    if not archive:return None
    if archive!='--fetch':archive=str(Path(archive).resolve(strict=True))
    raw=subprocess.check_output(['node',str(ROOT/'snapshot.mjs'),archive],cwd=ROOT)
    return json.loads(raw)

def build():
    modules={}
    def compile(p):
        p=p.resolve()
        if p in modules:return modules[p][0]
        def require(m):
            names=re.sub(r'\s+as\s+',':',m[1])
            return 'const {'+names+'}='+compile(p.parent/m[2])+';'
        s=re.sub(r'''(?m)^\s*import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?''',require,read(p))
        names=re.findall(r'(?m)^export\s+(?:async\s+)?(?:class|function|const|let)\s+(\w+)',s)
        def extract(m):
            names.extend(m[1].strip().strip(',').split(','));return ''
        s=re.sub(r'(?m)^export\s*\{([^}]+)\};?',extract,s)
        s=re.sub(r'(?m)^export\s+','',s)
        var='module'+str(len(modules))
        modules[p]=(var,'const '+var+'=(()=>{\n'+s+'\nreturn {'+','.join(names)+'};\n})();')
        return var
    entry=compile(APP/'main.mjs')
    starter=json.loads(read(ROOT/'demo.json'))
    if starter.get('id')!='starter' or starter.get('format')!='rosterlab:kit:1':
        raise ValueError('Wrong demo pack. Local snapshots must never be bundled.')
    data={'starter':starter,'snapshot':bundled_data()}
    seed={'samples':[]}
    ma=APP
    templates={n:read(ma/('matrix-'+n+'.js')) for n in ('engine','standard','rules')}
    templates.update(style=read(ma/'matrix-style.css')+'\n'+read(ma/'matrix-phone.css'),ui='\n'.join(read(ma/('matrix-'+s+'.js')) for s in ['controls','table','phone','ui']))
    notice='/*\n'+read(ROOT/'LICENSE')+'\n*/\n'
    templates['standard']=notice+templates['standard']
    data['template']=re.sub(r'@@(\w+)@@',lambda m:templates.get(m[1],m[0]),read(ma/'matrix-page.html'))
    # The screen uses a script-free iframe. Only the trusted engine bundled here
    # binds its controls. The separately downloadable matrix still runs on its own.
    kernel='\n'.join(templates[k] for k in ('standard','rules','engine'))
    # Unit PK uses the same compiled kernel as the iframe and standalone export.
    api='if(duel)return {units,defaults,hooks,calculate,basicWeapon,bound,dice,convolve,binomial,defense,pool,rolling,availableFire};'
    mount="function(army,window,document,duel){\n"+kernel+'\n'+api+'\n'+templates['ui']+"\n}"
    data['pdfKit']=pdf_modules()
    license_text='PDF.js 6.5.438 | Copyright 2024 Mozilla Foundation | https://github.com/mozilla/pdf.js\n'+read(APP/'PDFJS-LICENSE.txt')
    shell=read(APP/'index.html').replace('/*THIRD_PARTY*/',license_text).replace('/*STYLE*/',read(APP/'app.css')+'\n'+read(APP/'phone.css')+'\n'+read(APP/'roster-pick.css')+'\n'+read(APP/'boards.css')+'\n'+read(APP/'packs.css')+'\n'+read(APP/'duel.css')+'\n'+read(APP/'enhancements.css')+'\n'+read(APP/'card-kit.css')+'\n'+read(APP/'rides.css'))
    script=notice+'"use strict";\n'+'\n'.join(x[1] for x in modules.values())+'\n'+entry+'.start('+compact(data)+',JSON.parse(document.getElementById("seed").textContent),'+compact(shell)+','+mount+');'
    html=shell.replace('/*SCRIPT*/',re.sub(r'(?i)</script',r'<\\/script',script)).replace('/*SEED*/',compact(seed),1)
    dist=ROOT/'dist';dist.mkdir(exist_ok=True)
    file=dist/'RosterLab-v0.2.8.html'
    file.write_text(html,encoding='utf-8',newline='\n')
    print(file,round(file.stat().st_size/1048576,2),'MiB')
if __name__=='__main__':build()
