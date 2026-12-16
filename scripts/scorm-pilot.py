"""Pack the production live surface with one ephemeral, offline SCORM 1.2 lesson."""
from pathlib import Path
from copy import deepcopy
import sys, json, zipfile, subprocess, hashlib, base64, re
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
sha=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
out=Path(sys.argv[1]) / ('Folio_SCORM_Pilot_'+sha[:8]+'.zip')
doc=json.loads((dist/'examples/Licht-und-Schatten.folio').read_text())
html=(root/'tests/anwendungen/kontrast.html').read_text()
script=re.search(r'<script>(.*?)</script>',html,re.S)[1]
csp_hash="'sha256-"+base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()+"'"
html=html.replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src '+csp_hash+'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'">')
rev=hashlib.sha256(html.encode()).hexdigest()
slide=deepcopy(doc['slides'][0])
slide.update(id='scorm-kontrast',name='Kontrast untersuchen',bg='#f3f5f2',items=[])
slide.pop('order',None)
slide['items']=[dict(id='scorm-objekt',kind='app',x=180,y=50,w=920,h=620,rotation=0,locked=False,hidden=False,opacity=1,color='#26372b',fill='transparent',app=dict(id='scorm-kontrast-app',rev=rev,entry='index.html',name='Kontrast untersuchen'))]
doc['slides'].insert(1,slide)
doc['slides'][0]['items'][0]['link']=slide['id']
launch=(dist/'index.html').read_text().replace('<head>','<head><meta name="folio-sco" content="1.2">').replace("script-src ", "script-src "+csp_hash+" ",1)
payload={'index.html':launch.encode(),'pilot.json':json.dumps({'doc':doc,'applications':{rev:html}},ensure_ascii=False,separators=(',',':')).encode(),'COMMIT.txt':(sha+'\n').encode()}
# Original, synthetic AV fixtures travel as binary files in the SCO.
media={}
lesson=doc['slides'][-1]
base=dict(rotation=0,locked=False,hidden=False,opacity=1,color='#26372b',fill='#ffffff')
for i,(kind,filename,entry) in enumerate([('video','Bewegung.mp4','clip.mp4'),('audio','Ton.wav','clip.wav')]):
    data=(root/'tests/medien'/filename).read_bytes()
    digest=hashlib.sha256(data).hexdigest()
    revision=hashlib.sha256(json.dumps({'version':1,'files':[[entry,digest]]},separators=(',',':')).encode()).hexdigest()
    media[revision]=entry
    payload['media/'+revision+'/'+entry]=data
    lesson['items'].append(dict(base,id='pilot-'+kind,kind=kind,x=32+i*350,y=500,w=320,h=180 if i==0 else 68,app=dict(id='quelle-'+kind,rev=revision,entry=entry,name=filename)))
lesson['items'].append(dict(base,id='pilot-tabelle',kind='table',x=760,y=500,w=450,h=160,size=23,weight=400,font='DM Sans',align='left',stroke='#68816e',strokeWidth=2,table=dict(rows=[1,1],cols=[1,1],cells=[[{'text':'Beobachtung'},{'text':'Erklärung'}],[{'text':''},{'text':''}]])))
lesson['items'].append(dict(base,id='pilot-aufdecken',kind='shape',shape='round',cover=True,html='Tipp',size=24,x=42,y=326,w=186,h=78))
lesson['items'].append(dict(base,id='pilot-pfeil',kind='shape',shape='arrow',html='<b>Messreihe</b>',font='DM Sans',size=15,x=700,y=480,w=60,h=45,stroke='#426a50',strokeWidth=3,connection=dict(route='elbow',head='end',ends=[dict(x=0.1,y=0.2),dict(x=1,y=1,target='pilot-tabelle',anchor=dict(x=0,y=0.15625))])))
lesson['items'].append(dict(base,id='pilot-diagramm',kind='chart',x=860,y=138,w=385,h=235,font='DM Sans',chart=dict(type='scatter',numeric=True,title='Zeit und Weg',data=[['Zeit (s)','Weg (m)'],['0','0'],['1,5','3'],['6','12']])))
payload['pilot.json']=json.dumps({'doc':doc,'applications':{rev:html},'media':media},ensure_ascii=False,separators=(',',':')).encode()
# Separate editor experiment. Never ship the old lesson, executable HTML
# examples or sample AV with the editor. Share the manifest builder below.
editor = sys.argv[2:] == ['--web-test']
if editor:
    out=Path(sys.argv[1]) / ('Folio_Web_SCORM12_'+sha[:8]+'.zip')
    doc={'name':'Folio · Dateiaustausch testen'}
    launch=(dist/'index.html').read_text().replace('<head>','<head><meta name="folio-web-test" content="1.2">')
    payload={'index.html':launch.encode(),'COMMIT.txt':(sha+'\n').encode()}
paths=[p for p in sorted(dist.rglob('*')) if p.is_file() and p.relative_to(dist).as_posix() not in payload and not p.is_relative_to(dist/'examples') and not (editor and p.is_relative_to(dist/'unterricht'))]
ns='http://www.imsproject.org/xsd/imscp_rootv1p1p2'
adl='http://www.adlnet.org/xsd/adlcp_rootv1p2'
ET.register_namespace('',ns);ET.register_namespace('adlcp',adl)
def child(parent,tag,**attrs):return ET.SubElement(parent,'{'+ns+'}'+tag,attrs)
man=ET.Element('{'+ns+'}manifest',identifier='Folio-'+sha[:12],version='1.0')
meta=child(man,'metadata');child(meta,'schema').text='ADL SCORM';child(meta,'schemaversion').text='1.2'
org=child(child(man,'organizations',default='unterricht'),'organization',identifier='unterricht');child(org,'title').text=doc['name']
item=child(org,'item',identifier='praesentation',identifierref='folio-sco');child(item,'title').text=doc['name']
res=child(child(man,'resources'),'resource',identifier='folio-sco',type='webcontent',href='index.html');res.set('{'+adl+'}scormtype','sco')
for n in list(payload)+[p.relative_to(dist).as_posix() for p in paths]:child(res,'file',href=n)
payload['imsmanifest.xml']=ET.tostring(man,encoding='utf-8',xml_declaration=True)
out.parent.mkdir(parents=True,exist_ok=True)
temporary=out.with_suffix('.partial')
with zipfile.ZipFile(temporary,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for k,v in payload.items():z.writestr(k,v)
    for p in paths:z.write(p,p.relative_to(dist).as_posix())
with zipfile.ZipFile(temporary) as z:
    assert z.testzip() is None and z.read('COMMIT.txt').decode().strip()==sha
temporary.replace(out)
print(out)
