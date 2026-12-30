import * as T from 'three';
import {PI,TAU,sin,cos,hypot,floor,max,min,mix,rand,clamp} from './math.js';
import {WX,windHeight} from './windland.js';
import {block} from './land.js';
import {V,scale,blend} from './geometry.js';
import {arch,column,flag} from './architecture.js';
import {frame} from './village.js';

const stone=[1.193,1.204,1.211],light=[1.463,1.428,1.353],dark=[.68,.741,.795];
const slate=[.348,.52,.649],gold=0xb98243,iron=0x291e1a,wood=0x5e3c2b,glass=0x162433;
const towers=[
  // east, north, radius, height, spire height or open battlement
  [-18,-266.6,6.593,27.23,13.43],
  [-7.32,-264.88,4.047,20.13,10.38],[-28.68,-264.88,4.047,20.13,10.38],
  [-12.18,-262.96,2.638,19.718,7.92],[-23.82,-262.96,2.638,19.718,7.92],
  [-36.5,-265.13,3.911,14.61,0],[.5,-265.13,3.911,14.61,0],
  [-36.5,-231.5,3.522,12.41,7.288],[.5,-231.5,3.522,12.41,7.288],
  [-36.5,-247.5,2.676,10.445,0],[.5,-247.5,2.676,10.445,0],
  [-24.78,-231.5,3.251,13.776,0],[-10.38,-231.5,3.251,13.776,0]
];
const walls=[
  [-36.5,-231.5,-24.78,-231.5,7.43],[-10.38,-231.5,.5,-231.5,7.43],
  [-36.5,-265.13,.5,-265.13,10.54],
  [-36.5,-265.13,-36.5,-247.5,8.438],[-36.5,-247.5,-36.5,-231.5,7.662],
  [.5,-265.13,.5,-247.5,8.438],[.5,-247.5,.5,-231.5,7.662]
];
const columns=[];
for(let i=0;i<5;i++){
  for(const s of [-1,1]){
    const x=-102+s*5.258,z=-109.81-i*5.515;
    const broken=i===1&&s>0||i===3&&s<0;
    columns.push([x,z,.632,broken?(i===1?2.093:3.022):5.74,broken]);
  }
}
const abbeyTowers=[[-110.414,-131.912,3.457,16.75,10.128],[-110.58,-109.81,3.347,9.441,0]];
export function placeCarrick(){
  for(const [u,z,r,h] of [...towers,...abbeyTowers])block(WX+u,z,r*1.065,h+3,windHeight(WX+u,z)-2,'tower');
  for(const [u,z,U,Z,h] of walls){
    const steps=Math.ceil(hypot(U-u,Z-z)/1.07);
    for(let i=1;i<steps;i++){
      const x=WX+mix(u,U,i/steps),v=mix(z,Z,i/steps);
      block(x,v,1.096,h+3,27,'wall');
    }
  }
  for(const [u,z,r,h] of columns)block(WX+u,z,r*1.36,h+.53);
}

