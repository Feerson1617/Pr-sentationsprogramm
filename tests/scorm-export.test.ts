import test from "node:test";
import assert from "node:assert/strict";
import {blank,item} from "../src/model";
import {scormSnapshot} from "../src/scorm-export";
test("SCORM snapshot leaves source unchanged, never includes original PDFs or teacher notes",()=>{
 const d=blank();d.media={img:"data:image/png;base64,abc",source:"data:application/pdf;base64,private",unused:"secret"};
 d.slides[0].notes="private notes";
 d.slides[0].items=[item("image",{asset:"img",pdfAsset:"source",pdfPage:2}),item("text",{html:"SECRET",cover:true}),item("text",{html:"HIDDEN",hidden:true})];
 const before=JSON.stringify(d),student=scormSnapshot(d,false),full=scormSnapshot(d,true);
 assert.equal(student.slides[0].items.length,1);assert.equal(full.slides[0].items.length,2);
 assert.equal(full.slides[0].items[1].cover,true);assert.equal(full.slides[0].notes,"");
 assert.deepEqual(full.media,{img:d.media.img});assert.equal(full.slides[0].items[0].pdfAsset,undefined);
 assert.equal(JSON.stringify(d),before);
});
