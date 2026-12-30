import {PI,TAU,abs,sin,cos,max,min,smooth,clamp,dist,face,wrap} from './math.js';
import {vents,kilnDeck,blocked} from './land.js';
import {isBoss} from './rules.js';

export const ventPeriod=4.5;
export const ventWarning=1.36,ventFire=.728;
export function ventState(t,j){
  const u=(t+ventPeriod-j*.947)%ventPeriod;
  const live=u>=ventWarning&&u<ventWarning+ventFire;
  const power=live?smooth(ventWarning,ventWarning+.09,u)*smooth(ventWarning+ventFire,ventWarning+ventFire-.123,u):0;
  return {u,live,power,heat:u>=ventWarning+ventFire?0:smooth(0,ventWarning,u)};
}
export function stepVents(g,dt){
  const p=g.p;
  if(!g.save.sluice||p.z> -26||p.z< -48||g.battle||p.dead)return;
  g.tips('vents','Watch the grates. Wait for the fire to fade or roll through it.');
  for(let j=0;j<vents.length;j++){
    const z=vents[j],d=abs(p.z-z);
    if(d>12)continue;
    const {u,live}=ventState(g.time,j);
    const origin={x:p.x,z,y:kilnDeck};
    if(u>=ventWarning&&u-dt<ventWarning)g.sound('vent',origin,1-.08*j,.62);
    if(!live||d>.74||p.y-kilnDeck>.74)continue;
    // Spend a single pulse per crossing, including a successful dodge. Standing
    // inside until the next steam cycle costs health again.
    const n=Math.floor((g.time+ventPeriod-j*.947)/ventPeriod);
    if(g.burnt[j]===n)continue;
    g.burnt[j]=n;g.hitHero(origin,24,'wave');
  }
}
export function drakeMove(a,series,d,move){
  const hot=a.phase===2;
  if(series%5===0||series%5===3&&hot){
    return move('breath','cast',hot?1.09:1.35,hot?1.95:1.73,.8,0,1.24,0,0,
      {breath:true,sign:(series%2===0?1:-1)*(hot?-1:1),spread:hot?1.45:1.13});
  }
  if(d>7||series%5===1)return move('pounce','smash',1.198,.248,.869,4.75,1.19,1.37,min(11.25,max(1.3,d-2.7)),{unparryable:true,wave:hot?.89:0});
  if(series%5===2)return move('coil','sweep',1.013,.585,.749,5.91,.952,PI,0,{unparryable:true,low:true});
  if(hot&&series%5===4)return move('cinders','cast',.869,.27,.68,0,1,1,0,{rain:8});
  return move('snap','thrust',.589,.173,.51,4.91,.837,1.12,1.43,{combo:series%2===1});
}
export function coilTurn(ac){
  return -.846*smooth(0,ac.wind*.816,ac.t)*smooth(ac.duration,ac.wind+ac.active,ac.t)
    +TAU*clamp((ac.t-ac.wind)/ac.active);
}
export function tailContact(a,p,ac){
  const bearing=face(a,p)-a.dir;
  return abs(wrap(bearing-PI+coilTurn(ac)))<.46+.64/max(1,dist(a,p));
}
export function fireAngle(ac){
  return ac.sign*ac.spread*(2*clamp((ac.t-ac.wind)/ac.active)-1);
}
// The rendered fire and its collision share an angular sweep. A player can
// stand under the jaw, slip around the flank or roll through the advancing edge.
export function flameStep(g,a,ac){
  const t=ac.t-ac.wind;
  if(t<0||t>=ac.active||ac.scorched)return;
  const p=g.p,d=dist(p,a),u=wrap(face(a,p)-a.dir-fireAngle(ac));
  if(d<3.36||d>16.33||cos(u)<0||abs(sin(u))*d>.617+.077*d)return;
  ac.scorched=true;
  g.hitHero(a,a.damage*ac.power,'wave');
}
export function breakWard(g){
  const p=g.p;
  p.ward=0;p.immune=.59;
  g.fx('blast',{...p,y:p.y+1.24},0xffbd68,58);
  g.sound('break',p,1.14);g.flash('gold',.22);g.emit('shake',{intensity:.054});
  g.msg('Drake ward','The scales absorbed the blow.',1.63);
  const power=p.wardPower;
  for(const a of g.foes){
    if(a.dead||isBoss(a)!==g.battle||dist(p,a)>4.68||blocked(p,a,.03,true))continue;
    g.hitFoe(a,power,31,true,'mantle');
    if(g.duel?.ending)break;
  }
}

