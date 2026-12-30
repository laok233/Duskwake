import {VIGIL,GIFTS,provisions,vigilReady} from './vigil.js';
import {elapsed} from './rules.js';

const names={hart:'Sere',astral:'Vael',avara:'Avara',keeper:'Orra'};
const symbols={
  hart:'M32 52L24 40 27 31 16 26 12 16M27 31L21 19 24 11M22 22L17 19 17 13M27 31L32 35M27 38L30 40M32 46L30 49',
  astral:'M32 50L24 45 12 27 14 16 23 25 32 21M15 23L24 32 32 30M19 30L23 38 29 38 32 32M32 39L29 41 32 45M32 11L28 18 32 16',
  avara:'M32 48L26 42 21 29 14 13 27 21 32 31M26 44L18 37 15 29 23 33M30 37L24 34 27 39M32 29L29 18 32 10M32 53L28 49',
  keeper:'M32 47L16 43 23 35 25 24 29 21 32 20M32 26L25 28M32 38L21 38M27 46Q27 53 32 52M32 9L29 15 32 20M21 21L17 17M19 27L12 25'
};
function seal(id){
  const path='<path d="'+symbols[id]+'"/>';
  return '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"><circle cx="32" cy="32" r="31" opacity=".45"/><circle cx="32" cy="32" r="28" opacity=".72" stroke-dasharray="1 3"/><g stroke-width="1.7">'+path+'<g transform="translate(64 0) scale(-1 1)">'+path+'</g></g></svg>';
}
export function vigilTrail(run=null){
  return '<ol class="vigil-path">'+VIGIL.map((id,i)=>{
    const part=run?.fights[i];
    const state=part?(part.won?'cleared':'failed'):run?.fights.length===i?'next':'';
    return '<li class="'+state+'">'+seal(id)+'<b>'+names[id]+'</b><small>'+(part?elapsed(part.ms):['I','II','III','IV'][i])+'</small></li>';
  }).join('')+'</ol>';
}
const difficulty=g=>g.guided?'Story':'Standard';
const best=g=>g.save.records['vigil-'+g.options.difficulty];
const record=g=>best(g)?'Best time  '+elapsed(best(g).ms)+(best(g).flawless?'  ·  Flawless victory':''):'Four bosses in one run';
export function vigilButton(g){
  const open=vigilReady(g.save);
  return '<button class="choice line upgrade endurance" data-do="vigil" '+(open?'':'disabled')+'><div><b>The Long Vigil</b><small>'+
    (open?record(g):'Defeat all four bosses in this pilgrimage')+'</small></div><em>'+(open?'Enter':g.challengers.length+' / 4')+'</em></button>';
}
const action=(id,name,css='')=>'<button class="choice '+css+'" data-do="'+id+'">'+name+'</button>';
const heading=(tag,title)=>'<span class="tag">'+tag+'</span><h2>'+title+'</h2>';
export function vigil(g){
  return '<section class="single center vigil">'+heading('Brazier  ·  '+difficulty(g),'The Long Vigil')+vigilTrail()+
    '<p>Face all four guardians in order. Health, focus and draughts carry over. After each victory, take a gift or drink from the spring.</p>'+
    '<p class="note">One life, one sitting. Only combat time counts. Defeat or leaving the Vigil returns you here with your amber intact.</p>'+
    '<p class="value">'+(g.save.loot.includes('vigil')?record(g):'First victory unlocks Vesper mail')+'</p>'+
    action('duel-vigil','Begin the Vigil','primary')+action('duels','Back to rematches','ghost')+'</section>';
}
export function giftNames(run){
  return run.gifts.length?'<p class="vigil-gifts">'+run.gifts.map(id=>GIFTS[id].name).join('  ·  ')+'</p>':'';
}
export function offering(g){
  const d=g.duel,p=g.p,run=d.vigil,next=VIGIL[d.round];
  const gift=GIFTS[d.id],full=provisions(p,true);
  const heals=full.hp-p.hp,focus=Math.round(full.fp-p.fp);
  const benefits=[heals&&heals+' health',focus&&focus+' focus'].filter(Boolean).join(' and ');
  const spring=benefits?'Restore '+benefits+' now. Keep your draughts.':'Health and focus are full. Continue without a gift.';
  const boon=(cmd,title,text)=>action('take-'+cmd,'<span><b>'+title+'</b><small>'+text+'</small></span>','boon');
  return '<section class="single center vigil">'+heading('The Long Vigil  ·  '+elapsed(run.ms),names[d.id]+' has fallen')+
    vigilTrail(run)+'<div class="supplies"><span>Health <b>'+p.hp+' / '+p.maxHp+'</b></span><span>Focus <b>'+Math.floor(p.fp)+' / '+p.maxFp+'</b></span><span>Draughts <b>'+p.flasks+'</b></span></div>'+
    '<p>Choose before facing '+names[next]+'.</p><div class="offerings">'+
    boon('gift',gift.name,gift.text)+
    boon('spring','Drink from the spring',spring)+
    '</div>'+giftNames(run)+action('play','Leave the Vigil','ghost')+'</section>';
}
export function retreat(g){
  return '<section class="single center vigil">'+heading('The Long Vigil','Leave the Vigil?')+
    '<p>You’ll return to '+g.checkpoint.name+'. Your time and progress in this run will be lost.</p>'+
    action('play',g.duel.interlude?'Back to gifts':'Resume the Vigil','primary')+
    action('leave','End the run')+'</section>';
}
export function vigilResult(g){
  const d=g.meta,run=d.vigil;
  const title=d.won?run.damage?'Vigil complete':'Flawless Vigil':'Vigil ended';
  return '<section class="single center vigil">'+heading('The Long Vigil  ·  '+difficulty(g),title)+
    vigilTrail(run)+'<dl class="facts"><dt>Time</dt><dd>'+elapsed(run.ms)+'</dd><dt>Damage taken</dt><dd>'+run.damage+
    '</dd><dt>Parries</dt><dd>'+run.parries+'</dd><dt>Best time</dt><dd>'+(best(g)?elapsed(best(g).ms):'—')+'</dd></dl>'+
    (d.record?'<p class="value">New best time</p>':'')+giftNames(run)+
    (d.unlocked?action('reward','Vesper mail unlocked  ·  View armor','primary'):'')+
    action('duel-vigil','Try the Vigil again',d.unlocked?'':'primary')+action('rest','Back to brazier')+'</section>';
}
