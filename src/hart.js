import * as T from 'three';
import {PI,TAU,min,max,sin,cos,abs,clamp,smooth,mix,rand} from './math.js';
import {V,Batch,group,scale,blend,color,tube} from './geometry.js';
import {armMat} from './armour.js';

const dark=0x172833,hide=0x263e48,bone=0xbcbcaa,iron=0x40525e,black=0x0b1621;
const brass=0xb99353,patina=0x527370,mist=0x8dd3d6,ice=0x57def5;
const STEEL=1,GOLD=2,LEATHER=3,EMBER=6,EDGE=8;
const ell=(b,c,x,y,z,w,h,d,rot=0,mode=LEATHER)=>b.ball(c,x,y,z,w,h,d,rot,0,0,false,mode);
const rod=(b,c,a,e,rb,rt,mode=GOLD,n=7)=>b.rod(c,a,e,rb,rt,n,1,mode);
const hoop=(b,c,x,y,z,w,d,h,tilt=0)=>{
  b.add(new T.TorusGeometry(1,h,5,20),c,x,y,z,PI/2+tilt,0,0,w,d,w,1,1,GOLD);
};
function crystal(b,root,peak,r,c=ice){
  const shoulder=root.clone().lerp(peak,.3);
  rod(b,patina,root,shoulder,r*.79,r*1.14,STEEL,5);
  rod(b,c,shoulder,peak,r,.006,EMBER,5);
}
// The hart has a two-jointed neck and four separately posed, cloven legs.
function ribcage(b,r){
  ell(b,dark,0,.06,.052,.59,.65,1.27,-.054);
  ell(b,hide,0,.055,-.49,.632,.728,.777,.16);
  ell(b,dark,0,.09,.766,.623,.622,.597);
  for(let i=0;i<9;i++){
    const t=i/8,z=mix(-.907,1.022,t),h=.676+.056*cos(t*TAU);
    ell(b,iron,0,h-.097,z,.316,.172,.252,.04,STEEL);
    crystal(b,V(0,h,z),V(0,h+.179+(.73-t)*.17,z+.232),.099,0x307387);
  }
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const v=i/8,z=-.93+v*1.864;
      const w=.535+.052*cos(v*3.14)+.087*sin(v*PI);
      const points=[V(s*.078,.632,z),V(s*w*.77,.475,z+.007),V(s*w,.12,z+.062),V(s*w*.933,-.23,z+.084),V(s*.31,-.45,z+.148),V(s*.127,-.51,z+.145)];
      tube(b,i%3?bone:brass,points,.048-i*.0019,6,i%3?STEEL:GOLD,9);
    }
    for(let j=0;j<4;j++){
      const z=.096+.196*j;
      const root=V(s*.172,.58,z),tip=V(s*.49,.723+r(.049,.172),z+.23);
      rod(b,patina,root,tip,.123,.012);
    }
    for(let i=0;i<8;i++){
      const t=i/7,base=V(.158*s,.576-t*.866,1.04),tip=V(s*(.226+t*.19),.291-t*.943,1.847-t*.61);
      rod(b,i%2?hide:iron,base,tip,.141,.008,LEATHER);
    }
  }
  ell(b,brass,0,.044,-1.207,.298,.437,.103,0,GOLD);
  ell(b,ice,0,.044,-1.313,.161,.269,.065,0,EMBER);
}
function neckPart(b){
  const top=V(0,.866,-.36);
  rod(b,hide,V(0,-.183,0),top,.529,.268,LEATHER,12);
  for(let i=0;i<7;i++){
    const t=i/6,h=t*.843,z=-t*.361,w=.512-.244*t;
    hoop(b,i%2?iron:brass,0,h,z,w+.014,w+.055,.088,-.28);
    crystal(b,V(0,h,z+w*.9),V(0,h+.294,z+w+.575-t*.16),.113,0x4792a4);
    for(let side of [-1,1]){
      rod(b,bone,V(side*.023,h+.057,z-w*.997),V(side*(w*.763),h+.138,z-w*.44),.097,.022,STEEL);
    }
  }
}
function antler(b,r,s){
  function branch(arr,w,end){
    for(let i=0;i<arr.length-1;i++){
      const a=arr[i],c=arr[i+1];
      const width=n=>mix(w,end,n/(arr.length-1));
      rod(b,i===0?brass:bone,a,c,width(i),width(i+1),i===0?GOLD:STEEL);
      if(i)ell(b,bone,a.x,a.y,a.z,width(i)*1.07,width(i),width(i),0,STEEL);
    }
    const last=arr.at(-1),v=last.clone().sub(arr.at(-2));
    crystal(b,last,last.clone().add(v.multiplyScalar(.45)),end*1.02);
  }
  const main=[[.218,.169,.018],[.377,.618,.226],[.728,.799,.38],[1.098,.912,.429],[1.421,1.182,.465],[1.536,1.655,.417],[1.48,1.985,.39]].map(([x,y,z])=>V(s*x,y,z));
  branch(main,.156,.036);
  for(let i=1;i<6;i++){
    const a=main[i];
    const side=i>3?1:-1;
    const h=r(.515,.94);
    const mid=a.clone().add(V(s*.159*side,h*.42,-.151));
    const top=a.clone().add(V(s*.241*side,h,-.234));
    branch([a,mid,top],.093-i*.008,.037-i*.002);
    if(i===2||i===4){
      branch([mid,mid.clone().add(V(s*side*.293,.18,.139)),top.clone().add(V(s*side*.17,.21,.076))],.049,.021);
    }
  }
  for(let j=0;j<2;j++){
    const q=main[j+2];
    const lower=q.clone().add(V(0,-.36-.21*j,0));
    rod(b,brass,q,lower,.01,.01);
    rod(b,brass,lower.clone().add(V(0,-.07,0)),lower,.065,.037);
    rod(b,ice,lower.clone().add(V(0,-.07,0)),lower.clone().add(V(0,-.193,0)),.044,.003,EMBER);
  }
}
function skull(b,r){
  ell(b,bone,0,.021,-.131,.383,.438,.424,.04,STEEL);
  ell(b,iron,0,-.179,-.382,.322,.265,.359,-.22,STEEL);
  rod(b,0xc0caca,V(0,.084,-.293),V(0,-.338,-.938),.281,.145,STEEL,10);
  ell(b,black,0,-.399,-.938,.187,.119,.162,.2,STEEL);
  for(const s of [-1,1]){
    const a=V(.26*s,.094,.089),ear=V(.854*s,.426,.484);
    const mid=a.clone().lerp(ear,.44);
    rod(b,bone,a,mid,.052,.164,STEEL);
    rod(b,hide,mid,ear,.164,.009,STEEL);
    ell(b,black,s*.242,-.023,-.418,.139,.161,.177,.04);
    ell(b,ice,s*.269,-.014,-.511,.089,.057,.118,0,EMBER);
    rod(b,brass,V(s*.389,.146,-.291),V(.168*s,.103,-.634),.102,.015,GOLD);
    rod(b,bone,V(s*.304,-.173,-.34),V(s*.166,-.441,-.83),.097,.034,STEEL);
    rod(b,bone,V(s*.188,-.291,-.751),V(s*.181,-.603,-.85),.048,.005,EDGE);
    antler(b,r,s);
  }
  rod(b,brass,V(0,.37,-.239),V(0,-.219,-.838),.133,.008);
  ell(b,ice,0,.166,-.535,.079,.157,.066,-.892,EMBER);
  crystal(b,V(0,.363,-.11),V(0,.99,-.249),.103);
}
function limb(b,s,back,lower){
  if(!lower){
    const toward=back?-.27:.16;
    ell(b,hide,s*.018,-.22,0,.315,back?.572:.474,.375,back?.29:-.19);
    rod(b,iron,V(0,-.071,0),V(.057*s,-.94,toward),.26,.125,STEEL,9);
    rod(b,bone,V(.192*s,-.132,0),V(.12*s,-.83,toward),.112,.065,STEEL,9);
    ell(b,brass,s*.196,-.154,.021,.134,.359,.271,.007,GOLD);
    ell(b,patina,s*.267,-.154,.021,.12,.286,.203,.007,STEEL);
    ell(b,ice,s*.366,-.134,.03,.044,.136,.078,.007,EMBER);
    ell(b,bone,.057*s,-.909,toward,.172,.19,.143,0,STEEL);
  }else{
    const hock=V(s*.013,-.452,back?.271:-.11);
    rod(b,iron,V(),hock,.139,.099,STEEL);
    rod(b,hide,hock,V(0,-.818,0),.104,.092,STEEL);
    hoop(b,brass,0,-.067,0,.151,.149,.129);
    hoop(b,brass,hock.x,hock.y,hock.z,.104,.119,.143);
    for(let j of [-1,1]){
      rod(b,black,V(j*.079,-.938,-.054),V(j*.049,-.744,0),.104,.079,STEEL);
      rod(b,brass,V(j*.079,-.926,-.054),V(j*.079,-.883,-.054),.115,.11,GOLD);
    }
  }
}
export function makeHart(parent){
  const r=rand(903),m=armMat(),unit=group(parent),body=group(unit,0,1.847,0);
  const piece=(parent,x,y,z,make)=>{
    const b=new Batch();make(b);
    const obj=b.mesh(parent,m,true);obj.position.set(x,y,z);return obj;
  };
  piece(body,0,0,0,b=>ribcage(b,r));
  const neck=piece(body,0,.25,-.931,neckPart);
  const head=piece(neck,0,.914,-.404,b=>skull(b,r));
  const legs=[];
  for(const back of [false,true])for(const s of [-1,1]){
    const upper=piece(body,.482*s,0,back?.849:-.762,b=>limb(b,s,back,false));
    const lower=piece(upper,.057*s,-.94,back?-.27:.16,b=>limb(b,s,back,true));
    legs.push({upper,lower,back,s});
  }
  const weapon=group(head,0,.069,.214);
  return {type:'hart',unit,body,neck,head,legs,m,weapon,weaponId:'horns',sc:1.482};
}