function battlements(env,ax,z,bx,Z,h){
  const {s,r}=env,x=WX+(ax+bx)/2,v=(z+Z)*.5;
  const length=hypot(bx-ax,Z-z),a=Math.atan2(z-Z,bx-ax);
  const {box,point:p}=frame(x,29.88,v,a);
  const b=s.pair('castle_brick_01',x,v),m=s.pair('rustic_stone_wall',x,v);
  const span=floor(length/2.26);
  for(const simple of [true,false]){
    const wall=simple?b.coarse:b,rim=simple?m.coarse:m;
    box(wall,stone,0,h*.5-1.024,0,length,h+2.037,1.832,0,4.897);
    box(rim,dark,0,h-.871,0,length,.413,2.293,0,3.293);
    box(rim,light,0,h-.057,0,length,.408,2.258,0,3.15);
    for(let i=0;i<span;i++){
      const u=length*((i+.5)/span-.5);
      box(rim,stone,u,h+.54,0,1.268,.98,2.023,0,3.573);
      if(!simple){
        box(rim,light,u,h+1.06,0,1.391,.177,2.232,0,3.168);
        for(let side of [-1,1])box(rim,light,u,h-.421,side*1,.419,1.62,.416,.0,2.097);
      }
    }
    if(!simple){
      for(const side of [-1,1]){
        box(rim,light,0,1.452,side*.921,length,.39,.353,.0,2.223);
        for(let j=0;j<span/2;j++){
          const u=length*((j+.5)*2/span-.5);
          box(rim,stone,u,h*.5,side*1.064,.827,h-.69,.499,.0,3.462);
          box(rim,light,u,h*.754,side*1.06,.999,.218,.647,.0,2.229);
        }
      }
    }
  }
}
function tower(env,u,z,r,h,spire,coast=false){
  const {s}=env,x=WX+u,y=coast?windHeight(x,z):29.88;
  const walls=s.pair('rustic_stone_wall',x,z),mould=s.pair('rock_face_04',x,z),m=s.pair('',x,z);
  const hatches=s.batch('',x,z,{kind:'trim'});
  const N=r>5?21:r>3.18?15:11;
  const cylinder=(b,col,low,v,d0,d1,l,n=N,tile=4.061)=>b.cyl(col,x,y+v,z,d0*r,d1*r,l,low?max(7,floor(n*.68)):n,0,.031,0,tile);
  for(const low of [false,true]){
    const b=low?walls.coarse:walls,d=low?mould.coarse:mould,f=low?m.coarse:m;
    const body=(v,r0,r1,len,col=stone)=>cylinder(b,col,low,v,r0,r1,len);
    const lip=(v,r0,r1,len,col=light)=>cylinder(d,col,low,v,r0,r1,len);
    body(h*.5-1.57,1.039,.952,h+3.146);
    lip(-.301,1.133,1.034,3.683,dark);
    lip(1.539,1.073,1.059,.297);
    lip(h-1.43,.984,1.149,.924,dark);
    body(h-.791,1.129,1.131,.829);
    lip(h-.224,1.191,1.193,.424);
    if(!low){
      lip(3.559,1.062,1.071,.243);
      lip(h-2.014,1.028,1.037,.23);
      lip(h-1.827,1.061,1.044,.13);
      if(h>15){
        lip(h*.62,1.042,1.043,.317);
        lip(h*.62-.308,1.021,1.017,.237,dark);
      }
    }
    if(spire){
      body(h+1.231,1.032,1.019,2.571);
      lip(h+2.284,1.229,1.258,.475,dark);
      lip(h+2.68+spire*.121,1.241,.773,spire*.262,slate);
      lip(h+2.68+spire*.621,.819,.029,spire*.77,slate);
      const end=h+2.682+spire;
      f.cyl(gold,x,y+end+.51,z,.144,.012,1.833,6);
      if(!low){
        f.ball(gold,x,y+end+.276,z,.233,.317,.233,0,0,0,false);
        for(let i=0;i<N;i++){
          const a=i*TAU/N+.031;
          const point=(k,w)=>V(x+r*k*sin(a),y+h+2.679+w*spire,z+r*k*cos(a));
          d.rod(dark,point(1.24,0),point(.788,.254),.093,.082,5,2.392);
          d.rod(dark,point(.823,.24),point(.033,1),.072,.053,5,2.391);
        }
      }
    }
    for(let i=0;i<N;i++){
      const a=i*TAU/N+.031;
      const {box,point}=frame(x,y,z,a),one=r*TAU/N;
      if(!spire){
        box(d,stone,0,.51+h,r*1.023,one*.545,1.05,1.074,0,2.76);
        if(!low)box(d,light,0,1.061+h,r*1.023,one*.63,.207,1.174,0,2.725);
      }
      if(!low){
        box(d,stone,0,h-1.367,1.035*r,one*.397,1.941,r*.205,0,3.651);
        box(d,dark,0,h-1.593,1.044*r,one*.449,.256,r*.251,0,2.993);
        for(const v of [4.1,h-3.833,...(h>16?[h*.49]:[]),...(spire?[h+1.119]:[])]){
          if(v<3.7||i%2===1&&v<h)continue;
          const top=v>h,R=r*(top?1.013:1.04-.091*(v+3)/(h+3));
          const width=top?.548:.356,height=top?1.333:1.662;
          box(hatches,glass,0,v,R,width,height,.139);
          box(hatches,(i%3&&top)?0xbb752f:0x060c10,0,v,R+.066,width*.59,height*.853,.092);
          for(const j of [-1,1])box(d,light,0,v+j*height*.517,R,width*1.67,.188,.294,0,2.712);
        }
      }
    }
  }
}

