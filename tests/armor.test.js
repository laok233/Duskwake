import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,ARMOR,armorAvailable,normalizeSave} from '../src/rules.js';
import {importSave,exportSave} from '../src/backup.js';
import {height,shrines} from '../src/land.js';

const advance=(g,s,input={})=>{for(let i=0;i<Math.round(120*s);i++)g.step(1/120,input);};
function loadout(armor='oath'){
  const g=new Game({...defaultSave(),armor,bells:['west','east'],slain:['salt','ash','tutor','knell','hart','astral','avara','keeper'],
    records:{'vigil-standard':{ms:80456,flawless:false}},sluice:true,
    visited:true,lamps:['tide','glass'],loot:['pike','ember','spirit','moon','vigil']});
  return g;
}
test('armor unlocks come from specific quest milestones and legacy saves keep their original equipment',()=>{
  const g=new Game();
  for(let id of ['brine','pyre','glass','astral','vigil','nonsense','toString']){
    assert(!armorAvailable(g.save,id));assert(!g.equipArmor(id));
    const data={game:'duskwake',save:{...g.save,armor:id}};
    assert.throws(()=>importSave(JSON.stringify(data)));
    assert.equal(normalizeSave(data.save).armor,'oath');
  }
  g.save.slain.push('ash');g.ring('west');assert(g.equipArmor('pyre'));assert(!g.equipArmor('brine'));
  const save={...g.save};delete save.armor;
  assert.equal(importSave(JSON.stringify({game:'duskwake',save})).armor,'oath');
  for(const armor in ARMOR){
    const game=loadout(armor);
    const copy=new Game(importSave(exportSave(game.save)));
    assert.equal(copy.p.armor,armor);copy.reset(true);
    assert.equal(copy.p.armor,armor);
    assert(armorAvailable(copy.save,armor));assert.equal(copy.save.bells.length,0);
    copy.reset();assert.equal(copy.p.armor,'oath');
  }
});

test('armor changes are safe at rest, never heal in the field and are locked during attacks or combat',()=>{
  const g=loadout();
  g.p.hp=62;g.p.fp=43;assert(g.equipArmor('glass'));
  assert.equal(g.p.hp,62);assert.equal(g.p.fp,43);
  const x=shrines[0].x-1.6,z=shrines[0].z;
  Object.assign(g.p,{x,y:height(x,z),z});g.press('use');assert.equal(g.screen,'rest');
  g.setScreen('armory');assert(g.equipArmor('oath'));assert.equal(g.p.hp,126);
  assert(g.equipArmor('glass'));assert.equal(g.p.hp,108);assert.equal(g.p.fp,90);
  g.setScreen('play');g.p.hp=12;assert(g.equipArmor('pyre'));assert.equal(g.p.hp,12);
  g.press('light');advance(g,.1);assert(!g.equipArmor('brine'));
  g.spawn(false);g.battle=true;assert(!g.equipArmor('brine'));
  g.battle=false;g.setScreen('rest');g.beginDuel('hart');assert(!g.equipArmor('brine'));
});

test('heavy and light sets change roll costs, stamina recovery, guard costs and damage taken',()=>{
  for(const [id,roll,regen,hurt,block] of [['oath',24,31,40,39.6],['pyre',32,31,33,31.68],['brine',17,38,46,39.6]]){
    const g=loadout(id);g.press('roll');advance(g,.053);
    assert.equal(g.p.st,100-roll);
    g.spawn(false);g.p.st=7;advance(g,1);assert(Math.abs(g.p.st-7-regen)<.01);
    g.spawn(false);g.hitHero(g.foes[0],40,'melee');assert.equal(g.p.hp,126-hurt);
    g.spawn(false);advance(g,.36,{guard:true});g.hitHero(g.foes[0],40,'melee');
    assert(Math.abs(g.p.st-100+block)<.01);
  }
});

test('the veil increases both spell powers and stacks with Tideglass without multiplying already-applied bonuses',()=>{
  for(const [spell,damage] of [['bolt',57],['ember',111]]){
    const g=loadout('glass');g.equip('spirit');g.equip(spell);g.spawn(false);
    assert.equal(g.p.maxHp,108);assert.equal(g.p.maxFp,120);
    g.applyStats(true);g.press('cast');advance(g,.6);
    assert.equal(g.projectiles[0].power,damage);
  }
});

test('the harness strengthens techniques, weakens ordinary attacks, and refunds focus only once per dodge',()=>{
  const g=loadout('astral');g.equip('moon');
  assert.equal(g.p.damage,.9);assert.equal(g.p.techPower,1.2);
  g.p.fp=13;g.press('roll');advance(g,.135);
  for(let i=0;i<3;i++)g.hitHero(g.foes[0],88,'melee');
  assert.equal(g.p.hp,126);assert.equal(g.p.st,90);assert.equal(g.p.fp,21);
  g.spawn(false);g.press('technique');advance(g,.48);
  assert.equal(g.hazards[0].power,60);
});
