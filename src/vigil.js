// A Vigil is one uninterrupted sequence of four rematches. The live run is
// deliberately separate from the pilgrimage save. Only a clear writes a
// time and the armor unlock, never an unfinished split or a temporary gift.
export const VIGIL=['hart','astral','avara','keeper'];
export const GIFTS={
  hart:{name:'Mirror of the Hart',text:'Spells and weapon techniques deal 25% more damage for the rest of the Vigil.'},
  astral:{name:'Wind underfoot',text:'Roll for 8 less stamina. Rolling through a hit restores 12 health.'},
  avara:{name:'Molten edge',text:'Light attacks, heavy attacks and counters deal 35% more damage and break poise 35% faster.'}
};
export const vigilReady=s=>VIGIL.every(id=>s.slain.includes(id));
export const hasGift=(g,id)=>g.duel?.vigil?.gifts.includes(id)??false;
export function beginVigil(){
  return {fights:[],gifts:[],ms:0,damage:0,parries:0};
}
export function splitVigil(duel){
  const {vigil,id,ms,parries,damage,won}=duel;
  vigil.fights.push({id,ms,parries,damage,won});
  vigil.ms+=ms;vigil.damage+=damage;vigil.parries+=parries;
  return won&&vigil.fights.length<VIGIL.length;
}
export function provisions(p,drink=false){
  return {
    hp:Math.min(p.maxHp,p.hp+(drink?Math.ceil(p.maxHp*.5):0)),
    fp:Math.min(p.maxFp,p.fp+(drink?24:0)),
    flasks:p.flasks
  };
}
