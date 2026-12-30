import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {AX,block,blocks} from '../src/land.js';
import {dist} from '../src/math.js';
import {iceMagic} from '../src/guardians.js';

// An empty stretch of flat floor makes the attack shapes measurable without
// a particular arena's scenery. Use real enemy actions and hit detection.
const frame=1/120;
function prepare(id,d=5,difficulty='standard'){
  const g=new Game(undefined,{difficulty}),a=g.foes.find(v=>v.id===id);
  Object.assign(a,{dir:0,x:AX,z:-8,y:0,alert:true});
  Object.assign(g.p,{dir:Math.PI,x:AX,z:a.z-d,y:0});
  g.enemyAttack(a,d);
  return {a,g,p:g.p};
}
function release({g,a}){
  const ac=a.action;
  while(ac.t<ac.wind&&a.action===ac)g.actionStep(a,frame);
  assert(ac.triggered);
}
function advance({g},seconds){
  for(let i=0;i<Math.round(seconds/frame);i++){
    g.time+=frame;
    g.p.immune=Math.max(0,g.p.immune-frame);
    g.updateHazards(frame);
  }
}
test('Olm drives a delayed line of four eruptions away from the hammer',()=>{
  const setup=prepare('olm'),{g,a,p}=setup;
  assert.equal(a.action.kind,'furrow');assert(a.action.unparryable);assert(!iceMagic(a));
  release(setup);assert.equal(g.hazards.length,4);
  for(const [i,h] of g.hazards.entries()){
    assert.equal(h.x,a.x);assert.equal(h.kind,'pool');
    assert(Math.abs(dist(h,a)-(2.77+2.18*i))<.003);
    if(i)assert(h.delay>g.hazards[i-1].delay);
  }
  g.actionStep(a,frame);assert.equal(g.hazards.length,4);
  advance(setup,.54);assert.equal(p.hp,p.maxHp);
  advance(setup,.31);assert(p.hp<p.maxHp);
  const remaining=p.hp;advance(setup,1.22);
  assert.equal(p.hp,remaining);assert.equal(g.hazards.length,0);
});
test('a stone column breaks the fissure and stepping sideways evades it',()=>{
  const setup=prepare('olm'),{g,a,p}=setup;
  block(a.x,a.z-6.79,.535,3);
  try{
    release(setup);assert.equal(g.hazards.length,2);
    p.x+=1.75;advance(setup,1.7);
    assert.equal(p.hp,p.maxHp);
  }finally{blocks.pop();}
});
test('the Custodian sweeps at close range and splits four ice shards around a safe center',()=>{
  const setup=prepare('knell'),{g,a,p}=setup;
  assert.equal(a.action.kind,'refraction');assert(iceMagic(a));
  release(setup);assert.equal(g.projectiles.length,4);
  const [l,x,y,r]=g.projectiles;
  assert(l.angle<x.angle&&x.angle<0);
  assert.equal(x.angle,-y.angle);assert.equal(l.angle,-r.angle);
  assert(g.projectiles.every(v=>v.color===0x63dfff&&!v.hero&&!v.target));
  advance(setup,2.1);assert.equal(p.hp,p.maxHp);
  const melee=prepare('knell',2.52);release(melee);
  assert(melee.p.hp<melee.p.maxHp);
});
test('the Tide Reader sends two distinct waves, with enough time to land between them',()=>{
  const setup=prepare('tutor',6.5),{g,a,p}=setup;
  assert.equal(a.action.kind,'undertow');release(setup);
  assert.equal(g.hazards.length,2);assert(g.hazards[1].t<-1);
  advance(setup,.84);const first=p.hp;
  assert(first<p.maxHp);assert(g.hazards[1].t<0);
  advance(setup,.53);assert.equal(p.hp,first);
  advance(setup,.84);assert(p.hp<first);
  advance(setup,1.8);assert.equal(g.hazards.length,0);
});
test('leaping over the first wave and defeating the reader prevents the second',()=>{
  const setup=prepare('tutor',6),{g,a,p}=setup;
  release(setup);
  p.air=true;p.y=.72;advance(setup,.78);
  p.air=false;p.y=0;g.kill(a);
  advance(setup,.07);assert.equal(g.hazards.length,1);
  advance(setup,3.8);assert.equal(p.hp,p.maxHp);
});
test('the Moon Scribe freezes a line across the targeted position, not the player’s later position',()=>{
  const setup=prepare('scribe',8),{g,a,p}=setup;
  assert.equal(a.action.kind,'moonrise');release(setup);
  assert.equal(g.hazards.length,5);
  assert(g.hazards.every(h=>Math.abs(h.z-p.z)<.001));
  assert(Math.abs(g.hazards[2].x-p.x)<.001);
  p.z+=2;advance(setup,1.6);assert.equal(p.hp,p.maxHp);
  const still=prepare('scribe',8);release(still);advance(still,1.6);
  assert(still.p.hp<still.p.maxHp);
  assert.notEqual(prepare('scribe',2).a.action.kind,'moonrise');
});
test('breaking a guardian’s poise cancels the telegraph before release',()=>{
  for(const id of ['olm','knell','tutor','scribe']){
    const {g,a,p}=prepare(id);
    const ac=a.action;
    g.actionStep(a,ac.wind-.023);
    g.hitFoe(a,1,a.maxPoise,true,'spell');
    assert.equal(a.action.kind,'broken');
    for(let i=0;i<260;i++)g.actionStep(a,frame);
    assert(!ac.triggered);
    assert.equal(g.hazards.length+g.projectiles.length,0);assert.equal(p.hp,p.maxHp);
    const story=prepare(id,5,'story');
    assert(story.a.action.wind>ac.wind&&story.a.action.duration>ac.duration);
  }
});
