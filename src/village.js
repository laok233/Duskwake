import {PI,TAU,sin,cos} from './math.js';
import {WX,mills,windHeight} from './windland.js';
import {block} from './land.js';
import {group,V,Batch,scale} from './geometry.js';
import {surface} from './render.js';

const cottages=[
  // east, north, scale, facing angle, upper storey, roof
  [32.4,-105.9,.984,1.292,1,1],[29.24,-97.36,1.07,1.844,0,0],
  [48.83,-97.4,1.109,-2.16,1,2],[46.74,-118.67,1.16,-.665,1,0],
  [54.63,-102.34,.81,-1.976,0,1],[38.82,-124.39,.852,-.683,0,2],
  [30.4,-110.9,.74,1.021,0,0],[94.88,-157.18,.941,1.196,0,1],
  [121.47,-145.16,.957,-1.476,0,2],[37.16,-66.174,.721,2.184,0,0],
  [59.61,-89.45,.956,-2.917,0,1],[-48.14,-156.96,.736,.22,0,2],
  [-8.831,-5.75,.843,1.312,0,1]
];
const stone=[1.183,1.164,1.111],board=[.827,.68,.513],oak=[.773,.691,.628];
const iron=0x342926,gold=0xd79c49,trim=0x57321c,blue=0x175059;
const plaster=[1.59,1.516,1.343];
const slate=[[.452,.628,.69],[1.468,.691,.427],[1.601,1.217,.651]];
export function frame(x,y,z,a=0,k=1){
  const c=cos(a)*k,s=sin(a)*k;
  const point=(u=0,h=0,v=0)=>V(x+u*c+v*s,y+h*k,z+v*c-u*s);
  const box=(b,col,u,h,v,w,H,d,rot=0,tile=1.6,pitch=0,yaw=0)=>{
    b.box(col,x+u*c+v*s,y+h*k,z+v*c-u*s,w*k,H*k,d*k,pitch,a+yaw,rot,tile);
  };
  return {point,box};
}
export function placeVillage(){
  for(const [u,z,k,a,t] of cottages){
    const base=frame(WX+u,0,z,a,k);
    for(const i of [-1,0,1])for(const j of [-1,1]){
      const p=base.point(i*1.651,0,j*.901);
      block(p.x,p.z,1.255*k,(t?7.54:5.72)*k+1,windHeight(WX+u,z)-1,'wall');
    }
  }
  for(const [u,z,k] of mills)block(WX+u,z,2.715*k,13.4*k+2,windHeight(WX+u,z)-2,'tower');
  block(WX+44.58,-109.31,1.312,1.52);
}

