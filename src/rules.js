import {stations,windFires,windFoes,windDrops,inMere,letterCount} from './windland.js';
import {VIGIL,vigilReady} from './vigil.js';
import {shrines,bells,enemies,drops,vanes,lanterns,edge} from './land.js';

export const isBoss=a=>['boss','hart','owl','drake'].includes(a.type);
export const SAVE_ID='duskwake-v1';
export const WEAPONS={
  sword:{name:'Vowblade',power:33,reach:2.65,time:1,stamina:18,poise:26,description:'A balanced sword with a powerful third strike. The blade still carries the oath of the old bell guard.'},
  axe:{name:'Gale Cleaver',power:49,reach:2.84,time:1.26,stamina:26,poise:43,description:'Heavy, slow, and built to break a guard. It bites deep into armor.'},
  wing:{name:'Swiftbrand',power:24,reach:2.38,time:.73,stamina:13,poise:18,description:'A short, curved blade with a quick recovery. A hit restores extra focus.'},
  pike:{name:'Astral Pike',power:36,reach:3.98,time:1.13,stamina:21,poise:30,description:'Vael’s silver spear. Two long thrusts lead into a sweeping finish. Heavy thrusts pierce a line of enemies.'}
};
// Gear never multiplies another set's bonuses. Every outfit is a full set,
// and each set has a distinct silhouette as well as a different role.
const standard={roll:24,guard:1,damage:1,focus:0,vigor:0,regen:31,spells:1,melee:1,skill:1};
export const ARMOR={
  oath:{...standard,name:'Pilgrim steel',role:'Balanced',dye:'#ae3024',trim:'#f1ce7b',
    text:'The red mantle of a pilgrim sworn to the bells. A steady balance of protection and mobility.',unlock:''},
  pyre:{...standard,name:'Pyre plate',role:'Bulwark',dye:'#372421',trim:'#f18d41',roll:32,damage:.82,guard:.8,
    text:'Take 18% less damage and spend 20% less stamina to guard. Each roll costs 8 more stamina.',unlock:'Sound the western Bell of Ash.'},
  brine:{...standard,name:'Saltwind mail',role:'Skirmisher',dye:'#186686',trim:'#b4faff',roll:17,damage:1.15,regen:38,
    text:'Roll for 7 less stamina and recover stamina faster with your shield down. Take 15% more damage.',unlock:'Sound the eastern Bell of Salt.'},
  glass:{...standard,name:'Hartglass veil',role:'Spellcaster',dye:'#cccdda',trim:'#70ede5',vigor:-18,focus:15,spells:1.25,
    text:'Gain 15 maximum focus and deal 25% more spell damage. Lose 18 maximum health.',unlock:'Claim the Cinder star in the Drowned Archive.'},
  astral:{...standard,name:'Starwing harness',role:'Duelist',dye:'#44337c',trim:'#f7cc63',melee:.9,skill:1.2,
    text:'Techniques deal 20% more damage. Roll through a hit to regain 8 focus. Ordinary melee attacks deal 10% less damage.',unlock:'Defeat Vael in the Observatory.'},
  vigil:{...standard,name:'Vesper mail',role:'Riposte',dye:'#ece4ce',trim:'#f9ba55',damage:1.10,
    text:'Parry to recover 12% of maximum health. Counters deal 25% more damage. Take 10% more damage.',unlock:'Clear the Long Vigil at a brazier after defeating all four bosses.'}
};
export function armorAvailable(s,key){
  if(key==='oath')return true;
  if(key==='vigil')return s.loot.includes('vigil');
  if(key==='pyre'||key==='brine')return s.cycle>1||s.bells.includes(key==='pyre'?'west':'east');
  return key==='glass'?s.loot.includes('ember'):key==='astral'&&s.loot.includes('pike');
}
export function equipmentStats(s,key=s.armor){
  const kit=ARMOR[key];
  const base=1+.1*s.stats.power;
  return {armor:key,weapon:s.gear,maxHp:126+18*s.stats.vigor+kit.vigor,maxSt:100+10*s.stats.grace,
    maxFp:75+10*s.stats.grace+(s.charm==='spirit'?30:0)+kit.focus,
    maxFlasks:4+(s.loot.includes('bottle')?1:0),damage:base*kit.melee,techPower:base*kit.skill};
}
export const CHARMS={
  sash:{name:'Windrunner’s sash',description:'Land a mounted strike or a sprinting heavy attack to recover 8 health and 10 extra focus. Triggers once per swing.'},
  kestrel:{name:'Courier’s whistle',description:'Summon Tallow, a brass kestrel. She scouts for treasure and dives after three melee hits or one parry.'},
  moon:{name:'Moonfeather',description:'An etched pin from the mountain observatory. Rolling through a hit restores 14 stamina.'},
  heart:{name:'Thornheart',description:'Shards of an old reliquary. Recover 16 health when an enemy falls.'},
  spirit:{name:'Tideglass',description:'A drop of frozen surf. Grants 30 more focus and strengthens your spell by 20%.'},
  sun:{name:'Bellkeeper’s Knot',description:'Laine’s token of thanks. Reduces damage taken by 15%.'}
};
export const SPELLS={
  mantle:{name:'Drake ward',cost:36,description:'A shell of molten scales absorbs one hit within 15 seconds. The shell bursts on impact and strikes nearby enemies.'},
  bolt:{name:'Spirit bolt',cost:22,description:'A fast bolt that tracks one target.'},
  ember:{name:'Cinder star',cost:34,description:'A slow fireball. The blast shatters poise and burns enemies within 3.8 m.'}
};
export const STATS={
  vigor:{name:'Vigor',description:'+18 maximum health'},
  power:{name:'Might',description:'+10% weapon damage'},
  grace:{name:'Resolve',description:'+10 stamina and +10 focus'}
};
export const LORE={
  delivered:{name:'The last post',text:'When Siv read the orders, three seals broke at once. Lamplight spilled onto the fields. Someone set a loaf beside the door.'},
  reins:{name:'A courier’s reins',text:'When the bells fell silent, the courier foxes lay down by the road and waited for their riders. Bracken waited longer than any of them.'},
  vigil:{name:'The fourth chime',text:'The Hart, the Starwing and the Drake fell silent in turn. When the keeper lowered her hammer, a fourth note rose from the white mantle at her feet.'},
  temper:{name:'The smith’s measure',text:'Olm drew one bright thread from the heart of a furnace and wound it round the neck of a ruby vial. The glass is still warm.'},
  mantle:{name:'The last cast',text:'Avara curled her body around the mold of the first bell, keeping the bronze hot through a whole winter. Then the keeper took her bell and forgot to open the cage.'},
  kestrel:{name:'A letter from home',text:'When Laine opened the brass bird, one letter was still curled up in her breast. “Mother, the tide’s gone out, but the road is clear now. You can come home.”'},
  pike:{name:'A broken orbit',text:'When the stars stopped, Vael kept circling the mountaintop. The astronomers left one window open for him. They never saw the night end.'},
  moon:{name:'The left path',text:'A silver feather, cold even beside the brazier. Its owner wrote that the Starwing could tell a falling snowflake from a blade.'},
  snowfall:{name:'The eastern ascent',text:'A note stitched into the lining of a satchel. “The beam sweeps close to the ground. Jump at the sound of turning gears.”'},
  west:{name:'The Bell of Ash',text:'When the western forests burned, the people rang this bell until its note drowned out the fire. Havelin swore to stand guard here until every root grew back.'},
  east:{name:'The Bell of Salt',text:'The tide once touched these stones. Thessa, last of the choristers, watched the valley rise into the clouds and sang of the sea to those born after.'},
  dusk:{name:'Ash on the wind',text:'A scrap of a pilgrim’s letter lay among the amber. “If I leave no body to bury, turn the bowl of fire east. I will find you by its light.”'},
  home:{name:'A guard’s farewell',text:'Carved on the inside of a locket. “My sword is yours. Let the Keeper hear a human voice again.”'},
  shards:{name:'Last watch',text:'The watchmen once bound the bridge with the sound of two bells. They left a way to cross in case someone decided to forgive them.'},
  ember:{name:'A fire beneath the tide',text:'When the sea withdrew, one flame stayed behind. Sere drank its reflection and grew a crown of glass. The archivists shut the doors, but the water never stopped singing.'},
  stars:{name:'The first tide',text:'By morning every dry basin in the March held a little salt water. In it the children could see the stars, even in daylight.'},
  bell:{name:'An empty chair',text:'No one sat in the Keeper’s chair again. At the hour of dusk, some swore they heard the old voice practicing a song.'}
};
export const FOES={
  drake:{hp:922,damage:32,poise:166,speed:3.88,reach:5.24,radius:1.415,aggro:29,worth:684,unique:true},
  owl:{hp:747,damage:29,poise:141,speed:3.56,reach:4.29,radius:.965,aggro:25,worth:578,unique:true},
  frost:{hp:128,damage:23,poise:52,speed:2.27,reach:2.77,radius:.435,aggro:12.9,worth:137},
  guard:{hp:86,damage:19,poise:48,speed:2.04,reach:2.43,radius:.38,aggro:10,worth:56},
  raider:{hp:68,damage:16,poise:42,speed:3.34,reach:2.32,radius:.37,aggro:9,worth:54},
  mage:{hp:70,damage:18,poise:36,speed:1.73,reach:2.21,radius:.36,aggro:13.9,worth:72},
  lancer:{hp:157,damage:26,poise:86,speed:2.31,reach:3.03,radius:.44,aggro:10,worth:126},
  warden:{hp:276,damage:29,poise:95,speed:2.52,reach:3.17,radius:.49,aggro:10.1,worth:221,unique:true},
  oracle:{hp:249,damage:23,poise:78,speed:2.16,reach:2.97,radius:.47,aggro:12.9,worth:221,unique:true},
  savant:{hp:167,damage:22,poise:61,speed:1.9,reach:2.97,radius:.45,aggro:12.9,worth:151,unique:true},
  zealot:{hp:203,damage:28,poise:74,speed:3.05,reach:3.17,radius:.48,aggro:10.4,worth:174,unique:true},
  hart:{hp:642,damage:27,poise:125,speed:3.91,reach:4.15,radius:1.03,aggro:22,worth:430,unique:true},
  boss:{hp:863,damage:31,poise:157,speed:2.9,reach:4.29,radius:.8,aggro:21,worth:780,unique:true}
};
export const TIPS={
  roll:'Roll as the weapon begins to move. The middle of a roll is invulnerable.',
  guard:'Raise your shield just before a blade lands to parry. Follow with a heavy strike.',
  tune:'At a brazier you can spend amber on permanent upgrades.',
  guardbreak:'Heavy blows break poise. A staggered opponent takes extra damage.',
  reach:'Lock on before you cast. A bolt tracks its target and can interrupt a spell.',
  wave:'Roll through the spreading circle or jump over it. A shield cannot stop the wave.'
};
export function defaultSave(){
  return {
    version:1,cycle:1,stats:{vigor:0,power:0,grace:0},checkpoint:'ridge',shrines:['ridge'],bells:[],slain:[],loot:[],encounters:[],
    amber:0,drop:null,pin:null,gear:'sword',armor:'oath',charm:null,spell:'bolt',visited:false,lamps:[],sluice:false,courier:false,met:false,knot:false,won:false,stars:false,
    counters:{kills:0,deaths:0,parries:0,time:0},tutorial:[],records:{}
  };
}
const known={
  encounters:enemies.map(e=>e.id),
  shrines:shrines.map(s=>s.id),bells:bells.map(b=>b.id),slain:enemies.filter(e=>FOES[e.type].unique).map(e=>e.id),
  loot:[...drops.map(d=>d.id),...vanes.map(o=>o.id),'ember','pike','kestrel','mantle','vigil','reins','post','delivered','sash',...stations.map(o=>o.id)],lamps:lanterns.map(l=>l.id),tutorial:['poise','drink','first','quake','lock','vents','tail','breath']
};
// Both guardians must fall in this pilgrimage, even if the player carried
// the weapon and spell over from an earlier one.
export function starTideReady(s){
  return s.slain.includes('astral')&&s.slain.includes('hart')&&s.loot.includes('pike')&&s.loot.includes('ember');
}
export function vaneCount(save){
  return vanes.filter(o=>save.loot.includes(o.id)).length;
}
export function normalizeSave(src){
  const fresh=defaultSave();
  if(!src||src.version!==1)return fresh;
  for(const [key,allowed] of Object.entries(known)){
    if(Array.isArray(src[key]))fresh[key]=[...new Set(src[key].filter(v=>allowed.includes(v)))];
  }
  if(!fresh.shrines.includes('ridge'))fresh.shrines.unshift('ridge');
  for(const key of ['met','knot','won','visited','courier','sluice'])fresh[key]=src[key]===true;
  fresh.courier=fresh.courier&&fresh.met;
  if(Number.isFinite(src.cycle))fresh.cycle=Math.min(99,Math.max(1,Math.round(src.cycle)));
  if(fresh.loot.includes('kestrel')&&(vaneCount(fresh)!==2||fresh.cycle===1&&!fresh.courier)){
    fresh.loot=fresh.loot.filter(k=>k!=='kestrel');
  }
  // A courier can collect the letters in any order, even before meeting
  // Siv. Only the sash and reins carry over into another pilgrimage.
  const reins=fresh.loot.includes('reins');
  if(!reins){
    fresh.shrines=fresh.shrines.filter(id=>!windFires.some(o=>o.id===id));
    fresh.slain=fresh.slain.filter(id=>!windFoes.some(o=>o.id===id));
    fresh.loot=fresh.loot.filter(id=>!['sash','post','delivered'].includes(id)&&!windDrops.some(o=>o.id===id));
  }
  fresh.loot=fresh.loot.filter(id=>stations.every(o=>o.id!==id||fresh.slain.includes(o.warden)));
  const delivered=letterCount(fresh)===3&&fresh.loot.includes('post')&&fresh.loot.includes('delivered')&&fresh.loot.includes('sash');
  if(!delivered)fresh.loot=fresh.loot.filter(id=>id!=='delivered'&&(id!=='sash'||fresh.cycle>1));
  fresh.stars=fresh.won&&src.stars===true&&fresh.slain.includes('keeper')&&starTideReady(fresh);
  for(const key of ['stats','counters'])for(const stat in fresh[key]){
    if(Number.isFinite(src[key]?.[stat]))fresh[key][stat]=Math.min(key==='stats'?8:1e9,Math.max(0,stat==='time'?src[key][stat]:Math.floor(src[key][stat])));
  }
  for(const id of [...VIGIL,'vigil'])for(const difficulty of ['standard','story']){
    if(id==='vigil'&&!vigilReady(fresh))continue;
    const key=id+'-'+difficulty,score=src.records?.[key];
    if(score&&Number.isSafeInteger(score.ms)&&score.ms>0&&score.ms<=1e9){
      fresh.records[key]={ms:score.ms,flawless:score.flawless===true};
    }
  }
  if(fresh.cycle===1&&!fresh.records['vigil-standard']&&!fresh.records['vigil-story']){
    fresh.loot=fresh.loot.filter(k=>k!=='vigil');
  }
  if(fresh.shrines.includes(src.checkpoint))fresh.checkpoint=src.checkpoint;
  if(['ember','mantle'].includes(src.spell)&&fresh.loot.includes(src.spell))fresh.spell=src.spell;
  if(fresh.loot.includes(src.gear)&&Object.hasOwn(WEAPONS,src.gear))fresh.gear=src.gear;
  if((fresh.loot.includes(src.charm)||src.charm==='sun'&&fresh.knot)&&Object.hasOwn(CHARMS,src.charm))fresh.charm=src.charm;
  if(Number.isFinite(src.amber))fresh.amber=Math.min(1e9,Math.max(0,Math.round(src.amber)));
  if(armorAvailable(fresh,src.armor))fresh.armor=src.armor;
  if(src.pin){
    const {x,z}=src.pin;
    if(Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<1820&&Math.abs(z)<312&&edge(x,z)>0)fresh.pin={x,z};
  }
  if(src.drop){
    const {x,z,amount}=src.drop;
    if(Number.isInteger(amount)&&amount>0&&amount<=1e9&&Number.isFinite(x)&&Number.isFinite(z)
      &&Math.abs(x)<1820&&Math.abs(z)<312&&(!inMere(x)||reins)&&edge(x,z)>=0)fresh.drop={x,z,amount};
  }
  return fresh;
}
export function nextCycle(save){
  const next=defaultSave();
  next.encounters=[...new Set([...save.encounters,...save.slain])];
  next.cycle=Math.min(99,save.cycle+1);
  next.loot=save.loot.filter(k=>['axe','wing','spirit','heart','bottle','ember','moon','pike','temper','mantle','vigil','reins','sash'].includes(k));
  if(save.loot.includes('kestrel'))next.loot.push(...vanes.map(o=>o.id),'kestrel');
  for(let key of ['stats','counters','amber','charm','gear','armor','knot','tutorial','spell'])next[key]=save[key];
  return next;
}
export function readSave(storage){
  try{return normalizeSave(JSON.parse((storage??globalThis.localStorage)?.getItem(SAVE_ID)));}catch{return defaultSave();}
}
export function level(save){return 1+save.stats.vigor+save.stats.power+save.stats.grace;}
export const upgradeCost=save=>72+39*(level(save)-1);
export function elapsed(ms){
  return Math.floor(ms/60000)+'∶'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
}
export function objective(save){
  if(save.won)return save.stars?'The stars are moving':'The valley is free';
  if(save.slain.includes('keeper'))return starTideReady(save)?'Choose the final toll':'Sound the last bell';
  if(save.bells.length===2)return 'Cross the bridge and defeat Orra';
  return save.bells.length?'Sound the '+(save.bells[0]==='east'?'western':'eastern')+' bell':'Sound the two bells';
}
