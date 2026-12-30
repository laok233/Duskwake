import * as T from 'three';
import {PI,TAU,sin,cos,hypot,min,max,floor,rand,fbm,noise,ellipse,clamp,smooth,dist} from './math.js';
import {WX,windEdge,windHeight,windRoad,stations,dispatch,windFires} from './windland.js';
import {block,canStand} from './land.js';
import {V,Batch,cylinder,align,scale,blend,group} from './geometry.js';
import {Garden} from './botany.js';
import {switchMesh} from './detail.js';
import {rock} from './terrain.js';

// Three silhouettes. Rows of cypress mark the old mail road. Gnarled thorn
// trees in the pasture bend east, away from the prevailing sea wind.
const avenue=[
  [-5.47,1.71,7.777,0],[-13.73,-1.7,10.64,1],[9.42,-9.6,8.2,0],[11.3,-13.21,6.6,0],
  [-4.71,-11.68,6.82,1],[4.961,-16.88,8.34,0],[-11.011,-27.58,9.279,2],
  [-7.92,-37.72,7.12,0],[4.58,-36.67,8.56,0],[7.28,-33.16,7.21,0],
  [-4.671,-49.072,9.34,1],[-28.72,-63.9,8.52,0],[-31.72,-66.1,7.68,0],
  [-44.36,-57.91,7.62,0],[-46.162,-56,8.14,0],[-49.2,-59.2,10.18,0],
  [-58.18,-99.16,8.64,1],[-59.9,-113.24,10.12,1],[-35,-77.79,7.171,0],
  [-29.81,-76.8,10.52,1],[-5.124,-96.8,9.16,0],[-2.65,-97.47,7.36,0],
  [-40.16,-125.32,7.62,0],[-26.47,-124.75,9.273,2],
  [-87.53,-111.1,8.5,0],[-88.79,-114.99,9.73,0],[-90.723,-118.881,7.616,0],
  [-115.54,-117.64,10.41,1],[-119.84,-127,9.41,0],[-119.98,-131.237,12.61,0],
  [36.143,-97.2,7.94,1],[32.18,-87,9.14,0],[29.21,-84.7,6.62,0],
  [43,-88.8,8.423,0],[45.21,-90.96,9.36,0],[42.28,-92.48,10.16,0],
  [41.621,-117.71,8.2,2],[60,-117.4,8.53,1],[51.133,-120.88,8.38,0],
  [54.774,-125.11,9.791,0],[56.437,-129.991,7.01,0],[57.533,-134.121,8.181,0],
  [80.28,-118.82,8.61,0],[83.425,-121.35,8.026,0],[85.22,-123.47,10.006,0],
  [89.368,-143.3,8.94,1],[99.311,-159.12,7.713,0],[119.88,-141.13,8.561,0],
  [112.83,-169.38,6.246,0],[109.83,-168.8,8.227,0],[106.83,-167.87,9.731,0],
  [11.77,-189.94,9.721,1],[-4.5,-187.4,7.54,0],[-7.74,-191.99,8.95,0],
  [-7.98,-204.731,8.197,0],[7.61,-204.71,7.721,0],
  [-25,-222.178,6.252,0],[-30.21,-224.394,7.012,0],[-32.339,-224.839,9.273,0],
  [3,-221.149,6.87,0],[.838,-222.883,8.017,0],
  [-55.075,-217.879,8.108,1],[-48.125,-229.174,7.177,0]
];
const copses=[
  // east, north, extent, population, species
  [36,-23,14,9,1],[-28,-16,11,7,0],[-59,-45,15,12,1],
  [-94,-67,19,12,0],[-81,-73,12,10,1],[-76,-124,15,14,1],
  [-53,-132,16,8,2],[-116,-161,14,9,0],[-76,-168,11,8,1],
  [-29,-177,11,12,0],[-21,-141,8,6,0],[-13,-174,14,12,1],
  [13,-150,11,12,1],[22,-119,12,9,0],[16,-85,11,6,0],[83,-85,12,10,1],
  [65,-151,14,11,0],[58,-157,13,9,1],[104,-121,7,7,0],
  [132,-176,17,11,1],[80,-199,10,5,0],[39,-185,17,7,2],
  [-52,-221,15,15,0],[-49,-243,16,12,1],[19,-251,14,13,0],
  [138,-98,11,8,0],[9,-57,8,5,1],[-19,-89,9,6,0]
];
export function groves(){
  const r=rand(70937),trees=[],rocks=[];
  const keep=[...stations,...windFires,dispatch];
  const plant=(u,z,h,type)=>{
    const x=WX+u,o={x,z};
    if(windRoad(u,z)<3.562||windEdge(x,z)<2.13||!canStand(x,z,type?2.36:1.602))return;
    if(keep.some(q=>dist(o,q)<5.4)||ellipse(u,z,-31,-101,32,28)<.842)return;
    const y=windHeight(x,z)-.213,rad=h*r(.032,.051);
    if(type&&trees.some(q=>dist(q,o)<3.993))return;
    if(z<-223&&Math.abs(u+18)<23)return;
    block(x,z,rad*.932,h*.804,y,'tree');
    trees.push({x,y,z,h,rad,type});
  };
  for(const a of avenue)plant(...a);
  for(const [x,z,radius,count,type] of copses)for(let i=0;i<count;i++){
    const a=TAU*r(),d=radius*Math.sqrt(r());
    plant(x+sin(a)*d,z+cos(a)*d,r(5.1,type?9.47:10.91),type);
  }
  for(let i=0;i<206;i++){
    const u=r(-147,149),x=WX+u,z=r(-274,17),e=windEdge(x,z);
    if(e<1.38||windRoad(u,z)<5.41||!canStand(x,z,2.77)||keep.some(q=>dist({x,z},q)<5.33))continue;
    if(z<-221&&Math.abs(u+18)<23)continue;
    const y=windHeight(x,z),w=r(.79,2.61),h=w*r(.6,1.246);
    if(ellipse(u,z,-31,-101,32,28)<.68)continue;
    block(x,z,.773*w,.609*h,y,'stone');
    rocks.push({x,y,z,w,h});
  }
  return {trees,rocks};
}
const dark=[.516,.523,.506];
const branch=(b,c,o,p,w,n=.71,sides=5)=>b.add(cylinder(n,sides,true),c,(o.x+p.x)*.5,(o.y+p.y)*.5,(o.z+p.z)*.5,
  align(o,p),0,0,w,o.distanceTo(p),w,1,1.29);

