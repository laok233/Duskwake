import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,normalizeSave,nextCycle,SPELLS} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';
import {FX,lift,cage,sluice,cradle,vents,raised,shrines,drops,height,realm,kilnDeck,moveActor} from '../src/land.js';
import {ventWarning,ventPeriod,ventFire,ventState,stepVents,fireAngle,flameStep,coilTurn,tailContact} from '../src/furnace.js';
import {PI,dist} from '../src/math.js';

const advance=(g,s,input={})=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,input);};
const enter=(g,o,dx=0,dz=0)=>{
  Object.assign(g.p,{x:o.x+dx,z:o.z+dz,y:height(o.x+dx,o.z+dz),action:null,speed:0,immune:0});
  g.updatePrompt();
};
const forged=(o={})=>new Game({...defaultSave(),slain:['ash'],bells:['west'],checkpoint:'forge',shrines:['ridge','forge'],...o});
const arena=()=>{
  const g=forged({sluice:true,checkpoint:'anvil',shrines:['ridge','forge','anvil']});
  enter(g,cradle,0,9);advance(g,.051);return g;
};
const learned=()=>forged({sluice:true,slain:['ash','olm','avara'],loot:['temper','mantle'],spell:'mantle'});

test('the ore lift needs the Bell of Ash and transports the party both ways',()=>{
  const g=new Game();enter(g,lift);
  assert.equal(g.prompt.kind,'cold');
  g.use();assert(g.valley);assert.equal(g.save.sluice,false);
  g.save.slain.push('ash');g.save.bells.push('west');
  g.lock='smith';g.projectiles.push({});g.hazards.push({});
  g.use();assert(g.kiln&&!g.underground&&!g.alpine&&!g.valley);
  assert.equal(g.p.x,FX);assert.equal(g.p.y,kilnDeck);
  assert.equal(g.lock,null);assert.equal(g.hazards.length+g.projectiles.length,0);
  assert.equal(g.boss.id,'avara');
  enter(g,shrines[6],-1.42);g.use();assert.equal(g.screen,'rest');
  assert.equal(g.checkpoint.id,'forge');g.setScreen('play');
  enter(g,cage,0,-1.7);g.use();
  assert(g.valley);assert(dist(g.p,lift)<3);assert.equal(g.p.dir,PI);
  const loaded=new Game(importSave(exportSave(g.save)));
  assert(loaded.kiln);assert(loaded.travel('ridge'));assert(loaded.valley);
  assert(loaded.travel('forge'));assert(loaded.kiln);
});
test('a live guard prevents operating the sluice, and a raised bridge stays up on return',()=>{
  const g=forged();
  enter(g,{x:FX,z:-26.89});
  assert.equal(g.prompt.kind,'bridge');g.use();
  for(let i=0;i<34;i++)moveActor(g.p,0,-.196,false,false,false,g.save.sluice);
  assert.equal(g.p.z,raised);
  enter(g,sluice,-1.46);assert.equal(g.prompt.kind,'wheel');
  const guard=g.foes.find(a=>a.id==='smith');guard.alert=true;
  g.use();assert(!g.save.sluice);
  g.kill(guard);g.use();assert(g.save.sluice);assert.equal(g.raiseTime,g.time);
  g.updatePrompt();assert(!g.prompt);
  const reload=new Game(importSave(exportSave(g.save)));
  assert(reload.save.sluice);
  enter(reload,{x:FX,z:-26.82});
  advance(reload,.614,{z:-1,yaw:0});
  assert(reload.p.z<-28);
});
test('the western vial requires Olm and permanently improves the draught',()=>{
  const g=forged(),vial=drops.find(o=>o.id==='temper');
  const hp=g.p.maxHp;
  assert.equal(g.healAmount,Math.round(hp*.49));
  enter(g,vial);assert.equal(g.prompt.kind,'warded');g.use();assert(!g.save.loot.includes('temper'));
  g.kill(g.foes.find(a=>a.id==='olm'));g.use();
  assert(g.save.loot.includes('temper'));assert.equal(g.healAmount,Math.round(hp*.63));
  g.spawn(false);g.p.hp=1;g.press('heal');advance(g,1.26);
  assert.equal(g.p.hp,1+g.healAmount);
  const saved=importSave(exportSave(g.save));assert.deepEqual(saved,g.save);
  assert.equal(new Game(nextCycle(saved)).healAmount,g.healAmount);
});
test('vent warning, live flame and cooling are synchronized for each grate',()=>{
  for(let j=0;j<3;j++){
    const offset=j*.947;
    const warning=ventState(offset+ventWarning-.15,j);
    assert(!warning.live&&warning.heat>.93&&!warning.power);
    const fire=ventState(offset+ventWarning+.315,j);
    assert(fire.live&&fire.power>.98);
    const cool=ventState(offset+ventWarning+ventFire+.157,j);
    assert(!cool.live&&!cool.power&&!cool.heat);
    const g=forged({sluice:true});
    enter(g,{x:FX,z:vents[j]});
    const hp=g.p.hp;g.time=offset+ventWarning-.014;stepVents(g,.01);
    assert.equal(g.p.hp,hp);
    g.time+=.02;stepVents(g,.02);assert.equal(g.p.hp,hp-24);
    assert(g.drain().some(e=>e.type==='sfx'&&e.id==='vent'));
    // Step back onto the grate after the hit pushes the hero clear.
    enter(g,{x:FX,z:vents[j]});g.time+=.361;stepVents(g,.01);assert.equal(g.p.hp,hp-24);
    g.time+=ventPeriod;stepVents(g,.01);assert.equal(g.p.hp,hp-48);
  }
});
test('a roll or a jump just before ignition clears the grate',()=>{
  for(const key of ['roll','jump']){
    const g=forged({sluice:true});
    g.time=1.069;
    enter(g,{x:FX,z:vents[0]+(key==='roll'?2.41:.31)});
    g.press(key,0);advance(g,.819,{z:-1,yaw:0});
    assert(g.p.z<vents[0]-.74);assert.equal(g.p.hp,g.p.maxHp,key);
  }
});
test('the flame sweep never reaches across the arena or back under the jaw',()=>{
  for(const phase of [1,2]){
    for(const [d,hit] of [[-5,false],[2.9,false],[3.6,true],[11.3,true],[17,false]]){
      const g=arena(),a=g.boss;a.phase=phase;
      g.enemyAttack(a,d);const ac=a.action;
      assert(ac.breath&&ac.kind==='breath');
      assert.equal(Math.abs(fireAngle(ac)),phase===1?1.13:1.45);
      enter(g,a,0,d);ac.t=ac.wind-.056;flameStep(g,a,ac);
      assert.equal(g.p.hp,g.p.maxHp);
      ac.t=ac.wind+ac.active*.5;assert(Math.abs(fireAngle(ac))<1e-5);
      flameStep(g,a,ac);assert.equal(g.p.hp<g.p.maxHp,hit);
      const hp=g.p.hp;g.p.immune=0;flameStep(g,a,ac);
      assert.equal(g.p.hp,hp);
    }
  }
});
test('a roll spends the advancing flame edge, even if the player is still in the stream',()=>{
  const g=arena(),a=g.boss;g.enemyAttack(a,9);
  const ac=a.action;ac.t=ac.wind+ac.active*.5-.24;
  g.press('roll');advance(g,.24);
  assert(ac.scorched);assert.equal(g.p.hp,g.p.maxHp);
  g.p.action=null;flameStep(g,a,ac);assert.equal(g.p.hp,g.p.maxHp);
});
test('only the passing tail makes contact, and jumping clears it',()=>{
  for(const jump of [false,true]){
    const g=arena(),a=g.boss;
    enter(g,a,0,4);a.series=2;g.enemyAttack(a,4);const ac=a.action;
    assert.equal(ac.kind,'coil');
    ac.t=ac.wind;
    assert(!tailContact(a,g.p,ac));
    const first=coilTurn(ac);
    ac.t+=ac.active;assert(Math.abs(coilTurn(ac)-first-2*PI)<1e-6);
    ac.t=ac.wind+.048;
    if(jump)g.press('jump');
    advance(g,.531);
    assert.equal(g.p.hp===g.p.maxHp,jump);
    assert(ac.hit.has(g.p));
  }
});
test('Avara locks the Cradle, enters phase two and leaves lost amber outside the arena',()=>{
  const g=arena(),a=g.boss;
  assert(g.battle&&g.lock==='avara');
  assert.equal(a.action.kind,'awaken');assert(g.drain().some(e=>e.type==='sfx'&&e.id==='roar'));
  a.action=null;a.hp=a.maxHp*.5;advance(g,.083);
  assert.equal(a.phase,2);assert.equal(a.action.kind,'awaken');assert(a.immune>0);
  advance(g,1);assert(g.hazards.some(h=>h.kind==='wave'));
  g.save.amber=365;g.die();
  assert.equal(g.save.drop.amount,365);assert.equal(g.save.drop.x,FX);
  assert(g.save.drop.z>-63.84);assert.equal(realm(g.save.drop.x),'kiln');
  advance(g,3.8);assert(!g.battle&&!g.p.dead);assert(g.save.sluice);
  assert.equal(g.boss.hp,g.boss.maxHp);assert.equal(g.checkpoint.id,'anvil');
  enter(g,g.save.drop);assert.equal(g.prompt.kind,'recover');g.use();
  assert.equal(g.save.amber,365);assert(!g.save.drop);
});


