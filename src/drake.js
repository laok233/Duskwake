import * as T from 'three';
import {PI,TAU,sin,cos,min,max,sqrt,abs,hypot,clamp,smooth,mix} from './math.js';
import {V,Batch,group,scale,blend,color,align,tube} from './geometry.js';
import {armMat} from './armour.js';
import {fireAngle,coilTurn} from './furnace.js';

const iron=0x343243,black=0x191422,hide=0x44202a,slate=0x575361,brick=0x8c362a;
const brass=0xcb8138,gilt=0xffc767,bone=0xe6cc9d,ash=0x8d6757;
const coal=0x140d19,ember=0xff4916,honey=0xffae38,white=0xffe6a2;
const STEEL=1,GOLD=2,HIDE=3,LIGHT=6,BLADE=8;
const rod=(b,c,a,t,r,w,mat=GOLD,n=7)=>b.rod(c,a,t,r,w,n,1,mat);
const ball=(b,c,mat,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0)=>b.ball(c,x,y,z,w,h,d,rx,ry,rz,false,mat);
const off=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
const up=V(0,1,0);

// Folded pointed scutes. A long keel and two short shoulders catch different
// parts of the sky when the creature rolls. Flanks overlap like roof tiles.
function scute(b,a,d,normal,w,c,id=STEEL,glow=false){
  const v=V().subVectors(d,a);
  const x=V().crossVectors(normal,v).normalize();
  const y=V().crossVectors(v,x).normalize();
  const p=(u,s,h)=>a.clone().addScaledVector(v,u).addScaledVector(x,s*w).addScaledVector(y,h*w);
  const base=p(-.13,0,.03),ridge=p(.34,0,.572);
  for(const s of [-1,1]){
    const root=p(.018,s*.52,.028),mid=p(.29,s,-.043),end=p(.66,s*.687,.019);
    b.quad(base,root,mid,ridge,scale(c,s<0?.813:1),1,s===1,id);
    b.quad(ridge,mid,end,d,scale(c,s<0?.62:.87),1,s===1,id);
  }
  if(glow)rod(b,ember,p(.296,0,.623),p(.872,0,.139),w*.079,.006,LIGHT,5);
}
// Tapered ridged horns have a continuous silhouette through each bend.
function horn(b,points,widths,c0=ash,c1=bone,material=HIDE,n=7){
  const rings=[];
  for(let i=0;i<points.length;i++){
    const p=points[i],w=widths[i],q=align(points[max(0,i-1)],points[min(points.length-1,i+1)]);
    const ring=[];
    for(let j=0;j<n;j++){
      const a=TAU*j/n;
      ring.push(V(w*sin(a),0,w*cos(a)).applyQuaternion(q).add(p));
    }
    rings.push(ring);
    if(!i)continue;
    const prev=rings[i-1];
    const c=blend(c0,c1,(i-1)/max(1,points.length-2));
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      b.quad(prev[j],prev[k],ring[k],ring[j],scale(c,j%2?.824:1),.4,false,material);
    }
  }
}
function spine(b,a,h,w){
  const mid=off(a,0,h*.65,h*.239),tip=off(a,0,h,h*.712);
  horn(b,[a,mid,tip],[w,w*.649,.004],iron,slate,STEEL,6);
  rod(b,ember,off(a,0,0,-w),off(mid,0,.014,-w*.58),w*.11,.006,LIGHT,4);
}
function chest(b){
  b.ball(hide,0,-.077,.037,1.207,1.096,1.978,-.075,0,0,true,HIDE);
  b.ball(iron,0,.136,-.653,1.281,1.138,1.267,.034,0,0,true,STEEL);
  for(let i=0;i<9;i++){
    const z=-1.194+.379*i,k=1-(z-.136)**2*.14;
    const y=1.006*k+.099-.092*z;
    spine(b,V(0,y-.037,z),(.879-.049*i)*k,.223*k);
    for(let s of [-1,1]){
      const flank=V(s,0,0);
      for(let j=0;j<4;j++){
        const angle=.285+.46*j;
        const x=sin(angle)*1.12*k*s,h=cos(angle)*y;
        const a=V(x,h,z-.295),d=V(x*1.16+.144*s,h-.13*j+.146,z+.481);
        scute(b,a,d,V(sin(angle)*s,cos(angle),0),.37*k,j%2?iron:black,STEEL,j===2||j===0&&i%2===0);
      }
      const root=V(.974*k*s,-.236*k,z-.146);
      scute(b,root,off(root,.13*k*s,-.522*k,.467),flank,.32*k,ash,GOLD);
    }
  }
  // V-shaped gorget below the neck, inlaid with molten gold.
  for(let i=0;i<6;i++){
    const t=i/5,w=.849-.227*t*t,y=.26-1.11*t,z=-1.928+.613*t*t;
    const c=V(0,y-.311,z);
    for(const s of [-1,1]){
      const root=V(s*w,y+.139,z+.193);
      const mid=V(.387*s*w,y-.183,z-.004);
      scute(b,root,c,V(0,-.196,-1),.213-.05*t,i===1||i===5?brass:iron,i===1||i===5?GOLD:STEEL);
      rod(b,i%2?gilt:ember,root,mid,.037,.021,i%2?GOLD:LIGHT,5);
      rod(b,i%2?gilt:ember,mid,c,.024,.044,i%2?GOLD:LIGHT,5);
    }
  }
  // Firelight is visible between the overlapping belly plates.
  for(let i=0;i<7;i++){
    const t=i/6,r=.659+.186*sin(t*PI),z=-1.39+t*2.65;
    ball(b,brick,HIDE,0,-.721+.046*t,z,r,.389,.453,.37);
    for(let s of [-1,1]){
      const q=V(0,-1.074+.014*t,z-.075);
      rod(b,i%2?brass:ember,q,V(s*r,-.843,z+.153),.064,.024,i%2?GOLD:LIGHT);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const a=V(s*(.732+.158*i),.565-.134*i,-1.117+.081*i);
      horn(b,[a,off(a,s*.385,.275,.26),off(a,s*(.684+.072*i),.821-.219*i,.713)],
        [.211,.187,.007],brass,ash,GOLD);
    }
  }
}
function vertebra(b,r,forward,first,last){
  const sign=forward?-1:1;
  const length=forward?.505:.579;
  ball(b,black,HIDE,0,0,sign*length*.42,r,r*.936,length*.593+r*.559);
  const z=length*.36*sign;
  if(!last||forward)spine(b,V(0,r*.685,z),.135+r*.81,r*.336);
  for(let s of [-1,1]){
    for(let j=0;j<3;j++){
      const a=.39+j*.82,normal=V(s*sin(a),cos(a),0);
      const root=V(.856*r*normal.x,.846*r*normal.y,z-.266);
      const d=V(r*1.306*normal.x,r*1.149*normal.y+.048,z+.461);
      scute(b,root,d,normal,.55*r,(first||last)&&j===1?brass:j===0?iron:slate,
        (first||last)&&j===1?GOLD:STEEL,j===1);
    }
    if(forward){
      const p=V(0,-r*.971,z-.087),d=V(r*.774*s,-r*.659,z+.034);
      rod(b,first?brass:ember,p,d,.084,.042,first?GOLD:LIGHT);
    }else if(last){
      const root=V(.062*s,0,.122);
      horn(b,[root,V(s*.462,.046,.603),V(s*.721,.071,.832),V(s*.288,.038,1.412)],
        [.167,.141,.116,.005],brass,bone,GOLD);
      scute(b,root,V(s*.092,.127,1.69),up,.199,ember,LIGHT);
    }
  }
}
function skull(b){
  b.ball(black,0,.041,.061,.686,.479,.637,0,0,0,true,HIDE);
  ball(b,iron,STEEL,0,.196,.034,.679,.397,.659);
  ball(b,brick,HIDE,0,-.078,-.531,.448,.246,.619,.162);
  ball(b,coal,HIDE,0,-.218,-.629,.447,.116,.644);
  ball(b,ember,LIGHT,0,-.271,-.562,.367,.082,.596);
  for(let s of [-1,1]){
    const outward=V(s,.12,0);
    // Fanned cheek scales and two blade-shaped ears under the great horns.
    for(let i=0;i<5;i++){
      const root=V(s*(.42+.028*i),.32-i*.118,-.196-.04*i);
      const tip=V(s*(1.131-.065*i),.656-.283*i,.722-.086*i);
      scute(b,root,tip,outward,.236,i===2?brass:iron,i===2?GOLD:STEEL,i!==2);
    }
    const p=V(.429*s,.277,.139);
    const a=off(p,.265*s,.191,.17),c=off(p,.603*s,.498,.398);
    horn(b,[p,a,c,off(p,.93*s,.693,.704),off(p,1.156*s,1.037,.939),off(p,1.233*s,1.541,.962)],
      [.248,.275,.221,.143,.081,.005],ash,bone,HIDE,9);
    for(let j=0;j<3;j++){
      const u=.13+.179*j;
      const at=t=>p.clone().lerp(c,t);
      rod(b,j===1?ember:brass,at(u),at(u+.093),.281-.069*u,.281-.069*u,j===1?LIGHT:GOLD,9);
    }
    horn(b,[V(.486*s,.139,.269),V(.969*s,.187,.856),V(1.47*s,.351,.975)],
      [.228,.177,.006],iron,brass,STEEL);
    horn(b,[V(.216*s,.378,.262),V(.391*s,.895,.626),V(.516*s,1.215,.935)],
      [.149,.107,.005],iron,gilt,GOLD);
    // The brow overhangs a black socket and glowing iris.
    ball(b,coal,HIDE,.395*s,.092,-.483,.268,.192,.197,.193,-s*.511,.289*s);
    ball(b,honey,LIGHT,.439*s,.071,-.595,.178,.081,.081,0,-.598*s,.464*s);
    ball(b,white,LIGHT,.427*s,.079,-.627,.131,.042,.071,.17,-.59*s,.486*s);
    ball(b,coal,HIDE,.429*s,.071,-.686,.025,.073,.024,0,0,.031*s);
    const brow=V(.181*s,.070,-.757);
    scute(b,brow,V(.816*s,.526,-.211),V(s*.346,.444,-1),.166,brass,GOLD);
    rod(b,bone,brow,V(.733*s,.344,-.417),.057,.011,BLADE);
    for(let j=0;j<3;j++){
      const z=-.714-.215*j;
      scute(b,V(s*(.211+.041*j),-.103,z+.31),V(s*.445,-.165,z-.083),V(.83*s,.47,-.23),.129,j===1?slate:iron);
    }
    ball(b,iron,STEEL,.242*s,-.074,-1.136,.247,.184,.236,-.23);
    ball(b,coal,HIDE,.262*s,-.029,-1.317,.111,.066,.059,-.45,0,-.483*s);
    rod(b,ember,V(.175*s,-.091,-1.348),V(.324*s,.02,-1.341),.017,.006,LIGHT);
    for(let j=0;j<8;j++){
      const z=-1.218+.128*j,x=(.322+.056*sin(PI*j/7))*s,h=j===1?.277:j===6?.231:.102+.044*(j%2);
      horn(b,[V(x,-.203,z),V(x*1.05,-.265,z-.014),V(x*.946,-.252-h,z+.066)],
        [.066,.049,.004],ash,bone,BLADE,5);
    }
  }
  for(let i=0;i<5;i++){
    const z=-1.292+i*.289,y=.043+.142*i;
    scute(b,V(0,y-.127,z),V(0,y+.184,z+.415),V(0,.847,-.544),.237,i===4?brass:slate,i===4?GOLD:STEEL,i<4);
  }
  const cap=V(0,.22,-.584);
  horn(b,[cap,V(0,.601,-.418),V(0,.998,.215),V(0,1.437,.456)],[.148,.188,.099,.009],brass,gilt,GOLD);
  b.add(new T.OctahedronGeometry(.143),ember,0,.532,-.593,0,0,0,.824,1.76,.873,1,1,LIGHT);
}
function jaw(b){
  ball(b,coal,HIDE,0,-.103,-.515,.397,.154,.734);
  ball(b,honey,LIGHT,0,.014,-.576,.346,.081,.63);
  for(const s of [-1,1]){
    const hinge=V(.418*s,0,0),tip=V(.262*s,-.112,-1.217);
    rod(b,iron,hinge,tip,.179,.104,STEEL);
    for(let j=0;j<7;j++){
      const root=hinge.clone().lerp(tip,.312+j*.101);
      rod(b,bone,root,off(root,0,.154+(j===2?.095:0),.043),.047,.004,BLADE,5);
    }
    scute(b,hinge,V(.69*s,-.49,.182),V(s,-1,-.28),.19,brass,GOLD);
    horn(b,[off(hinge,0,-.13,0),off(hinge,.139*s,-.489,.248),off(hinge,.058*s,-.888,.462)],
      [.091,.057,.006],ash,bone);
  }
  ball(b,brass,GOLD,0,-.127,-1.092,.328,.116,.192);
}


