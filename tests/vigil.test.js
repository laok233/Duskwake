import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,armorAvailable,normalizeSave} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';
import {VIGIL,hasGift} from '../src/vigil.js';

function setup(){
  const g=new Game({...defaultSave(),amber:680,drop:{x:-2,z:-4.8,amount:321},
    checkpoint:'fork',shrines:['ridge','fork'],bells:['west','east'],lamps:['tide','glass'],
    visited:true,sluice:true,loot:['pike','ember','bottle','mantle'],slain:['salt','ash','knell','tutor',...VIGIL]});
  g.setScreen('rest');return g;
}
function step(g,seconds){
  for(let i=0;i<Math.round(120*seconds);i++)g.step(1/120);
}
function win(g,time=.5){
  step(g,time);
  g.hitFoe(g.boss,9999,40,true,'spell');
  assert(g.duel.ending);
  step(g,1.3);
}
function finish(g,time=.5){
  assert(g.beginDuel('vigil'));
  for(const [i,id] of VIGIL.entries()){
    if(i)assert(g.acceptGift('gift'));
    assert.equal(g.duel.id,id);
    win(g,time);
  }
  assert.equal(g.screen,'result');
}
test('the Vigil needs four fallen guardians on this pilgrimage and a brazier',()=>{
  const g=setup();
  g.setScreen('play');assert(!g.beginDuel('vigil'));
  g.setScreen('rest');
  for(const id of VIGIL){
    g.save.slain=g.save.slain.filter(k=>k!==id);
    assert(!g.beginDuel('vigil'));g.save.slain.push(id);
  }
  assert(g.beginDuel('vigil'));assert(g.battle&&g.lock==='hart');
  assert.equal(g.duel.round,1);
  assert(!g.acceptGift('gift'));assert(!g.beginDuel('keeper'));
  g.leaveDuel();assert.equal(g.screen,'rest');
  g.reset(true);g.setScreen('rest');assert(!g.beginDuel('vigil'));
});
test('supplies and fight times carry over but the spring never overfills and the menu never advances time',()=>{
  const g=setup(),original=structuredClone(g.save);
  g.beginDuel('vigil');
  Object.assign(g.p,{hp:10,fp:14,flasks:3,st:12,ward:6});
  win(g);
  assert.equal(g.screen,'offering');assert.equal(g.duel.vigil.ms,500);
  assert(!g.acceptGift('unknown'));assert(!g.beginDuel('hart'));
  assert(!g.travel('ridge'));assert(!g.equipArmor('pyre'));
  g.setScreen('play');assert.equal(g.screen,'offering');
  const t=g.time;step(g,4);assert.equal(g.time,t);
  g.setScreen('retreat');assert(!g.acceptGift('spring'));
  g.setScreen('offering');
  assert(g.acceptGift('spring'));assert(!g.acceptGift('gift'));
  assert.equal(g.duel.round,2);assert.equal(g.duel.offset,500);
  assert.deepEqual([g.p.hp,g.p.fp,g.p.flasks,g.p.st,g.p.ward],[73,38,3,g.p.maxSt,0]);
  assert(!hasGift(g,'hart'));
  g.p.fp=g.p.maxFp-1;win(g,.75);
  assert(g.acceptGift('spring'));assert.equal(g.p.hp,g.p.maxHp);assert.equal(g.p.fp,g.p.maxFp);
  assert.equal(g.p.flasks,3);assert.equal(g.duel.offset,1250);
  assert.deepEqual(g.save,original);
  g.leaveDuel();assert(!g.duel);assert.equal(g.p.flasks,5);assert.equal(g.p.z,-32);
  assert.deepEqual(g.save,original);
});
test('a late defeat leaves campaign progress, quest counters, previous records and dropped amber intact',()=>{
  const g=setup();
  g.save.records['hart-standard']={ms:12345,flawless:true};
  const original=structuredClone(g.save);
  g.beginDuel('vigil');win(g);g.acceptGift('gift');win(g);g.acceptGift('gift');
  g.hitHero(g.boss,999,'wave');step(g,1.38);
  assert.equal(g.screen,'result');assert.equal(g.meta.won,false);
  assert.equal(g.meta.vigil.damage,126);
  assert.deepEqual(g.meta.vigil.fights.map(s=>s.won),[true,true,false]);
  assert.deepEqual(g.save,original);
  assert(g.beginDuel('vigil'));assert(!hasGift(g,'hart'));assert.equal(g.duel.id,'hart');
  assert.equal(g.p.hp,g.p.maxHp);
});
test('the three gifts change only their intended attacks and vanish when the run ends',()=>{
  const g=setup();
  g.beginDuel('vigil');win(g);g.acceptGift('gift');
  const hit=(kind,spell=false)=>{
    const a=g.boss,old=a.hp;
    a.dir=Math.PI;
    g.hitFoe(a,20,2,spell,kind);
    return old-a.hp;
  };
  assert.equal(hit('light'),20);assert.equal(hit('kestrel',true),20);
  assert.equal(hit('spell',true),25);assert.equal(hit('technique'),25);
  win(g);g.acceptGift('gift');assert(hasGift(g,'astral'));
  g.p.hp=48;g.press('roll');step(g,.12);
  for(let i=0;i<4;i++)g.hitHero(g.boss,30,'melee');
  assert.equal(g.p.st,84);assert.equal(g.p.hp,60);
  win(g);g.acceptGift('gift');assert(hasGift(g,'avara'));
  const poise=g.boss.poise;
  assert.equal(hit('light'),27);assert(Math.abs(g.boss.poise-(poise-2.7))<.0001);
  assert.equal(hit('heavy'),27);assert.equal(hit('counter'),27);
  assert.equal(hit('technique'),25);assert.equal(hit('spell',true),25);
  g.leaveDuel();g.beginDuel('keeper');assert.equal(hit('light'),20);
  assert.equal(hit('technique'),20);assert(!hasGift(g,'astral'));
});
test('only completed runs set a record, one per difficulty, and unlock Vesper mail once',()=>{
  const g=setup();
  finish(g);
  assert.equal(g.meta.vigil.ms,2000);assert(g.meta.record&&g.meta.unlocked);
  assert.equal(g.meta.vigil.fights.length,4);assert(armorAvailable(g.save,'vigil'));
  assert.deepEqual(g.save.records,{'vigil-standard':{ms:2000,flawless:true}});
  finish(g,.75);assert(!g.meta.record&&!g.meta.unlocked);
  assert.equal(g.save.loot.filter(k=>k==='vigil').length,1);
  g.options.difficulty='story';finish(g,.25);
  assert.deepEqual(g.save.records['vigil-story'],{ms:1000,flawless:true});
  assert.equal(g.save.records['vigil-standard'].ms,2000);
  assert(g.equipArmor('vigil'));
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
  g.reset(true);assert.deepEqual(g.save.records,{});assert.equal(g.p.armor,'vigil');
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
  g.reset();assert(!armorAvailable(g.save,'vigil'));
});
test('taking damage in any round prevents a flawless mark and a slower clear can still earn it',()=>{
  const g=setup();
  g.beginDuel('vigil');g.hitHero(g.boss,32,'wave');win(g,.25);
  for(let i=0;i<3;i++){g.acceptGift('spring');win(g,.25);}
  assert.deepEqual(g.save.records['vigil-standard'],{ms:1000,flawless:false});
  assert.equal(g.meta.vigil.damage,32);
  finish(g,.5);assert.deepEqual(g.save.records['vigil-standard'],{ms:1000,flawless:true});
});
test('Vesper mail rewards actual parries and counters while increasing incoming damage',()=>{
  const g=setup();finish(g);assert(g.equipArmor('vigil'));
  g.beginDuel('keeper');
  const a=g.boss,p=g.p;
  p.hp=42;p.block=true;p.parryEnd=g.time+.13;
  g.hitHero(a,40,'melee');assert.equal(p.hp,57);assert.equal(g.duel.parries,1);
  const old=a.hp;
  g.hitFoe(a,40,1,false,'counter');assert.equal(old-a.hp,Math.round(40*1.25*1.43));
  p.immune=0;p.block=false;g.hitHero(a,20,'melee');assert.equal(p.hp,35);
  p.immune=0;p.hp=122;p.block=true;g.hitHero(a,18,'melee');assert.equal(p.hp,126);
});
test('backups cannot introduce a first-cycle reward without a complete record',()=>{
  const bad={...defaultSave(),armor:'vigil',loot:['vigil']};
  assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save:bad})));
  bad.records={'vigil-story':{ms:32111,flawless:true}};
  assert.equal(normalizeSave(bad).armor,'oath');
  assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save:bad})));
});