function cottage(env,u,z,k,a,tall,roof){
  const {s,r}=env,x=WX+u,y=windHeight(x,z)+.064;
  const {box,point}=frame(x,y,z,a,k);
  const walls=s.pair('castle_brick_01',x,z),top=s.pair('rock_face_04',x,z,{double:true});
  const framing=s.pair('bark_brown_02',x,z,{kind:'wood'});
  const planks=s.batch('',x,z,{kind:'trim'});
  const coat=scale(plaster,r(.864,1.098)),tile=scale(slate[roof],r(.872,1.064));
  const beam=scale(oak,r(.815,1.107)),light=r()<.61?0xf9aa4b:0x282926;
  const h=tall?5.279:3.164,length=5.52,w=2.61,rise=2.473,over=.456;
  for(const low of [false,true]){
    const b=low?walls.coarse:walls,d=low?framing.coarse:framing,f=low?top.coarse:top;
    box(b,stone,0,-.741,0,5.51,2.667,4.217,0,2.951);
    box(b,coat,0,(h+.46)*.5,0,length-.15,h-.46,4.03,0,4.238);
    if(tall)box(b,coat,0,h-1.11,0,5.65,2.267,4.27,0,4.238);
    for(const side of [-1,1]){
      const w2=2.06,sideX=(tall?2.809:2.667)*side;
      f.quad(point(-w-over,h-.34,side*(w2+over)),point(w+over,h-.34,side*(w2+over)),point(w+over,h+rise+.12,0),point(-w-over,h+rise+.12,0),tile,1.91,side<0);
      b.quad(point(sideX,h-.079,-w2),point(sideX,h+rise,-.019),point(sideX,h+rise,.019),point(sideX,h-.079,w2),coat,3.98,side<0);
      box(d,beam,0,h-.318,side*(w2+over),6.29,.211,.207);
      if(!low){
        for(const front of [-1,1]){
          const A=point(front*3.1,h-.391,side*(w2+over)),B=point(front*3.1,h+rise+.2,0);
          d.rod(beam,A,B,.125,.116,6,1.819);
        }
        for(let i=1;i<9;i++){
          const v=i/9;
          box(d,scale(tile,.894),0,h-.311+(rise+.46)*v,side*(w2+over)*(1-v),6.15,.048,.077,0,1.42,side*.761);
        }
      }
      const depth=tall?2.169:2.051;
      for(let j of [-1,0,1]){
        const Y=j===-1?.611:j===0?2.847:h-.031;
        if(!tall&&!j)continue;
        box(d,beam,0,Y,depth*side,5.67,.205,.14);
        if(!low)box(d,beam,(tall?2.818:2.678)*side,Y,0,.165,.205,depth*2);
      }
      for(let j of [-2,-1,0,1,2]){
        if(low&&j%2)continue;
        box(d,beam,j*1.348,h*.536,side*depth,.163,h-.381,.17);
        if(!low&&tall&&j!==0)box(d,beam,1.348*(j-Math.sign(j)*.5),4.082,side*2.174,.123,2.52,.137,.527*Math.sign(j));
      }
      if(!low){
        box(d,beam,sideX,h+rise*.428,0,.163,rise+.25,.153);
        for(let v of [-1,1])box(d,beam,sideX,h+.626,v*1.01,.162,1.574,.179,0,1.6,-v*.706);
        for(let level=0;level<(tall?2:1);level++){
          const Y=1.722+level*2.36,Z=level?2.18:2.068;
          for(let offset of [-1.829,1.899]){
            box(planks,iron,offset,Y,side*Z,.949,1.236,.127);
            box(planks,light,offset,Y,side*(Z+.068),.706,.96,.08);
            box(planks,trim,offset,Y,side*(Z+.122),.065,1.036,.068);
            box(planks,trim,offset,Y,side*(Z+.122),.769,.066,.071);
            box(d,beam,offset,Y-.63,side*(Z+.087),1.147,.134,.359);
          }
          box(planks,iron,sideX*1.016,Y,0,.124,1.081,1.18);
          for(let j of [-1,1])box(planks,light,sideX*1.042,Y,j*.234,.072,.881,.382);
        }
      }
    }
    box(d,beam,0,h+rise+.089,0,6.51,.258,.28);
    box(b,stone,1.38,h+rise-.481,-1.013,.766,2.979,.798,0,2.809);
    box(b,stone,1.38,h+rise+.99,-1.013,1.03,.236,1.051,0,2.809);
    box(d,oak,0,1.283,2.154,1.431,2.719,.238);
  }
  for(let i=0;i<6;i++)box(planks,scale(trim,r(.71,1.04)),(i-2.5)*.198,1.234,2.285,.189,2.373,.062);
  for(let i of [-1,1]){
    box(planks,iron,0,1.193+i*.85,2.318,1.196,.109,.063);
    box(framing,beam,i*.861,2.263,2.571,.134,1.038,.163,0,1.539,.701);
  }
  box(walls,stone,0,.047,2.24,2.22,.217,.964,0,2.719);
  box(planks,blue,0,2.624,2.531,2.233,.169,1.336,0,1.52,.291);
  const q=point(.352,1.22,2.374);
  planks.ball(gold,q.x,q.y,q.z,.085,.085,.083,0,0,0,false);
}

