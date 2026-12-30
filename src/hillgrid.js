import {min} from './math.js';

export const SIDE=24,W=14*SIDE+1,H=15*SIDE+1;
const cache=new Map();
// Grid indices are relative to the upper left corner of the patch. A
// coarse square which meets a finer neighbor grows only the vertices that
// the neighboring edge needs. The shared vertices use exactly the same
// heights and normals even when a patch changes resolution.
export function patchIndices(stride,left=stride,bottom=stride,right=stride,top=stride){
  const key=stride*65536+left*4096+bottom*256+right*16+top;
  if(cache.has(key))return cache.get(key);
  const a=[],idx=(x,z)=>z*W+x;
  for(let t=0;t<SIDE;t+=stride)for(let l=0;l<SIDE;l+=stride){
    const r=l+stride,b=t+stride;
    const dl=l?stride:min(stride,left),dr=r===SIDE?min(stride,right):stride;
    const dt=t?stride:min(stride,top),db=b===SIDE?min(stride,bottom):stride;
    if(min(dl,dr,dt,db)===stride){
      a.push(idx(l,t),idx(l,b),idx(r,b),idx(l,t),idx(r,b),idx(r,t));
      continue;
    }
    const c=idx(l+stride/2,t+stride/2);
    for(let k=t;k<b;k+=dl)a.push(c,idx(l,k),idx(l,k+dl));
    for(let k=l;k<r;k+=db)a.push(c,idx(k,b),idx(k+db,b));
    for(let k=b;k>t;k-=dr)a.push(c,idx(r,k),idx(r,k-dr));
    for(let k=r;k>l;k-=dt)a.push(c,idx(k,t),idx(k-dt,t));
  }
  const rel=Uint16Array.from(a);
  cache.set(key,rel);
  return rel;
}
