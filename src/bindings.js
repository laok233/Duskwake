// The simulation and playthroughs use stable actions. Only the keyboard
// boundary translates a physical key to its default action slot.
export const keyGroups=[
  ['Movement',[
    ['KeyW','Forward'],['KeyA','Left'],['KeyS','Back'],['KeyD','Right'],
    ['ShiftLeft','Sprint'],['Space','Dodge roll'],['KeyV','Jump'],['KeyE','Interact'],['KeyZ','Call / Dismount']
  ]],
  ['Combat',[
    ['KeyJ','Light strike'],['KeyF','Heavy strike'],['KeyK','Heavy alternate'],['KeyL','Guard / Parry'],
    ['KeyT','Technique'],['KeyC','Spell'],['KeyR','Draught'],['KeyQ','Lock on'],['Tab','Cycle target']
  ]],
  ['Camera & gear',[
    ['ArrowUp','Look up'],['ArrowDown','Look down'],['ArrowLeft','Turn left'],['ArrowRight','Turn right'],
    ['KeyX','Capture mouse'],['KeyG','Toggle HUD'],['Digit1','Change weapon'],['Digit2','Change spell']
  ]]
];
const labels=Object.fromEntries(keyGroups.flatMap(([,items])=>items));
const slots=Object.keys(labels);
const symbols={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',
  Space:'Space',Tab:'Tab',Equal:'=',Minus:'−',Comma:',',Period:'.',Slash:'/',Semicolon:';',
  BracketLeft:'[',BracketRight:']',Quote:"'",Backquote:'`',Backslash:'\\',NumpadAdd:'N+',NumpadSubtract:'N−',
  NumpadMultiply:'N×',NumpadDivide:'N÷',NumpadDecimal:'N.'};
export const menuKeys={Escape:'pause',KeyP:'pause',KeyH:'help',KeyI:'satchel',KeyM:'map',KeyB:'guide'};
const physical=code=>code==='ShiftRight'?'ShiftLeft':code;
export function keyName(code){
  if(Object.hasOwn(symbols,code))return symbols[code];
  if(/^(Key[A-Z]|Digit[0-9])$/.test(code))return code.at(-1);
  if(/^Numpad[0-9]$/.test(code))return 'N'+code.at(-1);
  return '';
}
export const bindable=code=>typeof code==='string'&&!Object.hasOwn(menuKeys,code)&&!!keyName(code);
export function defaultKeys(){
  return Object.fromEntries(slots.map(k=>[k,k]));
}
export function normalizeKeys(source){
  if(!source||typeof source!=='object'||Array.isArray(source))return defaultKeys();
  // Preserve custom keys from layouts saved before riding was added.
  if(!Object.hasOwn(source,'KeyZ')){
    const used=new Set(Object.values(source));
    const free=['KeyZ','KeyU','KeyO','KeyY','KeyN',...slots].find(k=>!used.has(k));
    source={...source,KeyZ:free};
  }
  const values=slots.map(k=>source[k]);
  if(!values.every(bindable)||new Set(values).size!==slots.length)return defaultKeys();
  return Object.fromEntries(slots.map(k=>[k,source[k]]));
}
export function slotFor(bindings,code){
  const k=physical(code);
  return slots.find(id=>bindings[id]===k);
}
export function changeKey(keys,id,code){
  const k=physical(code);
  if(!Object.hasOwn(labels,id)||!bindable(k))return null;
  const previous=keys[id],conflict=slotFor(keys,k);
  keys[id]=k;
  if(conflict&&conflict!==id)keys[conflict]=previous;
  const assigned=labels[id]+' uses '+keyName(k)+'.';
  return conflict&&conflict!==id?assigned+' '+labels[conflict]+' moved to '+keyName(previous)+'.':assigned;
}
export function showKey(keys,id){return keyName(keys?.[id]||id);}
export function movementKeys(keys){
  return ['KeyW','KeyA','KeyS','KeyD'].map(id=>showKey(keys,id));
}
export function leftHandKeys(){
  return {...defaultKeys(),KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight',
    ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD',
    KeyJ:'Numpad1',KeyF:'Numpad2',KeyL:'Numpad3',KeyQ:'Numpad0',
    KeyV:'Numpad4',KeyT:'Numpad5',KeyE:'Numpad6',KeyC:'Numpad7',KeyR:'Numpad8',
    Space:'NumpadDecimal',Tab:'Numpad9',KeyZ:'NumpadAdd'};
}
export class KeyboardSetup{
  constructor(saved){
    this.draft=normalizeKeys(saved);this.pick='';this.message='';
  }
  click(cmd,arg){
    if(cmd==='bind'&&Object.hasOwn(labels,arg)){
      this.pick=this.pick===arg?'':arg;this.message='';
    }else if(cmd==='scheme'){
      this.draft=arg==='arrows'?leftHandKeys():defaultKeys();
      this.pick='';this.message='Layout selected. Choose Apply to keep the new keys.';
    }
  }
  capture(code){
    if(!this.pick)return;
    if(code==='Escape'){this.pick='';this.message='';return;}
    const change=changeKey(this.draft,this.pick,code);
    this.message=change||'That key is reserved. Try a letter, number, arrow, punctuation, Shift, Tab or Space.';
    if(change)this.pick='';
  }
  render(){
    const wait=this.pick;
    const group=([title,items])=>'<section><h3>'+title+'</h3>'+items.map(([id,label])=>{
      const code=this.draft[id],active=id===wait;
      return '<button class="binding'+(code===id?'':' changed')+'" data-do="bind-'+id+'" aria-pressed="'+active+'"><span>'+label+
        '</span><kbd>'+(active?'…':keyName(code))+'</kbd></button>';
    }).join('')+'</section>';
    return '<div class="key-editor">'+
      '<div class="key-header"><h2>Keyboard</h2><div><button data-do="scheme-standard">Defaults</button><button data-do="scheme-arrows">Arrows + numpad</button></div></div>'+
      '<p class="note">Select an action, then press a key. Assigning a key already in use swaps the two actions. Menu shortcuts stay fixed.</p>'+
      '<div class="key-columns">'+keyGroups.map(group).join('')+'</div>'+
      '<div class="key-dock"><p class="note" role="status">'+(wait?'Press a key for '+labels[wait]+'. Esc cancels. ':'')+
        (this.message||(!wait?'Changes apply to gameplay on this device.':''))+'</p>'+
      '<div><button class="choice" data-do="undo">Cancel</button><button class="choice primary" data-do="apply" '+(wait?'disabled':'')+'>Apply</button></div></div></div>';
  }
}
