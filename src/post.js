import * as T from 'three';
import {PI,TAU,sin,cos,hypot,dist} from './math.js';
import {surface} from './render.js';
import {V,Batch,scale,blend,group} from './geometry.js';
import {height,block} from './land.js';
import {stations,dispatch,letterCount} from './windland.js';
import {frame} from './village.js';

const gold=0xc58b39,amber=0xf0cd73,brass=0x88602e,iron=0x272d2c,pine=0x10433f;
const stone=[1.111,1.121,1.07],teal=[.39,.773,.761];

function foxSeal(b,at,k,side){
  // The repeated double V is the courier mark, cast on both faces.
  const p=(u,v,d=.01)=>at(u*k,5.156+v*k,side*(.376+d));
  for(let i of [-1,1]){
    const ear=p(i*.438,.504),jaw=p(0,-.469),cheek=p(i*.397,-.07),inner=p(0,.141);
    b.quad(ear,cheek,jaw,inner,0xc6621e,2);
    b.quad(p(i*.457,.528,.041),p(i*.276,.216,.041),p(i*.375,.019,.041),p(i*.392,.017,.041),amber,2);
    b.quad(p(i*.397,-.07,.052),p(0,-.469,.052),p(0,-.28,.052),p(i*.15,-.111,.052),0xffe6ab,1);
    b.rod(iron,p(i*.228,.013,.067),p(i*.069,-.064,.067),.042*k,.029*k,6);
  }
  const q=p(0,-.398,.05);
  b.ball(iron,q.x,q.y,q.z,.107*k,.08*k,.09*k,0,0,0,false);
}
export function courierGate(env,loc,a){
  const {x,z}=loc,y=height(x,z),{s}=env;
  const {point:p,box}=frame(x,y,z,a);
  const granite=s.pair('rock_face_04',x,z),work=s.pair('',x,z,{double:true});
  for(const low of [false,true]){
    const stonework=low?granite.coarse:granite,b=low?work.coarse:work;
    for(const side of [-1,1]){
      const u=side*2.381,q=p(u);
      if(!low)block(q.x,q.z,.604,6.148,y-.718);
      const n=low?6:11;
      box(stonework,stone,u,-.065,0,1.263,1.45,1.228,0,2.4);
      stonework.cyl(teal,q.x,y+2.748,q.z,.458,.354,4.49,n,0,a,0,2.05);
      for(const h of [.72,4.573]){
        b.cyl(brass,q.x,y+h,q.z,.59,.614,.272,n,0,a);
        box(b,pine,u,h+.197,0,1.052,.187,1.07);
        if(!low){
          b.cyl(gold,q.x,y+h-.183,q.z,.497,.496,.102,11);
          b.cyl(gold,q.x,y+h+.053,q.z,.656,.643,.078,11);
        }
      }
      box(b,iron,u,5.119,0,.745,.625,.731);
      b.cyl(gold,q.x,y+5.681,q.z,.451,.026,.853,6,0,a);
      b.cyl(0x7fffe3,q.x,y+5.571,q.z,.207,.159,.362,n,0,a);
      for(const depth of [-1,1]){
        for(let i=0;i<3;i++){
          if(low&&i!==1)continue;
          const root=p(side*(.298+i*.312),4.829-i*.124,.227*depth);
          const tip=p(side*(2.861+i*.118),6.146-i*.38,.242*depth);
          b.rod(i===0?amber:gold,root,tip,.189-i*.025,.011,low?3:6);
        }
        if(!low){
          for(let i=0;i<4;i++){
            const l=2.112+i*.18;
            b.rod(gold,p(l*side,1,.397*depth),p(l*side,4.413,.31*depth),.042,.035,6);
          }
          box(b,pine,u,2.808,.434*depth,.407,3.535,.023);
          box(b,amber,u,3.617,.458*depth,.274,.251,.052,PI/4);
          box(b,gold,u,2.738,.459*depth,.028,2.983,.061);
        }
      }
      b.rod(pine,p(side*.18,5.288),p(u,4.18),.215,.218,n);
      b.rod(brass,p(side*.584,4.848),p(u,3.659),.084,.111,n);
    }
    const q=p(0,5.156);
    b.cyl(gold,q.x,q.y,q.z,.919,.919,.51,low?12:24,PI/2,a,0);
    b.cyl(pine,q.x,q.y,q.z,.821,.821,.739,low?12:24,PI/2,a,0);
    if(!low){
      for(const side of [-1,1]){
        const v=p(0,5.156,.375*side);
        b.add(new T.TorusGeometry(.669,.021,5,28),amber,v.x,v.y,v.z,0,a,0);
      }
    }
    for(const side of [-1,1])foxSeal(b,p,1,side);
    b.cyl(gold,q.x,y+6.291,q.z,.16,.012,.828,7);
  }
  return p;
}
export function postLights(g,t,buf,loc,at){
  if(dist(g.p,loc)>59)return;
  const known=g.save.loot.includes('reins');
  const light=known?[.49,.977,.84]:[1,.74,.36];
  for(let s of [-1,1]){
    const q=at(s*2.381,5.643);
    buf.dot(q.x,q.y,q.z,1.263,light,.727+.161*sin(3*t));
    buf.dot(q.x,q.y,q.z,.36,[1,1,.74],1.26);
  }
  if(!known)return;
  for(let i=0;i<45;i++){
    const f=(t*.217+i*.6153)%1;
    const q=at(1.81*sin(i*1.63+f),.121+4.051*f,.349*sin(i+f*7));
    buf.dot(q.x,q.y,q.z,.033+.036*sin(i*1.78)**2,light,.932*sin(f*PI));
  }
}

