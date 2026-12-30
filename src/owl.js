import * as T from 'three';
import {PI,TAU,sin,cos,min,max,abs,clamp,smooth,mix} from './math.js';
import {V,Batch,group,scale,blend} from './geometry.js';
import {armMat} from './armour.js';

const shell=0x284256,shadow=0x11232e,feather=0x607e93,pearl=0xbfdce2;
const brass=0xb38945,gilt=0xf2bc68,jet=0x08121e,ice=0x6fdcff;
const STEEL=1,GOLD=2,HIDE=3,LIGHT=6,BLADE=8;
const rod=(b,c,a,t,r,w,mat=GOLD,n=7)=>b.rod(c,a,t,r,w,n,1,mat);
const ball=(b,c,mat,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0)=>b.ball(c,x,y,z,w,h,d,rx,ry,rz,false,mat);
const hoop=(b,c,x,y,z,r,w,tilt=0,mat=GOLD,n=26)=>{
  b.add(new T.TorusGeometry(r,w,5,n),c,x,y,z,tilt,0,0,1,1,1,1,1,mat);
};
// Overlapping metal vanes, with a folded central ridge, narrow inlay and a
// sharpened cutting edge. Their geometry stays rigid when a wing folds.
function vane(b,base,tip,width,c,ornate=false){
  const axis=tip.clone().sub(base),u=V(axis.y,-axis.x,0).normalize().multiplyScalar(width);
  const mid=(t,x,z=0)=>base.clone().addScaledVector(axis,t).addScaledVector(u,x).add(V(0,0,z*width));
  const A=mid(0,.27),B=mid(0,-.27),P=mid(.26,.94),Q=mid(.276,-1),R=mid(.704,.591),S=mid(.738,-.617);
  const top=mid(0,0,-.37),crease=mid(.271,.07,-.633),point=mid(.719,0,-.385),end=mid(1.0,.068);
  const rev=(a,d,e,f,col,id)=>b.quad(a,d,e,f,col,1,false,id);
  rev(A,P,crease,top,c,STEEL);rev(top,crease,Q,B,scale(c,.64),STEEL);
  rev(P,R,point,crease,c,STEEL);rev(crease,point,S,Q,scale(c,.68),STEEL);
  rev(point,R,end,end,ornate?gilt:pearl,ornate?GOLD:BLADE);
  rev(point,end,S,S,scale(c,.77),STEEL);
  if(ornate){
    const from=mid(.254,.031,-.724);
    rod(b,brass,from,mid(.873,.024,-.251),width*.119,.005,GOLD,5);
    rod(b,ice,mid(.54,.054,-.51),mid(.74,.036,-.461),width*.072,.008,LIGHT,4);
  }
}
function hull(b){
  ball(b,shadow,HIDE,0,-.112,.13,.781,1.013,.753,.13);
  ball(b,shell,STEEL,0,.135,-.105,.778,.813,.749,.13);
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const t=i/6,x=s*(.096+t*.55),z=-.826+.434*t*t;
      vane(b,V(x*.92,.672-.26*t,z),V(x*1.04,-.897+.441*t,z+.211),.176,i%2?feather:shell,i%3===0);
    }
    for(let i=0;i<4;i++){
      const t=i/3;
      vane(b,V(s*(.636-.121*t),.423+t*.092,-.403-.264*t),V(s*(.286+.371*t),-.692+.414*t,-.532-.123*t),.25,t===1?pearl:shell,i%2===0);
    }
    ball(b,brass,GOLD,.699*s,.323,0,.211,.326,.344);
  }
  hoop(b,brass,0,.039,-.861,.34,.06);
  hoop(b,gilt,0,.039,-.877,.268,.019);
  ball(b,jet,STEEL,0,.039,-.884,.235,.234,.052);
  hoop(b,ice,0,.039,-.937,.155,.018,0,LIGHT);
  b.add(new T.OctahedronGeometry(.133),ice,0,.039,-.951,0,.47,0,.647,1.13,.683,1,1,LIGHT);
  for(let j=0;j<12;j++){
    const a=TAU*j/12;
    rod(b,gilt,V(.37*sin(a),.039+.37*cos(a),-.879),V(.489*sin(a),.039+.489*cos(a),-.872),.037,.005,GOLD,5);
  }
  hoop(b,brass,0,.64,-.109,.674,.083,1.71);
}
function face(b){
  ball(b,shadow,HIDE,0,-.014,.055,.73,.664,.64);
  ball(b,shell,STEEL,0,.182,.059,.71,.533,.616);
  for(const s of [-1,1]){
    const x=.296*s;
    // A ring of radial fluting around each eye gives the mask its owl profile.
    ball(b,feather,STEEL,x,.033,-.316,.448,.47,.29,0,-.098*s,.057*s);
    for(let j=0;j<16;j++){
      const a=TAU*(j+.5)/16,k=.401+.105*max(0,-cos(a));
      const origin=V(x+.251*sin(a),.032+.238*cos(a),-.556);
      const tip=V(x+sin(a)*.37,.029+k*cos(a),-.453);
      rod(b,j%3?pearl:gilt,origin,tip,.065,.037,j%3?STEEL:GOLD,5);
    }
    ball(b,jet,HIDE,x,.04,-.592,.283,.266,.078);
    hoop(b,brass,x,.043,-.602,.268,.04);
    hoop(b,gilt,x,.043,-.635,.226,.015);
    ball(b,ice,LIGHT,x,.035,-.676,.157,.13,.083);
    ball(b,jet,HIDE,x,.043,-.748,.068,.107,.041);
    ball(b,0xf5ffff,LIGHT,x-.043,.114,-.764,.034);
    const brow=V(.038*s,.169,-.733),temple=V(.697*s,.463,-.593);
    rod(b,brass,brow,temple,.084,.064);
    rod(b,gilt,brow.clone().add(V(0,-.057,0)),temple.clone().add(V(.081*s,-.033,0)),.023,.008);
    for(let j=0;j<4;j++){
      const root=V(.363*s,.144+j*.092,-.462+.053*j);
      const peak=V(s*(1.008-j*.108),.626+j*.169,-.294+j*.093);
      vane(b,root,peak,.177,j%2?feather:shell,j%2===1);
    }
    for(let j=0;j<3;j++){
      const x=(.683-.121*j)*s;
      vane(b,V(x,-.116,-.422-.037*j),V(x*.925,-.578-.064*j,-.102-.123*j),.128,j===1?pearl:brass);
    }
  }
  // The hooked beak has a broad gold bridge and a dark downward-curved tip.
  const base=V(0,.209,-.632),hook=V(0,-.139,-.967);
  rod(b,gilt,base,hook,.179,.124,GOLD,5);
  rod(b,brass,hook,V(0,-.457,-.889),.134,.002,GOLD,5);
  vane(b,V(0,.177,-.668),V(0,1.15,-.093),.154,pearl,true);
  rod(b,brass,V(0,.197,-.74),V(0,.713,-.487),.068,.022,GOLD,6);
  b.add(new T.OctahedronGeometry(.09),ice,0,.428,-.677,-.379,.337,0,1,1.65,.747,1,1,LIGHT);
}
function dial(b){
  hoop(b,brass,0,0,0,1.208,.044,0,GOLD,52);
  hoop(b,gilt,0,0,0,1.118,.014,0,GOLD,52);
  hoop(b,ice,0,0,0,1.269,.012,0,LIGHT,52);
  for(let j=0;j<36;j++){
    const a=j*TAU/36;
    const mark=(r,z=0)=>V(sin(a)*r,cos(a)*r,z);
    rod(b,j%3?brass:gilt,mark(1.107),mark(j%3?1.194:j%9?1.312:1.55),j%3?.016:.068,.007,GOLD,5);
    if(j%3===0)ball(b,ice,LIGHT,sin(a)*1.206,cos(a)*1.206,-.042,.045);
  }
}
function shoulder(b,s){
  const shoulder=V(),elbow=V(1.352*s,.532,.044);
  rod(b,shadow,shoulder,elbow,.261,.172,STEEL,10);
  rod(b,gilt,V(0,.201,0),V(s*1.342,.702,.046),.066,.046);
  for(let j=0;j<7;j++){
    const t=j/6,root=V(s*(.057+1.238*t),.139+.447*t,-t*.074);
    const tip=V(s*(.226+1.686*t),-1.127-.431*t+.17*sin(t*PI),.456+t*.113);
    vane(b,root,tip,.232,shell,j%2===0);
    vane(b,root.clone().add(V(0,.067,-.213)),root.clone().lerp(tip,.636).add(V(0,0,-.317)),.213,blend(feather,pearl,t*.43),j%3===0);
  }
  hoop(b,brass,elbow.x,elbow.y,-.097,.224,.046);
  ball(b,ice,LIGHT,elbow.x,elbow.y,-.141,.135,.135,.096);
}
function primaries(b,s){
  rod(b,brass,V(),V(s*1.502,.253,.057),.145,.052);
  // Long flight feathers fan out at the wrist. The leading edge forms a
  // second, shorter row of coverts above them.
  for(let j=0;j<11;j++){
    const t=j/10;
    const root=V(s*(.039+1.2*t),.21*t,.028*t);
    const tip=V(s*(.202+2.581*t),-2.116+2.73*t*t+.076*cos(t*PI),.431+.25*(1.-t));
    const col=j%3===0?feather:j%2?shadow:shell;
    if(j<10){
      const offset=V(s*.146,.071,.084);
      vane(b,root.clone().add(offset),tip.clone().add(offset).lerp(root,.096),.196,shell);
    }
    vane(b,root,tip,.214+.037*t,col,j%2===0);
    const inner=root.clone().lerp(tip,.572).add(V(0,.137,-.287));
    vane(b,root.clone().add(V(0,.093,-.126)),inner,.198,j%4?feather:pearl,true);
    if(j%2===0){
      const k=root.clone().lerp(tip,.891);
      const p=V(k.x,k.y,k.z-.138);
      rod(b,ice,p,tip,.024,.002,LIGHT,5);
    }
  }
  for(let i=0;i<4;i++){
    const t=i/3;
    vane(b,V(s*.36*t,.097,-.101),V(s*(.246+1.057*t),.694-.234*t,.03),.124,gilt,i%2===0);
  }
}
function talons(b,s){
  ball(b,shadow,HIDE,0,-.169,.019,.286,.413,.321,.37);
  rod(b,brass,V(0,-.252,-.098),V(.093*s,-.637,.154),.147,.091);
  rod(b,shell,V(.093*s,-.621,.154),V(.117*s,-.991,-.141),.105,.084,STEEL);
  hoop(b,gilt,.105*s,-.89,-.069,.132,.035,1.23);
  for(let j=-1;j<3;j++){
    const ankle=V(.117*s,-.958,-.132),tip=j===2?V(.112*s,-1.069,.146):V((.129+j*.183)*s,-1.029,-.478+.071*abs(j));
    rod(b,brass,ankle,tip,.075,.05);
    rod(b,pearl,tip,tip.clone().add(V(0,-.142,j===2?.016:-.071)),.061,.003,BLADE);
  }
}


