import {makeDrake,poseDrake} from './drake.js';
import {makeOwl,poseOwl} from './owl.js';
import {makeHart,poseHart} from './hart.js';
import {makeKnight} from './armour.js';
import {animate} from './animation.js';

// Field actors and guide examples share every mesh and pose definition.
// Each scene owns a separate skeleton so the study never poses a live enemy.
const creatures={drake:[makeDrake,poseDrake],owl:[makeOwl,poseOwl],hart:[makeHart,poseHart]};
const humanoids={savant:'oracle',frost:'oracle',zealot:'warden'};
export function makeActor(parent,a){
  const rig=creatures[a.type];
  return rig?rig[0](parent):makeKnight(parent,humanoids[a.type]||a.type,a.armor||'oath',a.id);
}
export function poseActor(model,a,time,visibility=1,ride=null){
  const rig=creatures[a.type];
  if(!rig)return animate(model,a,time,visibility,ride);
  rig[1](model,a,time);
  model.m.uniforms.fade.value*=visibility;
}