function wheel(parent,k,a){
  const axle=group(parent);
  const blade=new Batch(surface('',{double:true})),far=new Batch();
  const cloth=0xe6d6aa,spar=0x5e4129,paint=a===2?0xa33020:0x186267;
  blade.cyl(iron,0,0,-.394,.32,.416,1.71,10,PI/2);
  for(const b of [blade,far]){
    const low=b===far;
    b.cyl(gold,0,0,.446,.379,.271,.168,low?7:13,PI/2);
    for(let i=0;i<4;i++){
      const ang=i*PI/2+.24,cs=cos(ang),sn=sin(ang);
      const at=(x,y,z=0)=>V(x*cs-y*sn,y*cs+x*sn,z);
      const o=at(0,3.951);
      b.box(spar,o.x,o.y,0,.203,7.982,.139,0,0,ang);
      const edge=(u,v)=>at(u*(.95+.64*v),1.765+6.034*v,-.079+u*.44+.19*v);
      for(let j=0;j<2;j++){
        const pieces=low?1:6,u=j===0?.025:.476,U=j===0?.46:1.04;
        for(let l=0;l<pieces;l++){
          const v=l/pieces,V=(l+.963)/pieces;
          const color=low?(j?cloth:paint):l===0||l===4?paint:cloth;
          b.quad(edge(u,v),edge(U,v),edge(U,V),edge(u,V),color,2);
        }
      }
      if(!low){
        for(let n=0;n<7;n++)b.rod(spar,edge(-.15,n/6),edge(1.17,n/6),.036,.037,4);
        for(let j of [.472,1.09])b.rod(spar,edge(j,-.09),edge(j,1.015),.059,.047,5);
        b.rod(gold,edge(-.014,-.161),edge(-.014,1.049),.038,.033,6);
      }
    }
  }
  const rotor=blade.mesh(axle);
  rotor.userData.performance=far.geo();
  rotor.scale.setScalar(k);
  return rotor;
}
function mill(env,[u,z,k,a],index){
  const {s,root,r,rotors}=env,x=WX+u,y=windHeight(x,z)-.35;
  const {point,box}=frame(x,y,z,a,k);
  const base=s.pair('rustic_stone_wall',x,z),loft=s.pair('bark_brown_02',x,z);
  const metal=s.pair('',x,z);
  const color=scale(plaster,r(.94,1.069)),teal=index===2?0x89251a:blue;
  for(let low of [false,true]){
    const wall=low?base.coarse:base,slats=low?loft.coarse:loft,m=low?metal.coarse:metal;
    const c=(b,col,h,r1,r2,d,n=13)=>b.cyl(col,x,y+h*k,z,r1*k,r2*k,d*k,low?8:n,0,a,0,3.41);
    c(wall,color,3.724,2.978,1.952,11.488);
    c(wall,stone,1.121,2.879,2.67,2.132);
    c(slats,oak,9.693,2.041,2.381,2.453);
    c(slats,board,7.147,3.294,3.354,.342,19);
    c(m,teal,11.75,2.928,1.928,2.12);
    c(m,scale(teal,1.117),13.56,1.967,.051,1.705);
    c(m,gold,14.61,.14,.026,.62,8);
    c(m,iron,10.774,2.92,2.947,.197,15);
    c(slats,board,8.52,3.264,3.264,.161,19);
    box(slats,oak,0,1.763,2.617,1.38,3.221,.394);
    if(!low){
      for(const h of [2.242,5.81,9.52,10.516]){
        const d=h===2.242?2.764:h<8?2.373:h<10?2.266:2.382;
        c(m,h<8?iron:teal,h,d,d,.183,18);
      }
      for(let i=0;i<17;i++){
        const ang=TAU*i/17;
        const p=(d,h)=>point(d*sin(ang),h,d*cos(ang));
        slats.rod(oak,p(3.203,7.231),p(3.207,8.597),.076*k,.071*k,5);
        slats.rod(board,p(3.175,7.052),p(2.191,5.38),.117*k,.12*k,5);
        if(i%2)continue;
        m.rod(scale(teal,1.213),p(2.959,10.9),p(1.941,12.855),.083*k,.082*k,6);
      }
      for(let j=0;j<6;j++){
        const ang=j*TAU/6;
        const p=(d,h)=>point(d*sin(ang),h,d*cos(ang));
        for(const [d,h] of [[2.392,4.489],[2.133,9.527]]){
          const q=p(d,h);
          m.box(iron,q.x,q.y,q.z,.842*k,1.352*k,.168*k,0,a+ang);
          for(let row=0;row<2;row++){
            const l=p(d+.118,h+.269-row*.539);
            m.box(0xe59745,l.x,l.y,l.z,.483*k,.45*k,.119*k,0,a+ang);
          }
        }
      }
      for(const side of [-1,1]){
        box(m,iron,side*.699,1.761,2.83,.123,3.25,.1);
        box(m,iron,0,1.85+1.168*side,2.841,1.41,.148,.113);
      }
      box(m,gold,.4,1.745,2.87,.125,.246,.15);
    }
  }
  const mount=group(root,x,y,z);mount.rotation.y=a;
  const pivot=group(mount,0,k*10.611,k*3.23);
  const rotor=wheel(pivot,k,index);
  rotors.push({rotor,x,z,speed:r(.31,.459),phase:r(0,PI)});
}
function well(env){
  const x=WX+44.58,z=-109.31,y=windHeight(x,z),{s}=env;
  const b=s.pair('rustic_stone_wall',x,z),ironwork=s.pair('',x,z);
  for(let low of [false,true]){
    const w=low?b.coarse:b,m=low?ironwork.coarse:ironwork;
    w.cyl(stone,x,y+.438,z,1.419,1.243,1.158,low?10:17);
    m.cyl(0x356572,x,y+1.02,z,1.089,1.061,.014,14);
    for(let i=0;i<13;i++){
      const a=i/13*TAU;
      w.box(scale(stone,i%2?1.18:1),x+1.178*sin(a),y+1.044,z+1.178*cos(a),.606,.242,.442,0,a,0,2.5);
    }
    for(let k of [-1,1]){
      m.box(trim,x+k*1.229,y+1.811,z,.143,3.635,.171);
      m.box(blue,x,y+3.638,z+.685*k,3.681,.149,1.689,k*.611);
    }
    m.box(trim,x,y+2.775,z,2.786,.228,.226);
    if(!low){
      m.cyl(0x897046,x,y+2.058,z,.04,.04,1.51,7);
      m.cyl(0x673b1a,x,y+1.41,z,.239,.296,.476,11);
      m.cyl(iron,x,y+1.521,z,.304,.317,.062,11);
    }
  }
}
export function hamlets(env){
  env.rotors=[];
  for(const place of cottages)cottage(env,...place);
  mills.forEach((v,i)=>mill(env,v,i));
  well(env);
}