test('breaking the drake’s poise and winning grants one ward, preserved through new cycles',()=>{
  const g=arena(),a=g.boss;
  g.hitFoe(a,45,a.maxPoise+1,false,'heavy');assert.equal(a.action.kind,'broken');
  g.hitFoe(a,a.maxHp,44,false,'heavy');
  assert(a.dead&&!g.battle);assert(g.save.slain.includes('avara'));
  assert(g.availableSpells.includes('mantle'));assert.equal(g.save.spell,'bolt');
  g.press('incantation');assert.equal(g.save.spell,'mantle');
  const save=importSave(exportSave(g.save)),fresh=new Game(save);
  assert(fresh.boss.dead);assert(fresh.challengers.some(o=>o.id==='avara'));
  const next=nextCycle(save);
  assert.equal(next.spell,'mantle');assert(next.loot.includes('mantle'));
  assert(!next.sluice);assert(!next.slain.includes('avara'));
  assert.deepEqual(importSave(exportSave(next)),next);
});
test('Drake ward spends focus on commitment, persists through a spell swap, and cannot be stacked',()=>{
  const g=learned(),p=g.p;
  g.press('cast');advance(g,.116);
  assert(!p.ward);assert.equal(p.fp,p.maxFp-SPELLS.mantle.cost);
  advance(g,.735);assert(p.ward>14);
  const fp=p.fp;
  g.press('cast');advance(g,.139);assert.equal(p.action,null);assert.equal(p.fp,fp);
  g.press('incantation');assert.equal(g.save.spell,'bolt');assert(p.ward>14);
  const clock=p.ward;g.setScreen('map');advance(g,3);assert.equal(p.ward,clock);
  g.setScreen('play');advance(g,15);assert.equal(p.ward,0);
  const enemy=g.foes.find(a=>a.id==='slag');
  g.hitHero(enemy,19,'melee');assert.equal(p.hp,p.maxHp-19);
  g.equip('mantle');
});
test('a dodged hit and a clean parry preserve the shell, an actual blow spends it once',()=>{
  const g=learned(),p=g.p;
  g.press('cast');advance(g,.829);
  const a=g.foes.find(a=>a.id==='slag');
  g.press('roll');advance(g,.141);
  g.hitHero(a,42,'melee');assert(p.ward>0&&p.hp===p.maxHp);
  advance(g,.61);advance(g,.05,{guard:true});
  g.hitHero(a,42,'melee');assert.equal(a.action.kind,'broken');assert(p.ward>0);
  advance(g,.586);
  const close=g.foes.find(e=>e.id==='smith'),far=g.foes.find(e=>e.id==='salt');
  Object.assign(close,{x:p.x-1.6,z:p.z});
  g.hitHero(close,36,'spell');
  assert.equal(p.ward,0);assert.equal(p.hp,p.maxHp);
  assert.equal(close.hp,close.maxHp-46);assert.equal(far.hp,far.maxHp);
  g.hitHero(close,36,'spell');assert.equal(p.hp,p.maxHp);
  assert.equal(g.drain().filter(e=>e.type==='damage'&&e.kind==='mantle').length,1);
});
test('the ward captures spell strength on release, then disappears at rest or on a reload',()=>{
  const g=learned();
  g.save.loot.push('ember','spirit');
  g.save.stats.power=3;g.equip('spirit');g.equipArmor('glass');
  g.press('cast');advance(g,.87);
  assert.equal(g.p.wardPower,Math.round((46+12)*1.2*1.25));
  assert.equal(new Game(g.save).p.ward,0);
  enter(g,shrines[6],-1.33);g.use();assert.equal(g.screen,'rest');
  assert.equal(g.p.ward,0);
});
test('a reflected killing blow cancels all remaining boss attacks and grants the reward once',()=>{
  const g=arena(),a=g.boss,p=g.p;
  g.save.cycle=2;g.save.loot.push('mantle');g.equip('mantle');g.press('cast');
  advance(g,.91);assert(p.ward);
  enter(g,a,0,3.98);a.hp=24;
  g.wave(a,1);g.wave(a,1);
  advance(g,.65);
  assert(a.dead&&!g.battle);assert.equal(p.hp,p.maxHp);
  assert.equal(g.hazards.length,0);assert.equal(g.projectiles.length,0);
  assert.equal(g.save.loot.filter(k=>k==='mantle').length,1);
  assert.equal(g.save.counters.kills,1);
});
test('a rematch from another region cannot affect campaign health, amber, loot or death count',()=>{
  const g=learned();g.travel('ridge');g.save.amber=981;
  const before=structuredClone(g.save);
  g.setScreen('rest');assert(g.beginDuel('avara'));
  assert(g.kiln&&g.battle&&g.lock==='avara');
  g.die();advance(g,1.27);
  assert(g.valley&&!g.meta.won);assert.deepEqual(before,g.save);
  assert(g.beginDuel('avara'));advance(g,.75);g.hitFoe(g.boss,1600,101,false,'heavy');
  advance(g,1.31);assert.equal(g.meta.won,true);
  assert.deepEqual(g.save.records['avara-standard'],{ms:750,flawless:true});
  assert.deepEqual({...g.save,records:{}},before);
  assert.deepEqual(importSave(exportSave(g.save)),g.save);
});
test('older backups load with the bridge down and inconsistent imports leave progress alone',()=>{
  const original=defaultSave(),older=JSON.parse(exportSave(original));
  delete older.save.sluice;
  assert.deepEqual(importSave(JSON.stringify(older)),original);
  for(const edit of [
    {sluice:true},{slain:['olm']},{slain:['avara']},{loot:['temper']},{loot:['mantle']},
    {bells:['west'],slain:['ash'],shrines:['ridge','anvil']},
    {bells:['west'],slain:['ash','avara']}
  ]){
    const invalid=JSON.stringify({game:'duskwake',save:{...original,...edit}});
    assert.throws(()=>importSave(invalid));
  }
  assert.equal(normalizeSave({...original,spell:'mantle'}).spell,'bolt');
  const learnedSave=learned().save;
  learnedSave.drop={...cradle,amount:642};learnedSave.pin={x:FX,z:vents[1]};
  assert.deepEqual(importSave(exportSave(learnedSave)),learnedSave);
});

