// Vector inventory emblems share the palette and detailing of the 3D relics.
// Kept inline so the portable game has no extra icon requests.
const defs=`<defs>
<linearGradient id="silver" x1="0" x2="1" y1=".07" y2=".24">
 <stop stop-color="#446179"/><stop offset=".18" stop-color="#bddcf0"/><stop offset=".44" stop-color="#ecffff"/>
 <stop offset=".49" stop-color="#9ab6cf"/><stop offset=".62" stop-color="#3d6279"/><stop offset=".83" stop-color="#87acc1"/><stop offset="1" stop-color="#f8ffff"/>
</linearGradient>
<linearGradient id="gold">
 <stop stop-color="#8f5e23"/><stop offset=".25" stop-color="#ffce76"/><stop offset=".42" stop-color="#fff5c3"/>
 <stop offset=".54" stop-color="#bd7738"/><stop offset=".84" stop-color="#795127"/><stop offset="1" stop-color="#ffe2a0"/>
</linearGradient>
<linearGradient id="ice" x1="0" x2=".73" y1=".61" y2=".07">
 <stop stop-color="#497283"/><stop offset=".31" stop-color="#b5ecf1"/><stop offset=".7" stop-color="#6f9ebc"/><stop offset="1" stop-color="#fcfaf1"/>
</linearGradient>
<radialGradient id="aura">
 <stop stop-color="#1dcced" stop-opacity=".85"/><stop offset=".24" stop-color="#22cfdf" stop-opacity=".34"/>
 <stop offset=".58" stop-color="#259bc0" stop-opacity=".14"/><stop offset="1" stop-color="#168baf" stop-opacity="0"/>
</radialGradient>
<radialGradient id="fire">
 <stop stop-color="#fffdd5"/><stop offset=".18" stop-color="#ffbf3e"/>
 <stop offset=".56" stop-color="#dc3a0c" stop-opacity=".85"/><stop offset="1" stop-color="#aa2604" stop-opacity="0"/>
</radialGradient>
</defs>`;
const pike=`<circle cx="181" cy="72" r="103" fill="url(#aura)"/>
<g transform="translate(128 128) rotate(44)">
 <path d="M-5-69H5L4 118H-4Z" fill="url(#silver)" stroke="#b88f55" stroke-width="2"/>
 <path d="M-6 69H6V123H-6Z" fill="#603d20" stroke="#bea059" stroke-width="2"/>
 <path d="M-9 114H9L0 151Z" fill="url(#silver)" stroke="#ecc581" stroke-width="2"/>
 <g stroke="url(#gold)" stroke-width="5">${Array.from({length:6},(_,i)=>'<path d="M-7 '+(71+i*8)+'l14 3"/>').join('')}</g>
 <path d="M-11-40V-55L-5-70H5L11-55V-40L7-38V-29H-7V-38Z" fill="url(#gold)" stroke="#fdd892" stroke-width="1.5"/>
 <path d="M0-156L18-84L0-56L-18-84Z" fill="url(#silver)" stroke="#ecf8fb" stroke-width="2.3"/>
 <path d="M0-141L7-82L0-66L-7-82Z" fill="#317797" stroke="#fff1b7" stroke-width="1.4"/>
 ${[-1,1].map(s=>`<g transform="scale(${s} 1)">
 <path d="M3-38Q36-53 40-96L23-73L31-102Q27-82 3-65Z" fill="url(#gold)" stroke="#ffedbd" stroke-width="2"/>
 <path d="M7-50L23-73L20-59Z" fill="#83edf4"/>
 </g>`).join('')}
 <path fill="#94ffff" d="M0-124L3-78L0-69L-3-78Z"/>
 <path fill="#4edffe" stroke="#fffbc4" stroke-width="2.3" d="M0-72L9-57L0-44L-9-57Z"/>
</g>`;
const pin=`<circle cx="126" cy="112" r="113" fill="url(#aura)"/>
<circle cx="126" cy="118" r="78" fill="none" stroke="#e9b86c" stroke-width="5"/>
<circle cx="126" cy="118" r="67" fill="none" stroke="#cca465" stroke-width="2.45" stroke-dasharray="27 7"/>
<g transform="translate(119 133) rotate(34)">
 <path fill="url(#ice)" stroke="#f6fffe" stroke-width="2.4" d="M-5 69Q-28 48-38 19L-15 33Q-52 3-47-21L-19-3Q-48-31-41-55L-15-37L-33-66Q-29-102 5-136Q-1-110 21-81L14-64L28-76Q51-38 35-10L10-9L39-23Q46 5 8 26L30 19Q18 47-5 69Z"/>
 <path fill="#25495e" opacity=".8" d="M-5 69Q12-53 5-136Q25-88 21-81L14-64L28-76Q48-38 35-10L10-9L39-23Q46 5 8 26L30 19Q18 47-5 69Z"/>
 <path stroke="#b6def4" fill="none" stroke-width="3" d="M1 3L35-29M-3 28L24 12M4-24L31-58M6-59L16-81"/>
 <path fill="none" stroke="url(#gold)" stroke-width="7" d="M-14 112Q10 19 5-116"/>
 <path fill="#b9ffff" stroke="#fad179" stroke-width="6" d="M-7 39L6 66L-13 87L-25 62Z"/>
</g>
<path fill="#efffff" d="M51 51L56 72L72 77L56 82L51 105L46 82L28 77L46 72Z"/>`;
const kestrel=`<circle cx="128" cy="128" r="118" fill="url(#aura)"/>
<g fill="none" stroke="url(#gold)">
 <circle cx="128" cy="133" r="76" stroke-width="4"/><circle cx="128" cy="133" r="70" stroke-width="1.8" stroke-dasharray="20 5"/>
</g>
<g transform="translate(128 125)" stroke="#ffda8b" stroke-width="2.25" stroke-linejoin="round">
 <path fill="url(#gold)" d="M-11 13L-24 91L0 110L24 91L11 13Z"/>
 <path fill="#156372" d="M0 40L11 86L0 104L-11 86Z"/>
 ${[-1,1].map(s=>`<g transform="scale(${s} 1)">
 <path fill="url(#gold)" d="M7 25Q49 25 72-20Q115-33 115-93L56-47L0-17Z"/>
 <path fill="#154455" d="M9 35Q59 7 76-2L48 25L83 9L62 11Q109-29 110-70Q27-44 9-5Z"/>
 ${[0,1,2,3].map(j=>'<path transform="translate('+(j*-7)+' '+(j*21)+')" fill="'+(j%2?'#164959':'#1a8b94')+'" d="M54-30Q96-40 112-84Q115-49 73-25L56-14Z"/>').join('')}
 <path fill="url(#gold)" d="M12-15L58-48L73-53Q74-21 45-9L14 17Z"/>
 <path fill="#213637" d="M17 2L58-34L42-14L14 12Z"/>
 <circle cx="26" cy="-16" r="11" fill="#16383c"/><circle cx="26" cy="-16" r="5" fill="#98fff8"/>
 </g>`).join('')}
 <path fill="url(#gold)" d="M-29-24L0-42L29-24Q24 35 0 57Q-24 35-29-24Z"/>
 <path fill="#104654" d="M0-15L15 10L0 41L-15 10Z"/>
 <path fill="#adfffc" d="M0-7L8 9L0 27L-8 9Z"/>
 <path fill="url(#gold)" d="M-20-26Q-11-69 14-58L38-43L24-39L4-12Z"/>
 <path fill="#1e454f" d="M-13-41L20-46L4-30L-9-33Z"/>
 <circle cx="5" cy="-41" r="4.65" fill="#b5ffff"/>
</g>`;
const mantle=`<circle cx="128" cy="128" r="127" fill="url(#fire)"/>
<g transform="translate(128 128)">
 <path d="M0-96 77-55Q75 49 0 111Q-75 49-77-55Z" fill="#341321" stroke="url(#gold)" stroke-width="8"/>
 ${[-1,1].map(s=>`<g transform="scale(${s},1)">
  <path d="M23-63Q81-70 95-115Q99-52 57-31L92-39L67-8L90-13Q68 26 37 31Z" fill="url(#gold)" stroke="#ffdaa3" stroke-width="2"/>
  <path d="M22-51Q71-63 81-82Q75-58 56-46L42-23Z" fill="#844125"/>
  ${[0,1,2].map(j=>`<g transform="translate(0 ${27*j})">
    <path d="M0-34 61-62Q55-23 0 7Z" fill="#9a3924" stroke="url(#gold)" stroke-width="5"/>
    <path d="M0-10 42-38 0-22" fill="#ffb932"/>
  </g>`).join('')}
 </g>`).join('')}
 <path fill="#431521" stroke="url(#gold)" stroke-width="6" d="M0-92 35-6 0 95-35-6Z"/>
 <path fill="url(#fire)" d="M0-85 29-8 0 85-29-8Z"/>
 <path fill="#fff3ba" d="M0-51 14-8 0 60-14-8Z"/>
 <path fill="#78130b" d="M-1-26 5-7 0 34-4-7Z"/>
</g>`;
const sash=`<g transform="translate(128 116) rotate(-23)">
 <path d="M-21 -12Q-28 37-102 28L-83 45-107 69Q-28 81 4 25L45 113 53 89 86 99Q83 39 18 -8Z" fill="#134d44" stroke="url(#gold)" stroke-width="5"/>
 <path d="M-81 51Q-23 59 0-5Q31 28 58 89L53 64Q28 9 2-17Z" fill="#27ae91"/>
 <circle r="53" fill="#17251e" stroke="url(#gold)" stroke-width="9"/>
 <circle r="43" fill="#103b3b" stroke="#a18244" stroke-width="3"/>
 <path d="M-33 -36L-7 -18H7L33 -36 27 1 0 31 -27 1Z" fill="#d77229" stroke="url(#gold)" stroke-width="5"/>
 <path d="M-27 1L0 22 27 1 0 31Z" fill="#fff1ce"/><path d="M-17 -6L-5 1M17 -6L5 1" stroke="#140707" stroke-width="5"/>
 </g>`;
function icon(content){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">'+defs+content+'</svg>';
  return 'url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'")';
}
export function installIcons(){
  const style=document.createElement('style');
  style.textContent=`
    .slot[data-gear="pike"] .artwork,.relic.pike .artwork{background:${icon(pike)} center/100% no-repeat;transform:scale(.976)}
    .slot[data-spell="mantle"] .artwork,.relic.mantle .artwork{background:${icon(mantle)} center/100% no-repeat;transform:scale(.965)}
    .relic.sash .artwork{background:${icon(sash)} center/100% no-repeat}
    .relic.kestrel .artwork{background:${icon(kestrel)} center/100% no-repeat;transform:scale(.956)}
    .relic.moon .artwork{background:${icon(pin)} center/100% no-repeat;transform:scale(.941)}`;
  document.head.append(style);
}
