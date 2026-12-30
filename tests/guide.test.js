import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enemies} from '../src/land.js';
import {Game} from '../src/game.js';
import {pagesFor,study,firstPage,seekMove} from '../src/guide.js';
import {defaultSave,normalizeSave,nextCycle} from '../src/rules.js';
import {importSave,exportSave} from '../src/backup.js';

test('a fresh guide has the sentry and reveals foes after lock-on, combat, or a boss entrance',()=>{
  const g=new Game();
  assert.deepEqual(pagesFor(g.save).map(o=>o.id),['loner']);
  const a=g.foes.find(v=>v.id==='vigil');
  Object.assign(g.p,{x:a.x,y:a.y,z:a.z+2.6});
  g.toggleLock(0);assert.equal(g.lock,'vigil');assert.equal(firstPage(g),'vigil');
  g.toggleLock(0);g.observe(a);assert.deepEqual(g.save.encounters,['vigil']);
  g.hitFoe(g.foes.find(e=>e.id==='watch'),23,11,true,'spell');
  assert.equal(firstPage(g),'watch');
  assert(!pagesFor(g.save).some(o=>o.id==='keeper'));
  g.startBoss();assert.equal(firstPage(g),'keeper');
  const before=structuredClone(g.save.encounters);
  g.spawn(false);assert.deepEqual(g.save.encounters,before);
  assert.deepEqual(importSave(exportSave(g.save)).encounters,before);
  g.reset(true);assert.deepEqual(g.save.encounters,before);
  g.reset();assert.equal(pagesFor(g.save).length,1);
});
test('all examples point to the named move and preserve the live actors and quest',()=>{
  const g=new Game();
  for(const a of g.foes)g.observe(a);
  const pages=pagesFor(g.save),original=structuredClone(g.foes),journey=structuredClone(g.save);
  assert.equal(pages.length,enemies.length);
  assert.equal(new Set(pages.map(o=>o.name)).size,pages.length);
  const types=new Set();let count=0;
  for(const a of g.foes){
    const first=study(g,a.id);
    assert(first.n>=2);
    const titles=new Set();
    for(let i=0;i<first.n;i++){
      const s=study(g,a.id,i),m=s.move;
      assert.equal(s.kind,m.kind);
      assert.equal(s.actor.action,m);
      assert.equal(s.name,a.name);assert.equal(s.health,a.maxHp);
      assert.equal(s.poise,a.maxPoise);assert.equal(s.amber,a.worth);
      assert(s.tip.length>40&&s.story.length>40&&s.title&&s.place);
      assert(m.wind>.1&&m.active>0&&m.duration>m.wind+m.active);
      assert.equal(seekMove(m,-1),'Windup');assert.equal(m.t,0);
      assert.equal(seekMove(m,(m.wind+m.active*.5)/m.duration),m.reach?'Strike':'Cast');
      assert.equal(seekMove(m,2),'Recovery');assert.equal(m.t,m.duration);
      titles.add(s.title);types.add(s.kind);count++;
    }
    assert.equal(titles.size,first.n);
  }
  assert.equal(count,92);assert(types.size>32);
  assert.deepEqual(g.foes,original);assert.deepEqual(g.save,journey);
});
test('timings, health and amber reflect difficulty and pilgrimage',()=>{
  const base=study(new Game(),'keeper');
  const story=study(new Game(undefined,{difficulty:'story'}),'keeper');
  const third=study(new Game({...defaultSave(),cycle:3}),'keeper');
  assert(story.move.wind>base.move.wind&&story.move.duration>base.move.duration);
  assert(third.health>base.health&&third.amber>base.amber);
  assert.equal(third.poise,base.poise);
});
test('old saves populate missing pages and invalid guide IDs are rejected on import',()=>{
  const old=JSON.parse(exportSave({...defaultSave(),slain:['salt','ash']}));
  delete old.save.encounters;
  const s=importSave(JSON.stringify(old));
  assert.deepEqual(pagesFor(s).map(o=>o.id),['loner','ash','salt']);
  assert.deepEqual(nextCycle(s).encounters,['salt','ash']);
  old.save.encounters=['tutor','tutor',23,'unknown',null];
  assert.throws(()=>importSave(JSON.stringify(old)));
  assert.deepEqual(normalizeSave(old.save).encounters,['tutor']);
});
