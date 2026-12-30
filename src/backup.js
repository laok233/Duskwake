import {normalizeSave} from './rules.js';
import {bells,lanterns} from './land.js';

// Settings stay on the device. Only permanent progress goes in a backup.
export const MAX_BACKUP_SIZE=65536;
export function exportSave(save){
  return JSON.stringify({game:'duskwake',save:normalizeSave(save)},null,2);
}
function equal(clean,raw){
  if(clean===raw)return true;
  if(!clean||!raw||typeof clean!=='object'||typeof raw!=='object'||Array.isArray(clean)!==Array.isArray(raw))return false;
  const keys=Object.keys(clean);
  return keys.length===Object.keys(raw).length&&keys.every(k=>Object.hasOwn(raw,k)&&equal(clean[k],raw[k]));
}
export function importSave(text){
  if(typeof text!=='string'||text.length>MAX_BACKUP_SIZE)throw Error('Invalid size');
  const data=JSON.parse(text);
  if(data?.game!=='duskwake'||data.save?.version!==1)throw Error('Unknown save format');
  // Backups predating rematches do not carry a records table.
  if(!Object.hasOwn(data.save,'records'))data.save.records={};
  if(!Object.hasOwn(data.save,'encounters'))data.save.encounters=[];
  // Earlier versions always ended in Daybreak.
  if(!Object.hasOwn(data.save,'stars'))data.save.stars=false;
  if(!Object.hasOwn(data.save,'courier'))data.save.courier=false;
  if(!Object.hasOwn(data.save,'sluice'))data.save.sluice=false;
  if(!Object.hasOwn(data.save,'pin'))data.save.pin=null;
  if(!Object.hasOwn(data.save,'armor'))data.save.armor='oath';
  const s=normalizeSave(data.save);
  // A local save can be recovered in part. Reject a damaged import entirely to
  // avoid silently replacing a good pilgrimage with a partially reset one.
  if(!equal(s,data.save))throw Error('Invalid save data');
  if(bells.some(b=>s.bells.includes(b.id)&&!s.slain.includes(b.warden))||
     lanterns.some(b=>s.lamps.includes(b.id)&&!s.slain.includes(b.warden))||
     (s.slain.includes('keeper')||s.shrines.includes('steps'))&&s.bells.length!==2||
     s.slain.includes('hart')&&s.lamps.length!==2||
     !s.visited&&(s.shrines.includes('deep')||s.lamps.length>0)||
     !s.bells.includes('east')&&(s.slain.includes('astral')||s.shrines.includes('snow')||s.shrines.includes('spire'))||
     !s.bells.includes('west')&&(s.sluice||s.slain.includes('olm')||s.shrines.includes('forge')||s.shrines.includes('anvil'))||
     !s.sluice&&(s.slain.includes('avara')||s.shrines.includes('anvil'))||
     s.cycle===1&&s.loot.includes('mantle')&&!s.slain.includes('avara')||
     s.cycle===1&&s.loot.includes('temper')&&!s.slain.includes('olm')||
     s.won&&!s.slain.includes('keeper'))throw Error('Missing quest progress');
  return s;
}
