import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,upgradeCost,normalizeSave} from '../src/rules.js';
import {height,shrines,bells,gate,altar,edge} from '../src/land.js';
import {dist,face} from '../src/math.js';

function sim(g,seconds,input={}){for(let i=0;i<Math.round(seconds*120);i++)g.step(1/120,input);}
function place(a,x,z){Object.assign(a,{x,z,y:height(x,z),speed:0,action:null});}
function dummy(){
  const g=new Game(),a=g.foes[0];
  g.foes=[a];place(a,0,-2.16);a.dir=Math.PI;a.alert=true;a.delay=100;
  return {g,a,p:g.p};
}
test('three light attacks chain and a single swing hits once',()=>{
  let {g,a,p}=dummy();
  g.press('light');sim(g,.4);
  assert.equal(86-a.hp,33);assert.equal(p.st,82);
  sim(g,.21);g.press('light');sim(g,.3);assert.equal(p.action.stage,1);assert.equal(a.hp,15);
  sim(g,.42);g.press('light');sim(g,.34);assert.equal(p.action.stage,2);
  assert.equal(a.hp,0);assert.equal(g.save.amber,a.worth);
});
test('stamina gates actions, rolls have a bounded window, jumping lands',()=>{
  let {g,a,p}=dummy();
  p.st=1;g.press('jump');sim(g,.06);assert.equal(p.air,false);assert.equal(p.action,null);
  p.st=100;g.press('roll');sim(g,.15);
  g.hitHero(a,30,'melee');assert.equal(p.hp,126);
  sim(g,.34);g.hitHero(a,30,'melee');assert.equal(p.hp,96);
  sim(g,.55);g.press('jump');sim(g,.32);assert.ok(p.air);assert.ok(p.y-height(p.x,p.z)>.88);sim(g,.42);assert.equal(p.air,false);
});
test('directional shield, parry and counter',()=>{
  let {g,a,p}=dummy();
  sim(g,.082,{guard:true});g.hitHero(a,20,'melee');
  assert.equal(p.hp,p.maxHp);assert.equal(a.action.kind,'broken');assert.ok(p.counter>1);
  g.press('light');sim(g,.44);assert.equal(a.dead,true);
  ({g,a,p}=dummy());
  sim(g,.4,{guard:true});g.hitHero(a,20,'melee');
  assert.ok(p.st<100);assert.equal(p.hp,125);sim(g,.25,{guard:true});
  p.dir=Math.PI;g.hitHero(a,20,'melee');assert.equal(p.hp,105);
});
test('spell tracks a visible target and pays focus once',()=>{
  let {g,a,p}=dummy();place(a,0,-10);g.toggleLock(0);
  assert.equal(g.lock,a.id);g.press('cast');sim(g,1.3);
  assert.equal(p.fp,53);assert.equal(a.hp,48);
});
test('a drink can be interrupted and cannot be wasted at full health',()=>{
  const {g,a,p}=dummy();
  g.press('heal');sim(g,.2);assert.equal(p.flasks,4);assert.equal(p.action,null);
  p.hp=45;g.press('heal');sim(g,.2);g.hitHero(a,13,'melee');sim(g,1);
  assert.equal(p.hp,32);assert.equal(p.flasks,4);
  g.press('heal');sim(g,1.3);assert.equal(p.hp,94);assert.equal(p.flasks,3);
});
test('death, amber recovery, rest, leveling and persistence',()=>{
  const g=new Game();g.save.amber=184;
  place(g.p,0,-4);g.hitHero(g.foes[0],500,'melee');
  assert.equal(g.save.amber,0);assert.equal(g.save.drop.amount,184);
  sim(g,3.8);assert.ok(!g.p.dead);assert.equal(g.p.z,0);
  place(g.p,0,-4);g.use();assert.equal(g.save.drop,null);assert.equal(g.save.amber,184);
  g.foes=[];place(g.p,shrines[1].x+.9,shrines[1].z);
  g.use();assert.equal(g.screen,'rest');assert.equal(g.save.checkpoint,'fork');
  assert.ok(g.foes.length>0);const cost=upgradeCost(g.save);assert.ok(g.upgrade('vigor'));
  assert.equal(g.save.amber,184-cost);assert.equal(g.p.maxHp,144);
  let again=new Game(JSON.parse(JSON.stringify(g.save)));assert.equal(again.p.maxHp,144);
  assert.equal(again.p.z,shrines[1].sz);assert.ok(again.save.shrines.includes('fork'));
});
test('the bridge requires both wards and each guardian stays defeated',()=>{
  const g=new Game();place(g.p,0,-63);sim(g,1.3,{z:-1});
  assert.ok(g.p.z>=-64.4);
  for(const o of bells){
    place(g.p,o.x,o.z+1);g.use();assert.equal(g.p.action,null);
    g.kill(g.foes.find(a=>a.id===o.warden));
    g.use();assert.equal(g.p.action.kind,'ring');sim(g,1.52);
  }
  assert.ok(g.open);
  const resumed=new Game(g.save);
  assert.equal(resumed.foes.filter(a=>a.dead).length,2);
  place(resumed.p,0,-63);sim(resumed,1.42,{z:-1});assert.ok(resumed.p.z<-66);
});
test('boss encounter, second phase, final bell, further cycle',()=>{
  let save=defaultSave();save.bells=['west','east'];save.stats.power=3;
  const g=new Game(save);place(g.p,0,-90);sim(g,.03);
  const b=g.foes.at(-1);assert.ok(g.battle);assert.equal(g.lock,b.id);
  b.hp=b.maxHp*.5;sim(g,1.74);assert.equal(b.phase,2);
  sim(g,1.5);assert.ok(g.hazards.length);
  g.hitFoe(b,1500,30,false,'light');assert.equal(g.battle,false);assert.equal(b.dead,true);assert.ok(g.save.slain.includes('keeper'));
  place(g.p,0,altar.z+1.64);g.use();sim(g,1.45);assert.equal(g.screen,'play');assert.ok(g.save.won);
  sim(g,2.1);assert.equal(g.screen,'victory');assert.equal(g.p.action,null);
  g.reset(true);assert.equal(g.save.cycle,2);assert.equal(g.open,false);assert.equal(g.save.stats.power,3);
});
test('defeat in the choir leaves a recoverable cache outside it',()=>{
  const g=new Game();g.save.bells=['west','east'];g.save.amber=218;place(g.p,0,-93);
  sim(g,.1);g.die();assert.ok(g.save.drop.z>-86.3);
  sim(g,4);assert.ok(!g.battle);assert.equal(g.foes.at(-1).hp,863);
});
test('map imports and invalid saves are safe',()=>{
  assert.equal(normalizeSave(null).gear,'sword');
  assert.equal(normalizeSave({version:1,gear:'__proto__',amber:-3}).gear,'sword');
  for(const a of [...shrines,...bells,gate,altar])assert.ok(edge(a.x,a.z)>.35);
});

