import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {dist} from '../src/math.js';
import {height,edge,AX,PX,FX,hitch,descent} from '../src/land.js';
import {importSave,exportSave} from '../src/backup.js';
import {nextCycle} from '../src/rules.js';
const go=(g,s,input={})=>{for(let i=0;i<Math.round(s*120);i++)g.step(1/120,input);};
function place(a,x,z){Object.assign(a,{x,z,y:height(x,z),speed:0,dir:0});}
function trial(){
  const g=new Game();
  g.foes=[];g.save.loot.push('reins');
  place(g.p,0,-13);g.press('ride');go(g,.58);return g;
}
test('meet the courier fox at the post, ride up and keep the reins through a save and the next cycle',()=>{
  const g=new Game();
  g.press('ride');assert(!g.p.riding);
  place(g.p,hitch.x-2.25,hitch.z);g.updatePrompt();assert.equal(g.prompt.kind,'fox');
  g.press('use');assert(g.p.riding&&g.p.action.kind==='mount');
  go(g,.59);assert(dist(g.p,hitch)<.019);
  assert.equal(g.p.saddle,1);assert(!g.p.action);
  assert.equal(g.prompt,null);
  g.press('ride');go(g,.36);assert(!g.p.riding);assert.equal(g.p.saddle,0);
  assert.deepEqual(g.save.loot,['reins']);
  const loaded=importSave(exportSave(g.save));assert.deepEqual(loaded,g.save);
  assert(!new Game(loaded).p.riding);assert(nextCycle(loaded).loot.includes('reins'));
});
test('a gallop builds speed, banks into turns and brakes on release',()=>{
  const g=trial(),p=g.p;
  go(g,.23,{z:-1,yaw:0,run:true});assert(p.speed>4&&p.speed<5.4);
  go(g,.65,{z:-1,yaw:0,run:true});assert(p.speed>13.7&&p.z<-20);
  assert.equal(p.st,100);assert(p.pace>0);
  go(g,.07,{x:1,yaw:0});assert(p.bank<-.06);
  go(g,.44,{x:1,yaw:0});assert(p.x>2.7&&p.speed<8.1&&p.speed>7.7);
  go(g,.37);assert.equal(p.speed,0);assert(Math.abs(p.bank)<.04);
  g.press('ride');go(g,.28);assert(!p.riding&&p.radius<.4&&p.saddle===0);
});
test('mounted bounds give dodge protection but do not grant repeated damage immunity',()=>{
  const g=trial(),p=g.p;
  g.press('roll');go(g,.183);
  assert(p.action.bound);
  g.hitHero({...p,z:p.z-1},26,'melee',{});
  assert.equal(p.hp,p.maxHp);assert(p.riding);
  go(g,.4);
  assert(p.z<-17.75);assert(!p.action);
  g.hitHero({...p,z:p.z-1},26,'melee',{});
  assert(!p.riding&&p.rideWait>4);
  go(g,.51);g.press('ride');assert(!p.riding);
  go(g,4.51);g.press('ride');assert(p.riding);
});
test('a riding jump carries momentum and lands on the surface',()=>{
  const g=trial(),p=g.p;
  const input={z:-1,yaw:0,run:true};go(g,.54,input);
  const from=p.z;g.press('jump');go(g,.384,input);
  assert(p.air&&p.riding&&p.y-height(p.x,p.z)>1.49);
  assert(p.speed>13);g.press('heavy');go(g,.42,input);
  assert(!p.action&&!p.air&&p.z<from-9.57);
  assert.equal(p.y,height(p.x,p.z));
});
test('speed increases both mounted attacks without charging or hitting twice',()=>{
  const strike=(key,speed)=>{
    const g=trial();
    const a=new Game().foes[0];
    place(a,0,speed?-19:-15);
    Object.assign(a,{hp:520,maxHp:520,dir:Math.PI,action:{kind:'stagger',duration:3,t:0}});
    g.foes=[a];g.p.speed=speed;g.press(key);
    go(g,.3,{z:speed?-1:0,run:true,heavy:true,yaw:0});
    assert(g.p.action.mounted&&!g.p.action.draw&&g.p.riding);
    go(g,.74,{z:speed?-1:0,run:true,heavy:true,yaw:0});
    assert.equal(g.drain().filter(e=>e.type==='damage').length,1);
    return 520-a.hp;
  };
  assert(strike('heavy',13.5)>strike('heavy',0));
  assert(strike('light',13.5)>strike('light',0));
});
test('a technique normally dismounts, but a rejected command preserves the current ride',()=>{
  const g=trial();g.p.fp=0;g.press('technique');go(g,.08);
  assert(g.p.riding&&!g.p.action);
  g.p.fp=75;g.press('technique');go(g,.12);
  assert(!g.p.riding);assert.equal(g.p.action.kind,'technique');
  assert.equal(g.p.fp,51);
});
test('the crossing stops a mounted jump at the seal and forbids another call',()=>{
  const g=trial(),p=g.p;
  place(p,0,-60);p.speed=13;g.press('jump');go(g,.91,{run:true,z:-1,yaw:0});
  assert(!p.riding&&!p.action&&!p.air);assert(p.z>=-64.4&&p.z<-62);
  assert.equal(p.y,height(p.x,p.z));g.press('ride');assert(!p.riding);
  for(const x of [AX,PX,FX]){
    place(p,x,0);g.press('ride');assert(!p.riding);
  }
  g.duel={boss:'keeper'};place(p,0,-34);g.press('ride');assert(!p.riding);
});
test('a passage and visits to Laine or a brazier release the fox without losing the reins',()=>{
  for(const [x,z,result] of [[descent.x,descent.z,'play'],[3.6,-29.4,'dialogue'],[-2.8,-32,'rest']]){
    const g=trial(),p=g.p;
    place(p,x,z);g.press('use');assert.equal(g.screen,result);
    if(result==='play')assert(g.underground);
    assert(!p.riding&&!p.saddle&&g.save.loot.includes('reins'));
  }
});
test('a running mount cannot leave solid ground even when steering into the edge',()=>{
  const g=trial(),p=g.p;
  go(g,6,{x:-1,run:true,yaw:0});
  assert(p.riding&&edge(p.x,p.z)>.33);
  assert.equal(p.y,height(p.x,p.z));
});
