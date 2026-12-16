import {lifeCount,lifePrint} from "./life-lines";
import {stackItems} from "./layers";
import {slide,type Doc} from "./model";
import {batches,workshopLayout,workshopSize,type Workshop} from "./workshop";

// Only print copies have a view number. Never serialize it into the lesson.
export const printViews=new WeakMap<Workshop,{page:number;batch:number}>();
export function methodPages(source:Doc,requested:number[]){
 const doc={...source,slides:[...source.slides]},pages:number[]=[];
 for(const i of requested){
  pages.push(i);
  for(const it of stackItems(source,source.slides[i])){
    if(it.chart?.life&&!it.hidden)for(let page=1;page<lifeCount(it.chart);page++){
      const extra=slide("Lebenslinien"),chart={...it.chart};lifePrint.set(chart,page);
      extra.items=[{...it,global:false,chart}];pages.push(doc.slides.push(extra)-1);
    }
    const b=it.workshop;
    if(!b||it.hidden)continue;
    const {w,h,big}=workshopSize(it.w,it.h,b);if(!big)continue;
    for(let batch=0;batch<batches(b).count;batch++){
    const n=Math.max(...workshopLayout(b,w,h,batch).pageCount.values());
    for(let j=batch?0:1;j<n;j++){
      const workshop={...b};
      printViews.set(workshop,{page:j,batch});
      const extra=slide(b.title);
      extra.items=[{...it,global:false,workshop}];
      pages.push(doc.slides.push(extra)-1);
    }
    }
  }
 }
 return {doc,pages};
}
