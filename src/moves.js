import {min,clamp} from './math.js';
import {guardianMove} from './guardians.js';
import {drakeMove} from './furnace.js';

export const attack=(kind,motion,wind,active,end,reach,power,angle,dash,extra={})=>({
  kind,motion,wind,active,duration:wind+active+end,reach,power,angle,dash,attack:true,...extra
});

// Advance a combatant's sequence and return a timed attack. The field guide
// passes a separate actor, so studying a move can never advance the live AI.
export function planMove(a,d,guided=false){
  const type=a.type==='savant'||a.type==='frost'?'oracle':a.type==='zealot'?'warden':a.type,s=a.series++;
  const special=guardianMove(a,s,d,attack);
  let ac;
  if(special)ac=special;
  else if(type==='drake'){
    ac=drakeMove(a,s,d,attack);
  }else if(type==='owl'){
    const wild=a.phase===2;
    if(wild&&s%4===0||!wild&&s%5===1){
      ac=attack('meridian','cast',1.123,2.52,.865,0,wild?1.26:1.04,0,0,{ray:true});
    }else if(d>7){
      if(s%3===0)ac=attack('pinions','cast',.884,.201,.73,0,.745,0,0,{ranged:wild?7:5});
      else ac=attack('dive','thrust',.944,.372,.696,4.27,1.22,.96,min(d-2.59,8.75),{unparryable:true});
    }else if(wild&&s%4===2){
      ac=attack('starfall','cast',.819,.235,.89,0,.874,1,0,{rain:7});
    }else if(s%3===2){
      ac=attack('talons','smash',1.091,.258,.841,4.32,1.19,1.42,1.74,{wave:.86,unparryable:true});
    }else ac=attack('wing','sweep',.76,.233,.689,4.31,.91,1.91,1.26,{stage:s%2});
  }else if(type==='hart'){
    const wild=a.phase===2;
    if(d>6.1){
      if(wild&&s%2===0)ac=attack('prism','cast',.853,.262,.739,0,.82,1,0,{ranged:5});
      else ac=attack('gore','thrust',.944,.293,.808,4.22,1.19,.778,min(9.27,d-2.55),{unparryable:true});
    }else if(s%3===0)ac=attack('stamp','smash',1.125,.222,.949,3.54,.99,1.09,1.12,{unparryable:true,wave:wild?1.25:.922});
    else if(wild&&s%3===2)ac=attack('shatter','cast',.819,.223,.982,0,.83,1.1,0,{rain:7});
    else ac=attack('toss','sweep',.63,.24,.673,4.06,1.025,1.752,1.44,{stage:s%2});
  }else if(type==='boss'){
    const enraged=a.phase===2;
    if(d>8.38){
      if(a.skillCd<=0&&s%2===0){
        ac=attack('barrage','cast',1.033,.25,.838,0,.81,.9,0,{ranged:enraged?5:3});a.skillCd=2.6;
      }else ac=attack('charge','thrust',.946,.414,.61,4.12,1,1.05,min(7.5,d-2.85));
    }else if(enraged&&s%5===3&&a.skillCd<=0){
      ac=attack('downpour','cast',.733,.182,.91,0,.86,1,0,{rain:6});a.skillCd=2.1;
    }else if(s%4===0){
      ac=attack('quake','smash',1.235,.226,.854,4.84,1.24,1.18,clamp(d-3,1.36,3.8),{wave:enraged?1.13:.88,unparryable:true});
    }else if(s%4===1){
      ac=attack('cleave','sweep',.81,.294,.443,5.1,.94,1.946,1.323,{combo:true});
    }else if(s%4===2){
      ac=attack('crush','swing',.58,.22,.71,4.88,.8,1.41,1.5,{stage:1});
    }else ac=attack('pillar','smash',.961,.251,.753,4.439,1.29,.91,2.77);
    if(enraged){ac.wind*=.88;ac.duration*=.918;ac.power*=1.096;}
  }else if(type==='mage'||type==='oracle'){
    const strong=type==='oracle';
    if(strong&&s%3===2){
      ac=attack('hail','cast',.786,.179,.86,0,.8,.9,0,{rain:5});
    }else if(d>3.1||s%3===1){
      ac=attack('bolt','cast',strong?.887:.996,.16,strong?.898:1.168,0,1,.99,0,{ranged:strong?3:1});
    }else ac=attack('bash','sweep',.63,.18,.52,3.14,.91,1.47,.685);
  }else if(type==='warden'){
    if(s%4===1||d>4.5)ac=attack('smash','smash',.897,.27,.754,3.15,1.219,1.046,clamp(d-1.6,.878,3.06));
    else if(s%4===3)ac=attack('reap','sweep',1.071,.265,.88,3.69,1.02,2.29,1.67,{wave:.86});
    else ac=attack('hew','swing',.774,.206,.573,a.reach,1,1.61,1.157,{stage:s%3,combo:s%4===2});
  }else if(type==='lancer'){
    ac=s%3===1?attack('sweep','sweep',.788,.263,.69,a.reach,.89,1.648,1.013):
      attack('thrust','thrust',.759,.185,.676,a.reach,1.12,.668,1.89);
  }else if(type==='raider'){
    ac=attack('slash','swing',s%2?.409:.548,.146,s%2?.521:.25,a.reach,1,1.344,.937,{stage:s%2,combo:s%2===0});
  }else if(s%3===2)ac=attack('chop','smash',.86,.239,.651,2.68,1.19,.998,1.2);
  else ac=attack('cut','swing',.68,.222,.615,a.reach,1,1.394,1.04,{stage:s%2});
  if(guided){ac.wind+=.18;ac.duration+=.34;}
  return ac;
}
