import test from "node:test";
import assert from "node:assert/strict";
import {widgetScope,widgetScopes} from "../src/widget-scope";
test("Visibility and lifetime have all four combinations",()=>{
  assert.equal(widgetScopes.length,4);
  assert.deepEqual(widgetScopes.map(s=>widgetScope(s.value)),[
    {global:false,temporary:false},{global:true,temporary:false},
    {global:false,temporary:true},{global:true,temporary:true}
  ]);
});
