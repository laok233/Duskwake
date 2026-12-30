import {PI,TAU,sin,cos,min,max,sqrt,hypot,abs,clamp,smooth,mix,wrap,turn,move,decay,face,dist,rand,project} from './math.js';
import {height,edge,moveActor,blocked,nearby,areaAt,interactDist,shrines,bells,gate,altar,keeper,enemies,hermit,drops,vanes,hitch,FX,lift,cage,sluice,inKiln,AX,below,above,realm,PX,starwell,homeward,descent,ascent,portcullis,cryptHeart,emberFont,lanterns} from './land.js';
import {callKestrel,stepKestrel,chargeKestrel} from './courier.js';
import {ARTS,artDodging,releaseTechnique,sweepStep,stepTechnique} from './techniques.js';
import {VIGIL,hasGift,vigilReady,beginVigil,splitVigil,provisions} from './vigil.js';
import {attack,planMove} from './moves.js';
import {WX,inMere,waystone,ford,dispatch,stations,letterCount} from './windland.js';
import {callFox,canRide,leaveSaddle,rideStep,mountedStrike} from './riding.js';
import {windHeavy} from './heavy.js';
import {castPattern,iceMagic as cold} from './guardians.js';
import {stepVents,flameStep,breakWard,tailContact} from './furnace.js';
import {isBoss,FOES,WEAPONS,SPELLS,STATS,CHARMS,ARMOR,equipmentStats,armorAvailable,upgradeCost,objective,starTideReady,vaneCount,defaultSave,normalizeSave,nextCycle} from './rules.js';

