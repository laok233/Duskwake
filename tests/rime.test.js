import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {PX,peakHeight,peakEdge,starwell,homeward,shrines,drops,height,moveActor} from '../src/land.js';
import {exportSave,importSave} from '../src/backup.js';
import {defaultSave} from '../src/rules.js';

const advance=(g,s,input={})=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,input);};
const at=(p,{x,z},offset=0)=>Object.assign(p,{x,z:z+offset,y:height(x,z+offset),action:null,speed:0});
function summit(){
  const s=defaultSave();
  Object.assign(s,{bells:['east'],slain:['salt'],checkpoint:'spire',shrines:['ridge','snow','spire'],amber:137});
  const g=new Game(s);at(g.p,{x:PX,z:-70});advance(g,.1);assert.equal(g.lock,'astral');
  return g;
}
test('the eastern bell alone opens Rimewatch and the southern astrolabe returns to the valley',()=>{
  const g=new Game();at(g.p,starwell,1.5);
  g.press('use');assert(!g.alpine);assert.equal(g.prompt.kind,'dormant');
  g.save.slain.push('salt');g.save.bells.push('east');g.p.hp=67;g.p.flasks=2;
  g.press('use');assert(g.alpine&&!g.underground&&!g.open);assert.equal(g.area,'Rimewatch Pass');
  assert.equal(g.p.hp,67);assert.equal(g.p.flasks,2);
  at(g.p,shrines[4],1.6);g.press('use');assert.equal(g.screen,'rest');assert.equal(g.save.checkpoint,'snow');
  g.setScreen('play');at(g.p,homeward,-2);g.press('use');assert(!g.alpine);assert.equal(g.area,'The Salt Cloister');
  assert(g.travel('snow'));assert(g.alpine);assert.equal(g.p.x,PX);
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
  const illegal=structuredClone(g.save);illegal.bells=[];
  assert.throws(()=>importSave(exportSave(illegal)),/Missing quest/);
});
test('both ascents retain the character at their edge and the center is a chasm',()=>{
  assert(peakEdge(PX,-23)<-4);
  for(const s of [-1,1]){
    const p={x:PX+s*14,y:4.61,z:-22,radius:.372};
    for(let i=0;i<750;i++)moveActor(p,s*.069,0);
    assert(peakEdge(p.x,p.z)>.41);
    assert.equal(p.y,peakHeight(p.x,p.z));
    assert(Math.abs(p.x-PX)<23);
  }
  assert.equal(peakHeight(PX,0),1);
  assert.equal(peakHeight(PX,-72),8.73);
});
test('Vael closes the arena, leaves amber outside and revives on defeat',()=>{
  const g=summit();assert(g.alpine&&g.battle);assert(!g.travel('ridge'));
  g.boss.hp=85;g.die();assert.equal(g.save.drop.amount,137);
  assert(g.save.drop.z>-57&&g.save.drop.x===PX);
  advance(g,3.8);assert(g.alpine&&!g.battle);assert.equal(g.p.z,-42);
  assert.equal(g.boss.hp,g.boss.maxHp);
  at(g.p,g.save.drop);g.press('use');
  assert.equal(g.save.amber,137);assert.equal(g.save.drop,null);
});
function meridian(phase=1){
  const g=summit(),a=g.boss;
  a.phase=phase;a.series=phase===2?0:1;
  g.enemyAttack(a,7);assert.equal(a.action.kind,'meridian');
  return g;
}
test('the meridian signals its initial bearing, rotates in opposite directions, and applies one hit per crossing',()=>{
  for(const phase of [1,2]){
    const g=meridian(phase),h=g.hazards[0],start=h.angle,hp=g.p.hp;
    advance(g,1.08);assert.equal(h.angle,start);assert.equal(g.p.hp,hp);
    advance(g,.24);assert.equal(Math.sign(h.angle-start),phase===1?-1:1);
    advance(g,.7);assert(g.p.hp<hp);const taken=g.p.hp;
    advance(g,.52);assert.equal(g.p.hp,taken);
    advance(g,1.44);assert.equal(g.hazards.length,0);
  }
});
test('the meridian can be jumped, rolled, or cut short by breaking Vael’s poise',()=>{
  for(const key of ['jump','roll']){
    const g=meridian();
    advance(g,1.437);g.press(key);advance(g,.879);
    assert.equal(g.p.hp,g.p.maxHp,key+' clears one crossing');
  }
  const g=meridian();advance(g,.186);g.hitFoe(g.boss,12,1000,false,'heavy');
  assert.equal(g.boss.action.kind,'broken');advance(g,.1);assert.equal(g.hazards.length,0);
});
test('Moonfeather pays once per successful dodge, even against multiple contacts',()=>{
  const g=new Game(),pin=drops.find(o=>o.id==='moon');
  at(g.p,pin);g.press('use');assert.equal(g.save.charm,'moon');
  g.press('roll');advance(g,.18);assert.equal(g.p.st,76);
  for(let i=0;i<4;i++)g.hitHero(g.foes[0],50,'wave');
  assert.equal(g.p.st,90);assert.equal(g.p.hp,g.p.maxHp);
  advance(g,.66);g.equip('moon');assert.equal(g.save.charm,null);
});
test('the Astral Pike persists, its thrust combo sweeps on the third light strike, and rematches preserve loot',()=>{
  const g=summit();g.kill(g.boss);
  assert(g.availableWeapons.includes('pike'));assert(!g.battle);
  g.equip('pike');assert.equal(g.p.weapon,'pike');assert.deepEqual(importSave(exportSave(g.save)),g.save);
  const initial=g.save.amber;
  g.setScreen('rest');assert(g.beginDuel('astral'));advance(g,1.33);g.kill(g.boss);advance(g,1.5);
  assert.equal(g.screen,'result');assert(g.meta.won&&g.save.records['astral-standard'].flawless);
  assert.equal(g.save.amber,initial);assert.equal(g.save.loot.filter(k=>k==='pike').length,1);
  g.reset(true);assert.equal(g.save.gear,'pike');assert(!g.save.bells.length);
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
  for(const motion of ['thrust','thrust','sweep']){
    g.press('light');advance(g,.042);assert.equal(g.p.action.motion,motion);advance(g,.825);
  }
  g.press('heavy');advance(g,.04);assert.equal(g.p.action.motion,'thrust');
});
