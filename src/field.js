import {pagesFor} from './guide.js';
import {enemies,realm} from './land.js';
import {charts,regions} from './map.js';
import {isBoss} from './rules.js';

export function turntable(label){
  return `<section class="display">
    <div class="stand">
      <div class="circles"></div>
      <canvas id="dress" tabindex="0" aria-label="Rotate the ${label} preview by dragging or using the left and right arrow keys"></canvas>
    </div>
    <div class="spin">
      <button data-do="turn-left" aria-label="Rotate left">‹</button>
      <span>Rotate</span>
      <button data-do="turn-right" aria-label="Rotate right">›</button>
    </div>
  </section>`;
}
const number=n=>String(n).padStart(2,'0');
export function catalog(g,current){
  const found=pagesFor(g.save),all=g.foes;
  const section=key=>{
    const residents=all.filter(o=>realm(o.home.x)===key);
    const listed=residents.filter(a=>found.some(f=>a.id===f.id));
    if(!listed.length)return '';
    const buttons=listed.map(a=>{
      const done=g.save.slain.includes(a.id);
      const note=done?'Fallen':isBoss(a)?'Boss':a.unique?'Guardian':'';
      return `<button data-do="record-${a.id}" class="choice line${current===a.id?' inspected':''}">
        <span>${a.name}</span><small>${note}</small></button>`;
    }).join('');
    return `<section><h3>${charts[key].name}  ·  ${listed.length} / ${residents.length}</h3>${buttons}</section>`;
  };
  return `<div class="catalog">
    <span class="tag">Field guide  ·  ${found.length} / ${enemies.length}</span>
    <h2>Foes of the March</h2>
    <p class="note">${found.length===enemies.length?'You have met every foe in the March.':'Lock on or enter combat to add a page. Study a foe to see its attacks in slow motion.'}</p>
    <div class="ledger">${Object.keys(charts).map(section).join('')}</div>
    <button class="choice" data-do="pause">Back to journey</button></div>`;
}
export function field(g,s){
  const pages=pagesFor(g.save),i=pages.findIndex(o=>o.id===s.actor.id);
  const x=s.move.wind/s.move.duration*100,end=(s.move.wind+s.move.active)/s.move.duration*100;
  const pageLink=(dir,label)=>`<button data-do="leaf-${dir}" aria-label="${label} enemy" ${pages.length<2?'disabled':''}>${dir==='prev'?'‹':'›'}</button>`;
  const available=regions(g).includes(realm(s.home.x));
  const stats=(key,n)=>'<div><dt>'+key+'</dt><dd>'+n+'</dd></div>';
  return `<div class="study fitting">
    <div class="leafnav">
      ${pageLink('prev','Previous')}
      <button class="directory" data-do="catalog" aria-label="Show field guide index">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="M12 6Q8 3 2 4v15q5-1 10 2 5-3 10-2V4q-6-1-10 2v15M5 8l4 .7M5 11l4 .7M19 8l-4 .7M19 11l-4 .7"/></svg>
        Field guide<span>${number(i+1)} / ${number(pages.length)}</span>
      </button>
      ${pageLink('next','Next')}
    </div>
    ${turntable(s.name)}
    <section class="entry">
      <span class="tag">${s.place}  ·  ${s.rank}${s.fallen?' fallen':''}</span>
      <h2>${s.name}</h2>
      <p class="legend">${s.story}</p>
      <dl class="ratings">${stats('Health',s.health)}${stats('Poise',s.poise)}${stats('Amber',s.amber)}</dl>
    </section>
    <section class="lesson">
      <div class="gesture">
        <button data-do="motion-prev" aria-label="Previous attack">‹</button>
        <div><span class="tag">Attack ${s.index+1} / ${s.n}${s.actor.phase===2?'  ·  Phase II':''}</span><h3>${s.title}</h3></div>
        <button data-do="motion-next" aria-label="Next attack">›</button>
      </div>
      <div class="timings"><button id="rehearse" data-do="rehearse">Play at ½×</button><span id="motion-phase"></span></div>
      <input id="tempo" type="range" min="0" max="100" step="1" value="0" aria-label="Attack timing" style="--hit:${x}%;--end:${end}%">
      <div class="times"><span>Windup ${s.move.wind.toFixed(2)} s</span><span>${s.move.duration.toFixed(2)} s</span></div>
      <p class="tip">${s.tip}</p>
    </section>
    <div class="bookmarks">
      <button class="choice" data-do="catalog">All foes</button>
      <button class="choice" data-do="track" ${available?'':'disabled'}>${available?'Mark location':'Map locked'}</button>
    </div>
  </div>`;
}
