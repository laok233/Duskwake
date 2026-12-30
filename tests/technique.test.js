import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {ARTS} from '../src/techniques.js';
import {height,block,blocks,PX} from '../src/land.js';

const advance=(g,s,input={})=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,input);};
function trial(id,targets=[],x=0,z=-99){
  const g=new Game();
  g.save.loot.push('axe','pike','wing');g.save.bells.push('east','west');
  g.equip(id);Object.assign(g.p,{x,y:height(x,z),z});
  g.foes=g.foes.slice(0,targets.length);
  for(const [i,[side,front]] of targets.entries()){
    const a=g.foes[i];
    Object.assign(a,{x:x+side,z:z-front,y:height(x+side,z-front),maxHp:500,hp:500,dir:Math.PI,
      delay:999,alert:true,maxPoise:400,poise:400,action:{kind:'stagger',t:0,duration:5}});
  }
  g.drain();
  return g;
}
test('each technique has a fixed focus and stamina cost and cannot change weapons during the animation',()=>{
  for(const [id,art] of Object.entries(ARTS)){
    const g=trial(id);
    g.p.fp=art.fp-1;g.press('technique');advance(g,.02);
    assert(!g.p.action);assert.equal(g.p.st,100);
    g.p.fp=75;g.p.st=art.st-1;g.press('technique');advance(g,.01);
    assert(!g.p.action);assert.equal(g.p.fp,75);
    g.p.st=100;g.press('technique');advance(g,.04);g.press('swap');
    assert.equal(g.p.action.tech,id);assert.equal(g.p.weapon,id);
    assert.equal(g.p.fp,75-art.fp);assert.equal(g.p.st,100-art.st);
    advance(g,2.1);assert(!g.p.action&&!g.hazards.length);
  }
});
test('Dawn arc strikes a group exactly once each while a side target is missed',()=>{
  const g=trial('sword',[[0,5],[1.13,8],[4.3,6],[0,13]]);
  g.press('technique');advance(g,1.4);
  assert.deepEqual(g.foes.map(a=>a.hp),[450,450,500,500]);
  assert.equal(g.drain().filter(e=>e.type==='damage').length,2);
  assert.equal(g.p.fp,51);
});
test('Dawn arc follows a sloping approach',()=>{
  const g=trial('sword',[[0,7]],PX-13,-11.5);
  assert(g.foes[0].y-g.p.y>2.25);g.press('technique');advance(g,1.3);
  assert.equal(g.foes[0].hp,450);
});
test('Fault line expands behind the bearer, breaks poise and stays inside its radius',()=>{
  const g=trial('axe',[[0,4],[-3,0],[0,-4],[0,-8]]);
  g.foes[0].poise=100;
  g.press('technique');advance(g,.65);
  assert(g.foes.every(a=>a.hp===500));advance(g,.71);
  assert.deepEqual(g.foes.map(a=>a.hp),[409,409,383,500]);assert.equal(g.foes[0].action.kind,'broken');
});
test('Crosswind advances, avoids a hit and lands three strikes even with hit stop',()=>{
  const g=trial('wing',[[0,5.1]]);
  g.press('technique');advance(g,.14);g.hitHero(g.foes[0],58,'melee');
  assert.equal(g.p.hp,126);advance(g,1.62);assert(g.p.z<-102);
  assert.equal(g.drain().filter(e=>e.type==='damage').length,3);assert.equal(g.p.fp,49);
  assert.deepEqual(g.foes.map(a=>a.hp),[413]);
});
test('Northstar pierces in a straight line and respects cover',()=>{
  const g=trial('pike',[[0,5],[0,12],[2.67,6],[0,18]]);
  g.press('technique');advance(g,1.8);
  assert.deepEqual(g.foes.map(a=>a.hp),[417,417,500,500]);
  block(0,-106,1.4,4);
  try{
    for(const id of ['sword','pike']){
      const g=trial(id,[[0,3],[0,9]]);
      g.press('technique');advance(g,1.8);
      assert(g.foes[0].hp<500);assert.equal(g.foes[1].hp,500);
    }
  }finally{blocks.length=0;}
});
test('an interrupted windup spends focus but releases no attack',()=>{
  const g=trial('axe',[[0,3]]);
  g.press('technique');advance(g,.396);g.hitHero(g.foes[0],22,'melee');advance(g,1.43);
  assert.equal(g.p.fp,42);assert.equal(g.foes[0].hp,500);assert.equal(g.hazards.length,0);
});
test('a technique that defeats a boss immediately cancels all remaining hazards',()=>{
  const g=new Game();
  g.save.bells.push('west','east');g.save.loot.push('pike');g.equip('pike');
  Object.assign(g.p,{x:0,y:5.2,z:-97});advance(g,.08);g.boss.hp=1;
  g.press('technique');advance(g,.591);assert(g.battle);
  g.hazards.push({owner:g.boss,kind:'pool',delay:.063,t:0,radius:7,power:1,x:0,z:-98,y:5.2});
  advance(g,.531);assert(g.boss.dead);assert.equal(g.hazards.length,0);assert.equal(g.p.hp,126);
});
