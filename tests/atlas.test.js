import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {defaultSave,normalizeSave} from '../src/rules.js';
import {exportSave,importSave} from '../src/backup.js';
import {drops,vanes,lift,cage,sluice,cradle,ascent,descent,bearingTarget,starwell,homeward,shrines,bells,lanterns,realm,altar,summit} from '../src/land.js';
import {mapMark,chartPoint,chartWorld,regions} from '../src/map.js';
import {stations,dispatch,waystone,ford} from '../src/windland.js';
import {dist} from '../src/math.js';

test('chart projections match every shrine, bell, treasure and portal',()=>{
  const g=new Game();
  for(const p of [...shrines,...stations,dispatch,waystone,ford,...bells,...vanes,lift,cage,sluice,cradle,...drops,...lanterns,ascent,descent,starwell,homeward,altar,summit]){
    const layer=realm(p.x),pos=chartPoint(layer,p);
    assert(pos.x>19&&pos.x<881&&pos.y>19&&pos.y<881);
    assert(dist(p,chartWorld(layer,pos))<1e-8);
    assert(mapMark(g,layer,pos));
    assert(g.pin&&dist(p,g.pin)<1e-8);
    assert(!mapMark(g,layer,{x:7,y:8}));
    assert(g.pin&&dist(p,g.pin)<1e-8);
    assert(mapMark(g,layer,{x:pos.x+3,y:pos.y-3}));
    assert.equal(g.pin,null);
  }
  assert(g.drain().some(e=>e.type==='save'));
});
test('discovered charts and route pointers connect all five regions',()=>{
  const g=new Game();
  assert.deepEqual(regions(g),['march']);
  g.save.visited=true;
  assert.deepEqual(regions(g),['march','vault']);
  g.save.bells.push('east');
  assert.deepEqual(regions(g),['march','vault','rime']);
  g.save.bells.push('west');
  assert.deepEqual(regions(g),['march','vault','rime','kiln']);
  g.save.loot.push('reins');
  assert.deepEqual(regions(g),['march','vault','rime','kiln','mere']);
  assert.equal(bearingTarget(shrines[0],dispatch),waystone);
  assert.equal(bearingTarget(shrines[9],cradle),ford);
  assert.equal(bearingTarget(shrines[10],stations[0]),stations[0]);
  assert.equal(bearingTarget(shrines[0],cradle),lift);
  assert.equal(bearingTarget(shrines[6],summit),cage);
  assert.equal(bearingTarget(shrines[6],sluice),sluice);
  assert.equal(bearingTarget(shrines[4],altar),homeward);
  assert.equal(bearingTarget(shrines[3],summit),ascent);
  assert.equal(bearingTarget(shrines[1],lanterns[0]),descent);
  assert.equal(bearingTarget(shrines[1],summit),starwell);
  assert.equal(bearingTarget(shrines[4],summit),summit);
  assert.equal(bearingTarget(shrines[4],ascent),homeward);
  assert.equal(bearingTarget(shrines[1],altar),altar);
});
test('one marker survives a death, a fast travel, and a backup but ends with the cycle',()=>{
  const g=new Game({...defaultSave(),visited:true,shrines:['ridge','deep']});
  g.pin=lanterns[0];
  const destination={x:522,z:-22};
  g.spawn();assert.deepEqual(g.pin,destination);
  assert(g.travel('deep'));assert.deepEqual(g.pin,destination);
  const loaded=importSave(exportSave(g.save));
  const other=new Game(loaded);
  assert.deepEqual(other.pin,destination);
  other.reset(true);assert.equal(other.pin,null);
  other.restore(loaded);assert.deepEqual(other.pin,destination);
  other.reset();assert.equal(other.pin,null);
  const legacy=JSON.parse(exportSave(loaded));delete legacy.save.pin;
  assert.equal(importSave(JSON.stringify(legacy)).pin,null);
  for(const pin of [{x:300,z:0},{x:0,z:'0'},{x:520,z:-51},{x:1e90,z:0}]){
    const bad={...loaded,pin};
    assert.equal(normalizeSave(bad).pin,null);
    assert.throws(()=>importSave(JSON.stringify({game:'duskwake',save:bad})));
  }
});
