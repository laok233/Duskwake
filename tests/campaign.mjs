import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {WEAPONS,FOES,SPELLS,isBoss} from '../src/rules.js';
import {dist,face,project,wrap} from '../src/math.js';
import {WX,waystone,ford,windFires,dispatch,stations,windDrops,windFoes,windPaths} from '../src/windland.js';
import {realm,hitch,FX,lift,cage,sluice,inKiln,cradle,raised} from '../src/land.js';
import {fireAngle} from '../src/furnace.js';
import {vaultSpace,edge,height,blocked,blocks,shrines,bells,gate,altar,hermit,drops,vanes,enemies,routes,PX,above,starwell,homeward,summit,AX,below,descent,ascent,portcullis,emberFont,lanterns} from '../src/land.js';

// Validate every authored path against the same objects the browser constructed.
export function checkNavigation(obstacles){
  blocks.splice(0,blocks.length,...obstacles);
  assert(blocks.length>100,'Expected the physical level, not just its landmarks');
  for(const p of enemies){
    assert(edge(p.x,p.z)>FOES[p.type].radius,'Enemy outside of land: '+p.id);
    assert(!blocked(p,p,FOES[p.type].radius),'Enemy inside scenery: '+p.id);
  }
  for(const {sx:x,sz:z,id} of shrines){
    assert(!blocked({x,z},{x,z},.372),'Respawn inside scenery: '+id);
  }
  for(const path of routes){
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i],a={x,z};
      if(bells.some(b=>dist(b,a)<1.9))continue;
      assert(!blocked(a,a,.365),'Trail intersects scenery at '+x+', '+z);
    }
  }
  const N=243,origin=120,cell=.45;
  const idx=(x,z)=>Math.round(x/cell+origin)+N*Math.round((12-z)/cell);
  const x=i=>(i%N-origin)*cell,z=i=>12-Math.floor(i/N)*cell;
  const field=new Uint8Array(N*310),at=idx(0,0);
  for(let i=0;i<field.length;i++){
    const p={x:x(i),z:z(i)};
    if(edge(p.x,p.z)<.57||blocked(p,p,.43))continue;
    field[i]=1;
  }
  function flood(open){
    const queue=[at],seen=new Uint8Array(field.length);
    seen[at]=1;
    for(let cursor=0;cursor<queue.length;cursor++){
      const p=queue[cursor];
      for(const q of [p-1,p+1,p-N,p+N]){
        if(!field[q]||seen[q]||!open&&Math.abs(x(q))<9&&z(q)<-64.4)continue;
        seen[q]=1;queue.push(q);
      }
    }
    const reachable=(point,range=1.86)=>queue.some(i=>(x(i)-point.x)**2+(z(i)-point.z)**2<=range*range);
    for(const o of [...drops.filter(o=>realm(o.x)==='march'),...bells,...vanes,hitch,waystone,lift,starwell,hermit,...shrines.slice(0,2),gate,descent,...enemies.filter(a=>realm(a.x)==='march'&&a.id!=='keeper')])
      assert(reachable(o),'Unreachable landmark: '+(o.id||o.name||'gate'));
    assert.equal(reachable(shrines[2]),open,'Bridge must be reachable exactly when open');
    assert.equal(reachable(altar),open,'Vault must be reachable exactly when open');
    return queue.length;
  }
  const explore=(x0,open)=>{
    const nodes=[{x:x0,z:0}],seen=new Set([x0]);
    for(let i=0;i<nodes.length;i++){
      const p=nodes[i];
      for(const [a,b] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){
        const x=p.x+a,z=p.z+b,key=x+z*1024;
        if(seen.has(key)||(x0===AX?vaultSpace(x,z):edge(x,z))<.54||!open&&z<(x0===FX?raised:-33.93)||blocked({x,z},{x,z},.392))continue;
        seen.add(key);nodes.push({x,z});
      }
    }
    const reachable=p=>nodes.some(o=>dist(o,p)<2);
    if(x0===WX){
      for(const o of [ford,dispatch,...windFires,...stations,...windFoes,...windDrops])
        assert(reachable(o),'Unreachable Windmere landmark: '+o.id);
      for(const road of windPaths)for(const [u,z] of road){
        const p={x:WX+u,z};
        assert(!blocked(p,p,.532),'Blocked bridle path: '+[u,z]);
      }
      return nodes.length;
    }
    if(x0===FX){
      for(const o of [cage,sluice,shrines[6],...drops.filter(o=>inKiln(o.x)),...enemies.filter(a=>inKiln(a.x)&&a.id!=='avara')])
        assert(reachable(o),'Unreachable forge landmark: '+o.id);
      assert.equal(reachable(shrines[7]),open,'The raised bridge must reach the Last Anvil');
      assert.equal(reachable(cradle),open,'The cradle must require the raised bridge');
      return nodes.length;
    }
    if(x0===PX){
      for(const o of [homeward,summit,...shrines.slice(4,6),...drops.filter(o=>above(o.x)),...enemies.filter(a=>above(a.x))])
        assert(reachable(o),'Unreachable mountain landmark: '+o.id);
      return nodes.length;
    }
    for(const o of [shrines[3],ascent,portcullis,...lanterns,...enemies.filter(a=>below(a.x)&&a.id!=='hart')])
      assert(reachable(o),'Unreachable archive landmark: '+o.id);
    assert.equal(reachable(emberFont),open,'Sanctuary must be reachable exactly when open');
    return nodes.length;
  };
  return {colliders:blocks.length,sealed:flood(false),open:flood(true),vaultSealed:explore(AX,false),vaultOpen:explore(AX,true),pass:explore(PX,true),kilnSealed:explore(FX,false),kilnOpen:explore(FX,true),windmere:explore(WX,true)};
}


