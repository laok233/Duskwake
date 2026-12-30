import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultSave,normalizeSave} from '../src/rules.js';
import {importSave,exportSave,MAX_BACKUP_SIZE} from '../src/backup.js';
import {Game} from '../src/game.js';

test('a late-game backup keeps all gear, progression, statistics and dropped amber',()=>{
  const save={...defaultSave(),cycle:3,gear:'axe',charm:'sun',knot:true,met:true,visited:true,
    loot:['axe','bottle','heart','spirit','ember'],spell:'ember',checkpoint:'deep',
    shrines:['ridge','fork','steps','deep'],bells:['east','west'],slain:['salt','ash','tutor','knell','hart','keeper'],
    lamps:['tide','glass'],amber:145,drop:{x:542,z:-18.5,amount:960},won:true};
  save.counters.time=13.77754;
  save.stats.vigor=4;
  assert.deepEqual(importSave(exportSave(save)),save);
  const g=new Game();
  g.pin={x:3,z:-5};g.restore(importSave(exportSave(save)));
  assert.equal(g.screen,'play');assert.equal(g.pin,null);assert(g.underground&&g.boss.dead);
  assert.equal(g.p.weapon,'axe');assert.equal(g.p.flasks,5);assert.equal(g.p.hp,198);
  assert(g.drain().some(e=>e.type==='save'));
  g.reset(true);assert.deepEqual(importSave(exportSave(g.save)),g.save);
});
test('incorrect types, unexpected keys, incomplete quests and malformed files cannot replace saves',()=>{
  const check=values=>assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save:{...defaultSave(),...values}})));
  for(const values of [{version:2},{loot:['bogus']},{loot:[{}]},{amber:-1},{amber:'1'},{bells:['west']},
    {won:true},{checkpoint:'deep'},{spell:'ember'},{gear:'wing'},{shrines:['steps','ridge']},
    {stats:{vigor:0}},{charm:'toString'},{lamps:['tide','glass']},{other:0},{drop:{x:700,z:0,amount:19}}])check(values);
  for(const text of ['{}','{not json',null,' '.repeat(MAX_BACKUP_SIZE+1)])assert.throws(()=>importSave(text));
  const recovered=normalizeSave({version:1,gear:{toString:0},loot:[{},'heart','heart'],charm:'__proto__',drop:{x:1e95,z:1,amount:27}});
  assert.equal(recovered.gear,'sword');assert.equal(recovered.charm,null);
  assert.deepEqual(recovered.loot,['heart']);assert.equal(recovered.drop,null);
});
