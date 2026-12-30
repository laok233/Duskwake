// A tap uses the normal attack clock. Keeping the button down holds the
// backswing before the first lunge, while target tracking and the world
// continue at their ordinary speed. Extra time always belongs to the swing.
export function windHeavy(ac,dt,held){
  if(ac.kind!=='heavy'||ac.running||ac.mounted||ac.jumpDuration||ac.committed)return dt;
  const brace=.621*ac.wind;
  if(ac.t+dt<brace)return dt;
  if(held){
    const limit=1.48*ac.wind;
    const left=limit-(ac.charging||0);
    const spent=Math.min(left,Math.max(0,ac.t+dt-brace));
    ac.charging=(ac.charging||0)+spent;
    ac.draw=Math.min(1,ac.charging/limit);
    dt-=spent;
    if(ac.draw<1-1e-8)return Math.max(0,dt);
    ac.draw=1;
  }
  ac.committed=true;
  const fraction=ac.draw||0;
  if(fraction>0){
    // Full commitment has a larger poise payoff than an early release.
    ac.power*=1+.59*fraction+(fraction===1?.18:0);
    ac.poise*=1+.65*fraction+(fraction===1?.25:0);
    ac.dash+=.82*fraction;
  }
  return Math.max(0,dt);
}
