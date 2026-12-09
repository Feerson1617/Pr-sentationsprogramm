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
launch=(dist/'index.html').read_text().replace('<head>','<head><meta name="folio-sco" content="1.2">').replace("script-src ", "script-src "+csp_hash+" ",1)
payload={'index.html':launch.encode(),'pilot.json':json.dumps({'doc':doc,'applications':{rev:html}},ensure_ascii=False,separators=(',',':')).encode(),'COMMIT.txt':(sha+'\n').encode()}
paths=[p for p in sorted(dist.rglob('*')) if p.is_file() and p.relative_to(dist).as_posix() not in payload and not p.is_relative_to(dist/'examples')]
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
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for k,v in payload.items():z.writestr(k,v)
    for p in paths:z.write(p,p.relative_to(dist).as_posix())
print(out)
