const {edge}=require("./revisions.cjs");
// The placeholder is read-only. Only the complete verified bytes may be edited.
function summary(f,preview) {
  const {doc,...metadata}=f.value;
  return {...edge(f),container:f.container,legacy:f.legacy,stamp:f.stamp,path:f.path,
    value:{...metadata,deferred:{key:f.key,count:doc.slides.length,preview},
    doc:{id:doc.id,version:2,name:doc.name,width:doc.width,height:doc.height,media:{},
      slides:[{id:doc.slides[0].id,name:"",notes:"",bg:doc.slides[0].bg,items:[]}]}}};
}
module.exports={summary};
