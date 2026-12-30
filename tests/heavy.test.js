import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {WEAPONS} from '../src/rules.js';
import {height} from '../src/land.js';

const advance=(g,s,held=false)=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,{heavy:held});};
function trial(id='sword'){
  const g=new Game();
  g.save.loot.push('axe','pike','wing');g.save.bells.push('east','west');
  g.equip(id);Object.assign(g.p,{x:0,y:height(0,-99),z:-99});
  g.foes=g.foes.slice(0,1);
  Object.assign(g.foes[0],{x:0,z:-101,y:height(0,-101),maxHp:500,hp:500,dir:Math.PI,
    delay:99,alert:true,maxPoise:400,poise:400,action:{kind:'stagger',t:0,duration:7}});
  g.drain();
  return g;
}

test('tapping heavy retains the original timing, power and stamina cost for every weapon',()=>{
  for(const [id,wp] of Object.entries(WEAPONS)){
    const g=trial(id);
    g.press('heavy');advance(g,.1,true);advance(g,.461*wp.time-.124);
    assert.equal(g.foes[0].hp,500);
    assert.equal(g.p.st,100-wp.stamina-14);
    advance(g,.042);
    assert.equal(g.foes[0].hp,500-Math.round(wp.power*1.96));
    assert(!g.p.action.draw);
    advance(g,1,true);
    assert(!g.p.action);
    assert(!g.drain().some(e=>e.id==='charge'));
  }
});
test('a held attack strikes exactly once at full power and cannot auto-repeat',()=>{
  for(const [id,wp] of Object.entries(WEAPONS)){
    const g=trial(id);
    const a=g.foes[0];
    g.press('heavy');advance(g,wp.time*.76,true);
    assert(g.p.action.draw>.65&&g.p.action.draw<.74,id);
    assert.equal(a.hp,500);
    assert.equal(g.p.st,100-wp.stamina-14);
    advance(g,.32*wp.time,true);
    assert.equal(g.p.action.draw,1);
    assert(g.p.action.committed);
    assert.equal(a.hp,500);
    advance(g,3,true);
    assert.equal(a.hp,500-Math.round(wp.power*1.96*1.77));
    assert(Math.abs(a.poise-(400-wp.poise*2.7*1.9))<.01);
    const events=g.drain();
    for(const cue of ['charge','temper','slam','swing']){
      assert.equal(events.filter(e=>e.id===cue).length,1,id+' '+cue);
    }
    assert.equal(events.filter(e=>e.type==='damage').length,1);
    assert.equal(g.p.action,null);
  }
});
test('releasing early locks in partial power and the attack cannot be charged twice',()=>{
  const g=trial();
  g.press('heavy');advance(g,.633,true);
  const fraction=g.p.action.draw;
  assert(fraction>.49&&fraction<.52);
  advance(g,.02);
  assert(g.p.action.committed);
  const power=g.p.action.power;
  advance(g,.25,true);
  assert.equal(g.p.action.draw,fraction);assert.equal(g.p.action.power,power);
  assert.equal(g.foes[0].hp,500-Math.round(33*1.96*(1+.59*fraction)));
  assert(!g.drain().some(e=>e.id==='temper'));
});
test('charging has no invulnerability and an interruption loses the stamina without dealing damage',()=>{
  const g=trial();
  g.p.immune=0;g.press('heavy');advance(g,.52,true);
  assert(g.p.action.draw>0);
  g.hitHero(g.foes[0],26,'melee',{});
  assert.equal(g.p.action.kind,'stagger');
  assert.equal(g.p.st,68);
  advance(g,2,true);
  assert.equal(g.foes[0].hp,500);assert(!g.p.action);
  assert(!g.drain().some(e=>e.id==='temper'));
});
test('sprint sweeps, jumping heavies and counters keep their own timing when held',()=>{
  for(const mode of ['sprint','jump','counter']){
    const g=trial();
    if(mode==='sprint')g.p.speed=6.9;
    if(mode==='jump'){g.press('jump');advance(g,.15);}
    if(mode==='counter')g.p.counter=1;
    g.press('heavy');advance(g,.446,true);
    const ac=g.p.action;
    if(mode==='sprint')assert(ac.running);
    if(mode==='jump')assert(ac.jumpDuration);
    if(mode==='counter')assert.equal(ac.kind,'counter');
    assert(!ac.draw);
    advance(g,.37,true);
    assert(g.foes[0].hp<500);
    assert(!g.drain().some(e=>e.id==='charge'));
  }
});
test('pressing dodge during a charged strike buffers a roll through the recovery window',()=>{
  const g=trial();
  g.press('heavy');advance(g,1.34,true);g.press('roll');
  advance(g,.125);
  assert.equal(g.p.action.kind,'roll');
});
test('time spent drawing does not delay a paused attack or restore stamina',()=>{
  const g=trial();
  g.press('heavy');advance(g,.53,true);
  const prev=g.p.action.draw;
  g.setScreen('pause');advance(g,2);
  assert.equal(g.p.action.draw,prev);assert.equal(g.p.st,68);
  g.setScreen('play');advance(g,.29);
  assert.equal(g.p.action.draw,prev);
  assert.equal(g.p.st,68);
  assert(g.foes[0].hp<500);
});
