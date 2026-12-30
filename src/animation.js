import * as T from 'three';
import {PI,TAU,sin,cos,min,max,clamp,smooth,mix,noise,abs,ease,wrap} from './math.js';
import {equipment,weaponFor} from './armour.js';
import {V} from './geometry.js';
const quat=new T.Quaternion(),tmp=new T.Quaternion(),euler=new T.Euler();
const interp=(a,b,f)=>a.map((v,k)=>mix(v,b[k],f));
function cloth(model,time,run,bend,twist,roll,seat){
  const mesh=model.cloak,g=mesh.geometry,positions=g.attributes.position;
  const {widthSegments:w,heightSegments:h}=g.parameters;
  const anchor=V();
  const sh=model.hero?({oath:1.31,pyre:1.42,brine:1.031,glass:1.469,astral:1.37,vigil:1.52})[model.armor]:model.type==='guard'?.927:1.55;
  for(let j=0;j<=h;j++){
    const t=j/h,k=smooth(0,.27,t);
    const flick=(.074+.15*run)*sin(time*2.7-t*5)+.047*cos(time*3.1-t*6.01);
    const waft=sin(t*3.4-time*1.73)*.158-.22;
    for(let i=0;i<=w;i++){
      const u=i/w,x=u*2-1;
      const hem=(.059*abs(x)+noise(i*.74,9)*.081)*t**6;
      const fold=(.038*sin(x*12+t*1.91+flick*5)+.021*cos(x*21+t*2.38+time*.76)+.009*sin(x*34-t*3+time))*(1-.38*t);
      const len=t*(sh-hem);
      let X=x*(.223+.222*t+.072*t*t)+t*t*(waft-run*.12);
      let Y=.578-len*(1.-run*.155-.17*roll)+abs(x)*t*t*.089;
      let Z=.189-.083*x*x+fold+k*(.071+.05*abs(x))+t*.189+(flick+.639*run)*t*t+.113*bend;
      Y+=.066*sin(x*6-t*5+time*2.63)*t*t;
      Z+=sin(x*4.9-t*3+time*1.79)*t*t*.078;
      if(seat){
        const trail=smooth(.175,.92,t)*seat;
        Y+=trail*(.523+.108*run+.051*sin(time*6-t*5));
        Z+=trail*(.656-.21*run)+seat*.174*t;
      }
      const yaw=twist*(1-t)*.94;
      let px=cos(yaw)*X+sin(yaw)*Z,py=Y-bend*.07,pz=cos(yaw)*Z-sin(yaw)*X;
      // The top edge is fastened to the actual shoulder plate. A fixed
      // world-space pin leaves a gap when the rider leans into the wind.
      if(t<.393){
        const f=smooth(.393,0,t);
        anchor.set(x*(.209+t*.15),.537-len,.116-.062*x*x+fold*.29+.148*k).applyQuaternion(model.chest.quaternion);
        px=mix(px,anchor.x,f);py=mix(py,anchor.y,f);pz=mix(pz,anchor.z,f);
      }
      positions.setXYZ(i+(w+1)*j,px,py,pz);
    }
  }
  positions.needsUpdate=true;
  g.computeVertexNormals();
}
// Poses consist of upper arm lift, abduction, elbow, arm turn,
// blade elevation and azimuth, blade roll, spine twist, and forward lean.
const swing=[
  [[.36,1.21,.57,-.56,.37,1.96,.14,-.94,.09],[1.18,.051,.23,.96,-.57,-1.34,.88,.94,.33]],
  [[1.14,.36,.95,1.57,.79,-1.67,-.37,.92,-.081],[.64,1.09,.29,-.71,-.39,1.98,.09,-.78,.26]],
  [[2.55,.59,1.04,-.42,2.1,.24,1.39,-.54,-.22],[.88,-.43,.22,.21,-.57,-.24,1.2,.53,.49]]
];
const heavy=[[2.49,.54,1.21,-.6,2.43,.33,.91,-1.01,-.21],[.61,-.3,.127,.53,-.573,-.45,1.23,.99,.67]];
const sweep=[[.52,1.34,.41,-.741,.15,2.21,.14,-1.19,.13],[1.22,.13,.29,1.07,-.37,-1.46,.63,1.24,.28]];
const thrust=[[-.65,.5,1.51,-.17,.03,-.21,.16,-1.1,.06],[1.48,-.41,.2,-.18,.06,.04,.45,.69,.36]];
const raised=[[1.97,.23,.79,-.56,1.47,.56,1,-.34,-.16],[1.49,-.23,.14,.08,.048,-.11,1.31,.48,.12]];
function localRotation(handObj,arm,q){
  // Orient the blade relative to the upper body, independent of elbow motion.
  tmp.copy(arm.a.quaternion).multiply(arm.elbow.quaternion).invert();
  handObj.quaternion.copy(tmp.multiply(q));
}
export function animate(model,a,time,view=1,ride=null){
  const seat=ride?smooth(0,1,a.saddle):0;
  const {unit,body,chest,head,arms,legs,hero,m,weapon,shield,vial}=model;
  const ac=a.action||{},k=ac.kind,act=!!k;
  const t=ac.t||0,d=ac.duration||1,v=clamp(t/d);
  const step=a.stride||0,gait=clamp((a.speed||0)/4.3),dash=clamp(((a.speed||0)-4)/3.45);
  const stepSin=sin(step),stepCos=cos(step);
  const weaponId=a.weapon||model.defaultWeapon||weaponFor(model.type);
  if(model.weaponId!==weaponId){
    model.weaponId=weaponId;equipment(model.weapon,weaponId,hero);
  }
  const dead=a.dead?clamp((a.deathT||0)/1.01):0,fall=ease(dead),wounded=clamp((a.hurt||0)*6);
  const roll=k==='roll'&&!ac.bound?smooth(.02,.94,v):0;
  let tuck=k==='roll'&&!ac.bound?smooth(0,.28,v)*smooth(1,.7,v):0;
  const hit=k==='stagger'?sin(v*PI):0;
  const stagger=k==='broken'?smooth(0,.2,v)*smooth(1,.85,v):0;
  const jump=ac.jumpDuration?(ac.jumpT+t)/ac.jumpDuration:v;
  const lift=k==='jump'||a.air?smooth(0,.18,jump)*smooth(1,.67,jump):0;
  const guarding=a.guardPose||0;
  const breath=.012*sin(2.38*time+(a.id?.length||.8));
  let lunge=0;
  const stroke=ac.attack===true;
  const swingTime=ac.wind||.25,follow=ac.active||.168;
  // Pass through the impact pose as the active frames begin, then follow through.
  const advance=min(swingTime*.573,follow*.748,.184);
  const downward=ac.motion==='smash'||ac.stage===2;
  const slash=stroke?smooth(swingTime-advance,swingTime+(downward?.548:1.074)*advance,t):0;
  const amount=stroke?smooth(0,swingTime-advance,t)*(1-smooth(swingTime+follow,d,t)):0;
  const legMotion=gait*(1-.46*amount)*(1-tuck)*(1-seat);
  const dir=a.dir||0;
  let right=[-.193-.378*stepSin*gait+.05*breath,.195+.213*gait,-.02+.41+.26*gait,.021,-.444+.14*gait,1.43+gait*.39,.62,.066,.059];
  if(a.type==='boss'||a.type==='warden'||weaponId==='axe'||weaponId==='sickle')right=[.19,.49,.59,-.34,1.18,1.29,.35,-.061,.12];
  if(weaponId==='pike')right=[-.014-.1*stepSin*gait,.37,.796,-.298,.693+.073*stepSin*gait,1.135-.227*gait,.61,-.098,.089];
  if(weaponId==='wand'||weaponId==='crook'||weaponId==='censer')right=[-.073,.36,1.09,-.25,1.46,.44,.12,-.19,.05];
  let left=[-.064+.41*stepSin*gait,.223+.088*gait,.49+.371*gait,.05],squat=0;
  if(seat){
    right=interp(right,[.058,.362,.567,-.238,-.192,.913,.822,-.049,.14],seat);
    left=interp(left,[.41,.234,.979,-.247],seat);
  }
  if(stroke){
    let poses=ac.motion==='smash'?heavy:ac.motion==='sweep'?sweep:ac.motion==='cast'?raised:ac.motion==='thrust'?thrust:swing[(ac.stage||0)%3];
    let pose=interp(...poses,slash);
    if(ac.tech==='wing'){
      const swingTime=clamp((t-.138)/.197,0,2.999);
      const n=Math.floor(swingTime);
      pose=interp(...swing[n],smooth(.119,.887,swingTime-n));
    }
    right=interp(right,pose,amount);
    lunge=amount*sin(PI*slash);
    left=interp(left,[.52-1.42*slash,.29,.87,-.19],amount);
    squat=.086*amount+.073*lunge;
    if(ac.jumpDuration)squat+=.128*amount*slash;
    if(ac.riposte)squat+=.115*amount;
    if(ac.mounted){
      right[1]+=.31*amount*slash;
      right[4]-=.35*amount*slash;
      right[7]*=.67;
    }
    if(ac.draw){
      const load=amount*(1-slash)*ac.draw;
      const braced=load*(1+.036*sin(31*time));
      squat+=.108*load;
      right[0]+=braced*(weaponId==='pike'?-.221:.182);
      right[7]-=.231*braced;
      right[8]-=.096*braced;
      left[0]+=.29*load;
      left[1]+=.15*load;
    }
  }
  let twist=right[7]-.14*stepSin*legMotion,lean=right[8]+gait*.134+dash*.133+hit*(-.326)+stagger*.83;
  if(ac.running)lean+=.17*amount;
  left=interp(left,[.42,.118,1.281,-.76],guarding);
  twist-=guarding*.397;
  if(tuck>0){
    right=interp(right,[.962,.04,1.4,.4,.32,-1.9,1,0,0],tuck);
    left=interp(left,[.962,.04,1.4,-.4],tuck);
  }
  const drink=k==='heal'?smooth(0,.39,v)*smooth(1,.66,v):0;
  const cast=k==='cast'?smooth(0,.46,v)*smooth(1,.71,v):0;
  const pray=k==='ring'?smooth(0,.24,v)*smooth(1,.63,v):0;
  left=interp(left,[.61,.086,2.143,-.99],drink);
  left=interp(left,[1.36,-.195,.35,-.04],cast);
  left=interp(left,[2.08,.22,.61,-.33],pray);
  if(k==='awaken'){
    const roar=sin(v*PI);
    right=interp(right,[.63,1.56,.32,-.35,1.16,1.07,.6,0,-.18],roar);
    left=interp(left,[.64,1.57,.23,.48],roar);
    lean-=roar*.39;
  }
  if(a.type==='monk'){lean=.243;left=[.31,.19,.646,-.32];}
  const groundHeight=.953-.06*legMotion+.045*Math.abs(stepSin)*legMotion+.29*breath-squat-.16*stagger;
  const seated=ride?ride.y+.525-.046*squat+.011*cos(ride.cycle)*ride.gait:0;
  const hipY=mix(mix(groundHeight,.495,tuck),seated,seat);
  unit.position.set(a.x,a.y,a.z);
  unit.rotation.y=-dir;
  body.position.set(.03*stepSin*legMotion,mix(hipY,.23,fall),.018*legMotion*stepCos);
  const twirl=ac.tech==='wing'?smooth(.083,.776,t)*TAU:0;
  body.rotation.set(-roll*TAU+fall*1.49,.073*legMotion*stepSin-twirl,hit*.056+fall*.11,'YXZ');
  if(ride){
    body.position.x+=seat*.03*ride.gait*sin(ride.cycle);
    body.position.z+=seat*(.042+.31*ride.pitch);
    body.rotation.x+=ride.pitch*seat*.562;
    body.rotation.z+=ride.roll*seat;
    lean+=seat*(.21*ride.fast+.035*sin(ride.cycle*2)*ride.gait);
  }
  chest.rotation.set(-lean-.031*stepCos*legMotion-breath,twist,.037*stepCos*legMotion-.11*hit+.12*amount,'YXZ');
  head.rotation.set(lean*.531-tuck*.45+drink*.62+hit*.34,-.62*twist+sin(time*.879)*.083,breath);
  if(a.type==='monk')head.rotation.x-=.207;
  for(let i=0;i<2;i++){
    const side=i===1?1:-1;
    const {a:arm,elbow}=arms[i],pose=i===1?right:left;
    arm.rotation.set(pose[0]+hit*.201,pose[3],side*pose[1], 'YZX');
    elbow.rotation.set(pose[2]+stagger*.5,0,0);
    const cycle=step+(i?0:PI),kneeLift=max(0,cos(cycle));
    const forward=cos(a.moveAngle||0),across=sin(a.moveAngle||0);
    let stride=legMotion*sin(cycle)*(.531+dash*.25);
    let angle=.152+side*.143+stride*forward+legMotion*(.269+.46*kneeLift)-amount*.328*side;
    let knee=-.297-legMotion*(.22+.829*kneeLift)+amount*(-.41)+side*.15*amount;
    angle=mix(angle,1.344+side*.34,tuck);knee=mix(knee,-1.936,tuck);
    angle=mix(angle,1.023+side*.39,lift);knee=mix(knee,-1.24,lift);
    legs[i].thigh.rotation.set(angle+.562*stagger,-side*.156,side*(.097+.1*amount)+stride*across,'YXZ');
    if(ride){
      const leg=legs[i].thigh.rotation;
      leg.set(mix(leg.x,.886-.067*ride.fast,seat),mix(leg.y,-.32*side,seat),mix(leg.z,.694*side,seat),'YXZ');
      legs[i].calf.rotation.set(mix(knee-.72*stagger,-1.082,seat),0,side*-.472*seat,'YXZ');
    }else legs[i].calf.rotation.set(knee-.72*stagger,0,0,"XYZ");
  }
  localRotation(weapon,arms[1],quat.setFromEuler(euler.set(right[4],-right[5],right[6],'YXZ')));
  if(shield){
    const turn=1.19-guarding*1.245+gait*.16;
    localRotation(shield,arms[0],quat.setFromEuler(euler.set(.13-.32*guarding,turn,-.05,'YXZ')));
    shield.visible=drink+cast+pray<.16;
  }
  if(vial)vial.visible=drink>.147;
  if(model.cloak)cloth(model,time,gait*.7+dash*.3,lean,twist,tuck,seat);
  const danger=stroke&&t<=swingTime+.05&&!hero?smooth(.14,1,t/swingTime):0;
  m.uniforms.flash.value=wounded*.75;
  m.uniforms.threat.value=danger+(ac.tech ? .448*amount : 0);
  m.uniforms.phase.value=a.phase===2?1:0;
  m.uniforms.fade.value=(1-smooth(.38,1,dead))*(view??1);
  model.unit.visible=dead<1;
  model.danger=danger;model.swipe=slash;
}
