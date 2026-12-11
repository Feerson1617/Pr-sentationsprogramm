import test from "node:test";
import assert from "node:assert/strict";
import {blank,item,copyItems,clockAction,remaining} from "../src/model";
import {normalizeTimerName,validTimerName,timerCaption,timerNameLimit} from "../src/timer-caption";
test("Optional names are plain bounded text; old timers stay unnamed",()=>{
  assert.equal(timerCaption(undefined,240,250),null);
  assert.equal(normalizeTimerName("  Gruppe  1\n – Experiment  "),"Gruppe 1 – Experiment");
  assert.equal(validTimerName("Gruppe 1"),true);
  assert.equal(validTimerName("A\nB"),false);
  assert.equal(validTimerName({text:"A"}),false);
  assert.equal(validTimerName("x".repeat(timerNameLimit+1)),false);
  assert.equal(normalizeTimerName("x".repeat(59)+"😀").length,59);
});
test("Timer names remain within their frame and follow a timer when copied",()=>{
  const short=timerCaption("Gruppe 1",240,250)!;
  assert.deepEqual(short.lines,["Gruppe 1"]);
  assert.ok(short.font>=24&&short.height<250*.25);
  const title="Gruppe 2 – Temperatur nach 5 Minuten messen";
  for(const [w,h] of [[104,104],[240,250],[480,200],[600,100]]){
    const c=timerCaption(title,w,h)!;
    assert.equal(c.lines.length,2);
    assert.equal(c.lines.join(" "),title);
    assert.ok(c.height<.3*h&&c.font>0&&c.font*1.45*c.lines.length<=c.height+.001);
  }
  const d=blank(),t=item("timer",{timerName:"Gruppe 1",color:"#245bb0"});
  d.slides[0].items.push(t);
  const copy=copyItems([t])[0];
  assert.equal(copy.timerName,t.timerName);assert.equal(copy.color,t.color);assert.notEqual(copy.id,t.id);
  const clock=clockAction(undefined,300,1000,"toggle");
  assert.equal(remaining(clock,t.seconds!,2000),299000);
});