export function poseHart(model,a,time){
  const {unit,body,neck,head,legs,m}=model;
  const ac=a.action,kind=ac?.kind,t=ac?.t||0,life=t/(ac?.duration||1);
  const wind=ac?.wind||1,angle=sin(time*2.7+.3);
  const prep=ac?.attack?smooth(0,wind*.71,t)*smooth(wind+.43,wind,t):0;
  const lunge=ac?.attack?smooth(wind-.215,wind+.031,t)*smooth(1,.54,life):0;
  const slash=kind==='toss'?prep*(1-2*smooth(wind-.188,wind+.166,t))*(ac.stage?-1:1):0;
  const lower=kind==='gore'?prep*.53+lunge*.38:0;
  const rise=kind==='stamp'?prep*(1.-smooth(wind-.263,wind,t))*.81:kind==='awaken'?sin(life*PI)*.824:ac?.ranged||ac?.rain?prep*.31:0;
  const stumble=kind==='broken'?smooth(0,.19,life)*smooth(1,.83,life):0;
  const fall=a.dead?smooth(0,1.02,a.deathT):0;
  const gait=clamp(a.speed/3.76),step=a.stride;
  unit.position.set(a.x,a.y,a.z);unit.rotation.y=-a.dir;
  body.position.y=1.862+.022*angle+rise*.687-.43*lunge-.488*stumble+.112*gait*abs(sin(step))-.05*gait-1.42*fall;
  body.rotation.set(.052*angle*.22+rise*.806-.18*lunge-.29*stumble-.11*lower,-.29*slash,.028*sin(step)*gait+1.411*fall);
  neck.rotation.set(.044*sin(time*2.76)-.179-.24*rise-.99*lower-.571*lunge-.523*stumble-.43*abs(slash),-.591*slash,.087*angle, 'YXZ');
  head.rotation.set(-.081-.118*cos(time*2.46)+.41*lower-.11*rise+.16*stumble+.023*gait,.064*sin(time*1.35)-.38*slash,.294*slash);
  for(const {upper,lower:shank,back,s} of legs){
    const cycle=step+(s===1?0:PI)+(back?PI+.24:0);
    const stride=sin(cycle)*gait,up=(1.+cos(cycle))*.5*gait;
    const kneel=back?.02:stumble;
    upper.rotation.x=.447*stride+.284*up+(back?-.25:1.04)*rise+1.127*kneel-.21*lunge;
    upper.rotation.z=s*.07;
    shank.rotation.x=-.184*stride-.724*up-(back?.17:1.29)*rise-2.03*kneel;
  }
  const danger=ac?.attack&&t<=wind+.036?smooth(.14,1,t/wind):0;
  const u=m.uniforms;
  u.flash.value=a.hurt*4.29;u.threat.value=danger;
  u.phase.value=a.phase===2?1:0;u.fade.value=1-smooth(.2,1,fall);
  model.unit.visible=fall<1;model.danger=danger;
}