// A deterministic playthrough. Movement, stamina, damage, loot, and encounters use
// exactly the public inputs. Nothing sets positions, timers, enemy health or drops.
export function campaign({trace=false,reverse=false,difficulty='standard',archive=false,rime=false,kiln=false,mere=false,courier=false,rematches=false,offers}={}){
  const g=new Game(undefined,{difficulty}),frames=[],hits=[],ledger=[],dives=[];
  const log=(...args)=>{if(trace)console.log(g.time.toFixed(2),...args);};
  const mark=label=>{
    const p=g.p;
    ledger.push([label,frames.length,+(p.x.toFixed(2)),+(p.z.toFixed(2)),p.hp,g.save.amber]);
    log(...ledger.at(-1));
  };
  function step(input={},press='',cmd,sub){
    frames.push({input,press,cmd,sub});
    if(cmd)g[cmd](sub);
    if(press)g.press(press,input.yaw);
    if(input.x||input.z)g.started=true;
    const old=g.p.hp;
    for(let i=0;i<10;i++)g.step(1/120,input);
    const events=g.drain();
    for(let e of events){
      if(e.type==='alert')log('Seen by',e.a.id);
      if(e.type==='damage'){
        hits.push(e.a.id);
        if(e.kind==='kestrel')dives.push(e.a.id);
        log('Hit',e.a.id,e.damage,e.a.hp);
      }
      if(e.type==='notice')log(e.text);
      if(e.type==='boss')mark('Boss '+e.stage);
    }
    if(old>g.p.hp)log('Hurt',g.p.hp,'HP');
    assert(!g.p.dead,'Death at '+JSON.stringify([g.p.x,g.p.z]));
  }
  function waitUntilReady(){
    for(let i=0;i<54&&g.p.action&&g.screen==='play';i++)step();
  }
  const action=(id,key)=>step({},'',id,key);
  const foe=()=>{
    const p=g.p;
    return g.foes.filter(a=>!a.dead&&a.alert&&!a.returning&&dist(a,p)<(isBoss(a)?40:16))
      .sort((a,b)=>dist(p,a)-dist(p,b))[0];
  };
  function fight(a){
    const p=g.p,yaw=face(p,a),d=dist(p,a),ac=a.action;
    const w=WEAPONS[p.weapon],canAim=!blocked(p,a,.018,true);
    const t=ac?.wind-ac?.t;
    let input={yaw},key='';
    if(!g.lock&&canAim)key='lock';
    const ray=g.hazards.find(h=>h.kind==='ray'&&!h.hit);
    const nearBeam=ray&&ray.delay-ray.t<.15&&dist(p,ray)<ray.radius&&
      Math.abs(Math.sin(face(ray,p)-ray.angle-ray.turn*.259))*dist(ray,p)<.73;
    const nearFire=ac?.breath&&!ac.scorched&&d>3.32&&d<16.43&&t<.14&&ac.t<ac.wind+ac.active&&
      Math.abs(wrap(face(a,p)-a.dir-fireAngle({...ac,t:ac.t+.179})))<.179+.51/d;
    const dangerous=g.hazards.some(h=>h.kind!=='ray'&&!h.hit&&(h.kind==='wave'?Math.abs(dist(h,p)-h.radius-1.6)<1.02:h.delay-h.t<.26&&dist(h,p)<h.radius+.23));
    const proj=g.projectiles.some(o=>!o.hero&&dist(o,p)<2.87);
    const close=d<=w.reach+.38;
    if(!p.action){
      if(nearFire&&p.st>=27)key='roll';
      else if(ac?.low&&t<-.05&&t>-.34&&p.st>=14)key='jump';
      else if(nearBeam&&p.st>=14)key='jump';
      else if(dangerous&&p.st>=24)key='roll';
      else if(ac?.attack&&!ac.ranged&&!ac.rain&&t<.254&&t>-.04&&d<ac.reach+.74){
        if(ac.wave&&p.st>=24)key='roll';
        else input.guard=t<.18;
      }else if(p.counter&&p.st>=11&&d<w.reach+.89)key='light';
      else if(proj)input.guard=true;
      else if(p.hp<p.maxHp*.47&&p.flasks&&(d>4||t<-.16||ac?.kind==='broken'))key='heal';
      else if(canAim&&d>5&&d<17&&p.fp>=SPELLS[g.save.spell].cost&&p.st>34&&!a.immune)key='cast';
      else if(close&&canAim&&!a.immune&&p.st>=w.stamina){
        if(p.st>=w.stamina+14&&(ac?.kind==='broken'||a.hp>=w.power*1.94&&(!ac||t>.53)))key='heavy';
        else key='light';
      }else if(!close||!canAim)input.z=-1;
      else if(p.st<25&&ac?.attack)input.z=1;
    }
    if(!canAim&&d>1.3)input.x=1;
    if(d>4.6&&!key&&!p.action){input.z=-1;input.run=p.st>49&&d>6;}
    step(input,key);
  }
  function go(x,z,range=1.2,engage=true){
    const dest={x,z};
    let budget=980;
    while(budget-->0){
      const p=g.p,a=foe(),d=dist(p,dest);
      if(a&&engage){if(p.riding&&!p.action)step({},'ride');else fight(a);continue;}
      if(g.lock){step({yaw:p.dir},'lock');continue;}
      if(d<=range&&!p.speed&&!p.action)return;
      if(p.hp<p.maxHp*.54&&p.flasks&&!p.action){step({},'heal');continue;}
      if(d<=range){step();continue;}
      let yaw=face(p,dest);
      for(const delta of [0,.45,-.45,.84,-.84,1.3,-1.3,1.63,-1.63,2.1,-2.1]){
        const to=project(p.x,p.z,yaw+delta,Math.min(d-range+.05,1.45));
        if(edge(to.x,to.z)>(p.riding?.72:.57)&&!blocked(p,to,p.riding?.55:.34)){
          yaw+=delta;break;
        }
      }
      step({yaw,z:-1,run:d>3.1});
    }
    const p=g.p;
    throw Error('Stuck on the way to '+[x,z]+', at '+[p.x,p.z,p.hp]+' pursuer '+[foe()?.id,foe()?.hp,foe()?.x,foe()?.z]);
  }
  function use(o,kind,range=1.55){
    go(o.x,o.z,range);
    g.updatePrompt();
    assert.equal(g.prompt?.kind,kind,'Expected '+kind+' at '+o.id+', found '+g.prompt?.kind);
    step({},'use');
    if(kind==='finish'&&archive&&rime){
      assert.equal(g.screen,'choice');action('chooseEnding',reverse?'stars':'dawn');
    }
    waitUntilReady();mark(o.id||kind);
  }
  function rest(index){
    const o=shrines[index];use(o,'rest',2);
    assert.equal(g.screen,'rest');
    for(let k of ['power','vigor','power','grace','power','vigor','power','grace']){
      action('upgrade',k);
    }
    action('setScreen','play');
    mark('Refresh '+o.id);
  }
  go(-3.9,-4.58,.96);go(-7.93,-5.54,.87);use(drops[0],'loot');
  go(-8.1,-11);
  go(-1,-13);
  go(.9,-21);
  use(hermit,'talk');
  assert(g.save.met);
  action('setScreen','play');
  rest(1);
  if(mere){
    // Play a full round of The last post from a new save. Stop at each
    // checkpoint, dismount in combat and gallop the long open stretches.
    const road=(...points)=>{
      for(const [x,z] of points){
        if(!g.p.riding&&!g.p.rideWait){step({},'ride');waitUntilReady();}
        go(WX+x,z,2.4);
      }
    };
    const letter=i=>{
      use(stations[i],'letter',2.2);assert.equal(g.screen,'dispatch');
      assert.equal(g.meta,stations[i].id);action('setScreen','play');
    };
    use(hitch,'fox',2);assert(g.p.riding);
    use(waystone,'passage',2.5);assert(g.mere&&g.p.riding);
    use(dispatch,'post',2.2);assert.equal(g.screen,'postmaster');
    action('setScreen','play');rest(8);
    const downs=()=>road([-6,-28],[-1,-43]);
    const abbey=()=>{
      downs();road([-17,-49],[-34,-60],[-57,-64],[-75,-77],[-79,-96],[-91,-103],[-100.6,-107]);
      letter(0);
    };
    const mill=()=>{
      downs();road([7,-53],[21,-62],[31,-75],[35,-90],[44,-103]);rest(9);
      road([55,-112],[71,-118],[87,-131],[96,-141]);letter(1);
    };
    (reverse?mill:abbey)();action('travel','meadow');(reverse?abbey:mill)();
    action('travel','village');road([40,-113],[27,-133],[27,-151],[17,-175],[4,-186]);
    rest(10);road([-7,-220],[-17,-232],[-18,-247]);letter(2);
    action('travel','meadow');const amber=g.save.amber;
    use(dispatch,'post',2.2);assert.equal(g.meta,'reward');
    assert.equal(g.save.amber,amber+390);assert(g.save.loot.includes('sash'));
    assert.equal(g.save.charm,'sash');action('setScreen','play');
    use(ford,'passage',2.3);assert(g.valley&&g.p.riding);
    for(const a of windFoes)assert(hits.includes(a.id),'Missed '+a.id);
    return {frames,ledger,save:structuredClone(g.save)};
  }
  if(courier){
    function redMill(){
      go(-10,-36);go(-17,-37);go(-24,-34);go(-29,-32);
      use(vanes[0],'vane',2);
    }
    function blueMill(){
      go(10,-36);go(17,-39);go(23,-44);go(30,-46);go(35,-50);
      go(39,-52);go(43,-52);use(vanes[1],'vane',1.8);
    }
    (reverse?blueMill:redMill)();action('travel','fork');
    (reverse?redMill:blueMill)();action('travel','fork');
    use(hermit,'talk');
    action('askCourier');action('repair');action('equip','kestrel');action('setScreen','play');
    assert(g.bird);assert.equal(g.save.charm,'kestrel');mark('Tallow');
  }
  function west(){
    go(-10,-36);go(-17,-37);go(-26,-42);go(-34,-46);
    use(bells[0],'bell',2.52);
    assert(g.save.bells.includes('west'));
  }
  function east(){
    go(10,-36);go(17,-39);go(23,-44);go(30,-46);go(35,-50);
    use(bells[1],'bell',2.55);
    assert(g.save.bells.includes('east'));
  }
  (reverse?east:west)();
  action('travel','fork');
  (reverse?west:east)();
  action('travel','fork');
  use(hermit,'talk');assert(g.save.knot);
  action('setScreen','play');
  rest(1);
  if(kiln){
    go(-10,-36);go(-17,-37);go(-26,-42);go(-34,-46);
    go(-35,-51);go(-35,-54);go(-36.9,-56);
    use(lift,'passage',2.2);assert(g.kiln);
    rest(6);go(FX,-18);
    const smithy=()=>{go(FX-13,-19);use(drops[10],'loot',1.7);go(FX,-19);};
    const wheel=()=>{go(FX+13,-19);use(sluice,'wheel',2);go(FX,-19);};
    (reverse?wheel:smithy)();
    (reverse?smithy:wheel)();
    assert(g.save.sluice&&g.save.loot.includes('temper'));
    go(FX,-25);go(FX,-49);rest(7);
    go(FX,-57);go(FX,-66);
    assert(g.save.slain.includes('avara')&&g.save.loot.includes('mantle'));
    action('equip','mantle');step({},'cast');waitUntilReady();assert(g.p.ward>0);
    action('equip','bolt');action('travel','fork');assert(!g.kiln);
    rest(1);
  }
  if(archive){
    go(-6,-30);
    use(descent,'passage',2.52);
    assert(g.underground);
    rest(3);
    go(AX,-14);go(AX,-22);
    function lamp(index){
      const o=lanterns[index];
      use(o,'lamp',2.19);
      assert(g.save.lamps.includes(o.id));
    }
    lamp(reverse?1:0);
    go(AX,-22);
    lamp(reverse?0:1);
    assert(g.deepOpen);
    go(AX,-23);go(AX,-31);
    action('travel','deep');
    rest(3);go(AX,-22);go(AX,-34);
    go(AX,-47);
    assert(g.save.slain.includes('hart'));
    use(emberFont,'ember',2.42);
    assert.equal(g.save.spell,'ember');
    action('travel','fork');
    assert(!g.underground);
    rest(1);
  }
  if(rime){
    go(10,-36);go(17,-39);go(23,-44);go(30,-46);go(35,-50);
    go(36,-53.42);go(34.15,-56,.57);go(35.86,-58.63,.66);
    use(starwell,'passage',2.2);assert(g.alpine);
    rest(4);
    const sign=reverse?1:-1;
    go(PX+4*sign,-8);go(PX+13*sign,-17);go(PX+14*sign,-22);
    use(drops[reverse?9:8],'loot',1.8);
    go(PX+13*sign,-27);go(PX+3*sign,-39);
    rest(5);go(PX,-51);go(PX,-60);
    assert(g.save.slain.includes('astral')&&g.save.loot.includes('pike'));
    action('equip','pike');
    action('travel','fork');assert(!g.alpine);
    rest(1);
  }
  go(0,-40);go(0,-55);go(0,-65);go(0,-73);rest(2);
  go(0,-90);
  assert(g.save.slain.includes('keeper'),'Boss should be down before the altar');
  use(altar,'finish',3.3);
  assert.equal(g.screen,'victory');assert(g.save.won);
  assert.equal(g.save.stars,archive&&rime&&reverse);
  assert(ledger.some(q=>q[0]==='Boss 2'));
  assert(hits.includes('salt')&&hits.includes('ash')&&hits.includes('keeper'));
  if(courier)assert(dives.length,'Tallow should have assisted in battle');
  const run={dives:dives.slice(),frames:frames.slice(),ledger:ledger.slice(),save:structuredClone(g.save),duels:[]};
  if(rematches){
    action('setScreen','play');action('travel','steps');
    use(shrines[2],'rest',2.2);
    for(const id of [...(kiln?['avara']:[]),...(archive?['hart']:[]),...(rime?['astral']:[]),'keeper']){
      action('beginDuel',id);assert.equal(g.duel.id,id);
      const start=frames.length;
      for(let budget=1500;budget>0&&g.screen==='play';budget--){
        if(g.duel?.ending)step();else fight(g.boss);
      }
      assert.equal(g.screen,'result');
      assert(g.meta.won&&g.save.records[id+'-'+difficulty]);
      assert.equal(g.save.amber,run.save.amber);
      // The command itself consumed the first 10 ticks. In the browser the
      // menu performs that command while paused, before tick zero.
      run.duels.push({id,frames:[{input:{}},...frames.slice(start)],ms:g.meta.ms,damage:g.meta.damage});
      action('setScreen','rest');
    }
    if(offers){
      assert.equal(offers.length,3);
      run.endurance=[];
      for(let i=0;i<4;i++){
        const id=['hart','astral','avara','keeper'][i];
        const cmd=i?'acceptGift':'beginDuel',key=i?offers[i-1]:'vigil';
        action(cmd,key);assert.equal(g.duel.id,id);
        const start=frames.length;
        for(let budget=1500;budget>0&&g.screen==='play';budget--){
          if(g.duel?.ending)step();else fight(g.boss);
        }
        assert.equal(g.screen,i===3?'result':'offering');
        const result=(g.duel||g.meta).vigil;
        assert(result.fights[i].won);
        assert.equal(g.save.amber,run.save.amber);
        run.endurance.push({id,key,frames:[{input:{}},...frames.slice(start)],data:structuredClone(result)});
      }
      assert(g.save.loot.includes('vigil'));
      assert.equal(g.save.records['vigil-'+difficulty].ms,g.meta.vigil.ms);
    }
  }
  return run;
}
