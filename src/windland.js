import {sin,cos,hypot,sqrt,min,max,smooth,mix,noise,fbm,ellipse,catmull,distanceToLine} from './math.js';

// Rolling western sea country. Keep paths, elevation, minimap and optional
// riding objectives on the same metre grid. u is local east, x is world east.
export const WX=1620;
export const inMere=x=>x>1350;
export const waystone={x:12.32,z:-32.84,id:'waystone'};
export const ford={x:WX,z:5.25,id:'ford'};
export const windFires=[
  {id:'meadow',name:'Windmere Downs',x:WX+3.86,z:-3.16,sx:WX,sz:0},
  {id:'village',name:'Rookstead',x:WX+46.93,z:-102.82,sx:WX+44.12,sz:-102.46},
  {id:'mantlet',name:'The North Road',x:WX-1.42,z:-201.61,sx:WX+1.79,sz:-202.29}
];
export const stations=[
  {id:'abbey',name:'Rainbell Abbey',x:WX-101.7,z:-120.22,warden:'moss',letter:'The gardener’s letter'},
  {id:'mill',name:'Eastwind Mill',x:WX+111.7,z:-152.54,warden:'rusk',letter:'A miller’s tally'},
  {id:'keep',name:'Carrick Keep',x:WX-18.01,z:-255.61,warden:'talus',letter:'The last orders'}
];
export const letters={
  abbey:'Siv, the apple trees have flowered in the salt wind. Come harvest with me when the roads reopen. I have kept your mother’s basket by the gate.',
  mill:'Six sacks for the abbey, twelve for the boats, and a rye loaf for every rider who comes through the door. My seal is on this tally. Tell the captain we have enough.',
  keep:'Open the gates. Stand down the watchers. The flour ships are safe. Postmaster, if the seal will not break, read this order aloud until the iron hears it.'
};
export const letterCount=s=>stations.filter(o=>s.loot.includes(o.id)).length;
export const windFoes=[
  {id:'hedge',x:WX-35.3,z:-61.37,type:'guard',name:'Orchard Watch',dir:1.946},
  {id:'rooks',x:WX+27.86,z:-70.42,type:'raider',name:'Rookstead Cutpurse',dir:3.978},
  {id:'saltwind',x:WX+78.7,z:-123.67,type:'mage',name:'Coastal Augur',dir:3.917},
  {id:'wold',x:WX+18.47,z:-170.88,type:'lancer',name:'North Road Lancer',dir:2.94},
  {id:'moss',x:WX-101.6,z:-115.74,type:'savant',name:'Moss, Keeper of Rain',dir:3.126},
  {id:'rusk',x:WX+107.96,z:-149.06,type:'zealot',name:'Rusk of the Four Sails',dir:3.968},
  {id:'talus',x:WX-17.71,z:-248.12,type:'warden',name:'Talus, Captain of Carrick',dir:3.141}
];
export const windDrops=[
  {x:WX-136.36,z:-101.41,id:'beach',kind:'shards',amount:197,name:'Smuggler’s purse'},
  {x:WX-28.68,z:-105.44,id:'pool',kind:'shards',amount:241,name:'Sunken tribute'},
  {x:WX+117.42,z:-96.56,id:'grain',kind:'shards',amount:206,name:'A carter’s wages'}
];
export const dispatch={id:'dispatch',name:'Postmaster Siv',x:WX-3.84,z:-6.61};
export const mills=[
  [66,-106,1.08,-.358],[97,-150,1.13,-.576],[114,-160,1.29,-.862],
  [47,-68,.856,-.116],[-55,-151,.795,.727]
];
export const windPaths=[
  [[0,6],[0,0],[-.7,-9],[-6,-28],[-1,-43],[7,-53],[21,-62],[31,-75],[35,-90],[44,-103],[55,-112],[71,-118],[87,-131],[96,-141],[111,-152]],
  [[-1,-43],[-17,-49],[-34,-60],[-57,-64],[-75,-77],[-79,-96],[-91,-103],[-100.6,-107],[-101,-119]],
  [[-101,-119],[-101,-131],[-95,-138],[-79,-142],[-54,-145],[-34,-151],[-14,-169],[4,-186],[2,-205],[-7,-220],[-17,-232],[-18,-247],[-18,-255]],
  [[44,-103],[40,-113],[27,-133],[27,-151],[17,-175],[4,-186]],
  [[111,-152],[100,-164],[84,-180],[67,-187],[49,-191],[28,-184],[17,-175]],
  [[-34,-151],[-19,-143],[4,-127],[19,-119],[40,-113]],
  [[31,-75],[52,-81],[78,-75],[97,-80],[117,-95],[122,-112],[114,-134],[111,-152]]
].map(a=>catmull(a,4));
const lines=new Map();
for(const points of windPaths)for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,v]=points[i];
  for(let a=Math.floor((min(x,u)-8)/12);a<=Math.floor((max(x,u)+8)/12);a++)
  for(let b=Math.floor((min(z,v)-8)/12);b<=Math.floor((max(z,v)+8)/12);b++){
    const bin=a+b*100;
    if(!lines.has(bin))lines.set(bin,[]);
    lines.get(bin).push([x,z,u,v]);
  }
}
export function windRoad(u,z){
  const seg=lines.get(Math.floor(u/12)+Math.floor(z/12)*100);
  if(!seg)return 9;
  let d=9;
  for(let s of seg)d=min(d,distanceToLine(u,z,s[0],s[1],s[2],s[3]));
  return d;
}
export function windEdge(x,z){
  const u=x-WX;
  const left=91*(1-ellipse(u,z,-51,-111,103,103));
  const top=50*(1-ellipse(u,z,-15,-218,73,71));
  const right=88*(1-ellipse(u,z,67,-135,95,98));
  const mid=100*(1-ellipse(u,z,-3,-93,102,135));
  const land=max(left,top,right,mid);
  return min(land,ellipse(u,z,-98,-195,39,33)*34-34,ellipse(u,z,72,-236,42,37)*34-34)
    +7.53*fbm(u*.032,z*.028)+1.54*noise(u*.187,z*.241);
}
const bump=(x,z,cx,cz,w,d)=>{const a=(x-cx)/w,b=(z-cz)/d;return 1/(1+(a*a+b*b)**2);};
export function windHeight(x,z){
  const u=x-WX;
  let h=8.83+4.18*fbm(.023*u,.024*z)+1.11*noise(u*.082,z*.083)+.16*fbm(.45*u,.48*z);
  h+=21.2*bump(u,z,1,1,48,33)+8.7*bump(u,z,-50,-67,36,22)+5.22*bump(u,z,50,-65,39,22);
  h+=6.43*bump(u,z,-115,-133,38,55)+13.88*bump(u,z,119,-158,47,38)+20.35*bump(u,z,-16,-253,59,48);
  h+=6.41*bump(u,z,-41,-202,36,29)+8.33*bump(u,z,88,-93,28,34);
  h=mix(h,4.52,smooth(1.52,.645,ellipse(u,z,-31,-101,32,28)));
  h=mix(h,10.48,smooth(27,14,hypot(u-43,z+109)));
  h=mix(h,29.88,smooth(38,25,hypot(u+18,z+250)));
  h=mix(h,14.31,smooth(24,14,hypot(u+104,z+122)));
  h=mix(h,21.21,smooth(24,13,hypot(u-111,z+152)));
  h=mix(h,30.01,smooth(19,5,hypot(u,z+2)));
  return h;
}
export function windArea(x,z){
  const u=x-WX;
  if(z<-223)return 'Carrick Keep';
  if(z<-181&&u<52)return 'The North Road';
  if(u>80&&z<-119)return 'Eastwind Mill';
  if(u<-68&&z<-92&&z>-155)return 'Rainbell Abbey';
  if(hypot(u-45,z+108)<29)return 'Rookstead';
  if(hypot(u+31,z+101)<36)return 'The Mirror Pool';
  if(z<-39)return 'The Amber Fields';
  return 'Windmere Downs';
}
