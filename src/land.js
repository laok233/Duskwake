import {sin,cos,hypot,abs,min,max,clamp,smooth,mix,noise,fbm,ellipse,catmull,distanceToLine,PI,dist} from './math.js';

import {inMere,windEdge,windHeight,windArea,windFires,waystone,ford,windFoes,windDrops} from './windland.js';

// North is -Z. Terrain, movement and the drawn map sample the same surface.
// The subterranean map has its own origin, farther away than the draw distance.
export const AX=540,PX=-540,FX=1080;
export const inKiln=x=>x>810&&!inMere(x);
export const lift={id:'lift',x:-37,z:-58.94};
export const cage={id:'cage',x:FX,z:4.29};
export const sluice={id:'sluice',x:FX+19.2,z:-19.7};
export const cradle={x:FX,z:-86};
export const vents=[-31.87,-37.83,-43.79];
export const raised=-26.97;
export function kilnEdge(x,z){
  const u=x-FX;
  return max(
    9.69-hypot(u,z+1),min(3.68-abs(u),-z+1,z+21),
    9.64-hypot(u,z+18.12),min(20.3-abs(u),-z-15.58,z+23.47),
    6.62-hypot(u-17.8,z+19.6),6.62-hypot(u+17.8,z+19.6),
    min(3.94-abs(u),-z-19,z+65),9.39-hypot(u,z+53.86),
    21.64-hypot(u,z+84.81)
  );
}
// All catwalks share a deck height. The unraised bridge has a solid lip at
// the rim of the plaza, independent of the animated lift under its grating.
export const kilnDeck=1.6;
export const above=x=>x<PX/2;
export const realm=x=>inMere(x)?'mere':inKiln(x)?'kiln':x>AX/2?'vault':above(x)?'rime':'march';
export const starwell={id:'starwell',x:36,z:-60.48};
export const homeward={id:'homeward',x:PX,z:4.7};
export const summit={x:PX,z:-75};
const passes=[
  [-4,-7,-13.7,-17,3.54],[-13.7,-17,-14,-27,4.07],[-14,-27,-3,-39,3.78],
  [4,-7,13,-17,4.3],[13,-17,11.7,-28,3.53],[11.7,-28,3,-39,3.68]
];
export function peakEdge(x,z){
  const u=x-PX;
  let d=max(10.98-hypot(u,z+2),8.56-hypot(u+14,z+22),9.33-hypot(u-14,z+22),
    10.1-hypot(u,z+42),min(4.44-abs(u),-z-42,z+68),18.6-hypot(u,z+75));
  if(z<-4&&z>-42)for(const [ax,az,bx,bz,r] of passes)d=max(d,r-distanceToLine(u,z,ax,az,bx,bz));
  return d;
}
export function peakHeight(x,z){
  const u=x-PX;
  const drift=.156*fbm(u*.34,z*.34)*smooth(5,9,-z)*smooth(37,32,-z);
  return 1+3.46*smooth(8,19,-z)+4.27*smooth(26,38,-z)+drift;
}
export const below=x=>x>AX/2&&x<=810;
export const descent={id:'mouth',x:-10.51,z:-27.07};
export const ascent={id:'exit',x:AX,z:3.58};
// A pin in another region directs the player to the nearest relevant passage
// in the current region. A trip from the Archive to Rimewatch uses both.
export function bearingTarget(origin,destination){
  const from=realm(origin.x),to=realm(destination.x);
  if(from===to)return destination;
  if(from==='vault')return ascent;
  if(from==='rime')return homeward;
  if(from==='kiln')return cage;
  if(from==='mere')return ford;
  if(to==='mere')return waystone;
  return to==='rime'?starwell:to==='kiln'?lift:descent;
}
export const lanterns=[
  {id:'tide',x:AX-18,z:-22,warden:'tutor',name:'Lamp of Tides'},
  {id:'glass',x:AX+18,z:-22,warden:'knell',name:'Lamp of Glass'}
];
export const portcullis={x:AX,z:-34.5};
export const cryptHeart={x:AX,z:-60};
export const emberFont={x:AX,z:-72};
export const shrines=[
  {id:'ridge',name:'Windscar Ridge',x:3.45,z:-3.85,sx:0,sz:0},
  {id:'fork',name:'Pilgrim’s Rest',x:-2.8,z:-32,sx:-1,sz:-32},
  {id:'steps',name:'The High Altar',x:2.55,z:-80,sx:.6,sz:-80.4},
  {id:'deep',name:'The Drowned Archive',x:AX+3,z:-3.86,sx:AX,sz:0},
  {id:'snow',name:'Rimewatch Pass',x:PX+3.16,z:-3.86,sx:PX,sz:0},
  {id:'spire',name:'Starfall Rise',x:PX+3.1,z:-42.26,sx:PX,sz:-42},
  {id:'forge',name:'The Sunless Kiln',x:FX+3.37,z:-3.86,sx:FX,sz:0},
  {id:'anvil',name:'The Last Anvil',x:FX-3.1,z:-53.17,sx:FX,sz:-53.92},
  ...windFires
];
export const bells=[
  {id:'west',name:'The Bell of Ash',x:-37,z:-53,warden:'ash'},
  {id:'east',name:'The Bell of Salt',x:36,z:-56,warden:'salt'}
];
export const bossCenter={x:0,z:-105};
export const keeper={id:'keeper',x:0,z:-107,type:'boss',name:'Orra, Keeper of the Last Toll'};
export const gate={x:0,z:-65};
export const altar={x:0,z:-117};
export const hermit={x:3.6,z:-29.4,id:'laine'};
// The outlying signal posts are close to the rim, clear of the main paths.
export const vanes=[
  {x:-32,z:-31.2,id:'ashVane',name:'Ash vane',location:'A red windmill on the cliff south of the western bell.'},
  {x:46.8,z:-52.5,id:'saltVane',name:'Salt vane',location:'A blue windmill east of the Salt Cloister, past the last columns.'}
];
export const perch={x:5.11,z:-29.88};
export const hitch={x:7.477,z:-33.371,id:'bracken',dir:-1.127};
export const drops=[
  {x:-7.9,z:-9,id:'dusk',kind:'shards',amount:90,name:'Amber cache'},
  {x:14,z:-19,id:'axe',kind:'weapon',name:'Gale Cleaver'},
  {x:-22.8,z:-33,id:'heart',kind:'charm',name:'Thornheart'},
  {x:-45,z:-47.5,id:'bottle',kind:'flask',name:'Ruby vial'},
  {x:28,z:-64.4,id:'spirit',kind:'charm',name:'Tideglass'},
  {x:43,z:-43,id:'wing',kind:'weapon',name:'Swiftbrand'},
  {x:-13,z:-61,id:'shards',kind:'shards',amount:200,name:'Sentry’s purse'},
  {x:3.2,z:5.7,id:'home',kind:'shards',amount:75,name:'Amber cache'},
  {x:PX-19.07,z:-22.71,id:'moon',kind:'charm',name:'Moonfeather'},
  {x:PX+19.5,z:-22.76,id:'snowfall',kind:'shards',amount:296,name:'Surveyor’s satchel'},
  {x:FX-20.51,z:-19.6,id:'temper',kind:'temper',name:'Tempered vial'},
  ...windDrops
];
export const enemies=[
  {id:'loner',x:-1.84,z:-14.8,type:'guard',name:'Lost Sentry',dir:PI*.85},
  {id:'vigil',x:10,z:-22,type:'guard',name:'Ridge Watch',dir:PI*1.1},
  {id:'watch',x:-3.5,z:-23.5,type:'raider',name:'Forsworn',dir:PI*.85},
  {id:'pine',x:-16,z:-37,type:'guard',name:'Cinder Knight',dir:PI*.75},
  {id:'crow',x:-25,z:-43,type:'mage',name:'Ash Cantor',dir:PI*.72},
  {id:'ash',x:-36,z:-48,type:'warden',name:'Havelin of the Pyre',dir:PI*.62},
  {id:'shore',x:14,z:-40,type:'raider',name:'Salt Reaver',dir:PI*1.3},
  {id:'lance',x:27,z:-46,type:'guard',name:'Salt Guard',dir:PI*1.25},
  {id:'salt',x:35,z:-51,type:'oracle',name:'Thessa of the Deep',dir:PI*1.3},
  {id:'beast',x:21,z:-62,type:'raider',name:'Whitecap Outrider',dir:PI*.33},
  {id:'roost',x:-18,z:-58,type:'mage',name:'Belfry Cantor',dir:PI*.65},
  {id:'frost',x:2,z:-54,type:'lancer',name:'The Gatekeeper',dir:PI},
  {id:'silent',x:AX+1.6,z:-14,type:'lancer',name:'Mute Sentinel',dir:PI*.95},
  {id:'tutor',x:AX-14,z:-23,type:'savant',name:'Tide Reader',dir:PI*.5},
  {id:'knell',x:AX+14,z:-21,type:'zealot',name:'Custodian of Glass',dir:PI*1.5},
  {id:'watcher',x:AX-2.8,z:-31,type:'guard',name:'Last Archivist',dir:PI},
  {id:'hart',x:AX,z:-63,type:'hart',name:'Sere, the Glass Hart',dir:PI},
  {id:'quill',x:PX-12.72,z:-18.5,type:'raider',name:'Snowbound Scout',dir:PI*.85},
  {id:'scribe',x:PX-14.4,z:-26.7,type:'frost',name:'Moon Scribe',dir:PI},
  {id:'helm',x:PX+12.88,z:-19.63,type:'lancer',name:'Warden of the Rise',dir:PI*1.1},
  {id:'cairn',x:PX+15.2,z:-25.86,type:'guard',name:'Frozen Sentry',dir:PI},
  {id:'astral',x:PX,z:-77,type:'owl',name:'Vael, the Starwing',dir:PI},
  {id:'slag',x:FX-1.42,z:-16.54,type:'lancer',name:'Brass Sentinel',dir:PI*.95},
  {id:'smith',x:FX+15.99,z:-20.75,type:'guard',name:'Sluice Keeper',dir:PI*1.38},
  {id:'olm',x:FX-16.68,z:-17.87,type:'warden',name:'Olm, the Crucible Smith',dir:PI*.54},
  {id:'avara',x:FX,z:-86,type:'drake',name:'Avara, the Kiln Drake',dir:PI},
  ...windFoes,
  {...keeper,dir:PI}
];
export const routes=[
  [[-1.6,6],[0,0],[.4,-5],[-1.2,-11],[0,-17],[2.2,-22],[0,-30],[0,-34]],
  [[0,-34],[-9,-36],[-16,-37],[-22,-41],[-29,-42],[-36,-47],[-37,-53]],
  [[0,-34],[9,-37],[16,-39],[22,-44],[30,-46],[35,-50],[36,-56]],
  [[-37,-53],[-37,-57],[-36,-60],[-31,-60],[-23,-59],[-13,-56],[-5,-55],[0,-57]],
  [[36,-56],[36,-60],[35,-63],[29,-63],[22,-61],[12,-56],[6,-55],[0,-57]],
  [[0,-34],[.2,-40],[-2,-47],[0,-54],[0,-64],[0,-79],[0,-96],[0,-117]]
].map(a=>catmull(a,4));

