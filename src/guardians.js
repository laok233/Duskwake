import {PI,dist,project} from './math.js';
import {edge,height,blocked} from './land.js';

// Each guardian has a signature cast. Its timing uses the ordinary attack
// lifecycle, so a poise break during the wind-up cancels the entire cast.
export const iceMagic=a=>['savant','hart','oracle','owl','frost','zealot'].includes(a.type);
export function guardianMove(a,series,d,attack){
  switch(a.id){
    case 'moss':
      if(series%3===0)return attack('garland','cast',1.078,.207,.968,0,.931,1,0,{garland:true});
      break;
    case 'rusk':
      if(series%3===0)return attack('sails','sweep',.972,.323,.87,3.717,.917,2.489,1.634,
        {ranged:4,fan:PI/2});
      break;
    case 'talus':
      if(series%3===0)return attack('standard','thrust',1.047,.31,.917,3.932,1.21,.747,Math.min(3.21,Math.max(1.81,d-1.6)),
        {wave:.724,unparryable:true});
      break;
    case 'olm':
      if(series%3===0)return attack('furrow','smash',1.17,.216,.78,3.43,1.15,1.09,.831,
        {fault:true,unparryable:true});
      if(series%3===2&&d<4)return attack('hook','thrust',.578,.181,.722,3.41,.917,.898,1.14);
      break;
    case 'knell':
      if(series%3===0)return attack('refraction','sweep',1.017,.249,.874,3.597,.834,1.62,1.162,
        {ranged:4,fan:.462});
      break;
    case 'tutor':
      if(series%3===0)return attack('undertow','cast',1.144,.148,.927,0,1.058,1,0,
        {wave:1,undertow:true});
      break;
    case 'scribe':
      if(series%2===0&&d>3)return attack('moonrise','cast',.98,.259,.917,0,.912,1,0,{wall:true});
      break;
  }
}
function pool(g,a,p,radius,delay,power){
  if(edge(p.x,p.z)<.11||blocked(a,p,.027,true))return;
  g.hazards.push({...p,y:height(p.x,p.z),kind:'pool',owner:a,radius,t:0,delay,power});
}
export function castPattern(g,a,ac){
  if(ac.garland){
    // Leave the two exits along the caster's line open until the central
    // bloom. An alert rider can cross either gap before it closes.
    const {x,z}=g.p;
    for(const side of [-1,1])for(let i=-1;i<=1;i++)
      pool(g,a,project(x,z,a.dir+side*PI/2+i*.792,3.23),1.312,.613+Math.abs(i)*.143,.74);
    pool(g,a,{x,z},1.84,1.23,.986);
    g.sound('magic',a,.843,.89);
  }
  if(ac.fault){
    // Four staggered eruptions along the hammer's line of impact.
    g.emit('shake',{intensity:.121});g.sound('slam',a,.724);
    for(let i=0;i<4;i++)pool(g,a,project(a.x,a.z,a.dir,2.77+2.18*i),1.236,.588+.176*i,.756);
  }
  if(ac.wall){
    // Freeze the location at release. Moving towards or away from the caster
    // beats circling along the wall.
    const center=project(a.x,a.z,a.dir,dist(g.p,a));
    for(let i=-2;i<=2;i++)pool(g,a,project(center.x,center.z,a.dir+PI/2,i*2.35),1.228,.975,.902);
    g.sound('magic',a,.926);
  }
  if(ac.undertow){
    // Leave room to recover stamina and jump again after the leading ripple.
    g.hazards.push({x:a.x,y:a.y,z:a.z,owner:a,t:-1.097,radius:.4,kind:'wave',power:.857});
  }
}
