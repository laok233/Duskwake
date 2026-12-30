import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultSave,elapsed} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';
import {Game} from '../src/game.js';
const advance=(g,s)=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,{});};
function endgame(){
  const s=defaultSave();
  Object.assign(s,{slain:['ash','salt','keeper','tutor','knell','hart'],lamps:['tide','glass'],
    amber:413,drop:{x:-2,z:-4.8,amount:321},won:true,visited:true,bells:['west','east'],checkpoint:'fork',shrines:['ridge','fork']});
  const g=new Game(s);g.setScreen('rest',g.checkpoint);return g;
}
test('only defeated bosses can be summoned from a brazier',()=>{
  const fresh=new Game();
  fresh.setScreen('rest');assert(!fresh.beginDuel('keeper'));
  const g=endgame();
  assert.equal(g.challengers.length,2);
  assert(!g.beginDuel('salt'));g.setScreen('play');assert(!g.beginDuel('hart'));
  g.setScreen('rest');assert(g.beginDuel('keeper'));
  assert(g.battle&&g.lock==='keeper'&&!g.boss.dead);
  assert(!g.travel('ridge'));assert(!g.use());
  advance(g,.75);g.setScreen('pause');const elapsed=g.duel.time;advance(g,3);
  assert.equal(g.duel.time,elapsed);
  g.leaveDuel();assert.equal(g.screen,'rest');assert(!g.duel&&!g.battle);
  assert.equal(g.p.z,-32);assert(g.boss.dead);
});
test('a rematch death, retry and victory preserve the campaign, amber and cache',()=>{
  const g=endgame(),original=structuredClone(g.save);
  assert(g.beginDuel('hart'));
  assert(g.underground&&g.lock==='hart');
  advance(g,39);
  assert.equal(g.screen,'result');assert(!g.meta.won);assert(g.meta.damage>=126);
  assert(!g.underground);assert.deepEqual(g.save,original);
  g.beginDuel('hart');advance(g,1.3);
  g.hitFoe(g.boss,999,44,false,'heavy');advance(g,1.35);
  assert.equal(g.screen,'result');assert(g.meta.won&&g.meta.record);assert.equal(g.meta.damage,0);
  assert.equal(g.p.z,-32);assert.equal(g.p.hp,g.p.maxHp);
  assert.deepEqual(g.save.records['hart-standard'],{ms:1300,flawless:true});
  assert.deepEqual({...g.save,records:{}},original);
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
  g.beginDuel('hart');advance(g,1.61);
  g.hitFoe(g.boss,999,44,false,'heavy');advance(g,1.43);
  assert(!g.meta.record);assert.equal(g.save.records['hart-standard'].ms,1300);
  g.options.difficulty='story';g.beginDuel('hart');advance(g,.92);
  g.hitHero(g.boss,26,'melee');g.hitFoe(g.boss,999,44,false,'heavy');advance(g,1.4);
  assert(!g.save.records['hart-story'].flawless);assert.equal(g.save.records['hart-standard'].ms,1300);
  assert.equal(elapsed(61999),'1∶01.999');
  g.reset(true);assert.deepEqual(g.save.records,{});
});
