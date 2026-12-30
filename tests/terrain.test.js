import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SIDE,W,H,patchIndices} from '../src/hillgrid.js';
import {WX,windEdge,windFires,windPaths,windHeight,windRoad,stations} from '../src/windland.js';
import {placeCarrick} from '../src/carrick.js';
import {placeVillage} from '../src/village.js';
import {groves} from '../src/groves.js';
import {blocks,block,nearby,moveActor} from '../src/land.js';

test('every adaptive hillside combination has consistent winding and exactly matches its neighbors',()=>{
  let count=0;
  for(let stride of [1,2,4,8]){
    const steps=[1,2,4,8].filter(n=>n<=stride);
    for(const l of steps)for(const b of steps)for(const r of steps)for(const t of steps){
      const ids=patchIndices(stride,l,b,r,t);
      const edges=[new Set(),new Set(),new Set(),new Set()];
      let twice=0,base=0;
      for(let j=0;j<ids.length;j+=3){
        const x=ids[j]%W,z=Math.floor(ids[j]/W);
        const u=ids[j+1]%W,v=Math.floor(ids[j+1]/W);
        const w=ids[j+2]%W,h=Math.floor(ids[j+2]/W);
        const up=(v-z)*(w-x)-(u-x)*(h-z);
        assert(up>0);twice+=up;
      }
      for(const i of ids){
        const x=i%W,z=Math.floor(i/W);
        assert(x<=SIDE&&z<=SIDE);
        if(!x)edges[0].add(z);
        if(z===SIDE)edges[1].add(x);
        if(x===SIDE)edges[2].add(z);
        if(!z)edges[3].add(x);
      }
      for(const k of [l,b,r,t]){
        const edge=edges[base++];
        assert.equal(edge.size,SIDE/k+1);
        for(let i=0;i<=SIDE;i+=k)assert(edge.has(i));
      }
      assert.equal(twice,SIDE*SIDE*2);
      count++;
    }
  }
  assert.equal(count,354);
});

test('island fits the mesh and the perimeter drops into deep water',()=>{
  for(let i=0;i<W;i++)for(let j of [0,H-1])assert(windEdge(WX+i-7*SIDE,j-13*SIDE)<-.41);
  for(let j=0;j<H;j++)for(let i of [0,W-1])assert(windEdge(WX+i-7*SIDE,j-13*SIDE)<-.41);
});
test('abbey, village and trees leave the paths open to riders',()=>{
  const length=blocks.length;
  try{
    placeVillage();placeCarrick();
    for(let o of windFires)block(o.x,o.z,.637);
    const tree=groves();
    assert(tree.trees.length>180);
    for(const o of blocks.slice(length)){
      const d=windRoad(o.x-WX,o.z)-o.r;
      assert(d>.985,'Road obstructed at '+[o.x-WX,o.z,d].join(', '));
    }
    for(const path of windPaths){
      for(const [u,z] of path){
        const x=WX+u;
        assert(windEdge(x,z)>9.7);
        const a={x,z,y:windHeight(x,z),radius:.533};
        moveActor(a,0,0);
        assert.equal(a.x,x);assert.equal(a.z,z);
      }
    }
    for(const station of stations)assert(windRoad(station.x-WX,station.z)<1.12);
  }finally{blocks.length=length;}
});
test('the spatial index includes every possible contact and preserves the resolution order',()=>{
  const length=blocks.length;
  try{
    for(let i=0;i<120;i++)block(53*Math.sin(i),32*Math.cos(i),.243+i%6);
    for(let x=-54;x<54;x+=4.5)for(let z=-34;z<33;z+=6.3){
      const overlap=o=>Math.hypot(x-o.x,z-o.z)<o.r+16;
      assert.deepEqual(nearby(x,z).filter(overlap),blocks.filter(overlap));
    }
    assert.equal(nearby(3,5,21),blocks);
    const n=nearby(0,0).length;
    block(2,2,.61);
    assert.equal(nearby(0,0).length,n+1);
    blocks.pop();
    assert.equal(nearby(0,0).length,n);
  }finally{blocks.length=length;}
});
