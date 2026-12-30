import * as T from 'three';
import {PI,TAU,sin,cos,abs,smooth,dist} from './math.js';
import {vanes,perch,block,height} from './land.js';
import {V,Batch,group,scale} from './geometry.js';
import {U} from './render.js';

const brass=0xcb8d3f,honey=0xffd17c,bronze=0x875033,iron=0x242a34,
  enamel=0x127782,kingfisher=0x30aeb0,pearl=0xffecc8,deep=0x113247,ruby=0xa42919,
  glow=[.26,1.66,1.82];
const bead=(b,col,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0)=>b.ball(col,x,y,z,w,h,d,rx,ry,rz,false);
const hoop=(b,c,x,y,z,r,w,rx=0,ry=0,rz=0,n=22)=>{
  b.add(new T.TorusGeometry(r,w,5,n),c,x,y,z,rx,ry,rz);
};

function brightwork(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...U,flare:{value:0}},
    vertexShader:`
      attribute vec3 color;
      varying vec3 P,C,N;
      void main(){
        C=color;N=normalize(mat3(modelMatrix)*normal);
        P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P,C,N;
      uniform vec3 tint,sunDir;
      uniform float flare;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-P);
        float sun=max(0.,dot(n,sunDir));
        float r=pow(1.-clamp(dot(v,n),0.,1.),2.7);
        float highlight=pow(max(0.,dot(normalize(v+sunDir),n)),27.);
        float rim=smoothstep(.15,.83,reflect(-v,n).y);
        vec3 color=C*(vec3(.633,.691,.734)+.25*n.y+sun*vec3(.76,.625,.495));
        color+=highlight*vec3(1.,.94,.76)+rim*C*.256+r*vec3(.239,.431,.492);
        if(C.g>1.3)color=vec3(.56,1.26,1.4);
        color*=mix(tint,vec3(1.),.43);
        color+=vec3(.04,.649,.718)*flare*(.33+r+.38*rim);
        vec3 fog=cameraPosition.x< -270.?vec3(.23,.41,.69):cameraPosition.x>270.?
          vec3(.12,.22,.33):vec3(.73,.661,.556);
        gl_FragColor=vec4(mix(color,fog,.78*smoothstep(8.,61.,distance(cameraPosition,P))),1.);
      }`
  });
}

// A metal flight feather is folded down its spine. Staggered tips and a
// colored strip across the fold leave a readable pattern in silhouette.
function quill(b,a,end,width,curve,base,tip){
  const axis=end.clone().sub(a);
  const across=V(-axis.z,0,axis.x).normalize();
  let prev;
  for(const t of [0,.28,.69,.875,1]){
    const f=t===0?.37:t===1?.028:t===.28?1:t===.69?.844:.551;
    const c=t>.7?tip:base;
    const center=a.clone().addScaledVector(axis,t).addScaledVector(across,curve*t*(1-t)*4);
    center.y+=width*.17*sin(PI*t);
    const l=center.clone().addScaledVector(across,-width*f);
    const r=center.clone().addScaledVector(across,width*.876*f);
    center.y+=width*f*.295;
    if(prev){
      b.quad(prev[0],prev[1],center,l,c);
      b.quad(prev[1],prev[2],r,center,scale(c,.745));
    }
    prev=[l,center,r];
  }
}