const vec=(x,z)=>({x,y:height(x,z),z});
const pos=a=>({x:a.x,y:a.y,z:a.z});
const melee=['light','heavy','counter'];
const tall=a=>a.type==='boss'||a.type==='owl'||a.type==='drake';
const noble=a=>!!FOES[a.type]?.unique;
const alive=a=>a&&!a.dead;
const within=(a,b,r)=>dist(a,b)<r;
const BLUE=0x63dfff,RED=0xff4a16,GOLD=0xffbe47,WHITE=0xffe6bb;
function actor(data){
  return {
    ...data,y:height(data.x,data.z),dir:data.dir||0,speed:0,stride:0,action:null,guardPose:0,hurt:0,
    dead:false,deathT:0,phase:1,air:false,immune:0,highlight:0,kick:0,stepCd:0,moveAngle:0
  };
}
function start(a,ac){
  a.action={...ac,t:0,hit:new Set(),triggered:false};
  a.block=false;
}
function tickClock(a,dt){
  for(const key of ['hurt','immune','highlight','kick','stepCd','delay','regen','evade','counter','guardCd','resist','focusWait','ward','rideWait']){
    if(a[key]>0)a[key]=max(0,a[key]-dt);
  }
  if(a.dead)a.deathT+=dt;
}
export class Game{
  constructor(save=defaultSave(),opts={}){
    this.save=normalizeSave(save);
    this.options={difficulty:'standard',...opts};
    this.events=[];this.time=0;this.screen='play';this.hasMoved=false;
    this.lock=null;this.battle=false;this.buffer=null;
    this.projectiles=[];this.hazards=[];this.pauseHit=0;this.started=false;
    this.rnd=rand(43221);this.pathCache=new Map();
    this.spawn(false);this.events=[];
  }
  emit(type,params={}){this.events.push({type,...params});}
  drain(){const q=this.events;this.events=[];return q;}
  persist(){this.emit('save');}
  msg(text,detail='',duration=2.65){this.emit('notice',{text,detail,duration});}
  sound(id,at=this.p,rate=1,volume=1){this.emit('sfx',{id,at:pos(at),rate,volume});}
  fx(id,at,color,n=1,amount=1){this.emit('fx',{id,at:pos(at),color,n,amount});}
  banner(title,subtitle='',duration=3.36){this.emit('banner',{title,subtitle,duration});}
  flash(color,scale=.35){this.emit('flash',{color,scale});}
  tips(id,text){
    const seen=this.duel?.hints||this.save.tutorial;
    if(seen.includes(id))return;
    seen.push(id);this.emit('hint',{text});
  }
  get pin(){return this.save.pin;}
  set pin(value){
    this.save.pin=value?{x:value.x,z:value.z}:null;
    this.persist();
  }
  get open(){return this.save.bells.length>=2;}
  get mere(){return inMere(this.p.x);}
  get kiln(){return inKiln(this.p.x);}
  get valley(){return realm(this.p.x)==='march';}
  get ridingAllowed(){return canRide(this);}
  get healAmount(){return Math.round(this.p.maxHp*(this.save.loot.includes('temper')?.63:.49));}
  get underground(){return below(this.p.x);}
  get alpine(){return above(this.p.x);}
  get night(){return !!this.save.stars&&!this.duel&&this.valley;}
  get deepOpen(){return this.save.lamps.length>=2;}
  get boss(){if(this.mere)return undefined;const id=this.kiln?'avara':this.alpine?'astral':this.underground?'hart':'keeper';return this.foes.find(a=>a.id===id);}
  get challengers(){return this.foes.filter(a=>isBoss(a)&&this.save.slain.includes(a.id));}
  get checkpoint(){return shrines.find(o=>o.id===this.save.checkpoint)||shrines[0];}
  get combat(){return !!this.duel||this.battle||this.foes.some(a=>alive(a)&&a.alert&&within(a,this.p,10));}
  get target(){return this.foes.find(a=>a.id===this.lock&&!a.dead);}
  get guided(){return this.options.difficulty==='story';}
  get repairReady(){return !this.save.loot.includes('kestrel')&&vaneCount(this.save)===2;}
  get hasReward(){return this.save.bells.length===2&&!this.save.knot;}
  get availableCharms(){return Object.keys(CHARMS).filter(k=>k==='sun'?this.save.knot:this.save.loot.includes(k));}
  get availableSpells(){return ['bolt','ember','mantle'].filter(k=>k==='bolt'||this.save.loot.includes(k));}
  get availableWeapons(){return Object.keys(WEAPONS).filter(k=>k==='sword'||this.save.loot.includes(k));}
  setScreen(screen,meta=null){
    if(this.duel?.ending||this.p?.dead&&screen!=='play')return;
    if(this.duel?.interlude&&!['offering','retreat'].includes(screen))return;
    if(screen==='rest')this.atRest=true;
    if(screen==='play')this.atRest=false;
    this.screen=screen;this.meta=meta;this.buffer=null;
    this.emit('screen',{screen,meta});this.persist();
  }
  applyStats(full=false){
    const s=this.save,p=this.p;
    Object.assign(p,equipmentStats(s));
    for(const [key,cap] of [['hp','maxHp'],['st','maxSt'],['fp','maxFp'],['flasks','maxFlasks']]){
      p[key]=full?p[cap]:min(p[cap],p[key]);
    }
  }
  spawn(display=true){
    this.duel=null;this.meta=null;this.atRest=false;
    this.burnt=[];this.raiseTime=-10;
    const site=this.checkpoint;
    this.p=actor({id:'hero',type:'hero',x:site.sx,z:site.sz,dir:0,radius:.372,regen:0,guardTime:0,guardCd:0,counter:0,ward:0,riding:false,saddle:0,rideWait:0,bank:0,pace:0});
    this.applyStats(true);callKestrel(this);
    this.spawnFoes();
    this.area=areaAt(this.p.x,this.p.z);
    this.screen='play';this.battle=false;this.pauseHit=0;this.lock=null;this.buffer=null;
    this.projectiles=[];this.hazards=[];this.prompt=null;this.returnWait=0;
    this.emit('respawn',{site});this.emit('screen',{screen:'play'});
    if(display)this.banner(site.name,'Flame rekindled',2.45);
    this.persist();
  }
  spawnFoes(){
    const over=this.save.cycle-1;
    this.foes=enemies.map(e=>{
      const stats=FOES[e.type];
      const hp=Math.round(stats.hp*(1+.275*over));
      const a=actor({...e,...stats,home:{...e},speedBase:stats.speed,hp,maxHp:hp,damage:Math.round(stats.damage*(1+.14*over)),maxPoise:stats.poise,
        alert:false,delay:.21,series:0,hitClock:0,skillCd:0,returning:false,navTime:0});
      if(stats.unique&&this.save.slain.includes(e.id)){a.dead=true;a.hp=0;a.deathT=99;}
      return a;
    });
  }
  reset(next=false){
    this.save=next?nextCycle(this.save):defaultSave();this.spawn(false);this.started=false;this.hasMoved=false;
    this.banner(next?'Pilgrimage '+this.save.cycle:'Windscar Ridge',objective(this.save));
  }
  restore(save){
    this.save=normalizeSave(save);this.spawn(false);
    this.started=false;this.hasMoved=false;
    this.banner(this.checkpoint.name,'Pilgrimage '+this.save.cycle+' restored');
    this.sound('shrine');
  }
  equip(key){
    if(this.p.action)return;
    if(this.availableWeapons.includes(key))this.save.gear=key;
    else if(this.availableSpells.includes(key))this.save.spell=key;
    else if(this.availableCharms.includes(key)){
      this.save.charm=this.save.charm===key?null:key;
      callKestrel(this);
    }
    else return;
    this.applyStats(this.atRest);this.sound('equip');this.persist();
  }
  askCourier(){
    if(this.screen!=='dialogue'||!this.save.met||this.combat||this.p.dead||this.duel||!interactDist(this.p,hermit,2.77))return false;
    this.save.courier=true;this.setScreen('courier');return true;
  }
  repair(){
    if(this.screen!=='courier'||!this.save.courier||!this.save.met||!this.repairReady||
      this.p.dead||this.p.action||this.combat||this.duel||!interactDist(this.p,hermit,2.77))return false;
    this.save.loot.push('kestrel');
    this.sound('upgrade');this.setScreen('courier','repaired');return true;
  }
  equipArmor(key){
    if(this.p.dead||this.p.action||this.combat||!armorAvailable(this.save,key)||this.save.armor===key)return false;
    this.save.armor=key;
    this.applyStats(this.atRest);
    this.sound('equip');this.persist();
    return true;
  }
  upgrade(key){
    if(this.screen!=='rest'||!Object.hasOwn(STATS,key))return;
    const cost=upgradeCost(this.save);
    if(this.save.amber<cost||this.save.stats[key]>=8)return false;
    this.save.amber-=cost;this.save.stats[key]++;this.applyStats(true);
    this.sound('upgrade');this.persist();return true;
  }
  travel(id){
    if(!this.save.shrines.includes(id)||this.combat||!shrines.some(s=>s.id===id))return false;
    this.save.checkpoint=id;this.spawn();this.sound('shrine');return true;
  }
  beginDuel(id){
    if(this.duel||!['rest','duels','result','vigil'].includes(this.screen))return false;
    if(id==='vigil'){
      if(!vigilReady(this.save))return false;
      return this.stageDuel(VIGIL[0],beginVigil());
    }
    if(!this.challengers.some(a=>a.id===id))return false;
    return this.stageDuel(id);
  }
  acceptGift(choice){
    const d=this.duel;
    if(!d?.interlude||this.screen!=='offering'||!['gift','spring'].includes(choice))return false;
    const run=d.vigil;
    if(choice==='gift')run.gifts.push(d.id);
    const supplies=provisions(this.p,choice==='spring');
    this.sound(choice==='spring'?'heal':'upgrade');
    return this.stageDuel(VIGIL[run.fights.length],run,supplies);
  }
  stageDuel(id,vigil=null,supplies=null){
    this.spawn(false);
    this.rnd=rand(43221);
    const target=this.foes.find(a=>a.id===id);
    const here=id==='avara'?vec(FX,-65.1):id==='hart'?vec(AX,-45):id==='astral'?vec(PX,-59.2):vec(0,-90);
    Object.assign(this.p,here,supplies);callKestrel(this);
    Object.assign(target,{dead:false,deathT:0,hp:target.maxHp});
    this.duel={id,name:target.name,time:0,damage:0,parries:0,hints:[...this.save.tutorial],
      key:(vigil?'vigil':id)+'-'+this.options.difficulty,vigil,
      round:(vigil?.fights.length||0)+1,offset:vigil?.ms||0};
    this.area=areaAt(this.p.x,this.p.z);
    this.started=true;this.startBoss();
    return true;
  }
  finishDuel(won){
    const d=this.duel;
    if(!d||d.ending)return;
    d.won=won;d.ending=this.time+1.23;
    d.ms=Math.max(1,Math.round(d.time*1000));
    const prior=this.save.records[d.key];
    if(d.vigil)d.more=splitVigil(d);
    if(won){
      if(!d.more){
        const result=d.vigil||d;
        d.record=!prior||result.ms<prior.ms;
        this.save.records[d.key]={ms:d.record?result.ms:prior.ms,flawless:!result.damage||!!prior?.flawless};
        if(d.vigil&&!this.save.loot.includes('vigil')){
          this.save.loot.push('vigil');d.unlocked=true;
        }
        this.persist();
      }else if(this.save.charm==='heart')this.p.hp=min(this.p.maxHp,this.p.hp+16);
      this.sound('bell',this.p,1.14);
    }else this.sound('fall',this.p);
    this.battle=false;this.buffer=null;this.lock=null;
    this.projectiles=[];this.hazards=[];this.emit('boss',{stage:0});
  }
  leaveDuel(){
    if(!this.duel)return;
    this.spawn(false);this.setScreen('rest',this.checkpoint);
  }
  targetFor(yaw,range=18,wide=false){
    const p=this.p;let goal=null,best=1e3;
    for(const a of this.foes){
      if(a.dead||a.returning||isBoss(a)&&!this.battle)continue;
      let d=dist(a,p),err=abs(wrap(face(p,a)-yaw));
      if(d>range||err>(wide?PI:d<3?2.36:1.04))continue;
      if(d>1.3&&blocked(a,p,.015,true))continue;
      const score=d+err*3.1;
      if(score<best){goal=a;best=score;}
    }
    return goal;
  }
  observe(a){
    if(!a||this.duel||this.save.encounters.includes(a.id))return;
    this.save.encounters.push(a.id);
    this.persist();
  }
  toggleLock(yaw){
    if(this.lock){this.lock=null;this.sound('click');return;}
    const a=this.targetFor(yaw,20);
    if(a){this.lock=a.id;this.observe(a);this.sound('target',a);}
    else this.msg('No target in sight','Face an enemy within twenty paces.',1.58);
  }
  cycleLock(sign,yaw){
    const a=this.target;
    if(!a)return;
    const options=this.foes.filter(o=>!o.dead&&o!==a&&(!isBoss(o)||this.battle)&&dist(o,this.p)<19&&!blocked(this.p,o,.01,true));
    options.sort((x,y)=>(wrap((face(this.p,x)-yaw)*sign-PI))-(wrap((face(this.p,y)-yaw)*sign-PI)));
    if(options.length){this.lock=options[0].id;this.observe(options[0]);this.sound('target',options[0]);}
  }
  press(key,yaw=this.p.dir){
    if(this.screen!=='play'||this.p.dead||this.duel?.ending)return;
    this.started=true;
    if(key==='ride'){callFox(this);return;}
    if(key==='lock'){this.toggleLock(yaw);return;}
    if(key==='use'&&this.use())return;
    if(key==='use')return;
    if(key==='incantation'){
      if(this.availableSpells.length>1&&!this.p.action){
        const list=this.availableSpells;
        this.equip(list[(list.indexOf(this.save.spell)+1)%list.length]);this.msg(SPELLS[this.save.spell].name);
      }else if(this.availableSpells.length===1)this.msg('Spirit bolt','A second flame sleeps in the Drowned Archive.');
      return;
    }
    if(key==='swap'){
      const list=this.availableWeapons;
      if(list.length>1&&!this.p.action){this.equip(list[(list.indexOf(this.p.weapon)+1)%list.length]);this.msg(WEAPONS[this.p.weapon].name);}
      else if(list.length===1)this.msg('Vowblade','Seek the lost weapons off the main path.');
      return;
    }
    this.buffer={key,left:.24,yaw};
  }
  updatePrompt(){
    if(this.duel){this.prompt=null;return;}
    const p=this.p,s=this.save;
    let choices=[];
    const offer=(o,range,kind,label,detail='')=>{
      if(interactDist(p,o,range))choices.push({obj:o,kind,label,detail,ds:dist(p,o)});
    };
    if(this.mere){
      offer(ford,3.8,'passage','Return to Pilgrim’s Rest');
      offer(dispatch,3.48,'post','Speak to Postmaster Siv',!s.loot.includes('delivered')&&letterCount(s)===3?'Deliver the three letters':'The last post');
      for(const station of stations)if(!s.loot.includes(station.id)){
        const locked=!s.slain.includes(station.warden);
        offer(station,3.23,locked?'warded':'letter',locked?'Dispatch guarded':'Take the dispatch',
          locked?'Defeat '+enemies.find(a=>a.id===station.warden).name:station.letter);
      }
    }else if(this.kiln){
      offer(cage,3.2,'passage','Return to Cinderwood');
      if(!s.sluice){
        offer(sluice,3.19,'wheel','Turn the sluice wheel','Raise the northern bridge');
        offer({x:FX,z:-27.47},4.75,'bridge','Look across the gap','The sluice wheel lies east of the hall.');
      }
    }else if(this.alpine){
      offer(homeward,3.2,'passage','Return to the Salt Cloister');
    }else if(this.underground){
      offer(ascent,3.35,'passage','Return to the valley');
      for(const o of lanterns)if(!s.lamps.includes(o.id)){
        const locked=!s.slain.includes(o.warden);
        offer(o,3.12,locked?'warded':'lamp',locked?'Lamp guarded':'Light the '+o.name,locked?'Defeat the '+enemies.find(e=>e.id===o.warden).name:'');
      }
      if(!this.deepOpen)offer(portcullis,3.56,'bars','Examine the lattice');
      if(!s.loot.includes('ember')&&s.slain.includes('hart'))offer(emberFont,3.4,'ember','Kindle the Cinder star');
    }else{
      if(s.loot.includes('reins'))offer(waystone,3.62,'passage','Ride to Windmere','Beyond the valley');
      else offer(waystone,3.24,'saddle','Examine the courier gate','A fox waits beside Laine.');
      if(!s.loot.includes('reins'))offer(hitch,2.88,'fox','Befriend Bracken','A courier’s saddle fox');
      for(const post of vanes)if(!s.loot.includes(post.id)){
        offer(post,2.89,'vane','Unfasten the '+post.name,'The brass courier');
      }
      offer(descent,3.42,'passage','Descend into the Archive','Optional passage');
      const up=s.bells.includes('west');
      offer(lift,2.61,up?'passage':'cold',up?'Ride the ore lift':'Examine the ore lift',up?'The Sunless Kiln':'Sound the Bell of Ash');
      const open=s.bells.includes('east');
      offer(starwell,2.52,open?'passage':'dormant',open?'Ascend to Rimewatch':'Examine the astrolabe',open?'Optional mountain pass':'Sound the Bell of Salt');
    }
    if(s.drop)offer(s.drop,2.4,'recover','Reclaim '+s.drop.amount+' amber');
    for(let o of drops)if(!s.loot.includes(o.id)){
      if(o.kind==='temper'&&!s.slain.includes('olm'))offer(o,2.82,'warded','Vial guarded','Defeat Olm, the Crucible Smith');
      else offer(o,2.23,'loot','Take '+o.name);
    }
    for(let o of bells)if(!s.bells.includes(o.id)){
      const closed=!s.slain.includes(o.warden);
      offer(o,3.54,closed?'warded':'bell',closed?'Bell guarded':'Sound '+o.name.replace('The ','the '),closed?'Defeat '+enemies.find(e=>e.id===o.warden).name:'');
    }
    for(let o of shrines)offer(o,2.94,'rest','Rest at brazier',o.name);
    offer(hermit,2.76,'talk','Speak to Laine',this.repairReady?'Repair the kestrel':this.hasReward?'A gift awaits':'');
    if(!this.open)offer(gate,4.55,'gate','Examine the seal');
    if(!s.won&&s.slain.includes('keeper'))offer(altar,4.2,'finish',starTideReady(s)?'Choose the final toll':'Sound the final bell',starTideReady(s)?'Two voices answer':'Daybreak');
    choices.sort((a,b)=>a.ds-b.ds);
    this.prompt=choices[0]||null;
    if(p.dead||this.battle)this.prompt=null;
  }
  use(){
    this.updatePrompt();
    const p=this.p,s=this.save,f=this.prompt;
    if(!f||p.action)return false;
    const {obj:o,kind}=f;
    if(kind==='recover'){
      s.amber+=o.amount;s.drop=null;
      this.fx('collect',p,GOLD,48);this.msg('Amber reclaimed','+'+o.amount);this.sound('upgrade');this.persist();return true;
    }
    if(kind==='loot'){
      s.loot.push(o.id);
      if(o.kind==='shards')s.amber+=o.amount;
      if(o.kind==='flask'){this.applyStats(false);p.flasks++;}
      if(o.kind==='charm'&&!s.charm)this.equip(o.id);
      this.msg(o.name,o.kind==='temper'?'Ruby draughts now restore 63% health.':o.kind==='weapon'?'Weapon found  ·  Equip in the satchel':o.kind==='charm'?(s.charm===o.id?'Charm equipped':'New charm in the satchel'):o.kind==='flask'?'One more draught at every rest':'+'+o.amount+' amber');
      this.fx('collect',p,GOLD,37);this.sound('collect');this.persist();return true;
    }
    if(kind==='vane'){
      s.loot.push(o.id);
      if(s.pin&&dist(s.pin,o)<.05)s.pin=null;
      this.persist();
      this.fx('collect',p,BLUE,37);this.sound('collect');
      this.msg(o.name,this.repairReady?'Return both vanes to Laine at Pilgrim’s Rest.':s.courier?'One vane remains. Check the journal for directions.':'One vane remains. Ask Laine about the brass kestrel.',3.99);
      return true;
    }
    if(kind==='saddle'){
      this.msg('The courier road','Befriend Bracken, the saddle fox, just west of this gate.');return true;
    }
    if(kind==='cold'||kind==='bridge'){
      if(kind==='cold')this.msg('A silent winch','Sound the Bell of Ash to wake the ore lift.');
      else this.msg('The bridge lies in the fire','Turn the wheel on the east platform of Bellows Hall.');
      this.sound('denied');return true;
    }
    if(kind==='dormant'){
      this.msg('A sleeping star','Sound the Bell of Salt to wake the astrolabe.');
      this.sound('denied');return true;
    }
    if(kind==='bars'){
      this.msg('Light the two lamps','Defeat the wardens in the side aisles.');this.sound('denied');return true;
    }
    if(kind==='gate'||kind==='warded'){
      this.msg(kind==='gate'?'The bridge is bound':this.mere?'The dispatch is sealed':this.kiln?'The vial is guarded':this.underground?'The lamp is bound':'A vow binds the bell',kind==='gate'?'Sound the bells of Ash and Salt to break the seal.':f.detail);
      this.sound('denied');return true;
    }
    if(this.combat&&kind!=='bell'&&kind!=='passage'){this.msg('Enemies are near','Defeat them or slip away first.');return true;}
    if(kind==='post'){
      if(!s.loot.includes('post'))s.loot.push('post');
      let reward=false;
      if(letterCount(s)===3&&!s.loot.includes('delivered')){
        s.loot.push('delivered');
        if(!s.loot.includes('sash'))s.loot.push('sash');
        if(!s.charm)this.equip('sash');
        reward=true;s.amber+=390;this.emit('earn',{amount:390});
        this.fx('collect',p,GOLD,54);this.sound('upgrade');
      }
      if(s.pin&&dist(s.pin,o)<.05)s.pin=null;
      this.setScreen('postmaster',reward?'reward':null);this.persist();return true;
    }
    if(kind==='letter'){
      s.loot.push(o.id);
      if(s.pin&&dist(s.pin,o)<.05)s.pin=null;
      this.fx('collect',p,BLUE,41);this.sound('collect');
      this.setScreen('dispatch',o.id);this.persist();return true;
    }
    if(kind==='fox'){
      s.loot.push('reins');this.persist();
      this.banner('Bracken','A courier’s reins  ·  Ride the valley roads',2.92);
      callFox(this,true);return true;
    }
    leaveSaddle(this,false,true);
    if(kind==='wheel'){
      s.sluice=true;this.raiseTime=this.time;
      this.sound('slam',p,.68);this.sound('bell',p,.58,.67);
      this.emit('shake',{intensity:.147});
      this.banner('The bridge rises','Cross the fire grates north of Bellows Hall.');
      this.persist();return true;
    }
    if(kind==='passage'){
      const down=o===descent,climb=o===starwell,leavePeak=o===homeward,forge=o===lift,out=o===cage;
      const ride=o===waystone,ret=o===ford;
      const to=ride?vec(WX,0):ret?vec(waystone.x-2.37,waystone.z-.24):forge?vec(FX,0):out?vec(lift.x,lift.z+2.768):down?vec(AX,0):climb?vec(PX,0):leavePeak?vec(starwell.x,starwell.z+2.87):vec(descent.x+2.35,descent.z+.87);
      const yaw=ride?0:ret?-PI*.5:leavePeak||out?PI:down||climb||forge?0:PI*.5;
      for(const a of this.foes)if(a.alert&&!a.dead&&!isBoss(a)){
        Object.assign(a,{...a.home,y:height(a.home.x,a.home.z),speed:0,action:null,alert:false,returning:false,hp:a.maxHp,poise:a.maxPoise});
      }
      Object.assign(p,to,{speed:0,dir:yaw,block:false,immune:.96});
      callKestrel(this);this.lock=null;this.buffer=null;this.prompt=null;this.projectiles=[];this.hazards=[];
      this.area=areaAt(p.x,p.z);if(down)s.visited=true;
      this.emit('passage',{down,yaw});this.sound('bell',p,.68,.81);
      if(ride||ret){
        callFox(this);
        this.banner(this.area,ride?'Postmaster Siv waits on the left':'The March',3.24);
      }else this.banner(this.area,forge?s.slain.includes('avara')?'The forge is silent':s.sluice?'The Kiln Drake waits in the north':'Turn the eastern sluice wheel in Bellows Hall':climb?'Both paths lead to the Observatory':down?'Light the two lamps to open the sanctuary':'The upper road',2.62);
      this.persist();return true;
    }
    if(kind==='lamp'){
      s.lamps.push(o.id);this.sound('shrine');this.fx('collect',p,BLUE,54);
      this.banner(o.name,this.deepOpen?'The glass sanctuary opens':'One lamp remains');this.persist();return true;
    }
    if(kind==='ember'){
      s.loot.push('ember');this.equip('ember');this.sound('upgrade');
      this.fx('collect',p,RED,91);this.applyStats(true);
      this.banner('Cinder star','New spell equipped. Hartglass veil unlocked.',3.47);
      return true;
    }
    if(kind==='rest'){
      s.checkpoint=o.id;if(!s.shrines.includes(o.id))s.shrines.push(o.id);
      this.applyStats(true);p.ward=0;callKestrel(this);this.spawnFoes();this.hazards=[];this.projectiles=[];
      this.lock=null;this.sound('shrine');this.setScreen('rest',o);return true;
    }
    if(kind==='talk'){
      if(this.hasReward){s.knot=true;if(!s.charm)this.equip('sun');this.sound('upgrade');this.setScreen('dialogue','reward');}
      else this.setScreen('dialogue',s.met?'again':'meet');
      s.met=true;this.persist();return true;
    }
    if(kind==='bell'||kind==='finish'){
      if(kind==='finish'&&starTideReady(s))this.setScreen('choice');
      else this.beginToll(o);
      return true;
    }
    return false;
  }
  chooseEnding(ending){
    if(this.screen!=='choice'||this.save.won||this.p.dead||this.p.action||this.combat||
      !this.save.slain.includes('keeper')||!starTideReady(this.save)||!interactDist(this.p,altar,4.2)||
      !['dawn','stars'].includes(ending))return false;
    this.setScreen('play');this.beginToll(altar,ending==='stars');return true;
  }
  beginToll(o,stars=false){
    const p=this.p,final=o===altar,duration=final?3.45:1.26;
    p.dir=face(p,final?{x:0,z:-118.5}:o);
    start(p,{kind:'ring',bell:o.id||'last',duration,stars});p.immune=duration+.02;
    this.prompt=null;
  }
  ring(id){
    const stars=id==='last'&&!!this.p.action?.stars;
    this.sound('bell',this.p,id==='last'?.71:id==='east'?1.32:1);
    if(stars)this.sound('bell',this.p,1.065,.44);
    let at=bells.find(o=>o.id===id)||altar;
    this.fx('bell',vec(at.x,at.z),stars?BLUE:GOLD,70);this.emit('ring',{id});
    if(id==='last'){
      this.save.won=true;this.save.stars=stars;
      this.flash(stars?'blue':'gold',.67);this.emit('shake',{intensity:.097});this.persist();return;
    }
    if(!this.save.bells.includes(id))this.save.bells.push(id);
    const unlocked=this.save.cycle===1?'  ·  '+(id==='west'?'Pyre plate':'Saltwind mail')+' unlocked':'';
    this.banner(at.name,(this.open?'The high crossing opens':'One seal remains')+unlocked,4.14);
    if(id==='west')this.msg('A chain starts moving','The ore lift north of the bell leads to the Sunless Kiln.',5.1);
    if(id==='east')this.msg('A star awakens','The astrolabe north of this bell leads to Rimewatch.',5.1);
    if(!this.open&&unlocked)this.emit('hint',{text:'Change armor in the satchel or at a brazier.'});
    if(this.open)this.emit('hint',{text:'The bridge is open. Laine has a gift for you at Pilgrim’s Rest.'});
    this.applyStats(true);this.persist();
  }
  // Resource expenditure happens at commitment. An interrupted drink does not heal.
  heroAction(key,yaw,axis){
    const p=this.p,wp=WEAPONS[p.weapon];
    let ac,cost=0;
    if(key==='roll'){
      cost=ARMOR[p.armor].roll-(hasGift(this,'astral')?8:0);ac={kind:'roll',duration:p.riding?.537:.603,bound:p.riding,direction:axis??(this.target&&!p.riding?wrap(p.dir+PI):p.dir)};
      
    }else if(key==='jump'){
      cost=14;ac={kind:'jump',duration:p.riding?.776:.697,mounted:p.riding,direction:axis??p.dir};
    }else if(key==='heal'){
      if(p.flasks<=0){this.msg('The vial is empty','Rest at a brazier to refill it.',1.66);return false;}
      if(p.hp===p.maxHp){this.msg('Health is full','',1.25);return false;}
      ac={kind:'heal',duration:1.12};
    }else if(key==='technique'){
      const id=p.weapon,w=ARTS[id];
      if(p.fp<w.fp){this.emit('low',{resource:'fp'});this.msg('Focus depleted','Melee hits and parries restore focus.',1.61);return false;}
      const reach=id==='wing'?7.61:w.range;
      cost=w.st;
      ac=attack('technique',w.motion,w.wind,w.active,w.end,0,w.power,0,w.dash,{tech:id});
      ac.goal=this.target||this.targetFor(axis??yaw,reach+.88);
      if(!ac.goal)p.dir=axis??yaw;
    }else if(key==='cast'){
      const spell=SPELLS[this.save.spell];
      if(this.save.spell==='mantle'&&p.ward>0){
        this.msg('Drake ward','The scales are still protecting you.',1.53);return false;
      }
      if(p.fp<spell.cost){this.msg('Focus depleted','Strike or parry to regain focus.',1.6);return false;}
      cost=12;ac={kind:'cast',spell:this.save.spell,duration:this.save.spell==='ember'?1.064:.799,goal:this.save.spell==='mantle'?null:this.target||this.targetFor(yaw,19)};
    }else if(p.riding&&(key==='light'||key==='heavy')&&p.counter<=0){
      const hard=key==='heavy';
      cost=wp.stamina+(hard?14:0);ac=mountedStrike(p,wp,hard);
      if(axis===null)ac.goal=this.target||this.targetFor(yaw,ac.reach+.57);
    }else if(key==='light'||key==='heavy'){
      const jump=p.action?.kind==='jump'?p.action:null;
      const counter=p.counter>0&&!jump;
      const stage=key==='light'&&this.time<(p.chainUntil||0)?((p.combo||0)+1)%3:0;
      const f=wp.time;
      cost=counter?11:key==='light'?wp.stamina:wp.stamina+14;
      if(key==='heavy'){
        ac=attack('heavy','smash',.461*f,.18*f,.394*f,wp.reach+.31,1.96,1.09,1.26,{poise:wp.poise*2.7});
      }else{
        ac=attack('light','swing',(.163+.039*stage)*f,.142*f,(.212+stage*.035)*f,wp.reach,1+stage*.148,1.293,.66+stage*.098,{stage,poise:wp.poise*(1+.262*stage)});
      }
      if(p.weapon==='pike'){
        ac.motion=key==='light'&&stage===2?'sweep':'thrust';
        ac.angle=ac.motion==='sweep'?1.67:.592;
      }
      if(jump){
        // Keep the jump arc continuous. Impact is tied to the landing tick,
        // even if the player committed to the attack early in the ascent.
        const hard=key==='heavy';
        cost+=hard?4:2;
        ac=attack(key,hard?'smash':'sweep',jump.duration-jump.t,.148,(hard?.484:.312)*f,
          wp.reach+(hard?.24:.12),hard?2.16:1.32,hard?1.147:1.72,hard?1.388:.938,
          {poise:wp.poise*(hard?3.22:1.51),jumpT:jump.t,jumpDuration:jump.duration,stage:0});
      }else if(counter){
        ac=attack('counter','thrust',.152,.179,.31,wp.reach+.66,2.37,1.18,1.51,{poise:wp.poise*2});
      }else if(key==='light'&&this.time<(p.rollUntil||0)){
        ac=attack('light','thrust',.139*f,.158*f,.276*f,wp.reach+.34,1.174,.881,1.591,
          {poise:wp.poise*1.12,stage:0,riposte:true});
      }else if(key==='heavy'&&p.speed>5.71){
        cost+=6;
        ac=attack('heavy','sweep',.397*f,.224*f,.517*f,wp.reach+.26,2.045,1.631,2.36,
          {poise:wp.poise*2.35,running:true});
      }
      ac.goal=this.target||this.targetFor(axis??yaw,ac.reach+1.6);
      if(!ac.goal&&axis!=null)p.dir=axis;
    }else return false;
    if(cost>p.st+.01){this.emit('low',{resource:'st'});return false;}
    if(key==='technique'||ac.kind==='counter')leaveSaddle(this);
    p.rollUntil=0;
    if(key==='roll')p.dir=ac.direction;
    if(key==='jump')p.air=true;
    if(ac.kind==='counter')p.counter=0;
    if(ac.kind==='light'){p.combo=ac.stage;p.chainUntil=this.time+ac.duration+.486;}
    else p.chainUntil=-1;
    if(ac.goal)p.dir=face(p,ac.goal);
    p.st-=cost;p.regen=cost?.59:.2;p.block=false;
    start(p,ac);
    if(key==='roll'){this.sound('roll');this.fx('dust',p,0xc8ad7b,9);}
    if(key==='jump')this.sound('foot',p,.84);
    if(key==='heal')this.sound('vial');
    if(key==='technique'){
      p.fp-=ARTS[p.weapon].fp;this.sound('charge',p,p.weapon==='axe'?.617:1.291,.86);
    }
    if(key==='cast'){p.fp-=SPELLS[ac.spell].cost;this.sound('charge');this.fx('cast',p,ac.spell==='ember'?RED:ac.spell==='mantle'?GOLD:BLUE,15);}
    return true;
  }
  stepHero(dt,input){
    const p=this.p;
    tickClock(p,dt);
    p.saddle=move(p.saddle||0,p.riding?1:0,dt*(p.riding?2.96:4.71));
    if(p.dead){
      if(p.deathT>=3.28)this.spawn();
      return;
    }
    const target=this.target;
    if(!target||dist(p,target)>25)this.lock=null;
    const x=input.x||0,z=input.z||0,len=clamp(hypot(x,z));
    const yaw=input.yaw??p.dir,axis=len>.1?wrap(yaw+Math.atan2(x,-z)):null;
    const buf=this.buffer;
    if(buf){
      const ac=p.action;
      const canCancel=ac&&melee.includes(ac.kind)&&ac.t>ac.wind+ac.active+(buf.key==='roll'?.015:.075);
      const airborne=!p.riding&&ac?.kind==='jump'&&ac.t>.041&&ac.t<ac.duration-.149&&['light','heavy'].includes(buf.key);
      if(!ac||canCancel||airborne){
        this.heroAction(buf.key,buf.yaw,axis);this.buffer=null;
      }
      if((buf.left-=dt)<=0)this.buffer=null;
    }
    const ac=p.action,k=ac?.kind;
    const wasBlock=p.block;
    p.block=!!(input.guard&&p.guardCd<=0&&!ac&&p.st>1);
    if(p.block&&!wasBlock){
      p.guardTime=0;
      if((this.time-(p.prevBlock||-3))>.35)p.parryEnd=this.time+.236;
      p.prevBlock=this.time;this.sound('shield',p,1,.62);
    }
    if(p.block)p.guardTime+=dt;
    p.guardPose=mix(p.guardPose,p.block?1:0,decay(19,dt));
    const running=input.run&&len>.15&&!p.block&&(!ac||p.riding&&(ac.mounted||ac.bound))&&p.st>1&&!p.exhausted;
    if(running){
      if(this.combat){p.st=max(0,p.st-15*dt);p.regen=.367;}
      if(p.st<=1.1)p.exhausted=true;
    }
    if(p.st>20)p.exhausted=false;
    if(p.regen<=0&&!running&&!ac)p.st=min(p.maxSt,p.st+(p.block?13:ARMOR[p.armor].regen)*dt);
    if(p.riding)rideStep(this,dt,axis,len,running,ac);
    else{
      if(!ac){
        if(this.target||p.block)p.dir=turn(p.dir,this.target?face(p,this.target):yaw,decay(19,dt));
        else if(axis!==null)p.dir=turn(p.dir,axis,decay(17,dt));
      }
      const allowed=!ac?1:ac.jumpDuration&&p.air?.376:k==='heal'?.26:k==='cast'?.11:k==='light'&&(!ac.goal||dist(p,ac.goal)>1.86)?.18:k==='jump'?.65:0;
      const speed=len*(running?7.46:p.block?2.28:4.21)*allowed;
      this.walk(p,axis,speed,dt,27);
    }
    if(ac)this.actionStep(p,dt,input.heavy);
    this.updatePrompt();
    if(this.prompt&&p.action?.kind==='ring')this.prompt=null;
    const area=areaAt(p.x,p.z);
    if(area!==this.area){
      this.area=area;
      if(!this.battle&&area!=='Choir of Silence'&&area!=='The Glass Sanctuary'&&area!=='The Observatory'&&area!=='Cradle of Brass')this.emit('area',{area});
    }
    if(!this.mere&&!this.battle&&p.z<(this.kiln?-64.33:this.alpine?-57.94:this.underground?-44.03:-88.82)&&!this.boss?.dead&&this.boss)this.startBoss();
    if(this.started&&!this.duel){
      this.save.counters.time+=dt;
      if(this.time>(this.nextSave||10)){this.nextSave=this.time+12;this.persist();}
    }
  }
  walk(a,ang,speed,dt,accel=14){
    a.speed=move(a.speed,speed,dt*accel);
    if(ang!==null)a.moveDir=ang;
    if(a.speed<=.038)return;
    const d=a.speed*dt,dir=a.moveDir??a.dir;
    a.moveAngle=wrap(dir-a.dir);
    const old=a.stride;
    a.stride+=d*(a.type==='drake'?1.684:a.type==='boss'?1.32:a.type==='hero'?2.63:2.73);
    this.translate(a,dir,d);
    if(Math.floor(old/PI)!==Math.floor(a.stride/PI)&&a.stepCd<=0&&(a===this.p||dist(a,this.p)<9)){
      this.sound('foot',a,.89+this.rnd(0,.22),a===this.p?.62:.35);
      if(a.speed>4.5)this.fx('dust',a,0xd3c09d,3);
      a.stepCd=.13;
    }
    if(a===this.p&&d>0)this.hasMoved=true;
  }
  translate(a,dir,d){
    moveActor(a,sin(dir)*d,-cos(dir)*d,this.open,this.battle&&(a===this.p||isBoss(a)),this.deepOpen,this.save.sluice);
  }
  startBoss(){
    const b=this.boss;
    this.battle=true;this.lock=b.id;this.observe(b);
    b.alert=true;b.delay=.92;this.sound('bell',b,.597,.72);
    if(b.type==='drake')this.sound('roar',b,1,1.66);
    start(b,{kind:'awaken',duration:b.type==='drake'?2.23:1.52});this.emit('boss',{stage:1});
  }