// Ghost letters hover over the road so they can be taken from the saddle.
export function dispatches(root){
  const b=new Batch(surface('',{double:true}));
  b.box(0xdac696,0,0,0,.834,.541,.102);
  b.box(0x9d6136,0,0,0,.896,.588,.088);
  for(const s of [-1,1]){
    const p=(u,v)=>V(u,v,.058*s);
    b.quad(p(-.423,.267),p(.422,.267),p(.005,-.065),p(-.005,-.065),0xffedc4);
    for(const i of [-1,1])b.rod(0x794221,p(i*.42,.23),p(0,-.076),.014,.016,5);
    b.cyl(0xa32d15,0,-.074,.071*s,.109,.114,.065,11,PI/2);
    b.box(0xf1ba57,0,-.077,.106*s,.084,.085,.023,0,0,PI/4);
  }
  const geo=b.geo(),letters=stations.map(o=>{
    const mesh=new T.Mesh(geo,b.mat);
    root.add(mesh);mesh.position.set(o.x,height(o.x,o.z)+1.16,o.z);
    const seal=new T.Mesh(new T.TorusGeometry(.689,.041,6,24),new T.MeshBasicMaterial({color:0xfbb250}));
    mesh.add(seal);
    return {o,mesh,seal};
  });
  const symbol=group(root,dispatch.x,height(dispatch.x,dispatch.z)+2.713,dispatch.z);
  const mark=new T.Mesh(new T.OctahedronGeometry(.121),new T.MeshBasicMaterial({color:0xffe6a1}));
  symbol.add(mark);mark.scale.y=1.68;
  return (g,t,buf)=>{
    const s=g.save;
    symbol.visible=dist(g.p,dispatch)<36&&!s.loot.includes('delivered');
    if(symbol.visible){
      mark.position.y=.148*sin(2.07*t);mark.rotation.y=t;
      const v=symbol.position,urgent=letterCount(s)===3;
      buf.dot(v.x,v.y+mark.position.y,v.z,urgent?1.64:.863,urgent?[.46,1,.819]:[1,.76,.39],.86);
    }
    for(const {o,mesh,seal} of letters){
      const on=s.slain.includes(o.warden),d=dist(g.p,o);
      mesh.visible=!s.loot.includes(o.id)&&d<66;
      if(!mesh.visible)continue;
      seal.visible=!on;
      mesh.position.y=height(o.x,o.z)+1.259+.161*sin(t*2.761+o.z);
      mesh.rotation.set(.081*sin(t),t*.88,.119*sin(t*1.72),'YXZ');
      const c=on?[.3,.96,.822]:[1,.601,.169];
      buf.dot(o.x,mesh.position.y,o.z,2.589,c,.72);
      for(let j=0;j<18;j++){
        const f=(t*.483+j*.593)%1,a=j*TAU*.473+t*1.29;
        buf.dot(o.x+.459*sin(a),mesh.position.y+f*2.966-.628,o.z+.459*cos(a),.067,c,.95*sin(f*PI));
      }
    }
  };
}
