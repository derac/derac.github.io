import test from 'node:test';
import assert from 'node:assert/strict';
import {Cadence} from '../cell/cadence.mjs';

for (const target of [15,20,30,60]) {
  test(target+' fps keeps chemistry near 60 steps per second', () => {
    const cadence = new Cadence(target);
    for(const hz of [60,90,120,144]) {
      cadence.reset();
      let steps = 0;
      for(let i=0;i<10*hz;i++) if(cadence.tick(i*1000/hz)) steps += cadence.steps;
      assert.ok(Math.abs(steps-600)<=4, hz+' Hz gave '+steps+' steps');
    }
  });
}
test('slow display and queued frames lower the budget, fast display raises it', () => {
  for (const [hz,busy] of [[20,false],[60,true],[60,false]]) {
    const cadence = new Cadence();
    const start = cadence.pixels;
    assert.equal(cadence.target,30);
    for(let i=0;i<6*hz;i++){
      const now = 1000*i/hz;
      if (cadence.tick(now)) cadence.sample(now,busy,1200000);
    }
    assert.ok(hz<30 || busy ? cadence.pixels<start : cadence.pixels>start);
    cadence.retune(15);
    assert.equal(cadence.limit,undefined);
  }
});
test('target changes trade pixels for frame rate', () => {
  const cadence = new Cadence();
  const start = cadence.pixels;
  cadence.retune(60);
  assert.ok(cadence.pixels<start);
  cadence.retune(15);
  assert.ok(cadence.pixels>start);
});
