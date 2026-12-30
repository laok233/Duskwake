import * as T from 'three';
import {group,V,Scenery,Batch} from './geometry.js';
import {height,block} from './land.js';
import {WX,windFires,waystone,ford,dispatch} from './windland.js';
import {seaSky,rollingHills} from './windscape.js';
import {pyre} from './architecture.js';
import {meadows} from './meadow.js';
import {switchMesh} from './detail.js';
import {rand} from './math.js';
import {courierGate,postLights,dispatches} from './post.js';
import {coastline} from './coast.js';
import {groves,plantGroves} from './groves.js';
import {placeCarrick,landmarks} from './carrick.js';
import {placeVillage,hamlets} from './village.js';

function build(env,r){
  const {root,props,s}=env;
  seaSky(root);
  const terrain=group(root);
  const landscape=rollingHills(terrain,r.cam),flowers=meadows(root);
  hamlets(env);landmarks(env);
  const forest=plantGroves(env),coast=coastline(root),post=dispatches(root);
  s.done();
  root.add(props);
  for(const o of props.children){
    o.geometry.computeBoundingSphere();
    o.userData.bounds=o.geometry.boundingSphere;
    o.updateMatrix();o.matrixAutoUpdate=false;
  }
  return (g,t,buf)=>{
    const p=g.p,simple=r.lightweight;
    for(const o of props.children){
      const d=o.userData,b=d.bounds;
      if(d.shadowOnly){o.visible=false;continue;}
      const dis=Math.hypot(p.x-b.center.x,p.z-b.center.z)-b.radius;
      const range=d.kind==='trim'?(simple?28:61):d.kind==='scree'?(simple?13:42):d.kind==='rock'?(simple?45:126):395;
      o.visible=dis<range;
      if(!o.visible&&r.windBaked)continue;
      const coarse=!!d.performance&&(simple||dis>78);
      if(d.coarse!==coarse||d.simple!==simple){
        switchMesh(o,simple,coarse);
        d.coarse=coarse;d.simple=simple;
      }
    }
    for(const o of root.children)if(o.userData.banner)o.geometry=o.userData.banner[+simple];
    for(const v of env.rotors){
      const far=simple||Math.hypot(p.x-v.x,p.z-v.z)>74;
      switchMesh(v.rotor,simple,far);
      v.rotor.rotation.z=t*v.speed+v.phase;
    }
    landscape(g,simple);flowers(g,simple);forest(g,simple);coast(g,t,buf,simple);post(g,t,buf);
  };
}
export function createWindmere(scene,r){
  const root=group(r.scene),props=group(root),s=new Scenery(props,44);
  root.visible=false;
  r.windProps=props;
  const env={root,props,s,r:rand(17237),fx:root,banner:scene.banner};
  const gate=new Scenery(r.world),leave=courierGate({s:gate},waystone,-Math.PI/2);
  gate.done();
  const enter=courierGate(env,ford,0);
  block(dispatch.x,dispatch.z,.414,2.1);
  placeVillage();placeCarrick();
  for(let fire of windFires)pyre(env,fire);
  env.forest=groves();
  let update;
  return (g,t,buf)=>{
    root.visible=g.mere;
    if(g.valley)postLights(g,t,buf,waystone,leave);
    if(g.mere)postLights(g,t,buf,ford,enter);
    if(!g.mere)return;
    if(!update)update=build(env,r);
    update(g,t,buf);
  };
}