  actionStep(a,dt,heavy=false){
    const ac=a.action;
    if(!ac)return;
    const player=a===this.p,p=this.p;
    const old=ac.t;
    if(player&&ac.kind==='heavy'&&!ac.committed){
      const drawn=ac.draw||0;
      ac.t+=windHeavy(ac,dt,heavy);
      if(!drawn&&ac.draw>0)this.sound('charge',p,.89,.53);
      if(ac.draw===1&&drawn<1)this.sound('temper',p,1.05,.87);
    }else ac.t+=dt;
    const t=ac.t,v=clamp(t/ac.duration);
    const kind=ac.kind;
    if(kind==='roll'){
      const d=(ac.bound?4.897:3.651)*(smooth(0,.91,v)-smooth(0,.91,old/ac.duration));
      this.translate(p,ac.direction,d);
    }else if(kind==='jump'){
      p.y=height(p.x,p.z)+(ac.mounted?1.52:1.08)*sin(v*PI);
      if(v>=1){p.air=false;p.y=height(p.x,p.z);this.sound('foot',p,.78,1.21);this.fx('dust',p,0xcbb68c,6);}
    }else if(kind==='heal'&&v>=.641&&!ac.triggered){
      ac.triggered=true;p.flasks--;
      p.hp=min(p.maxHp,p.hp+this.healAmount);
      this.sound('heal');this.fx('collect',p,RED,32);this.persist();
    }else if(kind==='ring'&&t>.655&&!ac.triggered){
      ac.triggered=true;this.ring(ac.bell);
    }else if(kind==='cast'){
      if(alive(ac.goal)&&!ac.triggered)p.dir=turn(p.dir,face(p,ac.goal),decay(16,dt));
      if(v>.519&&!ac.triggered){
        ac.triggered=true;this.sound('magic');
        const ember=ac.spell==='ember';
        const scale=(this.save.charm==='spirit'?1.2:1)*ARMOR[p.armor].spells;
        if(ac.spell==='mantle'){
          p.ward=15;p.wardPower=Math.round((46+this.save.stats.power*4)*scale);
          this.sound('bell',p,1.84,.56);this.fx('collect',p,GOLD,38);
        }else this.fire(p,p.dir,ac.goal,Math.round(((ember?74:38)+this.save.stats.power*(ember?6:3))*scale),ember?RED:BLUE,ember);
      }
    }else if(kind==='awaken'&&v>.5&&!ac.triggered){
      ac.triggered=true;this.fx('bell',a,RED,48);this.emit('shake',{intensity:.142});
      if(a.phase===2)this.wave(a,1);
    }
    if(ac.attack){
      const start=ac.wind,duration=ac.active;
      if(t<start*(player?.99:.716)){
        const goal=player?ac.goal:p;
        if(alive(goal)&&(!ac.mounted||a.speed<1.6))a.dir=turn(a.dir,face(a,goal),decay(player?21:8,dt));
      }
      if(ac.dash>0){
        const from=ac.tech==='wing'?.041:.68*start,until=ac.tech==='wing'?start+.036:start+duration*.674;
        const delta=smooth(from,until,t)-smooth(from,until,old);
        if(delta>0){
          const goal=player?ac.goal:p;
          const limit=alive(goal)&&abs(wrap(face(a,goal)-a.dir))<.8?
            max(0,dist(a,goal)-goal.radius-a.radius-.638):Infinity;
          this.translate(a,a.dir,min(ac.dash*delta,limit));
        }
      }
      if(ac.jumpDuration&&p.air){
        const air=clamp((ac.jumpT+t)/ac.jumpDuration);
        p.y=height(p.x,p.z)+1.08*sin(air*PI);
        if(t>=start){
          p.air=false;p.y=height(p.x,p.z);
          this.sound('foot',p,.67,1.47);this.fx('dust',p,0xcbb68c,19);
          if(kind==='heavy'){
            this.emit('shake',{intensity:.109});
            this.fx('blast',vec(p.x+sin(p.dir)*1.32,p.z-cos(p.dir)*1.32),GOLD,21);
          }
        }
      }
      if(!ac.swung&&t>=start-.075){
        ac.swung=true;
        this.sound(ac.ranged?'magic':'swing',a,player?(kind==='heavy'?.74:1.088):a.type==='boss'?.528:.784,player?1:1.23);
      }
      if(!ac.triggered&&t>=start){
        ac.triggered=true;
        if(ac.tech)releaseTechnique(this,ac);
        if(ac.draw===1){
          const impact=project(a.x,a.z,a.dir,min(ac.reach*.71,2.38));
          this.fx('blast',vec(impact.x,impact.z),GOLD,21);
          this.sound('slam',p,1.19,.47);
          this.emit('shake',{intensity:.093});
        }
        if(ac.breath)this.sound('vent',a,.534,1.79);
        if(ac.ranged){
          const n=ac.ranged;
          for(let j=0;j<n;j++){
            const main=j===(n-1)*.5;
            this.fire(a,a.dir+(j-(n-1)*.5)*(ac.fan||.251),main?p:null,a.damage*ac.power,cold(a)?BLUE:RED);
          }
        }
        if(ac.rain){
          for(let i=0;i<ac.rain;i++){
            const ang=TAU*i/(ac.rain-1),d=i===ac.rain-1?0:3.74;
            const o=project(p.x,p.z,ang,d);
            if(edge(o.x,o.z)>.1)this.hazards.push({...vec(o.x,o.z),kind:'pool',owner:a,radius:1.85,t:0,delay:.891+i*.046,power:.83});
          }
        }
        if(ac.wave)this.wave(a,ac.wave);
        if(ac.garland||ac.wall||ac.undertow||ac.fault)castPattern(this,a,ac);
      }
      if(ac.breath)flameStep(this,a,ac);
      if(ac.tech==='wing'&&ac.triggered)sweepStep(this,ac);
      if(t>=start&&t<start+duration&&ac.reach>0){
        const victims=player?this.foes:[p];
        for(let victim of victims){
          if(!alive(victim)||ac.hit.has(victim)||isBoss(victim)&&!this.battle)continue;
          if(dist(a,victim)>ac.reach+victim.radius*.43||abs(victim.y-a.y)>2.34)continue;
          if(abs(wrap(face(a,victim)-a.dir))>ac.angle||blocked(a,victim,.005,true))continue;
          if(ac.kind==='coil'&&!tailContact(a,victim,ac))continue;
          ac.hit.add(victim);
          if(ac.low&&victim.air&&victim.y-height(victim.x,victim.z)>.415)continue;
          if(player)this.hitFoe(victim,Math.round(WEAPONS[p.weapon].power*p.damage*ac.power),ac.poise,false,kind);
          else this.hitHero(a,a.damage*ac.power,'melee',ac);
        }
      }
    }
    if(t>=ac.duration&&a.action===ac){
      a.action=null;
      if(kind==='roll')p.rollUntil=this.time+.332;
      if(kind==='ring'&&ac.bell==='last')this.setScreen('victory');
      if(kind==='broken')a.poise=a.maxPoise;
      if(!player)a.delay=ac.combo?.065:kind==='broken'?.34:kind==='stagger'?.093:this.rnd(.235,.541);
    }
  }
  fire(owner,angle,target,power,color,ember=false){
    const hero=owner===this.p,speed=hero?(ember?15.7:23.6):owner.type==='boss'?12.61:9.78;
    const p=project(owner.x,owner.z,angle,.64),y=owner.y+(tall(owner)?2.41:1.29);
    const t=target||project(owner.x,owner.z,angle,9);
    const d=max(1,dist(p,t));
    const dy=(t.y??height(t.x,t.z))+(tall(t)?1.79:.998)-y;
    this.projectiles.push({...p,y,vx:sin(angle)*speed,vz:-cos(angle)*speed,vy:dy/d*speed,
      speed,owner,hero,angle,target,power,color,ember,life:hero?(ember?1.52:1.005):1.95,t:0});
  }
  explode(o){
    for(const a of this.foes){
      if(a.dead||isBoss(a)&&!this.battle||dist(a,o)>3.8||abs(a.y+1-o.y)>3.26||blocked(o,a,-.084,true))continue;
      this.hitFoe(a,o.power,59,true,'ember');
    }
    this.emit('shake',{intensity:.142});this.fx('blast',o,RED,91,1.3);
    this.fx('hit',o,GOLD,53,1.34);this.sound('slam',o,1.3);
    this.emit('nova',{at:pos(o)});
  }
  wave(owner,power){
    this.hazards.push({x:owner.x,y:owner.y,z:owner.z,owner,t:0,radius:.4,kind:'wave',power});
    this.emit('shake',{intensity:.198});this.fx('blast',owner,cold(owner)?BLUE:RED,46);this.sound('slam',owner,.76,1.25);
  }
  updateHazards(dt){
    const p=this.p;
    const projectiles=this.projectiles;
    const flying=projectiles.filter(o=>{
      // A boss's death dismisses all of its remaining attacks mid-tick.
      if(projectiles!==this.projectiles)return false;
      o.t+=dt;o.life-=dt;
      if(o.life<=0){if(o.ember)this.explode(o);return false;}
      if(alive(o.target)&&o.hero){
        const a=face(o,o.target),d=max(1,dist(o,o.target));
        o.angle=turn(o.angle,a,decay(6,dt));o.vx=sin(o.angle)*o.speed;o.vz=-cos(o.angle)*o.speed;
        o.vy=mix(o.vy,(o.target.y+(tall(o.target)?1.86:1.04)-o.y)*o.speed/d,decay(9,dt));
      }
      o.x+=o.vx*dt;o.z+=o.vz*dt;o.y+=o.vy*dt;
      let hit=false;
      if(o.y<height(o.x,o.z)+.094||edge(o.x,o.z)<0||
          nearby(o.x,o.z).some(b=>abs(b.x-o.x)<b.r&&abs(b.z-o.z)<b.r&&o.y<b.y+b.h&&dist(o,b)<b.r))hit=true;
      for(let who of o.hero?this.foes:[p]){
        if(!alive(who)||o.hero&&isBoss(who)&&!this.battle||hit)continue;
        if(dist(o,who)<who.radius+.338&&abs(who.y+(tall(who)?1.79:.96)-o.y)<(tall(who)?1.78:1.112)){
          if(o.ember){hit=true;break;}
          if(o.hero)this.hitFoe(who,o.power,24,true,'spell');
          else this.hitHero(o.owner,o.power,'spell');
          hit=true;
        }
      }
      if(hit&&o.ember)this.explode(o);
      else if(hit){this.fx('blast',o,o.color,16);this.sound('magicHit',o,1,.6);}
      return !hit;
    });
    if(projectiles===this.projectiles)this.projectiles=flying;
    const hazards=this.hazards;
    const ongoing=hazards.filter(h=>{
      if(hazards!==this.hazards)return false;
      h.t+=dt;
      if(h.kind==='technique')return stepTechnique(this,h);
      if(h.kind==='ray'){
        const a=h.owner;
        if(a.dead||a.action!==h.source)return false;
        h.x=a.x;h.z=a.z;
        if(h.t<h.delay)return true;
        if(h.t-dt<h.delay)this.sound('bell',a,1.93,.62);
        h.angle=h.start+h.turn*clamp((h.t-h.delay)/h.duration)*PI*(a.phase===2?1.225:.964);
        const radial=dist(a,p);
        const cross=abs(sin(face(a,p)-h.angle))*radial;
        // A roll can clear the entire beam. Do not retry every tick as
        // invulnerability ends while the trailing edge is still overhead.
        if(radial<h.radius&&cross<.534){
          if(!h.hit&&(!p.air||p.y-height(p.x,p.z)<.47))this.hitHero(a,a.damage*h.power,'wave');
          h.hit=1;
        }else if(cross>.749)h.hit=0;
        return h.t<h.delay+h.duration;
      }
      if(h.kind==='wave'){
        if(h.t<0)return !h.owner.dead;
        if(h.t<dt&&h.owner.id==='tutor'){
          this.fx('blast',h,BLUE,29);this.sound('magic',h,.77,.71);
        }
        const d=dist(h,p);
        h.radius=.4+h.t*9.39;
        if(abs(d-h.radius)<.58&&!h.hit){
          h.hit=true;
          if(!p.air||p.y-height(p.x,p.z)<.4)this.hitHero(h.owner,h.owner.damage*.86*h.power,'wave');
        }
        return h.radius<20.1;
      }
      if(h.kind==='pool'){
        if(h.t>=h.delay&&!h.hit){
          h.hit=true;this.fx('blast',h,cold(h.owner)?BLUE:RED,29,1.65);this.sound('slam',h,1.28,.45);
          if(dist(h,p)<h.radius+.13)this.hitHero(h.owner,h.owner.damage*h.power,'wave');
        }
        return h.t<h.delay+.36;
      }
      return false;
    });
    if(this.hazards===hazards)this.hazards=ongoing;
  }
  hitFoe(a,power,poise,spell,kind){
    if(a.dead||a.immune>0)return;
    const p=this.p;
    this.observe(a);
    const poiseBroken=a.action?.kind==='broken';
    const rear=!spell&&abs(wrap(face(a,p)-a.dir))>2.42;
    if(kind==='counter'&&p.armor==='vigil')power*=1.25;
    if(hasGift(this,'hart')&&(kind==='technique'||spell&&kind!=='kestrel'))power*=1.25;
    if(hasGift(this,'avara')&&melee.includes(kind)){power*=1.35;poise*=1.35;}
    const damage=Math.round(power*(poiseBroken?1.43:rear?1.29:1)*(this.guided?1.31:1));
    a.hp=max(0,a.hp-damage);
    a.hurt=.174;a.highlight=4;a.hitClock=0;a.alert=true;a.returning=false;
    a.poise-=poise;
    if(this.save.charm==='sash'&&melee.includes(kind)&&!spell&&(p.action?.running||p.action?.mounted)&&!p.action.sash){
      p.action.sash=true;
      p.hp=min(p.maxHp,p.hp+8);p.fp=min(p.maxFp,p.fp+10);
      this.fx('collect',p,0x83ffcc,19);
    }
    if(!spell&&kind!=='technique')p.fp=min(p.maxFp,p.fp+(p.weapon==='wing'?7:5));
    const point={...pos(a),y:a.y+(a.type==='boss'?1.76:1.14),x:a.x+(p.x-a.x)*.13,z:a.z+(p.z-a.z)*.13};
    this.fx('hit',point,spell?BLUE:GOLD,spell?21:32);
    this.emit('damage',{a,kind,damage,critical:poiseBroken||rear||kind==='counter'});
    this.emit('shake',{intensity:spell?.041:kind==='light'?.057:.116});
    this.sound(spell?'magicHit':'impact',a,this.rnd(.86,1.08));
    this.pauseHit=max(this.pauseHit,spell?.012:kind==='light'?.042:.069);
    if(this.bird&&melee.includes(kind))chargeKestrel(this,a);
    if(a.hp<=0){this.kill(a);return;}
    if(poiseBroken)return;
    let armored=noble(a)||a.type==='lancer';
    if(a.poise<=0){
      start(a,{kind:'broken',duration:a.type==='boss'?1.78:1.38});
      this.fx('blast',point,WHITE,24);this.sound('break',a);this.tips('poise','Poise broken  ·  Strike while the enemy kneels.');
    }else if((!armored&&!a.resist&&a.action?.t<a.action?.wind*.8&&!spell)||(a.type==='mage'&&spell)){
      start(a,{kind:'stagger',duration:.376});a.resist=.91;
    }else if(!armored&&!a.action&&!a.resist){
      start(a,{kind:'stagger',duration:.325});a.resist=.72;
    }
    this.translate(a,face(p,a),spell?.066:armored?.085:kind==='heavy'?.558:.223);
  }
  hitHero(a,raw,mode,ac=null){
    const p=this.p;
    if(p.dead||p.immune>0)return;
    const rolling=p.action?.kind==='roll',t=p.action?.t||0;
    if(artDodging(p.action)||rolling&&t>.04&&t<(this.guided?.473:.387)){
      if(!p.evade){
        this.sound('evade',p,.967,.72);p.evade=.51;
        if(rolling&&hasGift(this,'astral')){
          p.hp=min(p.maxHp,p.hp+12);this.fx('collect',p,RED,12);
        }
        if(rolling&&p.armor==='astral'){
          p.fp=min(p.maxFp,p.fp+8);this.fx('collect',p,BLUE,10);
        }
        if(rolling&&this.save.charm==='moon'){
          p.st=min(p.maxSt,p.st+14);this.fx('collect',p,BLUE,14);
        }
      }
      return;
    }
    let dmg=raw*ARMOR[p.armor].damage*(this.guided?.526:1)*(this.save.charm==='sun'?.85:1);
    const facing=abs(wrap(face(p,a)-p.dir))<1.53;
    if(p.block&&facing&&mode!=='wave'){
      if(mode==='melee'&&p.parryEnd>=this.time&&!a.dead&&!ac?.unparryable){
        start(a,{kind:'broken',duration:1.42});
        p.fp=min(p.maxFp,p.fp+24);p.counter=1.285;p.immune=.463;
        if(p.armor==='vigil'){
          p.hp=min(p.maxHp,p.hp+Math.round(.12*p.maxHp));this.fx('collect',p,RED,24);
        }
        if(this.duel)this.duel.parries++;else this.save.counters.parries++;
        if(this.bird)chargeKestrel(this,a,true);
        this.sound('parry',p);this.flash('gold',.31);this.pauseHit=.112;
        this.fx('blast',{...pos(p),y:p.y+1.23},GOLD,56);
        this.emit('shake',{intensity:.148});this.emit('parry');return;
      }
      p.st-=max(16,raw*.99)*ARMOR[p.armor].guard;p.regen=.647;
      this.sound('guard',p,.8);this.emit('shake',{intensity:.062});
      this.fx('hit',{...pos(p),y:p.y+1.12},WHITE,24);
      if(p.st>0){
        dmg*=mode==='spell'?.28:.06;
        p.immune=.197;
        this.translate(p,face(a,p),.149);
      }else{
        p.st=0;p.guardCd=1.04;dmg*=.71;this.sound('break',p);
        start(p,{kind:'broken',duration:.857});
      }
    }
    if(p.ward>0){breakWard(this);return;}
    const amount=max(1,Math.round(dmg));
    if(this.duel)this.duel.damage+=min(amount,p.hp);
    p.hp=max(0,p.hp-amount);p.hurt=.135;
    if(!p.hp){this.die();return;}
    if(amount>4&&p.immune<=0){
      if(p.riding)leaveSaddle(this,true);
      this.pauseHit=.041;
      if(p.action?.kind!=='broken')start(p,{kind:'stagger',duration:.368});
      p.air=false;p.y=height(p.x,p.z);
      p.immune=this.guided?.91:.532;
      this.flash('red',.5);this.emit('shake',{intensity:.136});this.sound('hurt',p,this.rnd(.86,1.126));
      const d=mode==='wave'?.891:.52;
      this.translate(p,face(a,p),d);
      this.fx('hit',{...pos(p),y:p.y+.92},RED,17);
      if(p.hp<p.maxHp*.49&&p.flasks)this.tips('drink','Use a ruby draught to restore health.');
    }
  }
  kill(a){
    this.observe(a);
    a.dead=true;a.hp=0;a.deathT=0;a.action=null;
    this.fx('death',{...pos(a),y:a.y+1.16},GOLD,51);
    this.sound('vanish',a,a.type==='boss'?.529:.946);
    if(this.duel&&a.id===this.duel.id){this.finishDuel(true);return;}
    const s=this.save;
    if(a.unique&&!s.slain.includes(a.id))s.slain.push(a.id);
    const amount=Math.round(a.worth*(1+(s.cycle-1)*.19));
    s.amber+=amount;
    s.counters.kills++;
    this.p.fp=min(this.p.maxFp,this.p.fp+13);
    if(s.charm==='heart')this.p.hp=min(this.p.maxHp,this.p.hp+16);
    this.emit('earn',{amount});
    if(this.lock===a.id)this.lock=null;
    if(isBoss(a)){
      this.battle=false;this.projectiles=[];this.hazards=[];
      if(a.type==='drake'){
        const granted=!s.loot.includes('mantle');
        if(granted)s.loot.push('mantle');
        this.banner('The forge falls silent',granted?'Drake ward learned. Equip it in the satchel.':'Avara is at rest.',4.39);
        this.fx('collect',this.p,GOLD,81);
      }else if(a.type==='owl'){
        const granted=!s.loot.includes('pike');
        if(granted)s.loot.push('pike');
        this.banner('The stars turn again',granted?'Astral Pike and Starwing harness unlocked.':'Rimewatch is still.',4.39);
        this.fx('collect',this.p,BLUE,58);
      }else if(a.type==='hart'){
        this.banner('The Hart falls',s.loot.includes('ember')?'The Archive is still.':'Take the flame from the northern font.',3.44);
      }else this.banner('The Keeper falls','Sound the great bell at the rear of the choir.',4.31);
      this.emit('boss',{stage:0});this.sound('bell',a,1.14);
    }else if(a.unique){
      let message=this.underground?'Its lamp is yours to light.':'The bell is yours to sound.';
      const station=stations.find(o=>o.warden===a.id);
      if(station)message='Claim the sealed dispatch at '+station.name+'.';
      if(a.id==='olm')message=s.loot.includes('temper')?'The western forge is quiet.':'Take the tempered vial from the western platform.';
      this.banner('Guardian fallen',message);
    }else if(s.counters.kills===1)this.tips('first','Rest at a brazier to turn amber into permanent upgrades.');
    this.persist();
  }
  die(){
    let p=this.p,s=this.save;
    leaveSaddle(this,false,true);
    p.action=null;p.dead=true;p.hp=0;p.deathT=0;p.air=false;p.y=height(p.x,p.z);
    this.lock=null;this.prompt=null;
    if(this.duel){this.finishDuel(false);return;}
    s.counters.deaths++;
    s.drop=s.amber>0?{x:p.x,z:p.z,amount:s.amber}:null;
    if(s.drop&&this.kiln&&p.z<-63.81){s.drop.x=FX;s.drop.z=-60.64;}
    else if(s.drop&&this.alpine&&p.z<-57.4){s.drop.x=PX;s.drop.z=-54.77;}
    else if(s.drop&&this.underground&&p.z<-43){s.drop.x=AX;s.drop.z=-40.45;}
    else if(s.drop&&this.valley&&p.z<-87){s.drop.x=0;s.drop.z=-84.3;}
    s.amber=0;
    this.flash('red',.68);this.sound('fall',p);this.emit('death');this.persist();
  }


