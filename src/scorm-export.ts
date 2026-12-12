import type {Doc} from "./model";
import {studentPDF} from "./pdf-editions";

/** Export a single lesson, not its library, teacher notes or original PDF files. */
export function scormSnapshot(doc:Doc,includeCovered:boolean):Doc{
  const covers=new Set(doc.slides.flatMap(s=>s.items.filter(it=>it.cover).map(it=>it.id)));
  const input={...doc,slides:doc.slides.map(s=>({...s,items:s.items.map(it=>({...it,
    ...(it.temporary?{hidden:true}:{}),
    ...(includeCovered?{cover:false}:{}),
  }))}))};
  const out=studentPDF(input);
  return {...out,name:doc.name,slides:out.slides.map(s=>({...s,items:s.items.map(it=>({
    ...it,cover:includeCovered&&covers.has(it.id),temporary:undefined,
  }))}))};
}
