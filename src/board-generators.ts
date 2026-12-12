import {item,uid,type Doc,type Item} from "./model";
import {formatNumber} from "./chart";
import {escapeMaterialText} from "./mystery-import";
type Range={xmin:number;xmax:number;ymin:number;ymax:number;ticks:number;xLabel:string;yLabel:string};
type Pt={x:number;y:number};
function validRange(a:number,b:number,ticks:number,reverse=false){
  if(![a,b].every(Number.isFinite)||Math.max(Math.abs(a),Math.abs(b))>1e12||
    (reverse?a===b:a>=b)||Math.abs(b-a)<1e-8||!Number.isInteger(ticks)||ticks<2||ticks>12)
    throw Error("Bitte gültige Achsengrenzen und 2–12 gleich große Abschnitte angeben.");
}
function size(doc:Doc){
  if(doc.width<320||doc.height<240)throw Error("Arbeitsfläche für diesen Baustein zu klein.");
  return Math.min(doc.width/1280,doc.height/720);
}
function line(a:Pt,b:Pt,color:string,width:number,group?:string,head:"none"|"end"="none"){
  const pad=8,x=Math.min(a.x,b.x)-pad,y=Math.min(a.y,b.y)-pad,w=Math.abs(a.x-b.x)+2*pad,h=Math.abs(a.y-b.y)+2*pad;
  return item("shape",{shape:head==="end"?"arrow":"line",x,y,w,h,group,stroke:color,strokeWidth:width,connection:{
    route:"straight",head,ends:[{x:(a.x-x)/w,y:(a.y-y)/h},{x:(b.x-x)/w,y:(b.y-y)/h}],
  }});
}
function label(text:string,x:number,y:number,w:number,h:number,font:number,group?:string,align:"left"|"center"|"right"="center"){
  return item("text",{html:escapeMaterialText(text),x,y,w,h,size:font,font:"DM Sans",weight:400,align,leading:1.05,group});
}
export function coordinateBoard(doc:Doc,r:Range):Item[]{
  validRange(r.xmin,r.xmax,r.ticks);validRange(r.ymin,r.ymax,r.ticks);
  const k=size(doc),group=uid(),left=doc.width*.15,right=doc.width*.89,top=doc.height*.10,bottom=doc.height*.80;
  const x=(v:number)=>left+(v-r.xmin)/(r.xmax-r.xmin)*(right-left);
  const y=(v:number)=>bottom-(v-r.ymin)/(r.ymax-r.ymin)*(bottom-top);
  const objects:Item[]=[];
  for(let i=0;i<=r.ticks;i++){
    const vx=r.xmin+(r.xmax-r.xmin)*i/r.ticks,vy=r.ymin+(r.ymax-r.ymin)*i/r.ticks;
    objects.push(line({x:x(vx),y:top},{x:x(vx),y:bottom},"#b9c9bf",1.3*k,group));
    objects.push(line({x:left,y:y(vy)},{x:right,y:y(vy)},"#b9c9bf",1.3*k,group));
    objects.push(label(formatNumber(vx),x(vx)-42*k,bottom+9*k,84*k,28*k,17*k,group));
    objects.push(label(formatNumber(vy),left-115*k,y(vy)-12*k,105*k,28*k,17*k,group,"right"));
  }
  const axisY=x(Math.max(r.xmin,Math.min(r.xmax,0))),axisX=y(Math.max(r.ymin,Math.min(r.ymax,0)));
  objects.push(line({x:left,y:axisX},{x:right+12*k,y:axisX},"#365542",2.5*k,group,"end"));
  objects.push(line({x:axisY,y:bottom},{x:axisY,y:top-12*k},"#365542",2.5*k,group,"end"));
  if(r.xLabel)objects.push(label(r.xLabel.slice(0,120),left,bottom+50*k,right-left,35*k,21*k,group));
  if(r.yLabel)objects.push(label(r.yLabel.slice(0,120),left,top-55*k,right-left,40*k,21*k,group));
  return objects;
}
export function timeBoard(doc:Doc,start:number,end:number,ticks:number,axisLabel:string):Item[]{
  validRange(start,end,ticks,true);
  const k=size(doc),g=uid(),left=doc.width*.10,right=doc.width*.90,y=doc.height*.50;
  const objects=[line({x:left-10*k,y},{x:right+10*k,y},"#365542",3*k,g,"end")];
  for(let i=0;i<=ticks;i++){
    const x=left+(right-left)*i/ticks,value=start+(end-start)*i/ticks;
    objects.push(line({x,y:y-14*k},{x,y:y+14*k},"#365542",2*k,g));
    objects.push(label(formatNumber(value),x-52*k,y+25*k,104*k,35*k,18*k,g));
  }
  if(axisLabel)objects.push(label(axisLabel.slice(0,120),left,y+90*k,right-left,40*k,24*k,g));
  return objects;
}
export function relationBoard(doc:Doc):Item[]{
  const k=size(doc),w=doc.width*.23,h=doc.height*.20,y=doc.height*.37;
  const cards=["Ursache","Wirkung","Weitere Folge"].map((name,i)=>item("shape",{
    shape:"round",x:doc.width*(.08+i*.305),y,w,h,html:name,align:"center",
    color:"#25372b",fill:"#e5ede6",stroke:"#527862",strokeWidth:2*k,size:28*k,
  }));
  const edges=cards.slice(0,-1).map((a,i)=>{
    const b=cards[i+1],arrow=line({x:a.x+a.w,y:a.y+a.h/2},{x:b.x,y:b.y+b.h/2},"#527862",2.8*k,undefined,"end");
    arrow.connection!.ends[0].target=a.id;arrow.connection!.ends[0].anchor={x:1,y:.5};
    arrow.connection!.ends[1].target=b.id;arrow.connection!.ends[1].anchor={x:0,y:.5};
    return arrow;
  });
  return [...edges,...cards];
}