  enemyAttack(a,d){
    const ac=planMove(a,d,this.guided);
    start(a,ac);
    if(ac.ray){
      const offset=a.phase===2?-.72:.72;
      this.hazards.push({kind:'ray',owner:a,source:a.action,t:0,delay:ac.wind,duration:ac.active,angle:a.dir+offset,
        start:a.dir+offset,turn:a.phase===2?1:-1,x:a.x,y:a.y,z:a.z,power:ac.power,radius:20,hit:0});
      this.emit('hint',{text:'Jump over the beam or roll through it.'});
    }
    if(ac.breath)this.tips('breath','Dodge across the flames or move beneath the dragon’s jaw.');
    if(ac.low)this.tips('tail','Jump or roll over the sweeping tail.');
    if(ac.ranged||ac.rain||ac.ray||ac.breath||ac.undertow||ac.wall||ac.garland)this.sound('charge',a,.71,.83);
    if(ac.wave)this.emit('windup',{a});
    if(a.type==='boss'&&ac.wave)this.tips('quake','Jump or roll through the expanding shockwave.');
  }
  navigate(a,goal,dt,speed){
    const dir=face(a,goal),d=dist(a,goal);
    a.navTime-=dt;
    if(a.navTime<0){
      const look=min(d,2.25),r=a.radius;
      let best=-99;
      for(let offset of [0,.49,-.49,1,-1,1.49,-1.49,2.1,-2.1,2.7,-2.7]){
        const theta=dir+offset,q=project(a.x,a.z,theta,look*.76);
        if(edge(q.x,q.z)<.62||blocked(a,q,r-.1))continue;
        let score=cos(offset)+.28*cos((a.navDir??dir)-theta);
        if(!blocked(q,goal,.29))score+=.87;
        if(score>best){a.navDir=theta;best=score;}
        if(score>2.065)break;
      }
      if(best===-99)a.navDir=dir;
      a.navTime=.186;
    }
    this.walk(a,a.navDir??dir,speed,dt,13);
  }
  stepFoe(a,dt){
    tickClock(a,dt);
    const p=this.p;
    if(a.dead||p.dead)return;
    const d=dist(p,a),from=dist(a,a.home),type=a.type;
    const boss=isBoss(a),sorcerer=type==='mage'||type==='oracle'||type==='savant'||type==='frost';
    if(realm(p.x)!==realm(a.x))return;
    if(boss&&!this.battle)return;
    if(!boss&&this.battle)return;
    a.hitClock+=dt;a.skillCd=max(0,a.skillCd-dt);
    if(a.hitClock>3.1)a.poise=min(a.maxPoise,a.poise+27*dt);
    if(a.action){this.walk(a,null,0,dt,28);this.actionStep(a,dt);return;}
    if(boss&&a.phase===1&&a.hp<=a.maxHp*.52){
      a.phase=2;a.immune=1.03;a.poise=a.maxPoise;
      if(type==='drake'){a.series=0;this.sound('roar',a,.817);this.banner('Molten wings','The drake draws heat from the forge.',2.37);}
      else if(type==='owl'){a.series=0;this.banner('The turning sky','Jump or roll through the beam.',2.26);}
      else if(type==='hart')this.banner('Glass tempest','The antlers catch the light.',1.61);
      else this.banner('A second voice','The Keeper wakes the buried choir.',1.76);
      this.emit('boss',{stage:2});this.sound('bell',a,.67,.91);
      start(a,{kind:'awaken',duration:1.793});return;
    }
    if(!a.alert&&d<a.aggro&&abs(p.y-a.y)<6&&!blocked(p,a,.01,true)&&(!a.returning||from<4||d<4)){
      a.alert=true;a.returning=false;a.delay=.594;a.highlight=1.47;
      this.observe(a);this.emit('alert',{a});
      if(!boss)this.tips('lock','Lock on to keep your opponent in view.');
    }
    if(!boss&&a.alert&&(d>a.aggro+11.6||from>(a.unique?18.9:16.68)||this.valley&&p.z<-68.5)){
      a.alert=false;a.returning=true;a.navTime=0;
      if(this.lock===a.id)this.lock=null;
    }
    if(!a.alert){
      if(a.returning&&from>.55){
        a.dir=turn(a.dir,face(a,a.home),decay(6,dt));this.navigate(a,a.home,dt,2.534);
        a.hp=min(a.maxHp,a.hp+dt*a.maxHp*.056);
      }else{
        this.walk(a,null,0,dt);
        if(a.returning){a.hp=a.maxHp;a.poise=a.maxPoise;a.returning=false;}
        a.dir=turn(a.dir,a.home.dir,decay(4,dt));
      }
      return;
    }
    const dir=face(a,p);a.dir=turn(a.dir,dir,decay(10,dt));
    const engage=type==='drake'?15:sorcerer?12:boss?11:type==='lancer'?4.36:(type==='warden'||type==='zealot')?5.53:a.reach+.574;
    if(a.delay<=0&&d<=engage&&!blocked(p,a,.024,true)){
      this.enemyAttack(a,d);return;
    }
    const approach=sorcerer?6.48:boss?4.16:a.reach-.26;
    if(d>approach||blocked(p,a,.024,true)){
      this.navigate(a,p,dt,a.speedBase*(a.phase===2?1.24:1));
    }else if(sorcerer&&d<4.2&&from<7)this.walk(a,dir+PI,1.768,dt);
    else if(d>1.3&&a.delay>.12)this.walk(a,dir+PI*.5*(a.series%2===0?1:-1),.746,dt);
    else this.walk(a,null,0,dt);
  }
  separate(){
    const p=this.p;
    for(let i=0;i<this.foes.length;i++){
      const a=this.foes[i];
      if(!alive(a)||dist(a,p)>24||this.battle!==isBoss(a))continue;
      const push=(b,split)=>{
        if(!alive(b))return;
        const d=dist(a,b),gap=a.radius+b.radius+.169-d;
        if(gap<=0||d<.0001)return;
        let yaw=face(a,b);
        this.translate(b,yaw,gap*split);
        this.translate(a,yaw,-gap*(1-split));
      };
      if(p.action?.kind!=='roll')push(p,isBoss(a)?.985:.68);
      for(let j=0;j<i;j++)push(this.foes[j],.5);
    }
  }
  step(dt,input={}){
    if(this.screen!=='play')return;
    if(this.duel?.ending){
      this.time+=dt;
      const done=this.duel;
      if(this.p.dead)this.p.deathT+=dt;
      if(this.boss.dead)this.boss.deathT+=dt;
      if(this.time>=done.ending){
        if(done.more){
          done.interlude=true;done.ending=0;this.setScreen('offering');
        }else{
          this.spawn(false);this.setScreen('result',done);
        }
      }
      return;
    }
    if(this.duel)this.duel.time+=dt;
    if(this.pauseHit>0){this.pauseHit=max(0,this.pauseHit-dt);return;}
    this.time+=dt;
    this.stepHero(dt,input);
    if(this.screen!=='play'||this.duel?.ending)return;
    for(let e of this.foes)this.stepFoe(e,dt);
    if(this.p.dead)return;
    this.updateHazards(dt);this.separate();
    if(this.kiln)stepVents(this,dt);
    if(this.bird)stepKestrel(this,dt);
    if(this.p.hp<=0&&!this.p.dead)this.die();
  }
}

