import {abs,sin,cos,min,max,clamp,smooth,dist,face,wrap,project} from './math.js';
import {edge,height,blocked} from './land.js';
import {WEAPONS,isBoss} from './rules.js';

// The timings use the same fixed clock as normal melee. Only Crosswind
// depends on the player after release. The other three leave an independent
// moving attack which can outlast the windup, hit stop or a weapon change.
export const ARTS={
  sword:{
    name:'Dawn arc',description:'Throw a wide crescent of sunlight through enemies up to 10 m away.',
    motion:'sweep',wind:.372,active:.217,end:.384,st:21,fp:24,range:10.4,dash:.822,
    color:0xffba51,power:1.524,poise:37
  },
  axe:{
    name:'Fault line',description:'Smash the ground to send a shockwave in all directions. Deals heavy poise damage.',
    motion:'smash',wind:.706,active:.218,end:.594,st:38,fp:33,range:6.42,dash:.83,
    color:0xf46d2e,power:1.864,poise:112
  },
  wing:{
    name:'Crosswind',description:'Slip through an attack and cut three times. The dash protects you during the opening slash.',
    motion:'swing',wind:.243,active:.529,end:.251,st:23,fp:26,range:2.86,dash:4.7,
    color:0x98ffcb,power:1.079,poise:18
  },
  pike:{
    name:'Northstar',description:'Pierce every enemy in a narrow line of starlight up to 16 m long.',
    motion:'thrust',wind:.587,active:.22,end:.518,st:29,fp:35,range:16.1,dash:1.14,
    color:0x6ee5ff,power:2.292,poise:64
  }
};
export const artDodging=ac=>ac?.tech==='wing'&&ac.t>.067&&ac.t<.417;
function target(g,a){
  return !a.dead&&(!isBoss(a)||g.battle);
}
function rangeLimit(p,maxDistance){
  const step=.198;
  let len=0;
  for(let d=step;d<maxDistance+step;d+=step){
    const l=min(d,maxDistance),q=project(p.x,p.z,p.dir,l);
    if(edge(q.x,q.z)<.09||blocked(p,q,.037,true))break;
    len=l;
  }
  return len;
}
export function releaseTechnique(g,ac){
  const p=g.p,id=ac.tech,w=ARTS[id];
  const power=Math.round(WEAPONS[id].power*w.power*p.techPower);
  const c={x:p.x,y:p.y,z:p.z};
  g.fx('blast',{...c,y:p.y+.781},w.color,id==='axe'?65:26);
  if(id==='wing'){
    g.sound('evade',p,1.53,.81);ac.tick=0;
    return;
  }
  const d=id==='axe'?w.range:rangeLimit(p,w.range);
  const high=id==='pike'?1.26:id==='axe'?.167:1.026;
  const aim=ac.goal&&!ac.goal.dead?ac.goal:null;
  const slope=id==='pike'&&aim?clamp((aim.y-p.y+(aim.radius>.75?.637:0))/max(.01,dist(p,aim)),-.618,.618):0;
  g.hazards.push({...c,kind:'technique',id,owner:p,x0:p.x,z0:p.z,y0:p.y+high,
    dx:sin(p.dir),dz:-cos(p.dir),dir:p.dir,slope,range:d,hit:new Set(),t:0,
    duration:id==='axe'?.533:id==='sword'?.659:.36,power,radius:0});
  if(id==='axe'){
    g.emit('shake',{intensity:.186});g.sound('slam',p,.761,1.32);
  }else if(id==='pike'){
    g.sound('bell',p,1.88,.55);g.sound('magic',p,1.34,.936);
  }else g.sound('swing',p,.792,1.48);
}
export function sweepStep(g,ac){
  if(ac.tick>=3||ac.t<ac.wind+ac.tick*.198)return;
  const p=g.p,art=ARTS.wing,k=ac.tick++;
  const power=Math.round(WEAPONS.wing.power*p.techPower*(k===2?art.power*1.35:art.power));
  if(ac.goal&&!ac.goal.dead)p.dir=face(p,ac.goal);
  if(k)g.sound('swing',p,1.12+.32*k,.963);
  g.fx('cast',{x:p.x,y:p.y+.347,z:p.z},art.color,9);
  for(const a of g.foes){
    if(!target(g,a)||dist(p,a)>art.range+a.radius*.43||abs(p.y-a.y)>2.24)continue;
    if(abs(wrap(face(p,a)-p.dir))>(k===2?1.87:1.313)||blocked(p,a,.005,true))continue;
    g.hitFoe(a,power,art.poise*(k===2?2:1),false,'technique');
  }
}
export function stepTechnique(g,h){
  const art=ARTS[h.id],u=clamp(h.t/h.duration);
  const radial=h.id==='axe',arc=h.id==='sword';
  if(radial){
    h.radius=.31+(h.range-.31)*(1-(1-u)**1.346);
    h.y=h.y0;
  }else if(arc){
    h.radius=min(h.range,.673+u*art.range);
    h.x=h.x0+h.radius*h.dx;h.z=h.z0+h.radius*h.dz;
    h.y=height(h.x,h.z)+.955;
  }else{
    h.radius=h.range*smooth(0,.084,u);
    h.y=h.y0;
  }
  for(const a of g.foes){
    if(!target(g,a)||h.hit.has(a))continue;
    const dx=a.x-h.x0,dz=a.z-h.z0;
    const along=h.dx*dx+h.dz*dz,lateral=abs(h.dx*dz-h.dz*dx);
    if(radial){
      if(dist(h,a)>h.radius+.25*a.radius||abs(a.y-h.y)>2.81)continue;
    }else if(arc){
      const offset=lateral*lateral*.178;
      if(along<.01||abs(along-h.radius+offset)>a.radius+.494||lateral>1.853+a.radius*.42||abs(a.y+1-h.y)>2)continue;
    }else{
      if(u>.39||along<=0||along>h.radius+.23||lateral>.472+a.radius||abs(a.y+1.23-h.y-h.slope*along)>1.42+a.radius*.5)continue;
    }
    if(blocked({x:h.x0,z:h.z0},a,.025,true))continue;
    h.hit.add(a);
    g.hitFoe(a,h.power,art.poise,false,'technique');
    g.fx('blast',{x:a.x,y:a.y+.623,z:a.z},art.color,12);
    if(!g.hazards.includes(h))return false;
  }
  return u<1&&(!arc||h.radius<h.range);
}