function wing(parent,s,m){
  const shoulder=group(parent,.119*s,.048,-.122);
  const wrist=group(shoulder,.367*s,.031,-.084);
  const b=new Batch(),primaries=new Batch();
  // Narrow upper arms, a fan of secondaries, then the jointed primaries.
  for(let j=0;j<7;j++){
    const u=j/6;
    quill(b,V(s*(.012+.284*u),.031,-.061*u),V(s*(.073+.45*u),-.03,.333-.208*u),
      .052,-s*.008,j%2?enamel:deep,j%2?honey:pearl);
  }
  for(let j=0;j<5;j++){
    const u=j/4;
    quill(b,V(.288*u*s,.057,-.083*u),V((.129+.307*u)*s,.032,.157-.149*u),
      .059,.012*s,j%2?brass:honey,bronze);
  }
  b.rod(iron,V(),V(.373*s,.03,-.084),.057,.042,8);
  b.rod(brass,V(0,.039,-.026),V(.369*s,.059,-.107),.031,.02,8);
  bead(b,honey,0,.03,0,.082,.057,.086);
  bead(b,glow,0,.073,-.015,.046,.023,.05);
  for(let j=0;j<9;j++){
    const u=j/8;
    const tip=V((.616-.428*u*u)*s,.035-.096*u+.056*sin(PI*u),.021+.43*u);
    quill(primaries,V((.005+.062*j/8)*s,.004-j*.004,.009+.019*j),tip,.048,
      s*(.012+.016*u),j%3===0?enamel:deep,j<3?pearl:j%2?honey:kingfisher);
    if(j%2===0)primaries.rod(brass,V(.046*s,.028,.026*j),tip.clone().multiplyScalar(.82),.009,.003,4);
  }
  for(let j=0;j<6;j++){
    const u=j/5;
    quill(primaries,V(.007*s,.027,.081*u),V((.413-.31*u)*s,.059-u*.086,-.073+.343*u),
      .053,.034*s,j%2?honey:brass,j<3?pearl:enamel);
  }
  bead(primaries,bronze,.013*s,.032,0,.094,.069,.112);
  bead(primaries,kingfisher,.033*s,.079,-.014,.06,.044,.063);
  hoop(primaries,honey,.034*s,.098,-.012,.052,.006,PI/2,0,0,12);
  b.mesh(shoulder,m);primaries.mesh(wrist,m);
  return {shoulder,wrist,s};
}

export function makeFalcon(parent){
  const root=group(parent),body=group(root),head=group(body,0,.112,-.237);
  const tail=group(body,0,-.013,.187),feet=group(root);
  const m=brightwork(),b=new Batch(),faceplate=new Batch(),fan=new Batch(),boots=new Batch();
  // Dark teal clock case, ivory breast and an enamelled flight pack.
  bead(b,deep,0,.002,0,.181,.185,.338);
  bead(b,pearl,0,-.043,-.114,.149,.158,.249);
  bead(b,brass,0,.027,.035,.16,.17,.274);
  bead(b,enamel,0,.136,.066,.136,.086,.221);
  for(let i=0;i<5;i++){
    const z=-.083+i*.066;
    const y=.174+.043*sin(i*.88);
    bead(b,i%2?brass:honey,0,y,z,.096-.008*i,.022,.051);
  }
  for(const s of [-1,1]){
    // The gears sit on a spindle through both shoulders.
    bead(b,bronze,s*.146,.019,-.026,.041,.105,.117);
    hoop(b,honey,s*.181,.022,-.025,.087,.013,0,PI/2,0,16);
    bead(b,glow,s*.193,.022,-.025,.014,.026,.026);
    bead(b,ruby,s*.054,.063,.193,.041,.045,.066);
    for(let i=0;i<4;i++){
      bead(b,i%2?bronze:brass,s*(.092+.01*(i%2)),-.101+i*.037,-.193+i*.062,.031,.064,.043,.66);
    }
    const a=V(.055*s,-.106,-.014);
    boots.rod(iron,a,V(.07*s,-.232,.026),.025,.016,7);
    boots.rod(brass,V(.07*s,-.223,.022),V(.077*s,-.297,-.04),.019,.015,7);
    for(const k of [-1,0,1]){
      boots.rod(honey,V(.077*s,-.293,-.04),V(.077*s+k*.033,-.308,-.096+abs(k)*.017),.012,.006,5);
    }
  }
  for(let i=-3;i<=3;i++){
    const k=abs(i);
    quill(fan,V(i*.016,0,0),V(i*.073,.027-k*.012,.47-k*.052),.051,i*.004,
      i%2?deep:enamel,i%2?pearl:honey);
  }
  // The split beak, eyebrow plates and illuminated eyes read in profile.
  bead(faceplate,pearl,0,.02,0,.145,.154,.172);
  bead(faceplate,enamel,0,.067,.018,.158,.134,.174);
  bead(faceplate,brass,0,.155,.05,.058,.06,.172,.34);
  faceplate.rod(honey,V(0,.081,-.121),V(0,.007,-.253),.078,.041,8);
  faceplate.rod(iron,V(0,.014,-.251),V(0,-.068,-.237),.042,.002,7);
  for(const s of [-1,1]){
    bead(faceplate,deep,s*.097,.074,-.111,.057,.063,.061);
    bead(faceplate,glow,s*.119,.071,-.147,.026,.024,.027);
    faceplate.rod(honey,V(.018*s,.118,-.184),V(.151*s,.148,-.007),.026,.012,6);
    faceplate.rod(brass,V(.051*s,.172,0),V(.116*s,.194,.215),.027,.001,5);
    faceplate.rod(iron,V(.115*s,.008,-.099),V(.096*s,-.098,-.076),.026,.007,5);
  }
  b.mesh(body,m);faceplate.mesh(head,m);fan.mesh(tail,m);boots.mesh(feet,m);
  const wings=[wing(body,-1,m),wing(body,1,m)];
  return {root,body,head,tail,feet,m,wings};
}
export function poseFalcon(model,bird,time,rest=false){
  const {root,body,head,tail,wings,feet,m}=model;
  const b=bird,k=rest?0:b.boost||0;
  const f=b.flap||0,run=smooth(2,9,b.speed||0);
  root.rotation.set(rest?0:b.pitch||0,-b.yaw,rest?0:b.bank||0,'YXZ');
  body.position.y=rest?.011:.033*sin(f-.83);
  body.rotation.x=rest?.704:.09+(1.-run)*.078-.061*sin(f);
  tail.rotation.x=rest?.349:.174+sin(f-1.6)*.182+run*.12-k*.29;
  tail.scale.x=rest?.47:1.-k*.62;
  head.rotation.x=-body.rotation.x*.837+.078*cos(time*3.43);
  head.rotation.y=(rest?.54:.27)*sin(time*1.67)*cos(time*.913);
  feet.rotation.x=rest?0:-1.3+1.07*k;
  m.uniforms.flare.value=k+.05*(b.charge||0);
  for(const {shoulder,wrist,s} of wings){
    const stroke=(.775-.294*run)*sin(f)+.098;
    shoulder.rotation.set(rest?-.533:.048*sin(f+.89),
      -s*(rest?1.256:.123+.734*k),s*(rest?-.435:stroke*(1.-k*.67)),'YZX');
    wrist.rotation.set(rest?.162:-.113*sin(f-1.32),-s*(rest?.22:.18+.223*k+.119*cos(f)),
      s*(rest?.279:.532*sin(f-1.22)-.183)*(1.-k*.8),'YZX');
  }
}


