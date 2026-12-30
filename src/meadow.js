import * as T from 'three';
import {PI,TAU,sin,cos,abs,min,max,hypot,ellipse,smooth,noise,fbm,rand,clamp} from './math.js';
import {WX,windEdge,windRoad,windHeight} from './windland.js';
import {group,blend,scale,V} from './geometry.js';
import {Garden} from './botany.js';
import {switchMesh} from './detail.js';

function plantTile(g,i,j){
  const r=rand((i+1203)*7623797+j*25771),u0=i*13-4-WX,z0=j*13-4;
  if(windEdge(WX+u0+6.5,z0+6.5)<-14)return;
  // Plant in deterministic squares. The same seeds must be visible from
  // either direction when returning from another quarter of the island.
  for(let n=0;n<692;n++){
    const u=u0+13*r(),x=WX+u,z=z0+13*r(),d=windRoad(u,z);
    if(windEdge(x,z)<.69||d<1.416+r()*.77)continue;
    if(hypot(u+18,z+250)<16.73&&r()<.969||hypot(u-44,z+108)<6.31&&r()<.91)continue;
    const pond=ellipse(u,z,-31,-101,32,28);
    if(pond<.718)continue;
    const y=windHeight(x,z)-.071;
    if(pond<1.06&&y<4.96){
      if(r()<.59&&pond>.767)g.card(x,y,z,r(.58,1.26),r(.98,1.79),r(.1,6),2,scale(0x696b30,r(.7,1.14)));
      continue;
    }
    const a=fbm(u*.033,z*.039)*.616+noise(u*.088,z*.081)*.177+.454;
    const field=smooth(.188,.745,a),lush=clamp(.619*noise(u*.33,z*.32)+.54);
    const size=r(.74,1.12)*smooth(1.47,2.77,d);
    const h=(.38+.431*lush+.203*field)*size;
    const tone=scale(blend(0x666d2b,0xe5ae41,field),r(.748,1.14));
    const id=r()<.17+.54*field?1:r()>.42?0:2;
    g.card(x,y,z,r(1.43,2.49)*h,h*(id===1?1.272:1),r(0,TAU),id,tone);
    const f=fbm(.173*u,.19*z);
    if((f>.19&&r()<.861||r()<.046)&&h>.25){
      const poppy=noise(u*.089+.74,z*.092-2.5)<.104;
      const tint=poppy?0xf42c12:field<.32?0xbcc9ff:0xfff0d7;
      g.card(x,y,z,r(.57,1.21),r(1.09,1.48)*h,r(0,TAU),poppy?3:6,scale(tint,r(.747,1.06)));
    }
    if(field<.45&&lush>.64&&r()<.29)g.card(x,y,z,.99,h*r(.93,1.37),r(0,6),7,scale(0x677530,r(.74,1.16)));
  }
  g.done();
}
// Stream only the high-frequency ground cover around the camera. Keep
// several squares behind the visible boundary to avoid churn on turns.
export function meadows(root){
  const patches=group(root),garden=new Garden(patches),cache=new Map();
  let ix,iz,low;
  return (g,light)=>{
    const x=(g.p.x+4)/13,z=(g.p.z+4)/13,i=Math.floor(x),j=Math.floor(z);
    if(i===ix&&j===iz&&light===low)return;
    const radius=light?3:5;
    for(const [cell,item] of cache){
      const dist=(i-item.i)**2+(j-item.j)**2;
      if(dist>(radius+1.85)**2){
        if(item.o){
          patches.remove(item.o);
          const data=item.o.userData;
          if(data.base&&data.base!==item.o.geometry)data.base.dispose();
          if(data.active!==data.performance)item.o.geometry.dispose();
          data.performance?.dispose();
        }
        cache.delete(cell);
      }else if(item.o){
        item.o.visible=dist<=(radius+.38)**2;
        if(low!==light)switchMesh(item.o,light);
      }
    }
    for(let a=i-radius;a<=i+radius;a++)for(let b=j-radius;b<=j+radius;b++){
      if((i-a)**2+(j-b)**2>(radius+.38)**2)continue;
      const cell=a*256+b;
      if(!cache.has(cell)){
        const n=patches.children.length;
        plantTile(garden,a,b);
        const o=patches.children[n];
        if(o){
          // This meadow is sparser than the sheltered valley. Preserve more
          // of the flowers in performance mode and thin the grain in rows.
          const src=o.geometry,geo=new T.BufferGeometry(),idx=src.index.array,deck=[];
          for(let k=0;k<idx.length;k+=6){
            const id=src.attributes.spec.getW(idx[k]);
            if(k%(id===3||id===6?12:24))continue;
            for(let f=0;f<6;f++)deck.push(idx[k+f]);
          }
          for(const [id,attr] of Object.entries(src.attributes))geo.setAttribute(id,attr);
          geo.boundingSphere=src.boundingSphere;
          geo.setIndex(deck);o.userData.performance=geo;
          switchMesh(o,light);
        }
        cache.set(cell,{i:a,j:b,o});
      }
    }
    ix=i;iz=j;low=light;
  };
}
