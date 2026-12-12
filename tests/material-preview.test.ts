import test from "node:test";
import assert from "node:assert/strict";
import {materialPreviewNotice} from "../src/material-preview";
test("Office previews show format limitations without leaking names",()=>{
  const ppt=materialPreviewNotice({name:"VERTRAULICH_NAME.pptx"});
  assert.match(ppt,/PowerPoint-Grundimport/);assert.match(ppt,/PDF/);assert.doesNotMatch(ppt,/VERTRAULICH/);
  assert.match(materialPreviewNotice({name:"TEST.DOCX"}),/Word-Grundimport/);
  assert.equal(materialPreviewNotice({name:"datei.pdf"}),"");
});
