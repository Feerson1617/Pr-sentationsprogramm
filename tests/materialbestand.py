"""Erzeugt einen reproduzierbaren Lastbestand aus zwei lokal angegebenen Lehr-PDFs."""
import base64
import hashlib
import json
from pathlib import Path
import sys
import fitz

root, photo_pdf, text_pdf = map(Path, sys.argv[1:])
root.mkdir(parents=True)
summary = []
for number, (path, parity) in enumerate([(photo_pdf, 0), (photo_pdf, 1), (text_pdf, 0), (text_pdf, 1)]):
    pdf = fitz.open(path)
    media, slides = {}, []
    def add(data, mime):
        key = hashlib.sha256(data).hexdigest()
        media[key] = "data:" + mime + ";base64," + base64.b64encode(data).decode()
        return key
    original = add(path.read_bytes(), "application/pdf")
    def picture(asset, page=None):
        obj = dict(id=f"item-{len(slides)}-{asset}", kind="image", asset=asset, x=0, y=0,
                   w=1280,h=720, rotation=0,opacity=1,locked=False,hidden=False,color="#000000",fill="transparent")
        if page: obj.update(pdfAsset=original,pdfPage=page)
        return obj
    for p in list(pdf)[parity::2]:
        preview = add(p.get_pixmap(matrix=fitz.Matrix(1,1), alpha=False).tobytes("png"), "image/png")
        items = [picture(preview,p.number+1)]
        slides.append(dict(id=f"slide-{p.number}",name="",notes="",bg="#ffffff",items=items))
        for ref in dict.fromkeys(i[0] for i in p.get_images()):
            image = pdf.extract_image(ref)
            if image["ext"] in ("jpeg", "png"):
                asset = add(image["image"], "image/" + image["ext"])
                slides.append(dict(id=f"detail-{len(slides)}",name="",notes="",bg="#ffffff",items=[picture(asset)]))
    doc = dict(id=f"material-{number}",name=f"{path.stem} · Teil {parity+1}",version=2,
               width=1280,height=720,media=media,slides=slides)
    output=root/(doc["id"]+".folio")
    output.write_text(json.dumps(doc,separators=(",",":")),encoding="utf-8")
    summary.append(dict(file=output.name,bytes=output.stat().st_size,slides=len(slides),resources=len(media),sourceSHA256=hashlib.sha256(path.read_bytes()).hexdigest()))
print(json.dumps(summary,indent=2))