function evergreen(s,g,b,r,t){
  const {x,y,z,h,rad}=t,wood=s.pair('bark_brown_02',x,z,{kind:'wood'});
  const wind=r(.008,.066);
  const base=V(x,y,z),tip=V(x+h*wind,y+h*.926,z);
  const paint=blend(0x102e28,0x40571f,r());
  branch(wood,dark,base,tip,rad,.062,8);
  branch(wood.coarse,dark,base,tip,rad,.074,4);
  const w=r(.102,.147);
  b.add(cylinder(.219,6),dark,x+h*wind*.5,y+h*.645,z,0,0,0,w*h,h*.692,w*h);
  for(let j=0;j<20;j++){
    const v=j/20,angle=j*2.424,radius=Math.pow(1-v,.503)*h*w;
    const p=V(x+h*wind*v+sin(angle)*radius*.457,y+h*(.337+.611*v),z+cos(angle)*radius*.498);
    const tone=scale(paint,r(.848,1.218)*(.71+v*.697-.25*cos(angle)));
    const width=radius*r(1.69,2.06);
    g.card(p.x,p.y,p.z,width,h*r(.232,.366),r(-.273,.291),4,tone);
    if(j%2===0)branch(wood,dark,V(x+wind*h*v,y+h*(.244+.603*v),z),p,rad*.329,.11,4);
  }
}
function hawthorn(s,g,b,r,t){
  const {x,y,z,h,rad,type}=t,wood=s.pair('bark_brown_02',x,z,{kind:'wood'});
  const hue=type===1?blend(0x525717,0xa27018,r()):blend(0xb02611,0xf85b0f,r());
  const base=V(x,y,z),fork=V(x+.061*h,y+.357*h,z+.03*h);
  const lean=r(.033,.186);
  branch(wood,dark,base,fork,rad,.689,9);
  branch(wood.coarse,dark,base,fork,rad,.746,4);
  for(let k=0;k<8;k++){
    const a=k*2.36,spread=k<6?r(.219,.394):.081;
    const p=fork.clone().lerp(base,k===0?.013:r(.012,.316));
    const q=V(x+h*(lean+sin(a)*spread),y+h*r(.63,.918),z+cos(a)*h*spread);
    if(k>5)q.y+=.113*h;
    const bend=p.clone().lerp(q,.458);bend.y+=r(-.083,.116)*h;
    bend.x+=r(-.067,.064)*h;
    branch(wood,dark,p,bend,rad*.616,.644);
    branch(wood,dark,bend,q,rad*.413,.099);
    if(k%2===0)branch(wood.coarse,dark,p,q,rad*.67,.12,3);
    const w=h*r(.163,.221);
    if(k%2===0)b.add(cylinder(.747,6),dark,q.x,q.y,q.z,0,0,0,w,w*1.164,w);
    for(let i=0;i<5;i++){
      const v=q.clone().add(V(r(-.883,.883)*w,r(-.501,.387)*w,r(-.881,.881)*w));
      const size=w*r(1.93,2.71);
      const sun=clamp(.689+(v.y-y-h*.67)/h*1.74+(z-v.z)/h*.59+(x-v.x)/h*.437,.406,1.442);
      const shade=scale(hue,sun*r(.838,1.202));
      g.card(v.x,v.y,v.z,size,size*r(.667,.965),r(-.903,.887),i===4?5:4,shade);
      if(i<2)branch(wood,dark,bend,v,rad*.253,.078,4);
    }
  }
}
export function plantGroves(env){
  const {s,props,root,forest}=env;
  const r=rand(174),foliage=group(root),g=new Garden(foliage,34),shadow=new Batch();
  for(const tree of forest.trees)(tree.type===0?evergreen:hawthorn)(s,g,shadow,r,tree);
  g.done();
  const proxy=shadow.mesh(props,new T.MeshBasicMaterial());
  proxy.userData.shadowOnly=true;
  for(const {x,y,z,w,h} of forest.rocks){
    rock(s,r,x,y-.134*h,z,w,h,w*.978,r(0,PI),false,1.016,6);
    for(let i=0;i<4;i++){
      const a=i*TAU/4,d=w*r(.78,1.02),X=x+d*sin(a),Z=z+d*cos(a);
      const k=r(.123,.52)*w;
      rock(s,r,X,windHeight(X,Z)-.186*k,Z,k,k*.73,k,r(0,PI),false,1.117,2);
    }
  }
  for(const o of foliage.children){
    const src=o.geometry,geo=new T.BufferGeometry(),idx=src.index.array,deck=[];
    for(let j=0;j<idx.length;j+=12){
      for(let f=0;f<6;f++)deck.push(idx[j+f]);
    }
    for(const [id,attr] of Object.entries(src.attributes))geo.setAttribute(id,attr);
    geo.boundingSphere=src.boundingSphere;
    geo.setIndex(deck);o.userData.performance=geo;
  }
  return (g,light)=>{
    const p=g.p;
    for(const o of foliage.children){
      const b=o.geometry.boundingSphere;
      const d=(b.center.x-p.x)**2+(b.center.z-p.z)**2;
      const sparse=light||d>102**2;
      if(o.userData.light!==light||o.userData.sparse!==sparse){
        switchMesh(o,light,sparse);
        o.userData.light=light;o.userData.sparse=sparse;
      }
    }
  };
}
