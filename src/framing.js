import {PI,TAU,cos,min,max} from './math.js';

// Project the swept silhouette of the motion onto a turntable. Storing only
// the farthest point in each narrow angular sector makes rotation inexpensive.
// All vertices share the same vertical axis as the guide's orthographic camera.
const sectors=192;
export function silhouette(model,move,pose){
  const reach=new Float32Array(sectors);
  let bottom=Infinity,top=-Infinity;
  function collect(mesh){
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2];
      const u=m[0]*x+m[4]*y+m[8]*z+m[12];
      const v=m[1]*x+m[5]*y+m[9]*z+m[13];
      const w=m[2]*x+m[6]*y+m[10]*z+m[14];
      bottom=min(bottom,v);top=max(top,v);
      const k=Math.round(Math.atan2(w,u)*sectors/TAU+sectors*.5)%sectors;
      reach[k]=max(reach[k],u*u+w*w);
    }
  }
  const {wind,active,duration}=move;
  const times=[0];
  const sample=(from,to,n)=>{
    for(let i=1;i<=n;i++)times.push(from+(to-from)*i/n);
  };
  // Sample the hand and weapon most densely as the strike begins. Long
  // casts and dives need extra samples across the whole active interval.
  sample(0,wind*.72,6);
  sample(wind*.72,wind,9);
  sample(wind,wind+active,max(9,Math.ceil(active*13)));
  sample(wind+active,duration,9);
  for(const t of times){
    pose(t);
    model.unit.updateMatrixWorld(true);
    model.unit.traverseVisible(collect);
  }
  return {bottom,top,reach:reach.map(v=>Math.sqrt(v))};
}
export function shot(bounds,angle){
  let x0=0,x1=0;
  bounds.reach.forEach((rad,i)=>{
    const x=rad*cos(i*TAU/sectors-PI-angle);
    x0=min(x0,x);x1=max(x1,x);
  });
  return {x:(x0+x1)*.5,y:(bounds.bottom+bounds.top)*.5,
    half:max(bounds.top-bounds.bottom,x1-x0)*.541};
}
