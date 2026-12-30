import {PI,TAU,sin,abs,min,max,smooth,mix,decay,wrap,turn,move,face,dist} from './math.js';
import {height,hitch} from './land.js';
import {attack} from './moves.js';

export const canRide=g=>!g.duel&&!g.battle&&(g.mere||g.valley&&(g.p.z>-62.4||abs(g.p.x)>10));
const emerald=0x70edcb;

export function leaveSaddle(g,thrown=false,instant=false){
  const p=g.p;
  if(!p.riding&&!p.saddle)return;
  p.riding=false;p.radius=.372;p.speed=min(p.speed,4.2);p.bank=0;
  if(instant)p.saddle=0;
  if(thrown){
    p.rideWait=4.75;
    g.msg('Thrown from the saddle','Bracken will return in a few seconds.',1.61);
  }
  g.fx('dust',p,0xd4ac76,12);g.fx('collect',p,emerald,19);
  g.sound('evade',p,.69,.76);
}
export function callFox(g,first=false){
  const p=g.p;
  if(p.action||p.dead||g.screen!=='play')return false;
  if(p.riding){leaveSaddle(g);return true;}
  if(!g.save.loot.includes('reins')){
    g.msg('A courier’s trail','Look for the saddle fox beside Laine at Pilgrim’s Rest.');
    return false;
  }
  if(!canRide(g)){
    g.msg('Bracken waits outside','Ride on the valley roads and in open country.');
    return false;
  }
  if(p.rideWait>0){
    g.msg('Bracken is recovering',Math.ceil(p.rideWait)+' s',1.14);return false;
  }
  p.riding=true;p.radius=.532;p.saddle=p.saddle||0;p.bank=0;p.pace=0;
  p.action={kind:'mount',t:0,duration:first?.515:.426,arrive:first};p.block=false;g.buffer=null;
  g.fx('collect',p,emerald,32);g.fx('dust',p,0xd4ac76,9);g.sound('call',p,1.14,.91);
  if(first)g.emit('hint',{text:'Bracken'});
  return true;
}
export function mountedStrike(p,wp,heavy){
  const fast=smooth(4,11.38,p.speed);
  const reach=wp.reach+(heavy?.71:.485);
  const time=wp.time;
  if(heavy){
    return attack('heavy',p.weapon==='pike'?'thrust':'smash',.36*time,.232*time,.446*time,
      reach,1.58+.59*fast,p.weapon==='pike'?.821:1.291,0,{mounted:true,poise:wp.poise*(2.08+fast*.58)});
  }
  return attack('light','sweep',.176*time,.212*time,.268*time,
    reach,1+.176*fast,1.91,0,{mounted:true,poise:wp.poise*1.123,stage:0});
}
// Mounted movement follows the same camera-relative input as footwork.
// The body banks toward a new heading. Slow on a sharp turn so the paws
// do not appear to skate and the rider can double back in a narrow lane.
export function rideStep(g,dt,axis,len,running,ac){
  const p=g.p;
  const bound=ac?.bound,mount=ac?.kind==='mount';
  const stopped=mount||bound||ac?.kind==='broken'||ac?.kind==='stagger';
  if(mount&&ac.arrive){
    // Step up to the saddle from the edge of the interaction radius.
    const d=dist(p,hitch);
    if(d>.012)g.translate(p,face(p,hitch),min(d,dt*d/max(dt,.34-ac.t)));
  }
  const free=axis!==null&&!stopped;
  const aim=bound?ac.direction:free?axis:g.target?face(p,g.target):p.dir;
  const yaw=wrap(aim-p.dir);
  const speedScale=p.block?.57:ac?.kind==='heal'||ac?.kind==='cast'?.69:1;
  const top=running?13.92:7.96;
  const active=min(1,p.speed/9);
  p.dir=wrap(turn(p.dir,aim,decay(bound?21:mix(24,11.6,active),dt)));
  p.bank=mix(p.bank,-.232*sin(yaw)*active,decay(6.47,dt));
  const target=stopped?0:len*speedScale*top*(1-.69*smooth(.762,2.77,abs(yaw)));
  p.speed=move(p.speed,target,(p.speed>target?34.4:21.3)*dt);
  if(bound)p.speed=0;
  const d=p.speed*dt;
  const previous=p.pace;
  p.pace+=TAU*d/mix(2.06,5.08,smooth(4.1,13.4,p.speed));
  p.moveAngle=0;p.moveDir=p.dir;
  if(d>.0001){
    const fromX=p.x,fromZ=p.z;
    g.translate(p,p.dir,d);
    if(abs(p.x-fromX)+abs(p.z-fromZ)<.00001)p.speed=0;
    else g.hasMoved=true;
    if(!p.air&&Math.floor(p.pace/PI)!==Math.floor(previous/PI)&&p.stepCd<=0){
      const fast=p.speed>8.3;
      g.sound('paws',p,fast?1.13:.906,fast?.74:.53);
      if(fast)g.fx('dust',p,0xd3c09d,4);
      p.stepCd=.108;
    }
  }
  if(!canRide(g)){
    // The high crossing is for foot travel. Finish any jump on solid
    // ground here so a shortcut cannot carry a rider into a sealed arena.
    if(p.air||bound||mount){p.air=false;p.y=height(p.x,p.z);p.action=null;}
    leaveSaddle(g);
    g.msg('The High Crossing','Bracken waits in the valley.',2.4);
  }
}