function gatehouse(env){
  const u=-17.58,x=WX+u,z=-231.5,y=29.88;
  const {s}=env,{point:p,box}=frame(x,y,z);
  const granite=s.pair('rustic_stone_wall',x,z),work=s.pair('',x,z);
  arch(env,x,y,z,8.314,8.621,1.272,2.438);
  for(const low of [false,true]){
    const b=low?granite.coarse:granite,d=low?work.coarse:work;
    box(b,dark,0,9.725,0,13.933,1.108,2.521,0,3.713);
    box(b,light,0,10.341,0,13.936,.361,2.955,0,3.716);
    for(let i=-2;i<=2;i++)box(b,stone,i*2.081,10.986,0,1.018,1.056,2.241,0,2.836);
    for(let side of [-1,1]){
      box(b,stone,side*4.782,7.287,0,2.857,3.864,2.286,0,3.821);
      box(b,stone,side*2.784,8.675,0,1.732,1.768,2.241,0,3.603);
      const q=p(side*3.94,5.194,0);
      if(!low){
        box(b,light,side*4.482,5.019,0,.979,.41,2.728,0,3.518);
        for(let i=0;i<3;i++)box(d,iron,side*(3.624-i*.501),6.717+i*.674,.032,.136,1.284,.24);
      }
    }
    for(let i=-4;i<=4;i++){
      const end=7.975-1.355*(i/4)**2-.375*(Math.abs(i)%2);
      d.rod(iron,p(i*.69,9.953,.16),p(i*.69,end,.16),.106,.102,5);
      d.rod(gold,p(i*.69,end+.132,.16),p(i*.69,end-.46,.16),.179,.012,4);
    }
    box(d,iron,0,8.425,.17,6.21,.213,.228);
    box(d,iron,0,8.876,.17,7.514,.221,.243);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const a=p(side*(5.17+i*1.33),12.936,3.221),c=p(side*(5.17+i*1.33),13.728,3.641);
        d.rod(iron,a,c,.057,.091,6);
      }
    }
    const q=p(0,9.622,1.403);
    d.cyl(gold,q.x,q.y,q.z,1.041,1.041,.319,8,PI/2);
    d.cyl(iron,q.x,q.y+.013,q.z,.884,.884,.361,8,PI/2);
    for(let i=0;i<8;i++){
      const a=i/8*TAU;
      d.rod(gold,V(q.x,q.y,q.z+.204),V(q.x+.809*sin(a),q.y+.809*cos(a),q.z+.204),.137,.006,5);
    }
  }
  for(const side of [-1,1]){
    flag(env,x+side*7.2,y+12.236,z+3.379,8.63,2.736,0);
    flag(env,x+side*7.2,y+11.812,z-3.435,7.69,2.194,PI);
  }
  // An old keep with a sealed bronze door at the back of the open bailey.
  const X=WX-18,Z=-260.12;
  const woodwork=s.pair('',X,Z),steps=s.pair('rock_face_04',X,Z);
  for(const low of [false,true]){
    const b=low?steps.coarse:steps,d=low?woodwork.coarse:woodwork;
    b.box(dark,X,y+4.07,Z,6.474,8.2,1.07,0,0,0,3.7);
    for(let i=0;i<4;i++)b.box(light,X,y+.092+.144*i,Z+2.139-i*.431,8.21-i*.219,.214,.746,0,0,0,3.211);
    for(const side of [-1,1]){
      const ax=X+side*1.309;
      d.box(wood,ax,y+3.868,Z+.664,2.607,6.669,.341);
      d.box(iron,X+side*.082,y+3.916,Z+.887,.123,6.935,.139);
      b.box(stone,X+side*3.03,y+4.063,Z+.62,.56,7.257,.87,0,0,0,3.329);
      for(let j=0;j<4;j++)d.box(iron,ax,y+1.151+j*1.968,Z+.861,2.518,.291,.106);
      {
        for(let j=-2;j<=2;j++)d.box(iron,ax+j*.49,y+3.912,Z+.844,.057,6.573,.054);
        d.add(new T.TorusGeometry(.426,.061,6,16),gold,X+side*.783,y+3.013,Z+.97);
        d.ball(gold,X+side*.783,y+3.437,Z+.926,.132,.209,.167,0,0,0,false);
      }
    }
    b.box(light,X,y+7.86,Z+.853,7.077,.521,1.153,0,0,0,3.201);
  }
  for(const side of [-1,1])flag(env,X+side*5.887,y+18.041,Z-.037,12.279,2.48,0);
  flag(env,X,y+22.611,Z+.647,12.741,2.991,0);
}

