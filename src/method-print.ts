import {stackItems} from "./layers";
import {slide,type Doc} from "./model";
import {workshopLayout,workshopSize,type Workshop} from "./workshop";

// Only print copies have a view number. Never serialize it into the lesson.
export const printViews=new WeakMap<Workshop,number>();
export function methodPages(source:Doc,requested:number[]){
 const doc={...source,slides:[...source.slides]},pages:number[]=[];
 for(const i of requested){
  pages.push(i);
  for(const it of stackItems(source,source.slides[i])){
    const b=it.workshop;
    if(!b||it.hidden)continue;
    const {w,h,big}=workshopSize(it.w,it.h,b);if(!big)continue;
    const n=Math.max(...workshopLayout(b,w,h).pageCount.values());
    for(let j=1;j<n;j++){
      const workshop={...b};
      printViews.set(workshop,j);
      const extra=slide(b.title);
      extra.items=[{...it,global:false,workshop}];
      pages.push(doc.slides.push(extra)-1);
    }
  }
 }
 return {doc,pages};
}