const pathBins=new Map();
for(const road of routes) for(let j=1;j<road.length;j++){
  const [ax,az]=road[j-1],[bx,bz]=road[j];
  for(let i=Math.floor((min(ax,bx)-6)/8);i<=Math.floor((max(ax,bx)+6)/8);i++)
  for(let l=Math.floor((min(az,bz)-6)/8);l<=Math.floor((max(az,bz)+6)/8);l++){
    const key=i+100*l;
    if(!pathBins.has(key))pathBins.set(key,[]);
    pathBins.get(key).push([ax,az,bx,bz]);
  }
}
export function roadDist(x,z){
  const bin=pathBins.get(Math.floor(x/8)+100*Math.floor(z/8));
  let d=6;
  if(bin)for(const e of bin)d=min(d,distanceToLine(x,z,e[0],e[1],e[2],e[3]));
  return d;
}
export function paving(x,z){
  return max(smooth(8,5,hypot(x+37,z+51)),smooth(9,6.6,hypot(x-36,z+54)),
    smooth(4.5,2.4,hypot(x+2.8,z+32)),smooth(4.6,2,hypot(x-3.45,z+3.85)),
    smooth(-58,-65,z),smooth(3.1,1.3,hypot(x-3.6,z+29.4)));
}
export function pathWeight(x,z,d=roadDist(x,z)){
  let width=1.48+fbm(x*.25,z*.24)*.46+noise(x*1.1,z*1.24)*.23;
  return max(smooth(width+.85,width-.7,d),paving(x,z));
}
export function rim(x,z){
  const land=max(
    15*(1-ellipse(x,z,-.75,-9,16,19)),22*(1-ellipse(x,z,.6,-34,29,25)),
    18*(1-ellipse(x,z,-26,-46,25,20)),20*(1-ellipse(x,z,27,-49,24,22)),
    16*(1-ellipse(x,z,1,-53,22,17)));
  return (z< -73?-100:land+(.9*noise(x*.22,z*.22)+2.4*fbm(x*.12,z*.12)));
}
// One footprint for each mirrored pair of bookcases. They are scenery on the
// map, but the lens and actors must stay on the aisle side of the shelves.
export const bookcases=[
  {x:8.46,z:-.32,w:5.8,h:5.76,a:-PI/2},
  {x:8.46,z:-8.21,w:5.8,h:5.76,a:-PI/2},
  {x:17.64,z:-28.49,w:7.44,h:6.21,a:0},
  {x:17.64,z:-15.49,w:7.44,h:6.21,a:PI}
];
export function vaultSpace(x,z){
  const u=abs(x-AX);
  let d=vaultEdge(x,z);
  if(u>5&&z>-32&&z<5)for(const shelf of bookcases){
    const across=shelf.a===-PI/2,dx=abs(u-shelf.x),dz=abs(z-shelf.z);
    const depth=(across?dx:dz)-.57,side=(across?dz:dx)-shelf.w*.5-.117;
    d=min(d,max(depth,side));
  }
  return d;
}
export function vaultEdge(x,z){
  const u=abs(x-AX);
  return max(
    min(8.82-u,z+34.8,5.25-z),
    min(22.5-u,z+29,-15-z),
    min(4.14-u,z+52,-32.72-z),
    17.76-hypot(u,z+60));
}
export function edge(x,z){
  if(inMere(x))return windEdge(x,z);
  if(inKiln(x))return kilnEdge(x,z);
  if(above(x))return peakEdge(x,z);
  if(below(x))return vaultEdge(x,z);
  let island=rim(x,z);
  if(z<-59)island=max(island,min(4.72-abs(x),-z-59,z+96),18.6-hypot(x,z+105));
  return island;
}
export function height(x,z){
  if(inMere(x))return windHeight(x,z);
  if(inKiln(x))return kilnDeck;
  if(above(x))return peakHeight(x,z);
  if(below(x))return 0;
  if(z<=-68||z<=-64&&abs(x)<9)return 5.2;
  const start=1-smooth(2,27,-z);
  let y=6.9*start+1.12*fbm(x*.096+13,z*.084)*smooth(2,11,hypot(x,z))+.08*noise(x*.87,z*.83);
  y+=4.5*smooth(12,37,-x)+3.8*smooth(10,36,x)+4.8*smooth(42,65,-z)*smooth(31,9,abs(x));
  y+=.8*noise(x*.3,z*.33)*smooth(4,11,hypot(x,z));
  y+=.72*smooth(3,10,abs(x))*smooth(24,7,-z);
  y=mix(y,4.7,smooth(15,8,hypot(x+37,z+51)));
  y=mix(y,4.1,smooth(14,8,hypot(x-36,z+54)));
  y=mix(y,0,smooth(8,4,hypot(x+1.4,z+32)));
  y=mix(y,6.8,smooth(3,1.7,hypot(x-3.45,z+3.85)));
  y=mix(y,5.2,smooth(-55,-64,z)*smooth(19,9,abs(x)));
  return y;
}
export function ground(x,z){
  return height(x,z)-smooth(0,-3,edge(x,z))*14;
}
export function areaAt(x,z){
  if(inMere(x))return windArea(x,z);
  if(inKiln(x))return z<-64?'Cradle of Brass':z<-46?'The Last Anvil':z<-27?'The Firewalk':z<-12?'Bellows Hall':'The Sunless Kiln';
  if(above(x))return z<-58?'The Observatory':z<-35?'Starfall Rise':'Rimewatch Pass';
  if(below(x))return z<-43?'The Glass Sanctuary':'The Drowned Archive';
  if(z<-87)return 'Choir of Silence';
  if(z<-62 && abs(x)<12)return 'The High Crossing';
  if(x<-18 && z<-30)return 'Cinderwood';
  if(x>19 && z<-27)return 'The Salt Cloister';
  if(z<-24)return 'Pilgrim’s Vale';
  return 'Windscar Ridge';
}
// Round obstacles allow the camera and actors to slide past broken stonework.
export const blocks=[];
// A 16 m grid avoids testing the whole island on every step, shot and
// camera swing. Pad each cell for a mounted chase camera or short ray.
// Preserve insertion order, since overlapping circles resolve sequentially.
const bins=new Map(),none=[];
let indexed=-1,tail;
export function nearby(x,z,span=0){
  if(span>16)return blocks;
  if(indexed!==blocks.length||tail!==blocks.at(-1)){
    bins.clear();
    for(const o of blocks){
      const pad=o.r+16;
      const endX=Math.floor((o.x+pad)/16),endZ=Math.floor((o.z+pad)/16);
      for(let i=Math.floor((o.x-pad)/16);i<=endX;i++)
      for(let j=Math.floor((o.z-pad)/16);j<=endZ;j++){
        const id=i*256+j;
        if(!bins.has(id))bins.set(id,[]);
        bins.get(id).push(o);
      }
    }
    indexed=blocks.length;tail=blocks.at(-1);
  }
  return bins.get(Math.floor(x/16)*256+Math.floor(z/16))||none;
}
export function block(x,z,r,h=3,y=height(x,z),kind='stone'){
  blocks.push({x,z,r,h,y,kind});
}
export function blocked(a,b,r=0,skipShort=false){
  for(const ob of nearby(a.x,a.z,max(abs(b.x-a.x),abs(b.z-a.z))+r)){
    if(skipShort && ob.h<.9)continue;
    if(ob.x<min(a.x,b.x)-ob.r-r||ob.x>max(a.x,b.x)+ob.r+r||ob.z<min(a.z,b.z)-ob.r-r||ob.z>max(a.z,b.z)+ob.r+r)continue;
    if(distanceToLine(ob.x,ob.z,a.x,a.z,b.x,b.z)<ob.r+r)return true;
  }
  return false;
}
export function canStand(x,z,padding=1.25){
  return edge(x,z)>padding && !blocks.some(b=>hypot(b.x-x,b.z-z)<b.r+padding) &&
    ![...shrines,...bells,...drops,...enemies,hermit].some(b=>hypot(b.x-x,b.z-z)<padding+1.5);
}
export function moveActor(a,dx,dz,gateOpen=true,battle=false,deepOpen=true,bridgeUp=true){
  let x=a.x+dx,z=a.z+dz;
  const rad=a.radius||.35,clearance=below(x)?vaultSpace:edge;
  for(let i=0;i<2;i++){
    for(const o of nearby(x,z,rad)){
      const vx=x-o.x,vz=z-o.z,r=rad+o.r;
      if(abs(vx)>r||abs(vz)>r||a.y>o.y+o.h+.04)continue;
      const d=hypot(vx,vz);
      if(d<r&&d>.0001){x=o.x+vx*r/d;z=o.z+vz*r/d;}
    }
    const e=clearance(x,z);
    if(e<rad+.12){
      const vx=clearance(x+.09,z)-clearance(x-.09,z),vz=clearance(x,z+.09)-clearance(x,z-.09);
      const k=(rad+.12-e)/(hypot(vx,vz)||1);
      x+=vx*k;z+=vz*k;
    }
  }
  if(!gateOpen&&abs(x)<9&&z<-64.4)z=-64.4;
  if(inKiln(x)){
    if(!bridgeUp&&z<raised)z=raised;
    if(battle&&z>-63.84)z=-63.84;
  }else if(above(x)){
    if(battle&&z>-57.48)z=-57.48;
  }else if(below(x)){
    if(!deepOpen&&z<-33.93)z=-33.93;
    if(battle&&z>-43.63)z=-43.63;
  }else if(battle&&z>-88.25)z=-88.25;
  if(edge(x,z)>=rad*.65){a.x=x;a.z=z;}
  if(!a.air)a.y=height(a.x,a.z);
}
export const interactDist=(p,o,r=2.6)=>dist(p,o)<r&&abs(p.y-height(o.x,o.z))<2.8;
