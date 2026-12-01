#!/usr/bin/env python3
"""Self-contained AESH static Pages build. Python standard library only.
No external API calls, installation, or database writes. Only public allowlisted files.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import argparse, json, shutil, sys, xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
SECTIONS=('about','course','courses','directory-profile','events','faq','featured','members','news','portfolio','rules','student','students','teacher','teachers','work','work-view')
TOP=('index.html','404.html','CNAME','.nojekyll','favicon.ico','favicon.png','robots.txt','sitemap.xml','sw.js')
ASSETS=('aesh-config.js','aesh-core.js','aesh-image.js','aesh-static.js','aesh-directory-profile.js','aesh-live.js','aesh-live-model.js','aesh-realtime.js','aesh-work-details.js','aesh-site.css','aesh5-extras.css','aesh-pages.css','aesh-performance.css','aesh-public.css','aesh-works.css','aesh-live.css','aesh-about-mobile.css','aesh-archive-catalog.json','aesh-search-index.json','aesh-featured-works.json','aesh-work-owners.json','aesh-profile-defaults.json')
MEDIA_DIRS=('content','featured','news','pages','portfolio','profiles','social')
REQUIRED=('members/index.html','members/portal.js','members/portal-api.js','members/portal.css','directory-profile/index.html','directory-profile/profile.css','work-view/index.html','work-view/work-view.js','work-view/work-view.css','assets/aesh-archive-catalog.json','assets/aesh-realtime.js')

class References(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.urls=[];self.ids=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'):self.ids.append(a['id'])
        keys={'script':('src',),'link':('href',),'img':('src',),'a':('href',),'source':('src',),'div':('data-src','data-full-src')}.get(tag,())
        for k in keys:
            if a.get(k):self.urls.append(a[k])
    handle_startendtag=handle_starttag

def require(condition,reason):
    if not condition:raise RuntimeError(reason)

def check_local(stage,html_path,url):
    u=urlsplit(url)
    if u.scheme or u.netloc or not u.path:return
    path=unquote(u.path)
    if path.startswith('/'):p=stage/path.lstrip('/')
    else:p=html_path.parent/path
    require(p.resolve().is_relative_to(stage.resolve()),f'Unsafe relative path: {url}')
    if path.endswith('/') or p.is_dir():p=p/'index.html'
    require(p.is_file(),f'Missing local file {p.relative_to(stage)} referenced from {html_path.relative_to(stage)}')

def verify(stage):
    for p in REQUIRED:require((stage/p).is_file(),'Missing required file: '+p)
    require((stage/'CNAME').read_text('utf-8').strip()=='aesh.ir','Incorrect main domain')
    require(not (stage/'editor').exists() and not (stage/'studio').exists() and not (stage/'tools').exists() and not (stage/'.github').exists(),'Internal file leaked into public stage')
    require(not list((stage/'assets').glob('aesh-editor-*')),'Old editor assets leaked')
    pages=list(stage.rglob('*.html'))
    for p in pages:
        raw=p.read_text('utf-8');refs=References();refs.feed(raw)
        require('editBtn' not in refs.ids and 'editorPreviewReturn' not in refs.ids,'Retired editor entry: '+str(p.relative_to(stage)))
        require('aesh-test.invalid' not in raw,'Unresolved test image URL: '+str(p.relative_to(stage)))
        # The supplied source contains no old cloud work pages. Never publish a raw, unverified cloud snapshot.
        if p.relative_to(stage).parts[0]=='work':require('data-aesh-work-id="cloud:' not in raw and "data-aesh-work-id='cloud:" not in raw,'Unverified legacy cloud snapshot: '+str(p.relative_to(stage)))
        for url in refs.urls:check_local(stage,p,url)
    for node in ET.parse(stage/'sitemap.xml').findall('./{*}url/{*}loc'):
        u=urlsplit(node.text or '')
        require(u.scheme=='https' and u.netloc=='aesh.ir','Wrong sitemap domain: '+str(node.text))
        check_local(stage,stage/'index.html',u.path)
    data=json.loads((stage/'assets/aesh-archive-catalog.json').read_text('utf-8'))
    require(len({(p['role'],p['slug']) for p in data['people']})==len(data['people']),'Duplicate archive members')
    require(len({w['slug'] for w in data['works']})==len(data['works']),'Duplicate archive works')
    for record in data['people']+data['works']:
        for field in ('path','image'):
            url=record.get(field)
            if url:check_local(stage,stage/'index.html',url)
    require('AESH_APPWRITE_CONFIG' in (stage/'assets/aesh-config.js').read_text('utf-8'),'Missing Appwrite config')
    require('openInlineEditor' not in (stage/'assets/aesh-static.js').read_text('utf-8'),'Old public editor entry')
    print(f'PASS | public artifact: {len(pages)} HTML pages, {len(data["people"])} unique archive members, {len(data["works"])} unique archive works; all local links and sitemap verified')

def build(target):
    require(not target.exists() or target.is_dir(),'Invalid target')
    require(target.resolve()!=ROOT.resolve() and target.resolve().is_relative_to(ROOT.resolve()),'Target must be a child of source root')
    require(target.name=='_site','Target must be _site')
    workflows=[p for p in (ROOT/'.github/workflows').glob('*.y*ml') if 'actions/deploy-pages@' in p.read_text('utf-8') or 'peaceiris/actions-gh-pages@' in p.read_text('utf-8')]
    require(len(workflows)==1 and workflows[0].name=='aesh-production-pages.yml','Exactly one Pages publisher required; replace old files instead of overlaying ZIPs')
    if target.exists():shutil.rmtree(target)
    target.mkdir();(target/'assets').mkdir()
    for p in TOP:
        require((ROOT/p).is_file(),'Missing root prerequisite: '+p);shutil.copy2(ROOT/p,target/p)
    for p in SECTIONS:
        require((ROOT/p/'index.html').is_file() or p in ('teacher','student','work','course','featured'),'Missing page family: '+p)
        shutil.copytree(ROOT/p,target/p,ignore=shutil.ignore_patterns('__pycache__','.DS_Store'))
    for p in ASSETS:
        require((ROOT/'assets'/p).is_file(),'Missing public asset: '+p);shutil.copy2(ROOT/'assets'/p,target/'assets'/p)
    for p in MEDIA_DIRS:shutil.copytree(ROOT/'assets'/p,target/'assets'/p)
    verify(target)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--verify-only',action='store_true');args=ap.parse_args()
    try:
        if args.verify_only:verify(ROOT/'_site')
        else:build(ROOT/'_site')
    except (RuntimeError,OSError,ValueError,KeyError,ET.ParseError) as e:
        print('FAIL | '+str(e),file=sys.stderr);sys.exit(1)