function signalPost(env,post,i,material){
  const {x,z}=post,y=height(x,z);
  const c=i?0x167797:0xc43515;
  const root=group(env.fx,x,y,z),hub=group(root,0,3.54,.236);
  const wheel=group(hub),sails=group(wheel);
  const base=new Batch(),rim=new Batch(),fabric=new Batch();
  root.rotation.y=i?-.78:2.31;
  block(x,z,.49,3.84,y,'post');
  // Stone footing, a timber shaft with a bronze casing, and a narrow ladder.
  const rock=env.s.batch('rustic_stone_wall',x,z);
  rock.cyl(0xcdba9f,x,y-.234,z,.95,.803,.81,10,0,.257,0,2.4);
  rock.cyl(0xe8c993,x,y+.237,z,.874,.83,.143,10,0,.257,0,2.4);
  base.cyl(iron,0,1.966,0,.195,.133,3.22,8);
  for(const s of [-1,1]){
    base.rod(bronze,V(s*.437,.36,0),V(s*.123,2.73,0),.049,.043,6);
    base.rod(honey,V(s*.394,.371,0),V(s*.181,1.694,0),.021,.009,5);
  }
  for(const h of [.346,.81,1.143,1.58,2.74,2.863,3.045,3.19]){
    const f=h<2?.236:.197;
    base.cyl(brass,0,h,0,f,f,h<.4?.17:.082,10);
  }
  for(let n=0;n<6;n++)base.rod(n%2?brass:bronze,V(-.213,1.69+n*.172,-.153),V(.213,1.69+n*.172,-.153),.024,.024,6);
  base.cyl(iron,0,3.54,.073,.197,.26,.68,12,PI/2);
  base.rod(brass,V(0,3.56,-.11),V(0,4.14,-.11),.164,.007,7);
  for(let j=0;j<4;j++){
    const a=TAU*j/4;
    const q=(u,v,w)=>V(cos(a)*u-sin(a)*v,sin(a)*u+cos(a)*v,w);
    rim.rod(brass,q(.1,0,0),q(1.569,0,0),.049,.019,6);
    rim.rod(bronze,q(.86,0,0),q(1.38,.486,0),.023,.014,5);
    // Each sail is a folded, tapering blade edged in gold.
    for(let k=0;k<6;k++){
      const lo=k/6,hi=(k+1)/6;
      const leading=u=>q(.32+u*1.285,.026,.057);
      const trailing=u=>q(.35+u*1.09,.135+u*.323,-.11+.045*sin(u*PI));
      const A=leading(lo),B=leading(hi),C=trailing(hi),D=trailing(lo);
      fabric.quad(A,B,C,D,k===4?pearl:k===1?honey:scale(c,1+.11*k));
      fabric.rod(honey,C,D,.012,.012,4);
      if(k===5)fabric.rod(honey,B,C,.018,.018,5);
    }
  }
  bead(rim,bronze,0,0,.1,.326,.326,.145);
  hoop(rim,honey,0,0,.133,.323,.026);
  hoop(rim,brass,0,0,0,.881,.021,0,0,0,33);
  bead(fabric,glow,0,0,.221,.153,.153,.11);
  const glass=new T.OctahedronGeometry(.226);
  fabric.add(glass,honey,0,0,.276,0,0,0,.72,1.2,.37);
  base.mesh(root,material);rim.mesh(wheel,material);fabric.mesh(sails,material);
  return {root,wheel,sails,post,hub};
}
function roost(env,mat){
  const {x,z}=perch,y=height(x,z),b=new Batch();
  const base=group(env.fx,x,y,z);
  block(x,z,.387,1.54,y,'perch');
  b.cyl(bronze,0,.047,0,.444,.316,.39,10);
  b.cyl(iron,0,.707,0,.151,.117,1.04,10);
  for(const dy of [.24,.373,.846,1.061,1.19])b.cyl(honey,0,dy,0,.207,.19,.059,10);
  b.rod(iron,V(-.363,1.344,0),V(.363,1.344,0),.048,.048,10);
  for(const f of [-1,1]){
    bead(b,honey,.363*f,1.344,0,.055,.079,.063);
    b.rod(brass,V(0,1.069,0),V(f*.286,1.337,0),.045,.027,6);
  }
  b.mesh(base,mat);
  return base;
}
export function courierScene(env){
  const mat=brightwork();
  const posts=vanes.map((o,j)=>signalPost(env,o,j,mat));
  const stand=roost(env,mat),model=makeFalcon(env.fx),root=model.root;
  const parked={yaw:-1.961};
  return (g,t,buf)=>{
    const p=g.p,b=g.bird,home=dist(p,perch)<17;
    stand.visible=home;
    for(const o of posts){
      const live=!g.save.loot.includes(o.post.id);
      o.root.visible=dist(o.post,p)<47;
      if(!o.root.visible)continue;
      o.sails.visible=live;
      if(!live)continue;
      o.wheel.rotation.z=1.637*t+.34*sin(t*.73);
      for(let j=0;j<23;j++){
        const a=t*.619+j*4.4,h=(t*.35+.67*j)%1;
        buf.dot(o.post.x+.46*cos(a),o.root.position.y+.55+h*4.54,o.post.z+.47*sin(a),
          .064+.053*sin(a),[1,.74,.24],.91*sin(PI*h));
      }
    }
    const waiting=home&&!g.save.loot.includes('kestrel');
    root.visible=waiting||!!b&&!p.dead;
    if(!root.visible)return;
    if(waiting){
      root.position.set(perch.x,stand.position.y+1.689,perch.z);
      stand.rotation.y=-parked.yaw;
      poseFalcon(model,parked,t,true);
      return;
    }
    root.position.set(b.x,b.y,b.z);poseFalcon(model,b,t);
    const flare=b.boost;
    const n=flare>0?16:b.seek?9:5;
    const dx=sin(b.yaw),dz=-cos(b.yaw);
    for(let j=0;j<n;j++){
      const h=(j/n+t*1.72)%1;
      const a=TAU*h+t*2.35+j;
      const behind=h*(.84+flare*2.1);
      const x=b.x-dx*behind+.13*sin(a),z=b.z-dz*behind+.123*cos(a);
      buf.dot(x,b.y+.124*sin(a*.65)-.37*h,z,.041+flare*.117,
        b.seek?[1,.77,.247]:[.176,.929,1],(1-h)*(.674+.32*flare));
    }
  };
}

