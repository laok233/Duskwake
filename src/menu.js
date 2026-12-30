import {vigilReady} from './vigil.js';
import {vigil,vigilButton,offering,retreat,vigilResult,giftNames} from './vigil-ui.js';
import {Armory} from './armory.js';
import {KeyboardSetup,showKey,movementKeys} from './bindings.js';
import {study,firstPage,pagesFor} from './guide.js';
import {turntable,field,catalog} from './field.js';
import {ARTS} from './techniques.js';
import {level,upgradeCost,objective,starTideReady,vaneCount,elapsed,STATS,ARMOR,equipmentStats,armorAvailable,WEAPONS,SPELLS,CHARMS,LORE} from './rules.js';
import {shrines,bells,hermit,drops,realm,areaAt,vanes} from './land.js';
import {dispatch,stations,letters,letterCount} from './windland.js';
import {Atlas,charts,regions} from './map.js';
import {asset} from './render.js';
import {exportSave,importSave,MAX_BACKUP_SIZE} from './backup.js';
import {MB,$} from './hud.js';
const tabs={pause:'Journey',map:'Map',satchel:'Satchel',help:'Controls',settings:'Settings'};
const btn=(key,label,klass='',disabled=false,title='')=>`<button data-do="${key}" class="choice ${klass}" ${disabled?'disabled':''} ${title?'title="'+title+'"':''}>${label}</button>`;
const iconText=(icon,l)=>'<span class="relic '+icon+'"><i class="artwork"></i></span>'+l;
const opt=(str)=>'<span class="tag">'+str+'</span>';
const clock=t=>{let s=Math.floor(t);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(k=>String(k).padStart(2,'0')).join('∶');};
const list=(rows)=>'<dl class="facts">'+rows.map(([t,d])=>'<dt>'+t+'</dt><dd>'+d+'</dd>').join('')+'</dl>';
const label=(s)=>'<h3>'+s+'</h3>';
const item=(title,desc)=>'<div class="detail"><strong>'+title+'</strong><p>'+desc+'</p></div>';
const rule='<div class="divider"></div>';
const travelName=id=>shrines.find(o=>o.id===id)?.name;
function tally(s){
  const c=s.counters;
  return list([['Level',level(s)],['Amber',s.amber.toLocaleString('en-US')],['Enemies defeated',c.kills],['Parries',c.parries],['Deaths',c.deaths],['Time in the March',clock(c.time)]]);
}
function story(s){
  if(s.stars)return 'The stars turn above the high road. In the hush after the bell, you can hear the sea.';
  if(s.won)return 'The bells are silent. People have begun to walk the high road again.';
  if(s.slain.includes('keeper')&&starTideReady(s))return 'The Cinder star glows at the point of the Astral Pike. Carry both to the great bell at the back of the choir.';
  if(s.slain.includes('keeper'))return 'At the far end of the ruined choir, a bronze bell waits. Stand beneath it and let the valley hear its voice.';
  if(s.bells.length===2)return 'The bridge to the north lies open. Rest at its last brazier before you enter the choir.';
  return 'The bell towers rise to the west and east. Defeat their guardians and sound both bells to unseal the northern bridge.';
}
function archiveTask(g){
  if(g.save.loot.includes('ember'))return 'Cinder star is yours. Return through the southern door or travel to a brazier in the valley.';
  if(g.save.slain.includes('hart'))return 'Claim the Cinder star at the northern end of the sanctuary.';
  if(g.deepOpen)return 'Pass through the open lattice and defeat the Glass Hart in the northern sanctuary.';
  return 'Defeat the wardens in the side aisles and light both lamps to open the sanctuary.';
}
function mereTask(g){
  const s=g.save,n=letterCount(s);
  if(s.loot.includes('delivered'))return 'The last post has arrived. The fox gate in the south leads back to Pilgrim’s Rest.';
  if(n===3)return 'Ride to Windmere Downs and deliver the three letters to Postmaster Siv.';
  if(!s.loot.includes('post'))return g.mere?'Meet Postmaster Siv at Windmere Downs. Look for the cottage just west of the southern fox gate.':'Ride through the fox gate east of Laine. Postmaster Siv waits on the left as you enter Windmere.';
  return 'Defeat each guardian and collect the sealed letter. Return all three to Siv in the south. You have '+n+' of 3.';
}
function dispatchList(g){
  const s=g.save,n=letterCount(s);
  if(s.loot.includes('delivered'))return '';
  const rows=n===3||!s.loot.includes('post')?[dispatch,...(n===3?[]:stations)]:stations;
  return label('The last post  ·  '+n+' / 3')+'<div class="directions">'+rows.map(o=>{
    const taken=s.loot.includes(o.id);
    const message=o===dispatch?'Windmere Downs, beside the fox gate':taken?o.letter:s.slain.includes(o.warden)?'Seal broken. Take the letter.':
      ({abbey:'West, through the broken arches',mill:'East, past Rookstead',keep:'North, inside the castle gates'})[o.id];
    return btn('route-'+o.id,'<span><b>'+o.name+'</b><small>'+message+'</small></span><em>'+(taken?'Found':'Pin on map')+'</em>','line',taken);
  }).join('')+'</div>';
}
function postmaster(g){
  const s=g.save,done=s.loot.includes('delivered');
  const title=done?'The roads reopen':'The last post';
  const story=done?'Siv reads the captain’s order aloud. Three bells answer. She spreads the gardener’s letter on her knee and smooths each crease with her thumb.':
    '“The last three riders never returned. I can still see the gold seals shining on the road. If Bracken brought you here, would you finish the round?”';
  return '<section class="single"><div class="courier-title">'+iconText('sash','')+'<div>'+opt('Postmaster Siv')+'<h2>'+title+'</h2></div></div>'+
    '<p>'+story+'</p>'+(done?
    (g.meta==='reward'?'<p class="note">Received 390 amber and the Windrunner’s sash.</p>':'')+item(CHARMS.sash.name,CHARMS.sash.description)+
    (s.charm==='sash'?'<p class="note">Sash equipped</p>':btn('wear-sash','Equip sash','primary')):
    '<p>Take the letters from their guardians and bring them back to Windmere Downs.</p>'+dispatchList(g))+
    btn('play','Farewell',!done?'primary':'ghost')+'</section>';
}
function dispatchNote(g){
  const s=g.save,o=stations.find(o=>o.id===g.meta);
  const count=letterCount(s);
  return '<section class="single center">'+opt(o.name)+'<h2>'+o.letter+'</h2><p class="missive">“'+letters[o.id]+'”</p>'+
    label('Letters recovered  ·  '+count+' / 3')+'<p class="note">'+(count===3?'Return to Postmaster Siv beside the southern fox gate.':'The remaining dispatches are marked on the Windmere map.')+'</p>'+
    btn('play','Ride on','primary')+(count===3?btn('route-dispatch','Pin Postmaster Siv'):btn('map','View map'))+'</section>';
}
function kilnTask(g){
  const s=g.save;
  if(s.slain.includes('avara'))return 'Avara has fallen. Equip Drake ward in the satchel. The lift in the south leads back to Cinderwood.';
  if(!s.sluice)return 'Turn the eastern sluice wheel in Bellows Hall to raise the bridge. The smith guards a better vial on the west platform.';
  return 'Watch for fire jets on the bridge. Rest at the Last Anvil before you face Avara, the Kiln Drake, in the north.';
}
function peakTask(g){
  if(g.save.slain.includes('astral'))return 'The Astral Pike is in your satchel. Travel to a valley brazier or return through the southern astrolabe.';
  return 'Climb either pass to Starfall Rise and defeat Vael in the Observatory. The western watchtower holds a charm. Amber lies to the east.';
}
function journey(g){
  const s=g.save;
  return `<div class="two home">
    <section>
      <div class="vista"><div>${opt('Pilgrimage '+s.cycle)}<h2>${g.area}</h2></div></div>
      ${label(objective(s))}
      <p>${story(s)}</p>
      ${wards(g)}
      ${!s.won&&s.bells.length===2&&!starTideReady(s)?'<p class="note">Laine’s verse tells of a second toll. Defeat the Hart and the Starwing. Bring the Cinder star and the Astral Pike to the final bell.</p>':''}
      ${g.mere||g.valley&&s.loot.includes('reins')&&!s.loot.includes('delivered')?label('The last post')+'<p>'+mereTask(g)+'</p>':g.kiln?label('Optional quest')+'<p>'+kilnTask(g)+'</p>':g.alpine?label('Optional quest')+'<p>'+peakTask(g)+'</p>':g.underground?label('Optional quest')+'<p>'+archiveTask(g)+'</p>':s.met&&!s.loot.includes('ember')?'<p class="note">A blue doorway west of Laine leads to the Drowned Archive.</p>':''}
      ${g.valley&&s.bells.includes('west')&&!s.slain.includes('avara')?'<p class="note">Ride the ore lift north of the Bell of Ash to the Sunless Kiln.</p>':''}
      ${g.valley&&s.bells.includes('east')&&!s.slain.includes('astral')?'<p class="note">An astrolabe just north of the Bell of Salt leads to Rimewatch.</p>':''}
      ${(s.courier||vaneCount(s))&&!s.loot.includes('kestrel')?'<p class="note">The brass courier  ·  '+(g.repairReady?'Return to Laine at Pilgrim’s Rest.':vaneCount(s)+' of 2 vanes found. Check the journal for locations.')+'</p>':''}
      ${s.drop?'<p class="note">'+s.drop.amount+' amber awaits recovery. Find the orange star on the map before you fall again.</p>':''}
    </section>
    <section>
      ${label('Bellbearer')}${tally(s)}${rule}
      ${g.duel?.vigil?'<p class="value">The Long Vigil  ·  '+g.duel.round+' / 4</p>'+giftNames(g.duel.vigil):''}
      ${btn('play',g.duel?.vigil?'Resume the Vigil':g.duel?'Resume rematch':g.mere?'Return to Windmere':'Return to the March','primary')}
      <div class="bookmarks">${btn('journal','Journal')}${btn('guide','Field guide')}</div>
      ${g.duel?.vigil?btn('abandon','Leave the Vigil'):g.duel?btn('leave','End rematch and return to brazier'):btn('return','Return to brazier','',g.battle,'Lose carried amber and restore enemy positions')}
      ${s.won&&!g.duel?btn('cycle','Begin pilgrimage '+(s.cycle+1)):''}
      <p class="note">${g.noSave?'Local saving is unavailable. Export your save from Settings before closing this tab.':'Progress saves here automatically. Reloading returns you to '+g.checkpoint.name+'.'}</p>
    </section></div>`;
}
function wards(g){
  return '<div class="wards">'+bells.map(b=>{
    const done=g.save.bells.includes(b.id),clear=g.save.slain.includes(b.warden);
    return '<div class="'+(done?'done':'')+'"><i></i><div>'+b.name+'<small>'+(done?'Sounded':clear?'Ready to sound':'Guarded')+'</small></div></div>';
  }).join('')+'</div>';
}
function mapView(g,zone){
  const layers=regions(g),here=realm(g.p.x),drop=g.save.drop;
  const name=charts[zone].name;
  return `<div class="map-grid">
    <div class="chart">
      ${layers.length<2?'':'<div class="pages" aria-label="Regions">'+layers.map(k=>
        '<button data-do="atlas-'+k+'" aria-pressed="'+(k===zone)+'">'+charts[k].short+'</button>').join('')+'</div>'}
      <div class="paper">
        <canvas id="atlas" width="900" height="900" tabindex="0" aria-label="Map of ${name}. Use WASD to move the cursor and Enter to pin." aria-describedby="pin-info"></canvas>
        <i class="map-aim" hidden></i>
      </div>
      <div class="map-status"><span role="status" id="pin-info"></span><button hidden data-do="unpin">Clear pin</button></div>
    </div>
    <section>
      ${opt(here===zone?'Current region':'Atlas')}<h2>${name}</h2>
      <p>${zone==='mere'?mereTask(g):zone==='kiln'?kilnTask(g):zone==='rime'?peakTask(g):zone==='vault'?archiveTask(g):story(g.save)}</p>
      <div class="legend">
        <span><svg viewBox="0 0 24 24"><path d="M12 1L21 22L12 17L3 22Z"/></svg>You</span>
        <span>${zone==='mere'?'<svg viewBox="0 0 24 24"><path d="M1 4h22v16H1z M2 6l10 8L22 6v-2l-10 8L2 4z" fill-rule="evenodd"/></svg>Letter':zone==='kiln'?'<svg viewBox="0 0 24 24"><path d="M12 1L4 12 12 23 20 12ZM12 6L16 12 12 18 8 12Z" fill-rule="evenodd"/></svg>Lift':zone==='rime'?'<svg viewBox="0 0 24 24"><path d="M12 1L20 12 12 23 4 12Z"/></svg>Astrolabe':zone==='vault'?'<svg viewBox="0 0 24 24"><path d="M12 1l8 6v10l-8 6-8-6V7Z"/></svg>Lamp':'<svg viewBox="0 0 24 24"><path d="M12 1a1 1 0 0 1 1 1v1q6 1 6 9q0 3 3 6H2q3-3 3-6q0-8 6-9V2a1 1 0 0 1 1-1M9 20h6a3 3 0 0 1-6 0Z"/></svg>Bell'}</span>
        <span><svg viewBox="0 0 24 24"><path d="M10 1c6 4 11 11 9 16c-1 4-5 5-7 6c-7-2-9-6-6-12c1-3 5-5 4-10Z"/></svg>Brazier</span>
        ${zone==='march'&&(g.save.courier||vaneCount(g.save))&&vaneCount(g.save)<2?'<span class="mill"><svg viewBox="0 0 24 24"><path d="M12 12L4 5L9 2ZM12 12L19 4L22 9ZM12 12L20 19L15 22ZM12 12L5 20L2 15Z" stroke="currentColor" stroke-width="1.5"/></svg>Vane</span>':''}
      </div>
      ${drop?'<p class="lost-amber">'+drop.amount+' amber lost  ·  '+areaAt(drop.x,drop.z)+'</p>':''}
      ${label('Travel to a brazier')}
      <div class="options">${shrines.filter(o=>layers.includes(realm(o.x))).map(o=>{
        const found=g.save.shrines.includes(o.id);
        return btn('travel-'+o.id,o.name+'<small>'+(found?o.id===g.save.checkpoint?'Last rest':'Travel':'Undiscovered')+'</small>','line',g.combat||!found);
      }).join('')}</div>
      <p class="note">${g.combat?'Travel is unavailable during combat.':'Travel refills your supplies and returns ordinary enemies to the field.'}</p>
    </section>
  </div>`;
}
function upgrades(g){
  const s=g.save,cost=upgradeCost(s);
  return `<div class="two">
   <section>
    ${opt('Brazier')}<h2>${g.checkpoint.name}</h2>
    <p>Health, focus, and draughts restored. The watch has returned to the roads.</p>
    ${list([['Level',level(s)],['Amber',s.amber],['Health',g.p.hp+' / '+g.p.maxHp],['Focus',g.p.fp+' / '+g.p.maxFp],['Stamina',g.p.maxSt],['Ruby draughts',g.p.flasks]])}
    ${rule}
    ${btn('play','Leave the flame','primary')}
    ${btn('map','Travel')}
    ${btn('armory','Change armor')}
    ${g.challengers.length?btn('duels','Boss rematches'):''}
   </section>
   <section>
     ${label('Spend amber')}
     <p>Next level &nbsp; <span class="value">◆ ${cost}</span></p>
     ${Object.entries(STATS).map(([k,desc])=>btn('up-'+k,'<div><b>'+desc.name+'</b><small>'+desc.description+'</small></div><em>'+s.stats[k]+' / 8</em>','line upgrade',s.stats[k]>=8||s.amber<cost)).join('')}
     <p class="note">${s.amber<cost?'Gather '+(cost-s.amber)+' more amber to level up.':'Each upgrade lasts through death.'}</p>
   </section></div>`;
}
function duels(g){
  return `<section class="single">${opt('Brazier  ·  '+(g.guided?'Story':'Standard'))}<h2>Boss rematches</h2>
    <p>Face a fallen boss again with your current equipment. Your amber and quest progress are safe. You earn no amber here.</p>
    ${g.challengers.map(a=>{
      const record=g.save.records[a.id+'-'+g.options.difficulty];
      const best=record?'Best time  '+elapsed(record.ms)+(record.flawless?'  ·  Flawless victory':''):'No victories yet';
      return btn('duel-'+a.id,'<div><b>'+a.name+'</b><small>'+best+'</small></div><em>Fight</em>','line upgrade');
    }).join('')}
    ${vigilButton(g)}
    <p class="note">Records are separate for each difficulty and reset on a new pilgrimage. End a rematch at any time from Journey.</p>
    ${btn('rest','Back to brazier','ghost')}</section>`;
}
function result(g){
  if(g.meta.vigil)return vigilResult(g);
  const d=g.meta,record=g.save.records[d.key];
  const title=d.won?d.damage?'Victory':'Flawless victory':'Defeat';
  return `<section class="single center">${opt('Rematch  ·  '+(g.guided?'Story':'Standard'))}
    <h2>${title}</h2><p>${d.name}</p>
    ${list([['Time',elapsed(d.ms)],['Damage taken',d.damage],['Parries',d.parries],['Best time',record?elapsed(record.ms):'—']])}
    ${d.record?'<p class="value">New best time</p>':''}
    ${btn('duel-'+d.id,'Fight again','primary')}${btn('rest','Back to brazier')}</section>`;
}
function swatch(id){
  const k=ARMOR[id];
  return '<span class="swatch" aria-hidden="true" style="--dye:'+k.dye+';--edge:'+k.trim+'"><i></i></span>';
}
function armory(g,id){
  const kit=ARMOR[id],s=g.save,worn=id===s.armor;
  const found=armorAvailable(s,id),locked=g.p.action||g.combat;
  const next=equipmentStats(s,id);
  const title=found?(worn?'Equipped':'Available'):'Locked';
  const difference=(value,current,invert=false)=>{
    if(value===current)return value;
    const gain=invert?value<current:value>current;
    return current+' <span class="'+(gain?'benefit':'cost')+'">→ '+value+'</span>';
  };
  const sets=Object.keys(ARMOR).map(k=>{
    const status=k===s.armor?'Equipped':armorAvailable(s,k)?'':'Locked';
    return btn('look-'+k,swatch(k)+'<span>'+ARMOR[k].name+'</span><em>'+status+'</em>','line outfit '+(id===k?'inspected':''));
  }).join('');
  return `<div class="fitting">
    ${turntable(kit.name+" armor")}
    <section class="outfits">${label('Armor sets')}${sets}</section>
    <section class="comparison">
      ${opt(kit.role+'  ·  '+title)}<h2>${kit.name}</h2>
      <p>${kit.text}</p>
      ${list([['Health',difference(next.maxHp,g.p.maxHp)],['Focus',difference(next.maxFp,g.p.maxFp)],['Roll cost',difference(kit.roll,ARMOR[s.armor].roll,true)]])}
      ${!found?'<p class="note">'+kit.unlock+'</p>':locked?'<p class="note">Finish your action and leave combat to change armor.</p>':''}
      <div class="seams">${found&&!worn?btn('wear','Equip armor','primary',!!locked):''}${btn('satchel','Back to satchel')}</div>
    </section>
  </div>`;
}
function gear(g,layout,keys){
  const p=g.p,s=g.save,w=WEAPONS[p.weapon],art=ARTS[p.weapon];
  const trigger=layout==='pad'?'LB + Y':layout==='touch'?'Tap the weapon icon':showKey(keys,'KeyT');
  const choices=(arr,info,eq)=>arr.map(id=>btn('gear-'+id,
    iconText(id==='bolt'?'spell':id,'')+'<div><b>'+info[id].name+'</b><small>'+info[id].description+'</small></div><em>'+(eq===id?'Equipped':'Equip')+'</em>',
    'line gear '+(eq===id?'equipped':''),!!p.action)).join('');
  return `<div class="two">
    <section>
      ${btn('armory',swatch(s.armor)+'<div><b>'+ARMOR[s.armor].name+'</b><small>'+ARMOR[s.armor].role+'</small></div><em>View armor ›</em>','line gear armor-link')}
      ${label('Weapon')}${p.action?'<p class="note">Finish your action to change equipment.</p>':''}${choices(g.availableWeapons,WEAPONS,p.weapon)}
      ${!s.loot.includes('axe')||!s.loot.includes('wing')?'<p class="note">Look off the eastern trails for lost weapons.</p>':!s.loot.includes('pike')&&s.bells.includes('east')?'<p class="note">Seek the fourth weapon at the Observatory in Rimewatch.</p>':''}
      ${label('Charm')}${g.availableCharms.length?choices(g.availableCharms,CHARMS,s.charm):'<p>Explore the ruins to find a charm.</p>'}
    </section>
    <section>
      ${opt('Level '+level(s))}<h2>${w.name}</h2>
      ${list([['Light strike',Math.round(w.power*p.damage)],['Heavy strike',Math.round(w.power*1.96*p.damage)],['Stamina cost',w.stamina+' / '+(w.stamina+14)],['Reach',w.reach.toFixed(2)+' m']])}
      ${label('Technique  ·  '+trigger)}
      ${item(art.name+'  ·  '+art.fp+' focus, '+art.st+' stamina',art.description)}
      ${rule}
      ${label('Spell')}${choices(g.availableSpells,Object.fromEntries(Object.entries(SPELLS).map(([id,w])=>[id,{...w,description:w.cost+' focus. '+w.description}])),s.spell)}
      <p class="note">Melee hits and parries restore focus.</p>
      <div class="itemline">${iconText('heal',item((s.loot.includes('temper')?'Tempered draught':'Ruby draught')+'  ·  '+p.flasks+' / '+p.maxFlasks,'Restores '+g.healAmount+' health. Refill at a brazier.'))}</div>
    </section></div>`;
}
function helpKeys(keys){
  const k=id=>showKey(keys,id);
  const arrows=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
  const look=arrows.every(id=>keys[id]===id)?'Arrows':arrows.map(k).join(' ');
  return [
    ['Move',movementKeys(keys).join(' '),'Left stick'],['Look around','Drag / '+look,'Right stick'],
    ['Lock on',k('KeyQ')+' / Middle click','Right stick press'],['Cycle targets',k('Tab'),'D-pad ← →'],
    ['Sprint',k('ShiftLeft'),'Left stick press'],['Dodge roll',k('Space'),'B'],['Jump',k('KeyV'),'D-pad ↑'],
    ['Light strike','Left click / '+k('KeyJ'),'RB'],['Heavy strike',k('KeyF')+' / '+k('KeyK'),'RT'],
    ['Guard / Parry','Right mouse / '+k('KeyL'),'LB'],['Weapon technique',k('KeyT'),'LB + Y'],
    ['Call / Dismount',k('KeyZ'),'LB + A'],['Cast spell',k('KeyC'),'Y'],['Drink draught',k('KeyR'),'X'],['Interact',k('KeyE'),'A'],
    ['Weapon / Spell',k('Digit1')+' / '+k('Digit2'),'D-pad ↓ / LT'],
    ['Field guide','B','Menu → Field guide'],['Map / Satchel','M / I','View / Menu tabs'],
    ['Menu / Controls','Esc / H','Menu / Menu tabs'],['Capture mouse',k('KeyX'),'—'],['Toggle HUD',k('KeyG'),'—']
  ];
}
const touchKeys=[
  ['Move','Left stick'],['Look around','Drag the view'],['Lock on','Target button'],['Unlock','Tap target again'],
  ['Sprint','Hold runner'],['Dodge roll','Rolling circle'],['Jump','Up arrow'],['Light strike','Sword'],['Heavy strike','Hammer'],
  ['Guard / Parry','Hold shield'],['Call / Dismount','Fox at top right'],['Weapon technique','Weapon icon'],['Cast spell','Spell icon'],['Drink draught','Ruby vial'],['Interact','Tap prompt'],
  ['Equipment','Crest at top left'],['Map','Folded map'],['Field guide','Menu → Field guide'],['Pause','Menu at top right']
];
function controls(g,layout,keys){
  const pad=layout==='pad',touch=layout==='touch';
  const commandRows=touch?touchKeys:helpKeys(keys).map(([name,k,controller])=>[name,pad?controller:k]);
  return `<div class="two controls">
    <section>${label('Movement & combat')}${list(commandRows.slice(0,10))}
      ${pad||touch?'':btn('keys','Customize keyboard')}
      ${label('Map')}
      <p>${touch?'Tap a region and then a spot on solid ground.':pad?'Switch regions with LB and RB. Move the left stick and press A to pin.':'Switch regions with Q and E. Click to pin or use WASD and Enter. Hold Shift to aim precisely.'} A blue star marks your destination. An orange star marks lost amber. Follow the stars to a passage if you need to change regions.</p>
      ${btn('switch-layout',pad?'Show touch controls':touch?'Show keyboard controls':'Show controller controls','ghost')}
    </section>
    <section>
      ${label('Actions & menus')}${list(commandRows.slice(10))}
      ${label('Timing')}
      <p>Guard as a blade lands to parry. Strike immediately for a powerful counter. Heavy blows break poise and expose a target.</p>
      <p>Hold a standing heavy strike to charge it. Release early to catch an opening, or let the weapon flash gold for full force.</p>
      <p>Meet Bracken beside Laine at Pilgrim’s Rest. Sprint to gallop. Light strikes sweep and heavy attacks hit harder at speed. A dodge becomes a bound. Techniques and counters return you to foot.</p>
      <p>Roll through a blow, then use a light strike to lunge back. Sprint into a heavy attack to sweep a group.</p>
      <p>Jump over a shockwave and attack in the air. A light strike sweeps as you land. A heavy strike delivers a plunging blow.</p>
      <p class="note">${touch?'Tap the world to lock on or use a nearby object. In the satchel, tap equipment to change weapons, charms or spells.':pad?'Use the D-pad to move through menus. Press A to select and B to return to the game. Use left and right on a slider to adjust it.':'Drag to rotate the view. Scroll to zoom. Mouse capture lets you turn without dragging. Press Esc to release it.'}</p>
    </section></div>`;
}
function preferences(o,g){
  const toggle=(id,title,yes='On',no='Off')=>btn('opt-'+id,title+'<em>'+(o[id]?yes:no)+'</em>','line');
  const volume=(id,name)=>`<label class="volume"><span>${name}</span><input aria-label="${name}" type="range" min="0" max="100" step="1" value="${o[id]}" data-set="${id}"><output>${o[id]}</output></label>`;
  return `<div class="two">
    <section>${label('Sound')}${toggle('mute','Mute')}${volume('music','Music')}${volume('effects','Effects')}
    ${label('Camera')}${volume('sensitivity','Sensitivity')}${toggle('invert','Invert vertical look')}${toggle('shake','Camera shake')}
    ${btn('fullscreen',document.fullscreenElement?'Leave fullscreen':'Enter fullscreen')}
    ${label('Save file')}
    <div class="save-actions">${btn('export','Export save')}${btn('import','Import save')}</div>
    <input type="file" id="file-open" accept=".json,application/json" hidden>
    <p class="note" role="status" id="file-note">${g.noSave?'Your browser blocks local saves. Export before closing or reloading.':'Transfer your pilgrimage between devices.'}</p>
    </section>
    <section>${label('Gameplay')}
    ${btn('opt-difficulty','Difficulty<em>'+(o.difficulty==='story'?'Story':'Standard')+'</em>','line',!!g.duel)}
    <p class="note">${g.duel?'Finish the rematch to change difficulty.':o.difficulty==='story'?'Story mode softens incoming damage, slows windups and increases the dodge window.':'Standard mode rewards precise dodging, parries, and stamina management.'}</p>
    ${label('Display')}
    ${btn('opt-quality','Graphics<em>'+({auto:'Auto',high:'High',balanced:'Balanced',light:'Performance'}[o.quality])+'</em>','line')}
    ${toggle('numbers','Resource numbers')}${toggle('hints','Control hints')}${toggle('touch','Touch controls','Always','Auto')}
    ${btn('new','Start over','ghost')}
    </section></div>`;
}
function dialogue(g){
  const s=g.save,first=g.meta==='meet',reward=g.meta==='reward';
  const lines=s.won?[
    s.stars?'I can hear my mother counting the waves. She taught me the way of it long before these stones rose above the sea.':'Hear that? There are birds in the choir again.',
    ...(reward?['This knot was mine when I kept the bells. Carry it, wherever the high road takes you.']:[])
  ]:reward?[
    'Both voices, clear as the day I bound those bells. Even the grass went still.',
    'Take this knot. I wore it for forty years in the choir. It will turn a little of the Keeper’s fury aside.',
    'We used to sing a verse. Strike bronze for the morning. Touch star to spear, and call the tide home.'
  ]:first?[
    'My name is Laine. Once I tuned the high bells. Now the Keeper has stopped the sun in the west, and there is no hour left to mark.',
    'You can wake the valley. Find the Bell of Ash among the red leaves, then the Bell of Salt in the eastern ruins. You may sound them in either order.',
    'If you see a blue door west of this brazier, it leads to a flooded archive. There is still a flame there, though a creature of glass stands guard.',
    'Beyond Ash, an ore lift leads to the Kiln. Beyond Salt, follow the light to Rimewatch. Come back when both bells ring. I have something for you.'
  ]:s.knot?['When the great hammer comes down, get your feet off the ground. Even a shield cannot turn that wave.']:['The red wood lies west. The cloister lies east. The blue door behind me leads to the Archive, if you wish to seek its fire.'];
  return `<section class="single">${opt('The bell tuner')}<h2>Laine</h2>${lines.map(t=>'<p>“'+t+'”</p>').join('')}${reward?item('Received the Bellkeeper’s Knot',CHARMS.sun.description):''}${btn('courier',g.repairReady?'Give Laine the vanes':s.loot.includes('kestrel')?'Ask about Tallow':'Ask about the brass kestrel','courier-link')}${btn('play','Farewell','primary')}</section>`;
}
function itinerary(g){
  const s=g.save;
  if(g.repairReady)return '<p>Both vanes are safe. Speak to Laine by the brazier at Pilgrim’s Rest.</p>';
  return `<div class="directions">${vanes.map(o=>{
    const collected=s.loot.includes(o.id);
    return btn('mark-'+o.id,'<span><b>'+o.name+'</b><small>'+o.location+'</small></span><em>'+(collected?'Found':'Pin on map')+'</em>','line',collected);
  }).join('')}</div>`;
}
function courier(g){
  const s=g.save,ready=g.repairReady,complete=s.loot.includes('kestrel'),on=s.charm==='kestrel';
  const lines=complete?
    (g.meta==='repaired'?'Laine winds a spring behind the bird’s breastplate. The wings unfold one feather at a time. Two turquoise eyes catch the light.':
    '“The last letter Tallow brought me was from my daughter. She was safe. I wish I’d opened it forty years ago.”'):
    ready?'“I’d know those vanes anywhere. One to keep her aloft, the other to bring her home. Shall I wind her up?”':
    '“Tallow carried our letters across the March. When her wings broke, the watchers fitted the vanes to signal mills on the cliffs. Bring me both and I’ll have her flying again.”';
  return `<section class="single">
    <div class="courier-title">${iconText('kestrel','')}<div>${opt('Laine  ·  Pilgrim’s Rest')}<h2>The brass courier</h2></div></div>
    <p>${lines}</p>
    ${complete?item(CHARMS.kestrel.name,CHARMS.kestrel.description)+
      '<p class="note">The whistle takes your charm slot. Switch charms in the satchel to call Tallow or let her rest.</p>':
      ready?list([['Ash vane','Found'],['Salt vane','Found']]):
      label('Recover the vanes  ·  '+vaneCount(s)+' / 2')+itinerary(g)+'<p class="note">The journal keeps Laine’s directions.</p>'}
    ${complete?(on?'':btn('summon','Equip whistle and call Tallow','primary')):ready?btn('repair','Repair the kestrel','primary'):''}
    ${btn('play',complete&&!on?'Leave the whistle in the satchel':'Farewell',!complete&&!ready?'primary':'ghost')}
  </section>`;
}
function journal(g){
  const s=g.save,keys=[...s.bells,...s.loot,...(s.won?[s.stars?'stars':'bell']:[])].filter(k=>LORE[k]);
  return `<section class="single">${opt('Journal')}<h2>Voices of the March</h2>
    <p>${story(s)}</p>
    ${btn('guide','Field guide  ·  '+pagesFor(s).length+(pagesFor(s).length===1?' entry':' entries'))}
    ${!s.loot.includes('kestrel')&&(s.courier||vaneCount(s))?
      label('The brass courier  ·  '+vaneCount(s)+' / 2')+itinerary(g)+rule:''}
    ${s.loot.includes('reins')?dispatchList(g)+stations.filter(o=>s.loot.includes(o.id)).map(o=>item(o.letter,letters[o.id])).join(rule):''}
    ${keys.length?keys.map(k=>item(LORE[k].name,LORE[k].text)).join(rule):'<p class="note">Bells and amber caches reveal pieces of the valley’s past.</p>'}
    ${btn('pause','Back to journey','primary')}</section>`;
}
function endingSigil(stars){
  const paths=stars
    ?'<path d="M24 3q0 12 10 13-9 0-10 12-1-12-10-12 10-1 10-13ZM6 30q5-4 9 0t9 0 9 0 9 0M9 35q4-3 8 0t7 0 7 0 8 0M19 41q5-4 10 0M9 17v6m-3-3h6m25-10v7m-3-3h6"/>'
    :'<path d="M4 30h40M8 34h32M15 38h18M21 42h6M24 2v13M5 10l10 10M43 10 33 20M3 22l8 3m34-3-8 3M14 9l5 8M34 9l-5 8M13 30a11 11 0 0 1 22 0M16 30a8 8 0 0 1 16 0"/>';
  return '<svg aria-hidden="true" viewBox="0 0 48 48" stroke="currentColor" fill="none" stroke-width="1.25">'+paths+'</svg>';
}
function choice(){
  return `<section class="single center">${opt('The last bell')}<h2>Choose the final toll</h2>
    <p>The point of Vael’s spear shines with a fire from the deep. There are two ways to break the Keeper’s spell.</p>
    ${btn('ending-dawn',endingSigil(false)+'<span>Daybreak<small>Strike the bell and bring sunlight to the valley.</small></span>','toll')}
    ${btn('ending-stars',endingSigil(true)+'<span>Star Tide<small>Touch the burning spear to bronze. Call back the night and the sea.</small></span>','toll starlight')}
    <p class="note">Your choice lasts for this pilgrimage. You can keep exploring after either ending.</p>
    ${btn('play','Step away from the bell','ghost')}</section>`;
}
function victory(g){
  return `<section class="single center">${opt('Pilgrimage '+g.save.cycle+' complete')}
    ${g.save.stars?'<h2>Star Tide</h2><p>The sea answers the bell. One by one the stars slip free, and for the first time in forty years, night falls over the March.</p>':'<h2>Daybreak</h2><p>The old note breaks. Below the choir, sunlight reaches the valley floor for the first time in forty years.</p>'}
    ${tally(g.save)}${btn('play','Explore the valley','primary')}${btn('cycle','Begin another pilgrimage')}</section>`;
}
function confirmView(g,backup){
  if(g.meta==='import'&&backup){
    return `<section class="single center">${opt('Import save')}<h2>Replace this pilgrimage?</h2>
      <p>Your current progress will be replaced. You will wake at ${travelName(backup.checkpoint)}.</p>
      ${list([['Pilgrimage',backup.cycle],['Level',level(backup)],['Bells sounded',backup.bells.length+' / 2'],['Amber',backup.amber],['Time in the March',clock(backup.counters.time)]])}
      ${btn('settings','Cancel','primary')}${btn('restore','Replace and load')}</section>`;
  }
  const [title,desc,command,ok]=({
    'new':['Begin again?','Erase this pilgrimage, including your equipment and upgrades, and start from Windscar Ridge.','reset','Start over'],
    'return':['Return to the flame?','You will leave '+g.save.amber+' amber here and return to '+g.checkpoint.name+'. This replaces any unclaimed amber.','retreat','Return'],
    'cycle':['Begin pilgrimage '+(g.save.cycle+1)+'?','The bells will fall silent and stronger enemies will return. You keep your equipment, amber, and levels.','next','Begin']
  })[g.meta]||[];
  return `<section class="single center"><h2>${title}</h2><p>${desc}</p>${btn('pause','Cancel','primary')}${btn(command,ok)}</section>`;
}
export class Menu{
  constructor(g,o,onChange,renderer){
    this.renderer=renderer;this.fit=g.save.armor;
    this.g=g;this.options=o;this.onChange=onChange;
    this.el=$('#overlay');this.layout='mouse';
    this.el.addEventListener('input',ev=>{
      const key=ev.target.dataset.set;
      if(key){this.options[key]=Number(ev.target.value);ev.target.nextElementSibling.textContent=ev.target.value;this.onChange(key);}
    });
  }
  show(){
    const g=this.g,screen=g.screen;
    if(screen!=='confirm'||g.meta!=='import')this.backup=null;
    const open=screen!=='play';
    this.el.hidden=!open;$('#hud').hidden=open;
    this.atlas=null;
    this.studio?.stop();
    if(!open){this.el.innerHTML='';this.atlasZone=null;return;}
    this.atRest=g.atRest||screen==='result';
    if(screen!=='map')this.atlasZone=null;
    else if(!regions(g).includes(this.atlasZone))this.atlasZone=realm(g.p.x);
    if(screen==='guide')this.lesson=study(g,this.foe,this.motion);
    if(screen!=='keys')this.keyboard=null;
    const pages={keys:()=>this.keyboard.render(),guide:()=>field(g,this.lesson),catalog:()=>catalog(g,this.foe),pause:journey,map:()=>mapView(g,this.atlasZone),satchel:()=>gear(g,this.layout,this.options.bindings),rest:upgrades,help:()=>controls(g,this.layout,this.options.bindings),settings:()=>preferences(this.options,g),
      dialogue,courier,postmaster,dispatch:dispatchNote,journal,victory,choice,duels,result,vigil,offering,retreat,armory:()=>armory(g,this.fit),confirm:()=>confirmView(g,this.backup)};
    const showTabs=screen in tabs||['rest','armory','guide','catalog'].includes(screen);
    const nav=Object.entries(this.atRest?{rest:'Brazier',...tabs}:tabs).map(([k,s])=>`<button data-do="${k}" ${screen===k?'aria-current="page"':''}>${s}</button>`).join('');
    const exitLabel=screen==='keys'?'Cancel':screen==='offering'?'Leave the Vigil':screen==='retreat'&&g.duel?.interlude?'Back to gifts':'Resume';
    this.el.innerHTML=`<article class="overlay-inner page-${screen}${g.night?' starlight':''}">
       <header><div class="brand"><img src="${asset('art/crest.webp')}" alt="">Duskwake</div>
       ${showTabs?'<nav>'+nav+'</nav>':''}
       <button class="dismiss" data-do="play" title="${exitLabel} [Esc]" aria-label="${exitLabel}">×</button></header>
       <div class="scroll">${pages[screen]?.(g)??''}</div>
       <footer><span>${g.checkpoint.name} &nbsp; · &nbsp; Level ${level(g.save)}</span>
       <button data-do="play"><kbd>Esc</kbd> ${exitLabel}</button></footer>
     </article>`;
    if(screen==='armory'||screen==='guide'){
      this.studio??=new Armory(this.renderer);
      if(screen==='guide')this.studio.show($('#dress'),this.foe,this.lesson);
      else this.studio.show($('#dress'),this.fit);
      for(const row of this.el.querySelectorAll('.outfit'))row.setAttribute('aria-pressed',String(row.classList.contains('inspected')));
    }
    const files=$('#file-open');
    if(files)files.addEventListener('change',async()=>{
      const file=files.files[0];if(!file)return;
      try{
        if(file.size>MAX_BACKUP_SIZE)throw Error('Oversize');
        const backup=importSave(await file.text());
        if(!files.isConnected)return;
        this.backup=backup;g.setScreen('confirm','import');this.show();
      }catch{
        if(!files.isConnected)return;
        const note=$('#file-note');note.classList.add('error');
        note.textContent='Could not read this save. Choose a Duskwake JSON file. Your progress is unchanged.';
        files.value='';
      }
    });
    if(screen==='map')this.atlas=new Atlas(this.el,g,this.atlasZone,this.layout);
  }
  captureKey(code){
    if(this.g.screen!=='keys'||!this.keyboard?.pick)return;
    const id=this.keyboard.pick,scroll=this.el.querySelector('.scroll').scrollTop;
    this.keyboard.capture(code);
    this.show();
    this.el.querySelector('.scroll').scrollTop=scroll;
    this.el.querySelector('[data-do="bind-'+id+'"]')?.focus({preventScroll:true});
  }
  action(id){
    const g=this.g,o=this.options;
    if(!id)return;
    const [cmd,arg]=id.split('-');
    const focused=this.el.querySelector(':focus')?.dataset.do===id;
    let lastScroll=this.el.querySelector('.scroll')?.scrollTop||0;
    if(g.screen==='keys'){
      if(cmd==='scheme'||cmd==='bind'){
        this.keyboard.click(cmd,arg);
      }else if(['play','undo','help','apply'].includes(id)){
        if(id==='apply'){
          if(this.keyboard.pick)return;
          o.bindings={...this.keyboard.draft};
          this.onChange('bindings');
        }
        g.setScreen('help');lastScroll=0;
      }else return;
    }else if(id==='keys'&&g.screen==='help'){
      this.keyboard=new KeyboardSetup(o.bindings);g.setScreen('keys');lastScroll=0;
    }else if(g.duel?.interlude||g.screen==='retreat'){
      if(cmd==='take'&&g.screen==='offering')g.acceptGift(arg);
      else if(id==='play')g.setScreen(g.screen==='offering'?'retreat':g.duel.interlude?'offering':'play');
      else if(id==='leave'&&g.screen==='retreat')g.leaveDuel();
      else return;
      lastScroll=0;
    }else if(cmd==='atlas'&&this.atlas&&regions(g).includes(arg)){
      this.atlasZone=arg;lastScroll=0;
    }else if(id==='unpin'&&this.atlas){
      this.atlas.remove();g.sound('click');return;
    }else if(id==='courier'){
      g.askCourier();lastScroll=0;
    }else if(cmd==='mark'&&['courier','journal'].includes(g.screen)){
      const post=vanes.find(p=>p.id===arg);
      if(!post||g.save.loot.includes(post.id))return;
      g.pin=post;g.setScreen('map');this.atlasZone='march';lastScroll=0;
    }else if(cmd==='route'&&['postmaster','dispatch','journal'].includes(g.screen)&&g.save.loot.includes('reins')){
      const place=[dispatch,...stations].find(o=>o.id===arg);
      if(!place)return;
      g.pin=place;g.setScreen('map');this.atlasZone='mere';lastScroll=0;
    }else if(id==='wear-sash'&&g.screen==='postmaster'&&g.save.loot.includes('sash')){
      if(g.save.charm!=='sash')g.equip('sash');
      g.setScreen('play');g.msg('Windrunner’s sash','Charm equipped.');
    }else if(id==='repair'){
      g.repair();lastScroll=0;
    }else if(id==='summon'&&g.screen==='courier'&&g.save.loot.includes('kestrel')){
      if(g.save.charm!=='kestrel')g.equip('kestrel');
      g.setScreen('play');g.sound('cry');g.msg('Tallow','Courier’s whistle equipped.');
    }else if(id==='guide'){
      this.foe=firstPage(g);this.motion=0;
      g.setScreen(g.screen==='guide'?'play':'guide');lastScroll=0;
    }else if(id==='catalog'&&g.screen==='guide'){
      g.setScreen('catalog');lastScroll=0;
    }else if(cmd==='record'&&g.screen==='catalog'&&pagesFor(g.save).some(a=>a.id===arg)){
      this.foe=arg;this.motion=0;g.setScreen('guide');lastScroll=0;
    }else if(cmd==='leaf'&&g.screen==='guide'){
      const pages=pagesFor(g.save),i=pages.findIndex(o=>o.id===this.foe);
      this.foe=pages[(i+(arg==='next'?1:-1)+pages.length)%pages.length].id;
      this.motion=0;lastScroll=0;
    }else if(cmd==='motion'&&g.screen==='guide'){
      const n=this.lesson.n;
      this.motion=(this.motion+(arg==='next'?1:-1)+n)%n;
    }else if(id==='rehearse'&&g.screen==='guide'){
      this.studio.toggle();return;
    }else if(id==='track'&&g.screen==='guide'){
      const place=this.lesson.home,zone=realm(place.x);
      if(!regions(g).includes(zone))return;
      g.pin=place;g.setScreen('map');this.atlasZone=zone;lastScroll=0;
    }else if(id==='reward'&&g.screen==='result'&&g.meta?.unlocked){
      this.fit='vigil';g.atRest=true;g.setScreen('armory');lastScroll=0;
    }else if(id==='armory'){
      this.fit=g.p.armor;g.setScreen('armory');lastScroll=0;
    }else if(cmd==='look'&&g.screen==='armory'&&Object.hasOwn(ARMOR,arg)){
      this.fit=arg;
    }else if(cmd==='turn'&&['armory','guide'].includes(g.screen)){
      this.studio.turn((arg==='left'?-1:1)*Math.PI/4);return;
    }else if(id==='wear'&&g.screen==='armory'){
      g.equipArmor(this.fit);
    }else if(['map','satchel','help','pause','settings','play','journal'].includes(id)){
      if(id==='play'||g.screen===id)g.setScreen('play');
      else g.setScreen(id);
      lastScroll=0;
    }else if(id==='rest'&&this.atRest){g.setScreen('rest',g.checkpoint);lastScroll=0;}
    else if(id==='duels'&&['rest','vigil'].includes(g.screen)){g.setScreen('duels');lastScroll=0;}
    else if(id==='vigil'&&g.screen==='duels'&&vigilReady(g.save)){g.setScreen('vigil');lastScroll=0;}
    else if(id==='abandon'&&g.duel?.vigil){g.setScreen('retreat');lastScroll=0;}
    else if(cmd==='duel')g.beginDuel(arg);
    else if(cmd==='ending')g.chooseEnding(arg);
    else if(id==='leave')g.leaveDuel();
    else if(cmd==='up')g.upgrade(arg);
    else if(cmd==='gear')g.equip(arg);
    else if(cmd==='travel')g.travel(arg);
    else if(id==='export'){
      const blob=new Blob([exportSave(g.save)],{type:'application/json'});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='Duskwake-P'+g.save.cycle+'-Lv'+level(g.save)+'-'+new Date().toISOString().slice(0,10)+'.json';
      this.el.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      return;
    }else if(id==='import'){$('#file-open')?.click();return;}
    else if(id==='restore'&&g.meta==='import'&&this.backup)g.restore(this.backup);
    else if(id==='fullscreen'){
      if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
      else document.documentElement.requestFullscreen?.().catch(()=>{});
    }else if(['cycle','return','new'].includes(id))g.setScreen('confirm',id);
    else if(id==='next'&&g.meta==='cycle')g.reset(true);
    else if(id==='reset'&&g.meta==='new')g.reset();
    else if(id==='retreat'&&g.meta==='return'){
      g.save.drop=g.save.amber?{x:g.p.x,z:g.p.z,amount:g.save.amber}:null;
      g.save.amber=0;g.spawn();
    }else if(id==='switch-layout')this.layout=({mouse:'pad',pad:'touch',touch:'mouse'})[this.layout];
    else if(cmd==='opt'){
      if(arg==='quality'){
        const all=['auto','high','balanced','light'];o.quality=all[(all.indexOf(o.quality)+1)%all.length];
      }else if(arg==='difficulty'&&!g.duel){o.difficulty=o.difficulty==='story'?'standard':'story';g.options.difficulty=o.difficulty;}
      else if(typeof o[arg]==='boolean')o[arg]=!o[arg];
      this.onChange(arg);
    }
    if(id!=='play'&&cmd!=='gear'&&cmd!=='up')g.sound('click');
    this.show();
    const scroll=this.el.querySelector('.scroll');
    if(scroll)scroll.scrollTop=lastScroll;
    if(focused&&cmd!=='bind')this.el.querySelector('button[data-do="'+id+'"]')?.focus({preventScroll:true});
  }
  cycleChart(dir){
    if(!this.atlas)return;
    const all=regions(this.g);
    if(all.length<2)return;
    const next=all[(all.indexOf(this.atlasZone)+dir+all.length)%all.length];
    this.action('atlas-'+next);
  }
  navigate(n){
    const list=[...this.el.querySelectorAll('button:not(:disabled):not([hidden]),input:not([hidden]),#atlas')];
    if(!list.length)return;
    const i=list.indexOf(document.activeElement);
    const el=list[i===-1?(n>0?0:list.length-1):(i+n+list.length)%list.length];el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest'});
  }
}
