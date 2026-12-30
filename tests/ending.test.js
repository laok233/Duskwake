import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,starTideReady,objective} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';
import {height,altar} from '../src/land.js';

const advance=(g,s)=>{for(let i=0;i<Math.round(120*s);i++)g.step(1/120);};
function finish(modifier=()=>{}){
  const save={...defaultSave(),visited:true,lamps:['glass','tide'],bells:['west','east'],
    loot:['ember','pike'],slain:['knell','tutor','hart','ash','salt','astral','keeper'],
    shrines:['ridge','steps','deep','snow','spire'],checkpoint:'steps'};
  modifier(save);
  const g=new Game(save);
  const z=altar.z+2.6;
  Object.assign(g.p,{x:0,z,y:height(0,z)});
  return g;
}

test('the second toll needs both relics and both victories in the current pilgrimage',()=>{
  for(const key of ['pike','ember','astral','hart']){
    const g=finish(s=>{for(let list of [s.loot,s.slain])if(list.includes(key))list.splice(list.indexOf(key),1);});
    assert(!starTideReady(g.save));
    g.press('use');assert(!g.chooseEnding('stars'));
    advance(g,3.8);assert.equal(g.screen,'victory');assert(g.save.won&&!g.save.stars);
  }
  const g=finish();g.press('use');assert.equal(g.screen,'choice');
  assert(!g.chooseEnding('bogus'));g.setScreen('play');assert(!g.chooseEnding('dawn'));
  assert(!g.save.won);g.press('use');g.p.z+=6;assert(!g.chooseEnding('stars'));
});

test('both endings commit only when the bell sounds and can be carried across reloads',()=>{
  for(const id of ['stars','dawn']){
    const g=finish(),stars=id==='stars';
    assert(starTideReady(g.save));g.press('use');advance(g,1);
    assert.equal(g.screen,'choice');assert(!g.save.won);
    assert(g.chooseEnding(id));assert(!g.chooseEnding(id));advance(g,.6);
    assert(!g.save.won);assert(!g.night);
    advance(g,.11);assert(g.save.won);assert.equal(g.night,stars);
    assert.equal(objective(g.save),stars?'The stars are moving':'The valley is free');
    const restored=new Game(importSave(exportSave(g.save)));
    assert.equal(restored.night,stars);assert.equal(restored.save.stars,stars);
    advance(g,3);assert.equal(g.screen,'victory');g.setScreen('play');
    g.updatePrompt();assert(!g.prompt);assert(!g.chooseEnding(stars?'dawn':'stars'));
    for(const shrine of ['deep','snow','spire']){
      assert(g.travel(shrine));assert(!g.night);assert(g.travel('ridge'));assert.equal(g.night,stars);
    }
    g.setScreen('rest');assert(g.beginDuel('keeper'));assert(!g.night);
    g.leaveDuel();assert.equal(g.night,stars);
    g.reset(true);assert(!g.night&&!g.save.stars&&!g.save.won);
    assert(g.save.loot.includes('pike')&&g.save.loot.includes('ember')&&!starTideReady(g.save));
  }
});

test('older backups load with daylight and inconsistent Star Tide imports are rejected',()=>{
  const g=finish(),save=g.save;
  save.won=true;
  const legacy=JSON.parse(exportSave(save));
  delete legacy.save.stars;delete legacy.save.records;
  assert.deepEqual(importSave(JSON.stringify(legacy)),save);
  for(const broken of [{...save,stars:true,won:false},{...save,stars:true,loot:['pike']},{...save,stars:'wrong'}]){
    assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save:broken})));
  }
});
