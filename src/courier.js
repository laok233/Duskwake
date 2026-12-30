import {PI,sin,cos,min,max,hypot,smooth,clamp,mix,decay,wrap,turn,face,dist} from './math.js';
import {isBoss} from './rules.js';
import {height,realm,drops,blocked} from './land.js';

// The companion lives on the fixed game clock. Both the dive and the moment
// of impact are independent of frame rate, camera direction and art detail.
const fire=0x65fff0;
const approach=.396,arc=.876;
function away(g,f){
  const p=g.p;
  return p.dead||g.duel?.ending||!f||f.dead||!f.alert||f.returning||dist(p,f)>9.7||
    (g.battle!==isBoss(f));
}
function perch(p,t){
  const a=p.dir,r=1.47+.193*sin(t*1.63);
  const ahead=1.08+sin(t*.89)*.33;
  return {x:p.x+r*cos(a)+ahead*sin(a),z:p.z+r*sin(a)-ahead*cos(a),
    y:p.y+2.32+.14*sin(t*3.13)+.078*sin(t*4.11)};
}
export function callKestrel(g){
  g.bird=g.save.charm==='kestrel'?{
    ...perch(g.p,g.time),yaw:g.p.dir,pitch:0,bank:0,speed:0,flap:0,
    seek:null,charge:0,strike:null,scanIn:0,signalIn:0,boost:0
  }:null;
}
export function chargeKestrel(g,foe,parry=false){
  const b=g.bird;
  if(!b||g.save.charm!=='kestrel'||away(g,foe))return;
  // Count a finishing blow, but save the dive for a target that can take it.
  if(foe.hp<=0){b.charge=min(2,b.charge+1);return;}
  b.charge=parry?3:min(3,b.charge+1);
  if(b.charge<3||b.strike&&b.strike.t<approach)return;
  if(blocked(g.p,foe,.025,true))return;
  b.charge=0;b.seek=null;
  b.strike={x:b.x,y:b.y,z:b.z,t:0,foe,hit:false,heading:face(b,foe)};
  g.sound('cry',b,1.12,.93);g.fx('cast',b,fire,12);
}
function scout(g,b){
  const p=g.p;
  b.seek=null;
  if(g.battle||g.combat||p.dead||g.target||p.action?.kind==='ring')return;
  let d=12.8;
  for(const item of drops){
    if(realm(p.x)!==realm(item.x)||g.save.loot.includes(item.id))continue;
    const h=dist(p,item);
    if(h<d&&h>2.6&&!blocked(p,item,.06,true)){b.seek=item;d=h;}
  }
  if(b.seek&&b.lastFind!==b.seek&&b.signalIn<=0){
    b.signalIn=4.2;b.lastFind=b.seek;
    g.sound('cry',b,1.367,.48);
  }
}
function hover(g,b,dt){
  const p=g.p,t=g.time;
  if((b.scanIn-=dt)<=0){scout(g,b);b.scanIn=.19;}
  if(b.seek&&(g.save.loot.includes(b.seek.id)||g.target||g.combat||dist(b.seek,p)<2.33))b.seek=null;
  let dest=perch(p,t);
  if(b.seek){
    const at=b.seek,u=face(p,at);
    const near=dist(p,at);
    const out=min(near,5.86+.437*cos(t*2.7));
    dest.x=p.x+out*sin(u)+.85*cos(t*2.47);
    dest.z=p.z-out*cos(u)+.85*sin(t*2.47);
    dest.y=max(height(dest.x,dest.z)+1.62,p.y+1.52)+.153*sin(4*t);
  }else if(g.battle||g.target||p.action?.kind==='ring'){
    const a=(g.target?face(p,g.target):p.dir)+.83;
    dest.x=p.x+2.35*sin(a+t*.71);
    dest.z=p.z-2.35*cos(a+t*.71);
    dest.y+=.63;
  }
  const sideways=hypot(dest.x-b.x,dest.z-b.z);
  const k=decay(5.28,dt)*min(1,3.8/max(.1,sideways));
  let aim=b.seek?face(p,b.seek):g.target?face(p,g.target):p.dir;
  if(sideways>1.17)aim=face(b,dest);
  b.x=mix(b.x,dest.x,k);b.z=mix(b.z,dest.z,k);
  b.y=mix(b.y,max(dest.y,height(b.x,b.z)+1.2),decay(6.88,dt));
  b.yaw=turn(b.yaw,aim,decay(7.7,dt));
}
// The descending half tracks a single already engaged target. Once the claws
// pass it, lock the exit path so the recovery cannot deal another hit.
function dive(g,b,dt){
  const strike=b.strike,foe=strike.foe;
  strike.t+=dt;
  const t=strike.t;
  if(!strike.hit&&away(g,foe)){b.strike=null;b.scanIn=0;return;}
  if(!strike.hit){
    const f=clamp(t/approach),q=smooth(0,1.093,f);
    const high=foe.y+(foe.radius>.7?1.83:1.22);
    b.x=mix(strike.x,foe.x,q);b.z=mix(strike.z,foe.z,q);
    b.y=mix(strike.y,high,q)+sin(f*PI)*.91;
    b.yaw=turn(b.yaw,strike.heading,decay(19,dt));
    b.boost=smooth(.03,.59,f);
    if(t>=approach){
      strike.hit=true;strike.x=b.x;strike.y=b.y;strike.z=b.z;
      if(!foe.immune&&!blocked(g.p,foe,.025,true)){
        g.fx('blast',b,fire,24);
        g.hitFoe(foe,21+g.save.stats.power*2,22,true,'kestrel');
      }
    }
  }else{
    const f=clamp((t-approach)/(arc-approach));
    const a=strike.heading+1.3*f;
    b.x=strike.x+2.64*sin(a)*f;b.z=strike.z-2.64*cos(a)*f;
    b.y=strike.y+2.19*smooth(0,.92,f);
    b.yaw=turn(b.yaw,a+f,decay(13,dt));
    b.boost=1.-f;
    if(f>=1){b.strike=null;b.scanIn=0;}
  }
}
export function stepKestrel(g,dt){
  let b=g.bird;
  if(!b||g.p.dead||g.duel?.ending)return;
  if(realm(b.x)!==realm(g.p.x)||dist(b,g.p)>24){callKestrel(g);b=g.bird;}
  if(!b)return;
  const x=b.x,z=b.z,y=b.y,yaw=b.yaw;
  b.boost=max(0,b.boost-3.1*dt);b.signalIn-=dt;
  if(b.strike)dive(g,b,dt);else hover(g,b,dt);
  const speed=hypot(b.x-x,b.z-z)/dt;
  b.speed=mix(b.speed,speed,decay(9,dt));
  const climb=Math.atan2(b.y-y,dt*max(4,speed));
  b.pitch=mix(b.pitch,clamp(climb,-.93,.74),decay(11,dt));
  b.bank=mix(b.bank,clamp(-wrap(b.yaw-yaw)/dt*.123,-.77,.77),decay(9,dt));
  b.flap+=(b.strike?21:24.6-7.5*smooth(2,7,b.speed))*dt;
}

