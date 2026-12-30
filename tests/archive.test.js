import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {AX,descent,ascent,portcullis,shrines,lanterns,emberFont,below,height,blocks,block,blocked,moveActor} from '../src/land.js';
import {defaultSave,normalizeSave} from '../src/rules.js';

const advance=(g,s,input={})=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,input);};
function at(p,{x,z},dx=0,dz=1){Object.assign(p,{x:x+dx,z:z+dz,y:height(x+dx,z+dz),action:null,speed:0});}
test('the Archive portal works from both sides, including with a pursuer',()=>{
  const g=new Game();
  at(g.p,descent,2,0);
  const a=g.foes[2];a.alert=true;at(a,g.p,0,2);
  assert(g.combat);g.p.hp=53;g.p.flasks=3;
  g.press('use');assert(g.underground);assert.equal(g.p.hp,53);assert.equal(g.p.flasks,3);
  assert(g.save.visited);assert(!a.alert);assert.equal(g.area,'The Drowned Archive');
  at(g.p,ascent,0,-1.7);g.press('use');assert(!g.underground);
  assert.equal(g.save.checkpoint,'ridge');
});
test('both lamps require their own warden and the lattice persists across reload',()=>{
  const g=new Game();
  at(g.p,portcullis);advance(g,.42,{z:-1,yaw:0});
  assert(g.p.z>=-33.93);
  for(const l of lanterns){
    at(g.p,l,1.3,0);
    g.press('use');assert(!g.save.lamps.includes(l.id));
    g.kill(g.foes.find(a=>a.id===l.warden));
    for(let a of g.foes)a.alert=false;
    g.press('use');assert(g.save.lamps.includes(l.id));
  }
  const reloaded=new Game(JSON.parse(JSON.stringify(g.save)));
  assert(reloaded.deepOpen);assert(!reloaded.open);
  at(reloaded.p,portcullis);advance(reloaded,.81,{z:-1,yaw:0});
  assert(reloaded.p.z<-35.15);
  assert.equal(reloaded.foes.filter(a=>a.dead).length,2);
});
test('dying in the sanctuary leaves amber on the safe side and resets the boss',()=>{
  const s=defaultSave();
  Object.assign(s,{visited:true,lamps:['tide','glass'],amber:461,checkpoint:'deep',shrines:['deep','ridge']});
  const g=new Game(s);at(g.p,{x:AX,z:-50});advance(g,.12);assert(g.battle);
  assert.equal(g.boss.id,'hart');assert.equal(g.lock,'hart');
  assert(!g.travel('ridge'));
  g.boss.hp=101;g.die();
  assert(g.save.drop.z>-43);
  advance(g,3.8);assert(!g.p.dead);assert(g.underground);assert(!g.battle);
  assert.equal(g.boss.hp,g.boss.maxHp);
  at(g.p,g.save.drop);g.press('use');assert.equal(g.save.amber,461);
  assert.equal(g.save.drop,null);
});
test('Cinder star unlocks at the font, damages a group once and follows into the next cycle',()=>{
  const s=defaultSave();s.lamps=['tide','glass'];s.slain=['hart'];s.visited=true;
  const g=new Game(s);at(g.p,emberFont);
  g.press('use');assert.equal(g.save.spell,'ember');assert.equal(g.availableSpells.length,2);
  g.travel('ridge');
  const [a,b]=g.foes;g.foes=[a,b];at(a,{x:0,z:-8},0,0);at(b,{x:2,z:-8},0,0);
  a.delay=b.delay=9;g.toggleLock(0);g.press('cast');advance(g,1.31);
  assert.equal(g.p.fp,41);
  assert.equal(a.hp,12);assert.equal(b.hp,12);
  assert.equal(g.drain().filter(o=>o.type==='nova').length,1);
  g.reset(true);assert.deepEqual(g.availableSpells,['bolt','ember']);assert(!g.deepOpen);
  g.press('incantation');assert.equal(g.save.spell,'bolt');
});
test('stationary point contacts and cliff boundaries are stable',()=>{
  blocks.length=0;block(2,2,.61);
  assert(blocked({x:2,z:2},{x:2,z:2},.01));
  assert(!blocked({x:3,z:2},{x:3,z:2},.01));
  const p={x:AX,y:0,z:-2,radius:.372};
  for(let n=0;n<500;n++)moveActor(p,.051,0);
  assert(below(p.x));assert(p.x-AX<8.5);
  blocks.length=0;
});
