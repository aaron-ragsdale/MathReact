import test from 'node:test';
import assert from 'node:assert/strict';
import {pointers,spread,createRound,problem,targets} from './core.mjs';
const wrist=(x,y=263)=>({x,y,side:'left'});
test('mirrored wrist does not move with fingers',()=>{
  const pose=[];
  pose[15]={x:.25,y:.5,visibility:1};
  pose[17]={x:.5,y:.5,visibility:1};
  assert.equal(pointers(pose)[0].x,720);
  assert.equal(pointers(pose,'fingers')[0].x,480);
  pose[17].visibility=.1;
  assert.equal(pointers(pose,'fingers')[0].source,'wrist');
  pose[15].visibility=0;
  assert.deepEqual(pointers(pose),[]);
});
test('spread separates gaps and movement',()=>{
  assert.deepEqual(spread([[wrist(1)],[],[wrist(3)],[wrist(1)],[wrist(3)]],'left'),{rms:1,missing:1});
});
test('every operation has one correct answer and three unique choices',()=>{
  for(const op of ['+','−','×','÷','mixed'])for(let i=0;i<100;i++){
    const q=problem(op);
    assert.equal(new Set(q.answers).size,3);
    assert.ok(q.answers.includes(q.value));
  }
});
test('new observation inside a bubble cannot score until reentry',()=>{
  const r=createRound('stationary','+',0);
  r.sample(200,[wrist(50)]);r.sample(250,[]);r.sample(300,[wrist(180)]);
  r.sample(360,[wrist(180)]);assert.equal(r.events.length,0);
  r.sample(420,[wrist(50)]);r.sample(480,[wrist(160)]);
  r.sample(510,[wrist(190)]);assert.equal(r.events.length,1);
});
test('swept contacts score once, long gaps do not',()=>{
  const r=createRound('stationary','+',0);
  r.sample(200,[wrist(80)]);r.sample(500,[wrist(280)]);
  assert.equal(r.events.length,0);
  r.sample(580,[wrist(80)]);assert.equal(r.events.length,1);
});
test('moving targets freeze through pause and expire on their own timeline',()=>{
  const r=createRound('falling','+',100);
  const before=targets(r.q,500,'falling');
  r.pause(500);r.sample(9000,[wrist(180)]);r.resume(9500);
  assert.deepEqual(targets(r.q,9500,'falling'),before);
  assert.equal(r.left(9500),59600);
  r.sample(16000,[]);assert.equal(r.events[0].result,'miss');
});