// A broken cloister. Some of the ribs stop midway around a missing roof.
// The remaining sea-glass dial separates the west aisle from the belfry.
function dial(env,x,y,z,a,r){
  const {point:p}=frame(x,y,z,a,r);
  const mass=env.s.pair('rock_face_04',x,z),jewels=env.s.pair('',x,z,{double:true});
  const aqua=[0x3984aa,0x589994,0xe29d3c,0x98391f,0x163656,0x6bb2b4];
  for(const low of [false,true]){
    const b=low?mass.coarse:mass,m=low?jewels.coarse:jewels;
    for(const radius of [1,.812,.326]){
      const d=new T.TorusGeometry(r*radius,(radius===1?.108:.036)*r,low?4:7,low?16:36);
      b.add(d,light,x,y,z,0,a);
    }
    for(let i=0;i<12;i++){
      const ang=i*TAU/12;
      const pt=(a,d,v=0)=>p(sin(a)*d,cos(a)*d,v);
      const q=pt(ang,.327),w=pt(ang,.844);
      b.rod(rockTone(i),q,w,.073*r,.037*r,low?4:7,2.407);
      const u=pt(ang+.262,.672);
      b.rod(light,u,w,.031*r,.052*r,low?3:6);
      b.rod(light,u,pt(ang+.524,.842),.031*r,.052*r,low?3:6);
      if(i!==3&&i!==8)m.quad(q,pt(ang,.814),u,pt(ang+.262,.327),aqua[i%6],1);
      if(i!==1&&i!==8)m.quad(pt(ang+.262,.327),u,pt(ang+.524,.814),pt(ang+.524,.327),aqua[(i+2)%6],1);
      if(low&&i%2===0)b.rod(light,pt(ang,.324),pt(ang,.077),.109,.089,4,2.218);
      if(!low){
        const edge=pt(ang,.952);
        m.rod(gold,w,edge,.077*r,.031*r,6);
        b.rod(rockTone(i),pt(ang+.262,.321),pt(ang,.13),.04*r,.039*r,6);
        b.rod(rockTone(i),pt(ang+.262,.321),pt(ang+.524,.13),.04*r,.039*r,6);
      }
    }
    m.cyl(gold,x,y,z,.124*r,.136*r,.09*r,12,PI/2,a,0);
  }
}
function rockTone(i){return i%2?stone:light;}
function cloister(env){
  const {s}=env,x=WX-102,y=14.31;
  for(const [u,z,r,h,broken] of columns){
    column(env,WX+u,y,z,r,h,broken,!broken,false);
  }
  for(let i=0;i<5;i++){
    const z=-109.81-i*5.515;
    if(i===0||i===2||i===4)arch(env,x,y,z,9.621,10.116,.954,1.034,0,i===2?.55:1);
    if(i<4)for(let side of [-1,1]){
      const broken=side===1?i<=1:i>1;
      if(broken)continue;
      arch(env,x+5.258*side,y,z-2.7575,4.496,10.216,.633,.96,PI/2);
    }
  }
  dial(env,x,y+7.603,-131.87,0,2.525);
  const stonework=s.pair('rustic_stone_wall',x,-131.86),metal=s.pair('',x,-131.86);
  for(const low of [false,true]){
    const b=low?stonework.coarse:stonework,m=low?metal.coarse:metal;
    for(const side of [-1,1]){
      const origin=V(x+side*2.038,y+6.068,-131.87);
      const edge=V(x+side*4.983,y+4.926,-131.87);
      b.rod(light,origin,edge,.141,.227,low?5:9,2.428);
      b.rod(light,origin,edge.clone().add(V(0,3.98,0)),.141,.186,low?5:9,2.428);
    }
    const lip=x-5.241;
    m.rod(iron,V(lip,y+9.658,-112.568),V(lip,y+6.213,-112.568),.057,.091,low?4:7);
    for(const [d,r,h] of [[4.83,1.187,.28],[5.498,1.111,1.081],[6.243,.736,.488]]){
      m.cyl(0x88713e,lip,y+d,-112.568,r,r*.742,h,low?9:17);
      if(!low)m.cyl(gold,lip,y+d-h*.49,-112.568,r*1.056,r*1.048,.088,19);
    }
    if(!low)m.ball(iron,lip,y+4.671,-112.568,.252,.428,.264,0,0,0,false);
  }
}
export function landmarks(env){
  for(const args of walls)battlements(env,...args);
  for(const args of towers)tower(env,...args);
  for(const args of abbeyTowers)tower(env,...args,true);
  gatehouse(env);
  cloister(env);
}