test('a quick windup cannot be used to land a heavier weapon hit',()=>{
  const {g,a}=dummy();
  g.save.loot.push('wing','axe');g.equip('wing');
  g.press('light');sim(g,.08);
  g.setScreen('satchel');g.equip('axe');g.setScreen('play');
  sim(g,.43);
  assert.equal(g.p.weapon,'wing');assert.equal(a.hp,62);
  g.equip('axe');assert.equal(g.p.weapon,'axe');
});
test('a killing projectile dismisses every other missile during the same tick',()=>{
  const g=new Game(),a=g.boss;
  place(g.p,0,-98);g.battle=true;a.hp=3;
  const shot={x:0,y:a.y+1.6,z:a.z,hero:true,life:1,t:0,vx:0,vz:0,vy:0,power:17};
  g.projectiles=[{...shot,x:3},shot,{...shot,hero:false,owner:a,z:g.p.z}];
  g.updateHazards(1/120);
  assert(a.dead&&!g.battle);assert.equal(g.p.hp,g.p.maxHp);assert.equal(g.projectiles.length,0);
});

test('jump attacks land on the original arc, strike once, and spend extra stamina',()=>{
  for(const [key,cost,damage] of [['light',34,44],['heavy',50,71]]){
    const {g,a,p}=dummy();
    g.press('jump');sim(g,.2);const y=p.y;
    g.press(key);sim(g,1/120);
    assert(p.air);assert(p.y>y&&p.y-y<.05);assert.equal(p.st,100-cost);
    sim(g,.385);assert.equal(a.hp,86);
    sim(g,.235);assert(!p.air);assert.equal(p.y,height(p.x,p.z));
    assert.equal(a.hp,86-damage);sim(g,.6);assert.equal(a.hp,86-damage);
  }
});
test('a failed or interrupted aerial attack leaves the player on the ground',()=>{
  let {g,p,a}=dummy();
  p.st=15;g.press('jump');sim(g,.2);g.press('heavy');sim(g,.64);
  assert(!p.air&&p.st>=1);assert.equal(a.hp,86);
  ({g,p,a}=dummy());
  g.press('jump');sim(g,.19);g.press('heavy');sim(g,.17);
  g.hitHero(a,19,'melee');sim(g,.84);
  assert(!p.air);assert.equal(p.y,height(p.x,p.z));assert.equal(a.hp,86);
});
test('a buffered roll thrust closes distance and the sprinting heavy attack sweeps',()=>{
  let {g,a,p}=dummy();
  place(a,0,-7.2);
  g.press('roll');sim(g,.49);g.press('light');sim(g,.17);
  assert(p.action.riposte);sim(g,.37);assert.equal(a.hp,47);
  ({g,a,p}=dummy());place(a,0,-4.76);
  sim(g,.27,{z:-1,run:true});g.press('heavy');sim(g,.08);
  assert(p.action.running);assert.equal(p.action.motion,'sweep');
  sim(g,.45);assert.equal(a.hp,19);
});
