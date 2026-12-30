import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,normalizeSave,vaneCount} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';
import {height,vanes,hermit,drops,descent,AX,block,blocks} from '../src/land.js';
import {dist} from '../src/math.js';

function advance(g,t){
  for(let n=0;n<Math.round(120*t);n++)g.step(1/120);
}
function place(who,{x,z},offset=0){
  x+=offset;
  Object.assign(who,{x,z,y:height(x,z)});
}
function withBird(){
  return new Game({...defaultSave(),met:true,courier:true,
    loot:['ashVane','saltVane','kestrel'],charm:'kestrel'});
}
function encounter(){
  const g=withBird(),a=g.foes[0];
  g.foes=[a];
  place(a,{x:0,z:-2.3});
  Object.assign(a,{dir:Math.PI,home:{x:0,z:-2.3},hp:300,maxHp:300,poise:999,alert:true,delay:8});
  return [g,a];
}
function collect(g,post){
  place(g.p,post,-1.34);g.use();assert.equal(g.prompt.kind,'vane');
  assert(g.save.loot.includes(post.id));
  g.updatePrompt();assert.notEqual(g.prompt?.kind,'vane');
}

test('either windmill can be discovered before meeting Laine, even across a reload',()=>{
  for(const first of [1,0]){
    const a=new Game();a.pin=vanes[first];
    collect(a,vanes[first]);assert.equal(a.pin,null);
    assert.equal(vaneCount(a.save),1);
    const g=new Game(importSave(exportSave(a.save)));
    assert(!g.save.met&&!g.save.courier&&!g.repairReady);
    place(g.p,hermit,-1.14);
    assert(!g.askCourier());g.use();assert(g.askCourier());assert(!g.repair());
    assert(g.save.courier&&g.save.met);
    g.setScreen('play');g.pin=drops[7];
    collect(g,vanes[1-first]);
    assert.equal(dist(g.pin,drops[7]),0);
    assert(g.repairReady);assert(!g.repair());
    g.setScreen('courier');assert(!g.repair());
    g.setScreen('play');
    place(g.p,hermit,-1.12);g.use();assert(g.askCourier());
    g.battle=true;assert(!g.repair());g.battle=false;
    assert(g.repair());assert(!g.repair());
    assert(!g.bird);assert(!g.repairReady);
    assert.equal(g.save.loot.filter(k=>k==='kestrel').length,1);
    g.equip('kestrel');assert(g.bird);g.setScreen('play');
    assert.deepEqual(importSave(exportSave(g.save)),g.save);
  }
});
test('quest backups preserve earlier saves and reject impossible rewards',()=>{
  const past=JSON.parse(exportSave(defaultSave()));delete past.save.courier;
  assert.equal(importSave(JSON.stringify(past)).courier,false);
  const a=withBird().save;
  for(const bad of [{loot:['ashVane','kestrel']},{met:false},{courier:false},{loot:['kestrel']}]){
    const save={...a,...bad};
    assert.equal(normalizeSave(save).charm,null);
    assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save})));
  }
  const g=new Game(a);
  g.reset(true);assert(g.bird);assert(!g.save.met);assert.equal(g.save.cycle,2);
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
  g.reset();assert(!g.bird);assert.equal(vaneCount(g.save),0);
});
test('the whistle survives death, rest, crossing into another region and fast travel',()=>{
  const g=withBird();const first=g.bird;
  g.bird.charge=2;g.die();advance(g,3.54);
  assert(!g.p.dead);assert(g.bird!==first);assert.equal(g.bird.charge,0);
  place(g.p,descent,1);g.use();assert(g.underground);assert(dist(g.p,g.bird)<3);
  assert(g.bird.x>AX-5);
  g.bird.charge=2;place(g.p,{x:AX+2,z:-3.86});
  g.use();assert.equal(g.screen,'rest');assert.equal(g.bird.charge,0);
  assert(g.travel('ridge'));assert(dist(g.p,g.bird)<3);
  g.save.loot.push('heart');g.equip('heart');assert(!g.bird);
  g.equip('kestrel');assert(g.bird);g.equip('kestrel');assert(!g.bird);
});
test('Tallow signals a nearby cache, leaves collected items and never initiates a fight',()=>{
  const g=withBird();
  advance(g,1.21);
  const b=g.bird;
  assert.equal(b.seek,drops[7]);assert(dist(b,drops[7])<2.8);
  assert(g.drain().some(e=>e.type==='sfx'&&e.id==='cry'));
  assert(g.foes.every(a=>!a.alert));
  g.save.loot.push('home');advance(g,.34);assert.notEqual(b.seek,drops[7]);
  g.foes[0].alert=true;place(g.foes[0],{x:0,z:-4});advance(g,.29);
  assert.equal(b.seek,null);assert(!b.strike);
  assert(Object.values(b).filter(n=>typeof n==='number').every(Number.isFinite));
});
test('exactly one strike follows the third hit, even on an already staggered target',()=>{
  const [g,a]=encounter();
  g.hitFoe(a,5,0,true,'spell');g.hitFoe(a,5,0,false,'technique');
  assert.equal(g.bird.charge,0);
  for(const kind of ['light','heavy'])g.hitFoe(a,5,0,false,kind);
  assert.equal(g.bird.charge,2);assert(!g.bird.strike);
  g.hitFoe(a,5,0,false,'light');assert.equal(g.bird.strike.foe,a);
  const hp=a.hp;
  advance(g,.36);assert.equal(a.hp,hp);
  advance(g,.34);assert.equal(a.hp,hp-21);
  advance(g,1.53);assert.equal(a.hp,hp-21);assert(!g.bird.strike);
  assert.equal(g.bird.charge,0);
  assert.equal(g.drain().filter(e=>e.kind==='kestrel').length,1);
});
test('a timed parry calls an immediate strike with the broken-poise bonus',()=>{
  const [g,a]=encounter();
  g.p.block=true;g.p.parryEnd=.22;g.hitHero(a,25,'melee');
  assert(g.bird.strike);assert.equal(g.bird.charge,0);
  advance(g,.77);assert.equal(a.hp,270);assert.equal(g.p.hp,g.p.maxHp);
  assert.equal(g.save.counters.parries,1);
});
test('an aborted dive cannot deal damage through stone, after a death or after dismissal',()=>{
  for(const stop of ['wall','out of range','disengage','foe died','unequipped','hero died']){
    const [g,a]=encounter();
    for(let i=0;i<3;i++)g.hitFoe(a,1,0,false,'light');
    assert(g.bird.strike);advance(g,.24);
    if(stop==='wall')block(0,-1.4,.48,6);
    if(stop==='out of range')place(g.p,{x:18,z:0});
    if(stop==='disengage'){a.returning=true;a.alert=false;place(a,{x:0,z:-14});}
    if(stop==='foe died')g.kill(a);
    if(stop==='unequipped')g.equip('kestrel');
    if(stop==='hero died')g.die();
    const hp=a.hp;
    advance(g,.76);assert(a.hp>=hp,stop);
    assert(!g.drain().some(e=>e.type==='damage'&&e.kind==='kestrel'),stop);
    if(stop==='wall')blocks.pop();
  }
});
test('a finishing melee hit adds charge and does not send the bird to a corpse',()=>{
  const [g,a]=encounter();g.hitFoe(a,900,20,false,'heavy');
  assert(a.dead&&!g.bird.strike);assert.equal(g.bird.charge,1);
  advance(g,1.04);assert.equal(g.save.counters.kills,1);
});