// Arm and long wrist bones fold independently from the five wing fingers.
// Each finger is a curved spar, shared by the membranes on its two sides.
function upperWing(b,s){
  const elbow=V(1.09*s,.774,.67);
  rod(b,hide,V(),elbow,.366,.248,HIDE,10);
  ball(b,iron,STEEL,elbow.x,elbow.y,elbow.z,.281);
  for(let j=0;j<5;j++){
    const a=elbow.clone().multiplyScalar(.16*j);
    const p=off(a,.17*s,.128,-.149);
    scute(b,p,off(p,.219*s,.731-.044*j,.426),V(.29*s,1,-1),.247,j===2?brass:slate,j===2?GOLD:STEEL);
  }
  rod(b,ember,V(.01*s,.22,-.211),off(elbow,0,.04,-.278),.037,.018,LIGHT);
}
function foreWing(b,s){
  const wrist=V(s*1.092,1.187,-1.053);
  horn(b,[V(),V(.412*s,.729,-.49),wrist],[.216,.201,.133],iron,slate,STEEL,9);
  rod(b,brass,V(0,-.116,-.161),off(wrist,.022*s,-.119,-.161),.101,.073);
  for(let j=0;j<4;j++){
    const a=wrist.clone().multiplyScalar(.258*j);
    const p=off(a,-.087*s,.061,-.099);
    horn(b,[p,off(p,-.17*s,.272,.002),off(p,-.199*s,.543,.098)],
      [.142,.107,.005],iron,brass,STEEL,6);
  }
}
function wingFan(b,s){
  const points=[
    [4.51,-.742,2.184],[3.768,-2.522,2.71],[2.233,-3.179,3.27],
    [.435,-3.519,3.416],[-1.163,-2.966,3.129]
  ];
  const finger=(j,t)=>{
    const [x,y,z]=points[j],q=t*(1-t)*4;
    return V(s*(x*t+.177*q),y*t+q*(.686-.071*j),z*t-q*.546);
  };
  ball(b,iron,STEEL,0,.016,0,.32,.294,.306);
  b.add(new T.TorusGeometry(.298,.051,5,21),brass,0,.038,-.135,.19,-.273*s,.112,1,1,1,1,1,GOLD);
  ball(b,ember,LIGHT,0,.066,-.268,.125,.126,.097);
  horn(b,[V(-.061*s,.093,-.064),V(.02*s,.668,-.097),V(.237*s,.982,-.304),V(.516*s,1.14,-.502)],
    [.187,.118,.083,.002],ash,bone,BLADE);
  for(let i=0;i<points.length;i++){
    const n=i===0?1.48:1;
    const rings=[0,.18,.38,.56,.77,.937,1.043].map(t=>finger(i,t));
    horn(b,rings,[.138,.117,.11,.094,.069,.061,.009].map(w=>w*n),iron,ash,STEEL);
    for(let k=0;k<6;k++){
      const a=off(rings[k],0,.068*n,-.083*n),d=off(rings[k+1],0,.037*n,-.066*n);
      rod(b,k%3===0?brass:ember,a,d,.037*n,.019*n,k%3===0?GOLD:LIGHT,4);
    }
    if(i===0)for(let k=0;k<7;k++){
      const a=finger(i,.124*k+.055);
      scute(b,a,off(a,.71*s,.46-.037*k,.21),V(s*.31,1,-1),.171,k===1?brass:iron,k===1?GOLD:STEEL);
    }
    if(i===4)continue;
    const cloth=(u,v)=>{
      const scallop=sin(PI*v);
      const t=u*(1-.178*scallop-.063*sin(PI*v*5)*scallop*smooth(.67,1,u));
      const p=finger(i,t).lerp(finger(i+1,t),v);
      p.z+=.192*sin(PI*t)*scallop+.044*sin(v*PI*8.01)*t;
      p.y-=.151*sin(PI*t)*scallop;
      return p;
    };
    for(let j=0;j<11;j++){
      const v=j/11,e=(j+1)/11;
      for(let k=0;k<12;k++){
        if((i===1&&k===8&&(j===6||j===7))||(i===3&&k>9&&j===3)||(i===2&&k===9&&j===8))continue;
        const t=k/12,u=(k+1)/12;
        const brightness=.685+.365*sin(v*PI)+.147*cos(PI*j*.517);
        const c=blend(0xc34421,0x4c1021,t*.865+.11*sin(j*4));
        b.quad(cloth(t,v),cloth(u,v),cloth(u,e),cloth(t,e),scale(c,brightness),.728,s<0,HIDE);
      }
      const tip=cloth(1,v);
      rod(b,ash,tip,cloth(1,e),.028,.018,HIDE,4);
    }
    for(const v of [.29,.66]){
      const seg=[.169,.482,.68,.863,.986].map((t,j)=>off(cloth(t,v+.032*cos(j*4)),0,.012,-.035));
      tube(b,brick,seg,.021,4,HIDE,7);
      if(v<.5)tube(b,ember,seg.slice(0,3),.012,4,LIGHT,4);
    }
  }
  return finger(4,1);
}
// The short membrane at the shoulder stretches between bones. Its topology
// stays fixed while its corners move with the wing, elbow and flank.
function webbing(body,elbow,hand,last,s,m){
  const b=new Batch(),w=8,h=6;
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const id=j*(w+1)+i;
    b.vert(0,0,0,0,0,1,i/w,j/h,color(blend(brick,hide,j/h)),HIDE);
    if(i<w&&j<h)b.indices(id,id+1,id+w+2,id+w+1,s<0);
  }
  const cloth=b.mesh(body,m,true),geo=cloth.geometry;
  cloth.userData.cloak=true;
  cloth.frustumCulled=false;
  const pos=geo.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  const a=V(.74*s,.581,-.576),d=V(.589*s,-.222,1.469),e=V(),wr=V(),tip=V(),l=V(),r=V(),p=V();
  return ()=>{
    body.worldToLocal(elbow.getWorldPosition(e));
    body.worldToLocal(hand.getWorldPosition(wr));
    body.worldToLocal(hand.localToWorld(tip.copy(last)));
    for(let i=0;i<=w;i++){
      const u=i/w;
      if(u<=.5)l.copy(a).lerp(e,u*2);else l.copy(e).lerp(wr,2*u-1);
      r.copy(d).lerp(tip,u);
      r.z-=.36*sin(PI*u);
      for(let j=0;j<=h;j++){
        const v=j/h;
        p.copy(l).lerp(r,v);
        p.z+=.124*sin(PI*u)*sin(v*PI);
        pos.setXYZ(j*(w+1)+i,p.x,p.y,p.z);
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  };
}

function upperLeg(b,s,back){
  const k=back?1.19:1;
  ball(b,hide,HIDE,0,-.339,0,.47*k,.723,.497*k,.06);
  rod(b,hide,V(0,-.324,0),V(0,-1,0),.41*k,.317*k,HIDE,9);
  for(let j=0;j<4;j++){
    const a=V(.25*s*k,.243-.236*j,-.202);
    scute(b,a,off(a,s*(.259-.012*j),-.595,.19),V(s,0,-.292),.398*k,j%2?slate:iron,STEEL,j===2);
    const q=V(0,.122-.217*j,-.446*k);
    scute(b,q,off(q,.243*s,-.451,.074),V(.33*s,0,-1),.333,j===1?brass:iron,j===1?GOLD:STEEL);
  }
  ball(b,iron,STEEL,0,-1,0,.321*k,.341,.344*k);
  horn(b,[V(.25*s,-1,.081),V(.471*s,-.851,.206),V(.617*s,-.717,.457)],
    [.167,.123,.007],brass,bone,GOLD);
}
function lowerLeg(b,s,back){
  const k=back?.917:1;
  rod(b,iron,V(),V(0,-1,0),.279*k,.196*k,STEEL,9);
  for(let j=0;j<4;j++){
    const h=-.213*j;
    const a=V(.024*s,h,-.242*k);
    scute(b,a,off(a,.167*s,-.326,-.018),V(.261*s,0,-1),.24*k,j===0?brass:slate,j===0?GOLD:STEEL);
  }
  for(const [h,c,id] of [[-.35,brass,GOLD],[-.637,ember,LIGHT],[-.839,brass,GOLD]]){
    b.cyl(c,0,h,0,.306*k,.322*k,.078,10,0,0,0,1,id);
  }
}
function paw(b,s){
  ball(b,black,HIDE,0,.045,-.061,.422,.254,.461);
  for(let j=-1;j<3;j++){
    const toe=j===2?V(s*.299,.001,.231):V(j*.244,-.038,-.391+.083*abs(j));
    const bend=off(toe,j===2?.093*s:j*.117,.022,j===2?.185:-.27);
    const end=off(bend,j===2?.11*s:j*.064,-.147,j===2?.073:-.224);
    ball(b,iron,STEEL,toe.x,toe.y,toe.z,.161,.156,.223,0,-.213*j);
    horn(b,[toe,bend,end],[.141,.088,.004],ash,bone,BLADE);
  }
}
const down=V(0,-1,0);
function limb(bone,a,d,axis){
  bone.position.copy(a);axis.subVectors(d,a);
  bone.scale.y=axis.length();
  bone.quaternion.setFromUnitVectors(down,axis.normalize());
}
// A two-bone solve keeps each planted paw on the floor while the ribcage
// rocks. Forearm elbows point back, the larger hind knees point forward.
function solveLeg(leg,body,cycle,gait,raise,jump,collapse,lunge){
  const {s,back,thigh,shin,foot,hip,p,q,knee,axis,pole}=leg;
  const phase=cycle+(s<0?PI:0)+(back?PI*.866:0);
  const step=gait*cos(phase),lift=gait*max(0,sin(phase));
  const reach=back?.16:.616;
  body.localToWorld(p.copy(hip));body.parent.worldToLocal(p);
  q.set(s*((back?1.137:1.393)+.386*collapse+.077*lift+.268*lunge),
    .213+.349*lift+raise*(back?.042:.986)+jump*(back?1.531:1.088),
    (back?1.438:-1.585)+.716*step+raise*reach-lunge*.524-.574*jump);
  const d=axis.subVectors(q,p).length();
  axis.normalize();pole.set(.358*s,0,back?-1:1);
  pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  const r=back?1.227:1.193;
  const bend=sqrt(max(.029,r*r-.25*d*d));
  knee.copy(p).lerp(q,.5).addScaledVector(pole,bend);
  limb(thigh,p,knee,axis);limb(shin,knee,q,axis);
  foot.position.copy(q);
  foot.rotation.set(-.249*lift+.256*raise-.225*jump,-s*(.164+.212*collapse),-.09*step,'YXZ');
}

export function makeDrake(parent){
  const unit=group(parent),body=group(unit,0,2.035,0),m=armMat();
  const part=(parent,x,y,z,create)=>{
    const b=new Batch();create(b);const obj=b.mesh(parent,m,true);
    obj.position.set(x,y,z);return obj;
  };
  part(body,0,0,0,chest);
  unit.scale.set(1.102,1.128,1.056);
  const neck=[],tail=[],wings=[],legs=[];
  for(let i=0;i<4;i++){
    const prev=i?neck[i-1]:body;
    const node=part(prev,0,i?0:.146,i?-.505:-1.01,b=>vertebra(b,.676-.076*i,true,!i,i===3));
    neck.push(node);
  }
  const head=part(neck.at(-1),0,.005,-.458,skull);
  const lower=part(head,0,-.293,-.074,jaw);
  const mouth=group(head,0,-.44,-1.288),weapon=group(head,0,-.182,-.132);
  for(let i=0;i<9;i++){
    const prev=i?tail[i-1]:body;
    tail.push(part(prev,0,i?0:-.026,i?.579:1.309,b=>vertebra(b,.695-.071*i,false,!i,i===8)));
  }
  const sting=group(tail[7]);sting.rotation.y=PI;
  for(const s of [-1,1]){
    const arm=part(body,.792*s,.637,-.534,b=>upperWing(b,s));
    const elbow=part(arm,s*1.09,.774,.67,b=>foreWing(b,s));
    let last;
    const hand=part(elbow,s*1.092,1.187,-1.053,b=>{last=wingFan(b,s);});
    const web=webbing(body,elbow,hand,last,s,m);
    wings.push({s,arm,elbow,hand,web});
    for(const back of [false,true]){
      const thigh=part(unit,0,0,0,b=>upperLeg(b,s,back));
      const shin=part(unit,0,0,0,b=>lowerLeg(b,s,back));
      const foot=part(unit,0,0,0,b=>paw(b,s));
      const hip=V((back?.782:.948)*s,back?-.21:.016,back?.979:-.874);
      legs.push({s,back,thigh,shin,foot,hip,p:V(),q:V(),knee:V(),axis:V(),pole:V()});
    }
  }
  return {type:'drake',unit,body,neck,head,tail,lower,mouth,wings,legs,fang:weapon,sting,weapon,m,sc:1.62,weaponId:'teeth'};
}

export function poseDrake(model,a,time){
  const {unit,body,neck,head,tail,lower,wings,legs,fang,sting,m}=model;
  const ac=a.action,kind=ac?.kind,t=ac?.t||0,life=t/(ac?.duration||1),wind=ac?.wind||1,active=ac?.active||0;
  const prep=ac?.attack?smooth(0,.733*wind,t)*smooth(wind+.042,wind-.252,t):0;
  const hit=ac?.attack?smooth(wind-.154,wind+.046,t)*smooth(1,.671,life):0;
  const snap=kind==='snap'?hit:0,slam=kind==='pounce'?hit:0;
  const pounce=kind==='pounce'?prep:0;
  const jump=kind==='pounce'?sin(PI*clamp((t-wind*.511)/(wind*.507))):0;
  const coil=kind==='coil'?smooth(0,.577,t)*smooth(1,.758,life):0;
  const spin=kind==='coil'?coilTurn(ac):0;
  const roar=kind==='awaken'?smooth(.013,.391,life)*smooth(.968,.681,life):0;
  const cast=kind==='cinders'?smooth(0,.661*wind,t)*smooth(1,.655,life):0;
  const breath=ac?.breath?smooth(0,wind*.904,t)*smooth(1,.81,life):0;
  const aim=ac?.breath?fireAngle(ac)*breath:0;
  const spit=ac?.breath?smooth(wind-.319,wind+.067,t)*smooth(wind+active+.206,wind+active,t):0;
  const kneel=kind==='broken'?smooth(0,.15,life)*smooth(1,.871,life):0;
  const fall=a.dead?smooth(0,1,a.deathT):0;
  const stride=a.stride,gait=clamp(a.speed/3.2);
  const rest=sin(time*2.731),sway=sin(time*1.14+.7);
  const beat=sin(time*(a.phase===2?4.387:3.57)-.238);
  const lift=roar+.592*cast;
  const collapse=max(fall,kneel);
  const spread=max(roar,jump,cast,breath,.69*prep,.744*coil,a.phase===2?.582:.348);
  const breathe=rest*.063+gait*.064*cos(stride*2);
  const bob=.047*sway+gait*.115*sin(stride);
  unit.position.set(a.x,a.y,a.z);
  unit.rotation.y=-a.dir;
  body.position.y=2.06+breathe+.611*lift-.456*pounce+1.481*jump-.402*slam-.221*snap-.56*coil-.973*kneel-1.42*fall;
  body.rotation.set(.02+.034*rest+.366*lift-.218*slam-.112*snap+.11*jump-.115*kneel,
    spin+(.5* bob)*(1-coil)-.513*aim,.51*bob+.103*aim-.167*kneel+.911*fall,'YXZ');
  for(let i=0;i<neck.length;i++){
    const n=neck[i],beginning=i===0,w=beginning?.476:.174;
    const curve=[.713,-.224,-.437,-.532][i];
    const react=[-.106,-.082,.222,.421][i];
    n.rotation.set(curve+react*lift+(.021+.013*i)*sin(time*3.1-i*.46)
       +.142*prep*(1-breath)-.15*snap-.128*slam+.076*jump-.073*collapse
       +.09*coil+(i===0?-.258:.162)*spit,
      -aim*w+.047*sin(time*1.41-i*.393)*(1-breath)+.19*fall,
      .025*sway-.072*aim,'YXZ');
  }
  head.rotation.set(.174+.059*rest+.46*lift+.192*prep-.122*spit+.355*snap+.365*slam+.135*coil+.195*collapse,
    .034*sway-.151*aim,.044*rest-.14*aim+.355*fall,'YXZ');
  lower.rotation.x=-.082-.04*rest-.79*roar-.673*cast-.531*breath-.168*spit-.64*(kind==='snap'?prep:0)-.26*slam-.12*fall;
  for(let i=0;i<tail.length;i++){
    const q=i/8;
    const wave=sin(time*2.107-i*.506);
    const base=i===0?.493:i<3?.109:-.111;
    const drop=i===0?.297:i===4?-.143:i===6?-.254:i===8?-.218:0;
    tail[i].rotation.set(mix(base+.032*rest+.085*wave,drop,coil)-.063*collapse-.094*lift+.059*jump,
      (.126+.059*q)*wave*(1-coil)+.17*collapse,.041*wave,'YXZ');
  }
  for(const {s,arm,elbow,hand,web} of wings){
    const flight=jump*.337+beat*(.097+.049*spread);
    arm.rotation.set(-.04-.067*rest-.215*lift,s*(-.214-.09*rest+.393*spread-.137*gait-.37*collapse),
      s*(-.019+flight+.221*lift+.142*spread-.18*slam-.28*collapse),'YXZ');
    elbow.rotation.z=s*(-.11+.22*spread+.15*jump+.061*beat);
    elbow.rotation.y=s*(-.316+.43*spread-.285*collapse);
    hand.rotation.set(-.102+.113*rest-.215*lift+.082*jump-.271*collapse,
      s*(-.56-.053*rest+.588*spread-.41*collapse),s*(.071+.142*beat+.129*spread+.1*lift-.169*collapse),'YXZ');
    web();
  }
  for(const leg of legs)solveLeg(leg,body,stride,gait,lift,jump,collapse,snap+slam);
  model.weapon=coil>0?sting:fang;
  const danger=ac?.attack&&t<=wind+.036?smooth(.14,1,t/wind):0;
  const u=m.uniforms;
  u.flash.value=a.hurt*4.29;u.threat.value=danger;
  u.phase.value=a.phase===2?1:0;u.fade.value=1-smooth(.2,1,fall);
  unit.visible=fall<.995;model.danger=danger;
}