export function makeOwl(parent){
  const unit=group(parent),body=group(unit,0,1.793,0),m=armMat();
  const part=(parent,x,y,z,create)=>{
    const b=new Batch();create(b);const obj=b.mesh(parent,m,true);
    obj.position.set(x,y,z);return obj;
  };
  part(body,0,0,0,hull);
  const head=part(body,0,.967,-.307,face);
  const halo=part(body,0,1.071,.354,dial);
  const wings=[];
  for(const s of [-1,1]){
    const arm=part(body,s*.575,.344,.028,b=>shoulder(b,s));
    const hand=part(arm,s*1.352,.532,.044,b=>primaries(b,s));
    const leg=part(body,.349*s,-.491,.117,b=>talons(b,s));
    wings.push({s,arm,hand,leg});
  }
  const tail=part(body,0,-.153,.588,b=>{
    for(let i=-5;i<=5;i++){
      const t=i/5;
      vane(b,V(.423*t,0,0),V(.969*t,-.73+.139*t*t,1.799-t*t*.625),.163,i%2?feather:shell,i%2===0);
    }
  });
  const weapon=group(body);
  return {type:'owl',unit,body,head,halo,tail,wings,weapon,m,sc:1.518,weaponId:'vanes'};
}

export function poseOwl(model,a,time){
  const {unit,body,head,halo,tail,wings,weapon,m}=model;
  const ac=a.action,kind=ac?.kind,t=ac?.t||0,life=t/(ac?.duration||1),wind=ac?.wind||1,active=ac?.active||0;
  const prep=ac?.attack?smooth(0,.747*wind,t)*smooth(wind+.307,wind,t):0;
  const strike=ac?.attack?smooth(wind-.228,wind+.046,t)*smooth(1,.659,life):0;
  const sweep=kind==='wing'?(ac.stage?-1:1)*smooth(0,wind*.776,t)*(1-2*smooth(wind-.157,wind+active*.757,t))*smooth(1,.71,life):0;
  const dive=kind==='dive'?strike:0,slam=kind==='talons'?strike:0;
  const crouch=kind==='broken'?smooth(0,.21,life)*smooth(1,.871,life):0;
  const flare=kind==='awaken'?sin(PI*life):0;
  const rise=(kind==='talons'||kind==='dive'?prep*(1-smooth(wind-.271,wind,t)):0)+flare;
  const magic=ac?.ranged||ac?.rain?prep:0;
  const turn=ac?.ray?smooth(0,wind,t)*smooth(1,.878,life):0;
  const spin=ac?.ray?PI*2*smooth(wind,wind+active,t)*(a.phase===2?-1:1):0;
  const fall=a.dead?smooth(0,1,a.deathT):0;
  const move=clamp(a.speed/3.5),float=sin(time*2.888+.814),beat=sin(time*3.59);
  const flap=sin(time*6.67)*(move+.357*turn);
  const spread=max(rise,prep,magic,turn,a.phase===2?.314:.081);
  unit.position.set(a.x,a.y,a.z);unit.rotation.y=-a.dir;
  body.position.y=1.817+.093*float+.125*move+.047*flap+rise*.909+.27*magic+turn*.366-.548*slam-.464*dive-.763*crouch-1.42*fall;
  body.rotation.set(-.073+float*.056+.21*rise-.551*slam-.484*dive-.376*crouch+.08*magic-.197*move,-.678*sweep+spin,.063*beat+.173*sweep+1.404*fall,'YXZ');
  head.rotation.set(.034-.068*beat+.156*dive-.237*magic-.247*crouch,.111*sin(time*1.54)-.127*sweep,.057*float+.219*sweep+.274*magic);
  halo.rotation.set(-.116+.132*move,-.028*sweep,.158*time+3.1*turn-spin*.76);
  halo.scale.setScalar(1+turn*.26+.053*magic+flare*.324);
  tail.rotation.x=.076+.147*beat+.267*rise-.692*dive+.246*move;
  for(const {s,arm,hand,leg} of wings){
    const focus=max(0,sweep*s);
    arm.rotation.z=s*(-.064+.214*beat+.218*flap+.517*spread+.47*rise-.488*slam-.72*crouch-.091*dive-.7*fall);
    arm.rotation.x=.183-.1*float-.204*magic+.111*dive;
    arm.rotation.y=s*(-.211+.141*float+.76*focus-.445*move+.437*magic+.162*turn-.488*dive);
    hand.rotation.z=s*(-.66+.084*beat+.164*flap+.717*spread+.283*rise-.157*slam-.237*fall);
    hand.rotation.y=s*(-.423+.09*beat+.614*spread+.95*focus-.224*move);
    leg.rotation.x=.171*float-.549*move+.554*dive+.876*slam-.364*rise+.345*crouch;
    leg.rotation.z=s*(.096+rise*.261+slam*.376+.97*crouch);
  }
  weapon.position.set(0,.63-.72*slam,-.498);
  weapon.rotation.y=-sweep*.917;
  const danger=ac?.attack&&t<=wind+.036?smooth(.14,1,t/wind):0;
  const u=m.uniforms;
  u.flash.value=a.hurt*4.29;u.threat.value=danger;
  u.phase.value=a.phase===2?1:0;u.fade.value=1-smooth(.2,1,fall);
  unit.visible=fall<.995;model.danger=danger;
}

