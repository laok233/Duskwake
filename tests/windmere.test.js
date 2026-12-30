import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {height,realm,bearingTarget,hitch,cage,lift} from '../src/land.js';
import {WX,waystone,ford,dispatch,stations,windFires,windDrops,letterCount} from '../src/windland.js';
import {nextCycle,normalizeSave} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';

function wait(g,sec=.6){
  for(let i=0;i<Math.round(sec*120);i++)g.step(1/120,{});
}
function at(g,o,delta=1){
  const x=o.x,z=o.z+delta;
  Object.assign(g.p,{x,z,y:height(x,z),speed:0,dir:0});
  g.updatePrompt();
}
function road(){
  const g=new Game();
  g.save.loot.push('reins');
  at(g,waystone);
  g.press('use');wait(g);
  return g;
}
function claim(g,o){
  at(g,o);
  const a=g.foes.find(v=>v.id===o.warden);
  assert.equal(g.prompt.kind,'warded');
  g.press('use');assert(!g.save.loot.includes(o.id));
  g.kill(a);g.updatePrompt();assert.equal(g.prompt.kind,'letter');
  g.pin=o;
  g.press('use');assert.equal(g.screen,'dispatch');assert.equal(g.meta,o.id);
  assert.equal(g.pin,null);assert(g.save.loot.includes(o.id));
  g.setScreen('play');g.updatePrompt();
  assert.notEqual(g.prompt?.kind,'letter');
}
test('the fox gate checks for reins and places a returning rider outside the portal',()=>{
  const g=new Game();
  at(g,waystone);assert.equal(g.prompt.kind,'saddle');
  g.press('use');assert(g.valley&&!g.p.riding);
  at(g,hitch);g.press('use');wait(g);assert(g.p.riding);
  at(g,waystone);assert.equal(g.prompt.kind,'passage');
  g.press('use');wait(g);assert(g.mere&&g.p.riding);
  assert.equal(g.p.y,height(WX,0));assert.equal(g.boss,undefined);
  assert.equal(realm(g.p.x),'mere');assert(!g.kiln&&!g.valley);
  assert.equal(bearingTarget(g.p,cage),ford);
  assert.equal(bearingTarget(cage,dispatch),cage);
  assert.equal(bearingTarget(lift,dispatch),waystone);
  at(g,ford,-2);g.press('use');wait(g);
  assert(g.valley&&g.p.riding&&!g.battle);
  assert.equal(g.save.checkpoint,'ridge');
});
test('all three fires survive a backup and the northern road never starts an arena',()=>{
  const g=road();
  for(const fire of windFires){
    at(g,fire);g.press('use');assert.equal(g.screen,'rest');
    const fresh=new Game(importSave(exportSave(g.save)));
    assert.equal(fresh.checkpoint.id,fire.id);assert.equal(fresh.p.x,fire.sx);
    assert.equal(fresh.p.z,fire.sz);assert(!fresh.p.riding);
    wait(fresh);assert(!fresh.battle&&fresh.mere&&fresh.ridingAllowed);
    g.setScreen('play');
  }
  assert(g.travel('ridge'));assert(g.valley);
  assert(g.travel('mantlet'));assert(g.mere);
  const a=g.foes.find(v=>v.id==='talus');at(g,a,5);wait(g,.3);
  assert(a.alert&&g.combat&&!g.battle&&!g.boss);
  assert(!g.travel('ridge'));
});
test('dispatches can be collected before meeting Siv, through a reload and in any order',()=>{
  for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,1,0],[2,0,1]]){
    let g=road();
    for(const [i,index] of order.entries()){
      claim(g,stations[index]);
      assert.equal(letterCount(g.save),i+1);
      const save=importSave(exportSave(g.save));
      assert.deepEqual(save,g.save);
      g=new Game(save);
      assert(g.foes.find(a=>a.id===stations[index].warden).dead);
    }
    const before=g.save.amber;
    assert(!g.save.loot.includes('post'));g.pin=dispatch;
    at(g,dispatch);g.press('use');
    assert.equal(g.screen,'postmaster');assert.equal(g.meta,'reward');assert.equal(g.pin,null);
    assert(g.save.loot.includes('delivered'));assert.equal(g.save.charm,'sash');
    assert.equal(g.save.amber,before+390);
    g.setScreen('play');g.press('use');assert.equal(g.meta,null);
    assert.equal(g.save.amber,before+390);
    assert.deepEqual(importSave(exportSave(g.save)),g.save);
    const next=nextCycle(g.save);
    assert(next.loot.includes('reins')&&next.loot.includes('sash'));
    assert.equal(letterCount(next),0);assert(!next.loot.includes('delivered'));
    assert(!next.loot.includes('post'));assert.deepEqual(next.shrines,['ridge']);
    assert.deepEqual(importSave(exportSave(next)),next);
  }
});
test('Siv leaves a previously equipped charm in place',()=>{
  const g=road();
  g.save.loot.push('spirit');g.equip('spirit');
  at(g,dispatch);g.press('use');assert.equal(g.meta,null);g.setScreen('play');
  for(const o of stations)claim(g,o);
  at(g,dispatch);g.press('use');
  assert.equal(g.meta,'reward');assert.equal(g.save.charm,'spirit');
  assert(g.availableCharms.includes('sash'));
  g.equip('sash');assert.equal(g.save.charm,'sash');
});
test('the sash returns health and focus once per successful riding or sprint attack',()=>{
  for(const [ride,sprint,kind,bonus] of [[true,false,'light',true],[true,false,'heavy',true],[false,true,'heavy',true],[false,true,'light',false],[false,false,'heavy',false]]){
    const g=road(),p=g.p;
    g.save.loot.push('sash');g.equip('sash');
    if(!ride){g.press('ride');wait(g,.5);}
    if(sprint)p.speed=7;
    p.hp=51;p.fp=0;
    g.press(kind);g.step(1/120,{});assert.equal(p.action.kind,kind);
    assert.equal(p.hp,51);assert.equal(p.fp,0);
    g.hitFoe(g.foes[0],5,1,false,kind);
    g.hitFoe(g.foes[1],5,1,false,kind);
    assert.equal(p.hp,bonus?59:51);assert.equal(p.fp,bonus?20:10);
  }
});
test('a death near Carrick keeps the cache in Windmere for pickup after reloading',()=>{
  const g=road();
  for(const o of windDrops){at(g,o);g.press('use');}
  const amount=windDrops.reduce((n,o)=>n+o.amount,0);assert.equal(g.save.amber,amount);
  at(g,stations[2],4);const {x,z}=g.p;g.die();
  assert.deepEqual(g.save.drop,{x,z,amount});
  const fresh=new Game(importSave(exportSave(g.save)));
  at(fresh,{x,z},0);assert.equal(fresh.prompt.kind,'recover');
  fresh.press('use');assert.equal(fresh.save.amber,amount);assert.equal(fresh.save.drop,null);
});
test('saves from the valley still work and broken dispatch chains cannot grant a reward',()=>{
  const g=new Game();g.save.loot.push('reins');
  const old=importSave(exportSave(g.save));assert.deepEqual(old,g.save);
  const altered={...old,loot:['post','delivered','sash','mill','keep','abbey','grain'],slain:['moss','rusk','talus'],shrines:['ridge','meadow'],checkpoint:'meadow'};
  assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save:altered})));
  const clean=normalizeSave(altered);assert.deepEqual(clean.loot,[]);
  assert.deepEqual(clean.shrines,['ridge']);assert.deepEqual(clean.slain,[]);
  assert.equal(clean.checkpoint,'ridge');
  const incomplete=normalizeSave({...altered,loot:['reins',...altered.loot],slain:['moss','talus']});
  assert.equal(letterCount(incomplete),2);assert(!incomplete.loot.includes('delivered'));
  assert(!incomplete.loot.includes('sash'));
});
