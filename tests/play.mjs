import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {checkNavigation,campaign} from './campaign.mjs';
import {compatibility} from './compatibility.mjs';
import {SAVE_ID} from '../src/rules.js';

execFileSync(process.execPath,['tools/build.mjs','--test'],{stdio:'inherit'});
const server=spawn(process.execPath,['tools/serve.mjs'],{env:{...process.env,GAME_DIR:'test-dist',HOST:'127.0.0.1',PORT:'0'},stdio:['ignore','pipe','inherit']});
let browser;
const errors=[];
const ready=page=>page.waitForFunction(()=>window.qa&&document.body.dataset.ready==='true',null,{timeout:60000});
const press=(page,key)=>page.keyboard.press(key);
const click=(page,selector)=>page.locator(selector).first().click({timeout:6000});
async function open(url,w=1280,h=720,touch=false){
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch});
  page.on('console',m=>{if(m.type()==='error'||/unavailable|shader error/i.test(m.text()))errors.push(m.text());});
  page.on('pageerror',err=>errors.push(err.stack));
  page.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url());});
  await page.addInitScript(()=>{
    if(!localStorage.getItem('duskwake-options-1'))localStorage.setItem('duskwake-options-1',JSON.stringify({quality:'light'}));
    window.pad=null;
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.pad?[window.pad]:[]});
  });
  await page.goto(url);await ready(page);
  return page;
}
try{
  const [message]=await once(server.stdout,'data');
  const port=String(message).match(/port (\d+)/)[1],url='http://127.0.0.1:'+port+'/';
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']
  });
  const page=await open(url);
  const evaluate=(fn,args)=>page.evaluate(fn,args);
  const expectScreen=async screen=>assert.equal(await evaluate(()=>qa.g.screen),screen);
  const obstacles=await evaluate(()=>{qa.pause();return qa.blocks;});
  console.log('Walkable cells and colliders',checkNavigation(obstacles));
  // Switching levels of detail must restore the exact original grid,
  // keep every point of the cape posed, and avoid changing the simulation.
  const detail=await evaluate(()=>{
    const {g,r,models}=qa,model=models.get('hero'),time=g.time;
    const pass=light=>{
      qa.render(.016,light);
      const cloth=model.cloak.geometry,a=cloth.attributes.position;
      const tree=r.world.children.find(o=>o.userData.kind==='wood');
      const banner=r.fx.children.find(o=>o.userData.banner);
      const bell=qa.fx.env.ringing.last.userData;
      return {
        lightweight:r.lightweight,cloth:a.count,hem:a.getY(a.count-1),
        finite:a.array.every(Number.isFinite),posed:Math.abs(a.getZ(a.count-1))>.04,
        tree:tree.geometry.index.count,banner:banner.geometry.index.count,
        blade:model.weapon.geometry.index.count,outline:bell.outline.visible,
        time:g.time-time
      };
    };
    return [pass(true),pass(false),pass(true)];
  });
  assert.deepEqual(detail[2],detail[0]);
  for(const key of ['cloth','tree','banner','blade'])assert(detail[0][key]<detail[1][key],key);
  for(const item of detail){
    assert(item.posed&&item.finite&&item.hem<-.33);
    assert.equal(item.outline,item.lightweight);assert.equal(item.time,0);
  }
  console.log('Graphics changes preserved poses, landmarks and the game clock.');
  let replay;
  for(let rime of [false,true])for(let archive of [false,true])for(let difficulty of ['standard','story'])for(let reverse of [false,true]){
    const result=campaign({archive,rime,difficulty,reverse,rematches:!reverse});
    console.log('Victory',difficulty,reverse?'east first':'west first',archive?'with Archive':'main quest',rime?'via Rimewatch':'',result.save.counters.kills,'kills');
  }
  for(const difficulty of ['standard','story'])for(const reverse of [false,true]){
    const solo=campaign({difficulty,reverse,kiln:true,rematches:true});
    assert(solo.save.slain.includes('avara')&&solo.save.loot.includes('temper'));
    console.log('Solo Kiln victory',difficulty,reverse?'wheel first':'smith first');
    const offers=reverse?['spring','gift','spring']:['gift','gift','gift'];
    const result=campaign({archive:true,rime:true,kiln:true,difficulty,reverse,courier:true,rematches:true,offers});
    assert.equal(result.endurance.length,4);
    for(const boss of ['avara','hart','astral','keeper'])assert(result.dives.includes(boss));
    if(difficulty==='standard'&&!reverse)replay=result;
    console.log('Courier victory',difficulty,reverse?'blue first':'red first',result.dives.length,'dive hits');
  }
  // Replay inputs on a fresh WebGL scene using the same fixed timestep. Draw at
  // every milestone and throughout all four fights. Do not fast-forward the rules.
  const playWebGL=({frames,ledger})=>{
    const {g}=qa;
    const marks=new Set(ledger.map(m=>m[1]));
    const out=[],letters=[];let altarSave,delivered=false;
    const fonts=document.fonts.check('16px Cinzel')&&document.fonts.check('16px Garamond');
    if(!fonts)throw Error('Local fonts missing');
    for(let n=0;n<frames.length;n++){
      const {input,press,cmd,sub}=frames[n];
      if(cmd==='chooseEnding')altarSave=structuredClone(g.save);
      if(cmd)g[cmd](sub);
      if(press)g.press(press,input.yaw);
      if(input.x||input.z)g.started=true;
      for(let j=0;j<10;j++)g.step(1/120,input);
      qa.flush();qa.orbit.update(1/12,g.time+2);
      if(g.p.dead)throw Error('Unexpected defeat at tick '+n);
      if((marks.has(n+1)||n%120===0||g.battle&&n%48===0)&&g.screen==='play'){
        qa.render(1/12,true);
        const camera=qa.r.cam;
        if(!camera.matrixWorld.elements.every(Number.isFinite))throw Error('Nonfinite view at tick '+n);
        if(qa.r.gl.info.render.triangles<1000)throw Error('Missing world at tick '+n);
      }
      if(marks.has(n+1)){
        out.push([n+1,g.p.hp,g.save.amber]);
        if(g.screen==='dispatch')letters.push(document.querySelector('.page-dispatch h2')?.textContent);
        if(g.screen==='postmaster'&&g.meta==='reward')delivered=document.querySelector('.page-postmaster')?.textContent.includes('390 amber');
      }
    }
    return {out,letters,delivered,altarSave,save:g.save,title:document.querySelector('.page-victory h2')?.textContent};
  };
  const played=await evaluate(playWebGL,replay);
  assert.equal(played.title,'Daybreak');
  assert.deepEqual(played.out,replay.ledger.map(m=>[m[1],m[4],m[5]]));
  assert.deepEqual(played.save,replay.save);
  console.log('WebGL replay matched every checkpoint, all four bosses, and the final screen.');
  assert(await evaluate(key=>JSON.parse(localStorage.getItem(key)).won,SAVE_ID));
  // Test session persistence by loading an entirely new scene.
  await page.reload();await ready(page);await evaluate(()=>qa.pause());
  assert.deepEqual(await evaluate(()=>[qa.g.save.checkpoint,qa.g.save.won,qa.g.save.spell,qa.g.boss.dead]),['steps',true,'ember',true]);
  assert(await evaluate(()=>qa.g.bird&&qa.g.save.charm==='kestrel'));
  const key=k=>press(page,k),button=id=>click(page,'#overlay [data-do="'+id+'"]');
  assert(await evaluate(()=>qa.g.save.sluice&&qa.g.save.loot.includes('temper')&&qa.g.save.loot.includes('mantle')));
  await key('2');assert.equal(await evaluate(()=>qa.g.save.spell),'mantle');
  await key('c');await evaluate(()=>qa.update(.9));
  assert(await evaluate(()=>qa.g.p.ward>14&&!document.getElementById('ward').hidden&&document.querySelector('.spell.warded')?.dataset.spell==='mantle'));
  await key('2');await key('2');assert.equal(await evaluate(()=>qa.g.save.spell),'ember');
  await key('e');await evaluate(()=>qa.flush());await expectScreen('rest');
  assert.equal(await evaluate(()=>qa.g.p.ward),0);
  const playFight=frames=>evaluate(frames=>{
      const g=qa.g;qa.flush();qa.render(.016,true);
      for(let i=0;i<frames.length;i++){
        const {input,press}=frames[i];
        if(press)g.press(press,input.yaw);
        for(let j=0;j<10;j++)g.step(1/120,input);
        qa.flush();qa.orbit.update(1/12,g.time+2);
        if(i%60===0&&g.screen==='play')qa.render(1/12,true);
      }
      return [g.meta?.ms,g.meta?.damage,g.save.amber,g.meta?.won];
    },frames);
  for(const {id,frames,ms,damage} of replay.duels){
    await button('duels');await expectScreen('duels');await button('duel-'+id);await expectScreen('play');
    const actual=await playFight(frames);
    assert.deepEqual(actual,[ms,damage,replay.save.amber,true]);
    await expectScreen('result');assert.match(await page.locator('.page-result').innerText(),/New best time/);
    await button('rest');await expectScreen('rest');
    console.log('Rematch replay',id,ms,'ms,',damage,'damage');
  }
  const before=await evaluate(()=>structuredClone(qa.g.save));
  await button('duels');await button('vigil');await expectScreen('vigil');
  await button('duel-vigil');await expectScreen('play');
  await key('Escape');await button('abandon');await expectScreen('retreat');
  await key('Escape');await expectScreen('play');
  await key('Escape');await button('settings');
  assert(await page.locator('[data-do="opt-difficulty"]').isDisabled());
  await key('Escape');
  for(const {id,frames,key:choice,data} of replay.endurance){
    if(choice!=='vigil'){
      await key('Escape');await expectScreen('retreat');
      await key('Escape');await expectScreen('offering');
      await key('m');await expectScreen('offering');
      await button('take-'+choice);
    }
    await expectScreen('play');
    assert.equal(await evaluate(()=>qa.g.duel.id),id);
    await playFight(frames);
    await expectScreen(id==='keeper'?'result':'offering');
    assert.deepEqual(await evaluate(()=>(qa.g.duel||qa.g.meta).vigil),data);
    assert.equal(await page.locator('.vigil-path .cleared').count(),data.fights.length);
  }
  const after=await evaluate(()=>structuredClone(qa.g.save));
  assert.deepEqual({...after,loot:before.loot,records:before.records},before);
  assert.deepEqual(after.loot,[...before.loot,'vigil']);
  assert.deepEqual({...after.records,'vigil-standard':undefined},{...before.records,'vigil-standard':undefined});
  assert.equal(after.records['vigil-standard'].ms,replay.endurance[3].data.ms);
  await button('reward');await expectScreen('armory');
  await button('wear');await key('Escape');await evaluate(()=>qa.update(.1));
  assert.deepEqual(await evaluate(()=>[qa.g.save.armor,qa.models.get('hero').armor]),['vigil','vigil']);
  await key('e');await evaluate(()=>qa.flush());await expectScreen('rest');
  console.log('Long Vigil completed and Vesper mail equipped on the returned character.');
  await button('duels');await button('duel-hart');await evaluate(()=>qa.flush());
  await key('Escape');await button('leave');await expectScreen('rest');
  await button('play');
  // Return to the real pre-toll checkpoint and run from it to the choir.
  // Leave the choice once, then take the other path through the UI.
  assert(played.altarSave?.slain.includes('keeper')&&!played.altarSave.won);
  await evaluate(altarSave=>{
    const {g}=qa;
    g.restore(altarSave);qa.flush();
    for(let i=0;i<1200&&g.p.z> -114.12;i++)g.step(1/120,{z:-1,run:true,yaw:0});
    qa.update(.27);
  },played.altarSave);
  assert.equal(await evaluate(()=>qa.g.prompt?.kind),'finish');
  await key('e');await evaluate(()=>qa.flush());await expectScreen('choice');
  await button('play');assert.equal(await evaluate(()=>qa.g.save.won),false);
  await key('e');await evaluate(()=>qa.flush());await button('ending-stars');
  await evaluate(()=>qa.update(1.71));await expectScreen('play');
  assert(await evaluate(()=>qa.g.night&&qa.sound.north&&qa.g.p.action.stars));
  await evaluate(()=>qa.update(1.92));await expectScreen('victory');
  assert.equal(await page.locator('.page-victory h2').textContent(),'Star Tide');
  assert(await evaluate(key=>JSON.parse(localStorage.getItem(key)).stars,SAVE_ID));
  await button('play');
  await key('Escape');await expectScreen('pause');
  await button('journal');assert.match(await page.locator('.page-journal').innerText(),/The first tide/);
  await button('pause');await expectScreen('pause');
  console.log('Both ending paths, cancelling the final choice and the epilogue passed.');
  // The field guide must use a separate model, action and playhead while the
  // world is paused. Check the real sampled bosses and their home locations.
  const snapshot=()=>evaluate(()=>JSON.stringify([qa.g.time,qa.g.save,
    qa.g.foes.map(a=>[a.id,a.x,a.z,a.hp,a.dead,a.series,a.action?.t])]));
  const beforeStudy=await snapshot();
  await button('guide');await expectScreen('guide');
  for(const id of ['hart','astral','avara','keeper']){
    await button('catalog');await expectScreen('catalog');await button('record-'+id);
    await expectScreen('guide');
    const result=await evaluate(()=>{
      const studio=qa.menu.studio;
      let solid=0;
      for(let i=3;i<studio.pixels.length;i+=4)solid+=studio.pixels[i]>0?1:0;
      return [qa.menu.foe,solid,studio.study.move.kind,studio.current!==qa.models.get(qa.menu.foe)];
    });
    assert.equal(result[0],id);assert(result[1]>8000&&result[1]<210000);
    assert(result[2]&&result[3]);
  }
  await button('motion-next');
  assert.match(await page.locator('.gesture').innerText(),/Great cleave/);
  await key('e');assert.equal(await evaluate(()=>qa.menu.foe),'loner');
  await key('q');assert.equal(await evaluate(()=>qa.menu.foe),'keeper');
  await button('rehearse');await page.waitForFunction(()=>qa.menu.studio.fraction>.033);
  await key('Space');assert.equal(await evaluate(()=>qa.menu.studio.playing),false);
  await page.locator('#tempo').focus();await key('End');
  assert.match(await page.locator('#motion-phase').innerText(),/Recovery/);
  await key('Home');assert.match(await page.locator('#motion-phase').innerText(),/Windup/);
  assert.equal(await snapshot(),beforeStudy);
  await button('catalog');await button('record-avara');await button('track');await expectScreen('map');
  assert.deepEqual(await evaluate(()=>[qa.menu.atlasZone,qa.g.pin]),['kiln',{x:1080,z:-86}]);
  await button('unpin');await button('pause');
  console.log('Field guide, playhead, page navigation and boss pins passed.');
  await button('cycle');await expectScreen('confirm');await button('next');await expectScreen('play');
  assert.equal(await evaluate(()=>qa.g.save.cycle),2);
  assert.equal(await evaluate(()=>qa.g.save.stars),false);
  // Inspect the same 3D meshes used in the field. The model and stats must
  // only change in play after the player selects Equip.
  await key('i');await button('armory');await expectScreen('armory');
  const chest=()=>evaluate(()=>{
    const pixels=qa.menu.studio.pixels;
    let opaque=0;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i])opaque++;
    return [qa.menu.studio.current.armor,qa.g.p.armor,opaque];
  });
  const sizes=new Set();
  for(const id of ['oath','pyre','brine','glass','vigil','astral']){
    await button('look-'+id);
    const [kit,equipped,n]=await chest();
    assert.equal(kit,id);assert.equal(equipped,'oath');assert(n>12000&&n<210000);
    assert(await page.locator('.outfits [data-do="look-'+id+'"][aria-pressed=true]').count());
    sizes.add(n);
  }
  assert.equal(sizes.size,6);
  const c=await page.locator('#dress').boundingBox();
  const turn=await evaluate(()=>qa.menu.studio.angle);
  await page.mouse.move(c.x+c.width*.3,c.y+c.height*.5);await page.mouse.down();
  await page.mouse.move(c.x+c.width*.62,c.y+c.height*.5,{steps:2});await page.mouse.up();
  await page.waitForFunction(()=>!qa.menu.studio.queued);
  assert.notEqual(await evaluate(()=>qa.menu.studio.angle),turn);
  await button('turn-left');await button('wear');await key('Escape');
  await evaluate(()=>qa.update(.07));
  assert.deepEqual(await evaluate(()=>[qa.g.save.armor,qa.models.get('hero').armor]),['astral','astral']);
  console.log('All six armor previews, rotation and the equipped rig passed.');
  await key('Escape');await button('settings');
  await button('opt-difficulty');assert(await evaluate(()=>qa.g.guided));await button('opt-difficulty');
  await button('opt-numbers');await button('opt-mute');
  const pendingDownload=page.waitForEvent('download');await button('export');
  const download=await pendingDownload;
  assert.match(download.suggestedFilename(),/^Duskwake-P2-Lv\d+.*\.json$/);
  const chunks=[];
  for await(const chunk of await download.createReadStream())chunks.push(chunk);
  const saveFile=Buffer.concat(chunks);
  assert.deepEqual(JSON.parse(saveFile).save,await evaluate(()=>qa.g.save));
  await button('new');await button('pause');await expectScreen('pause');
  assert.equal(await evaluate(()=>qa.g.save.cycle),2);
  await button('settings');await button('new');await button('reset');
  await expectScreen('play');
  await evaluate(()=>{qa.flush();qa.update(.1);});
  assert.equal(await evaluate(()=>qa.g.save.cycle),1);
  // Import the previous cycle into a new save. Verify both cancellation
  // paths and make sure only explicit confirmation replaces the current slot.
  await key('Escape');await button('settings');
  const upload=async buffer=>{
    const incoming=page.waitForEvent('filechooser');await button('import');
    await (await incoming).setFiles({name:'save.json',mimeType:'application/json',buffer});
  };
  await upload(Buffer.from('{}'));await page.locator('#file-note.error').waitFor();
  assert.equal(await evaluate(()=>qa.g.save.cycle),1);
  await upload(saveFile);await page.locator('[data-do="restore"]').waitFor();await expectScreen('confirm');
  await button('settings');assert.equal(await evaluate(()=>qa.g.save.cycle),1);
  await upload(saveFile);await button('restore');await expectScreen('play');await evaluate(()=>qa.flush());
  assert.deepEqual(await evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_ID),JSON.parse(saveFile).save);
  await evaluate(()=>qa.update(.04));
  assert.equal(await evaluate(()=>qa.models.get('hero').armor),'astral');
  await key('Escape');await button('settings');await button('new');await button('reset');
  await evaluate(()=>{qa.flush();qa.update(.1);});
  console.log('Save download, invalid import, cancellation, confirmation and restoration passed.');
  await key('m');await expectScreen('map');
  await page.locator('#atlas').click();
  assert.ok(await evaluate(()=>qa.g.pin));await page.locator('#atlas').click();assert.equal(await evaluate(()=>qa.g.pin),null);
  await key('w');await key('Enter');
  const pin=await evaluate(()=>{qa.flush();return qa.g.pin;});
  assert(pin.z< -56);
  assert.deepEqual(await evaluate(k=>JSON.parse(localStorage.getItem(k)).pin,SAVE_ID),pin);
  await button('unpin');assert.equal(await evaluate(()=>qa.g.pin),null);
  await evaluate(()=>{qa.g.save.visited=true;qa.g.save.bells.push('east');qa.menu.show();});
  await key('e');assert.match(await page.locator('.page-map h2').innerText(),/Drowned Archive/);
  await key('q');await key('q');assert.match(await page.locator('.page-map h2').innerText(),/Rimewatch/);
  await key('w');await key('Enter');
  assert(await evaluate(()=>qa.g.pin.x===-540));
  await button('atlas-march');assert.match(await page.locator('#pin-info').innerText(),/Rimewatch/);
  await button('unpin');await evaluate(()=>{qa.g.save.visited=false;qa.g.save.bells=[];});
  await key('i');await expectScreen('satchel');
  await key('h');await expectScreen('help');
  await button('switch-layout');assert.match(await page.locator('.controls').innerText(),/Right stick/);
  await key('Escape');await expectScreen('play');
  await page.waitForFunction(()=>Object.keys(qa.sound.buffers).length===10,null,{timeout:25000});
  assert.deepEqual(await evaluate(()=>[qa.sound.ctx.state,qa.o.mute]),['running',true]);
  assert.equal(await page.locator('#hp span').textContent(),'126 / 126');
  console.log('Menus, settings, pins, saving, reset, new cycle and audio passed.');
  // Check each transaction in Laine's quest with actual interaction keys and
  // menu buttons. The full route through the windmills was played above.
  const approach=async (x,z)=>{
    await evaluate(([x,z])=>{qa.warp(x,z);qa.update(.1);},[x,z]);
    await key('e');await evaluate(()=>qa.flush());
  };
  await evaluate(()=>qa.g.foes.forEach(a=>a.dead=true));
  await approach(2.74,-28.27);await expectScreen('dialogue');
  await button('courier');await expectScreen('courier');
  await button('mark-ashVane');await expectScreen('map');
  assert.deepEqual(await evaluate(()=>qa.g.pin),{x:-32,z:-31.2});
  await key('Escape');await approach(-30.8,-32.1);
  assert.equal(await evaluate(()=>qa.g.pin),null);
  await key('Escape');await button('journal');await expectScreen('journal');
  assert(await page.locator('[data-do="mark-ashVane"]').isDisabled());
  await button('mark-saltVane');await expectScreen('map');
  await key('Escape');await approach(45.33,-51.8);
  assert(await evaluate(()=>qa.g.repairReady&&!qa.g.pin));
  await approach(2.74,-28.27);await button('courier');await button('repair');
  assert.match(await page.locator('.page-courier').innerText(),/Courier’s whistle/);
  await button('summon');await expectScreen('play');await evaluate(()=>qa.update(.28));
  assert(await evaluate(k=>qa.g.bird&&JSON.parse(localStorage.getItem(k)).charm==='kestrel',SAVE_ID));
  assert(await page.locator('#plumes').isVisible());
  await key('i');await button('gear-kestrel');await key('Escape');
  await evaluate(()=>qa.update(.11));
  assert(await evaluate(()=>!qa.g.bird));assert(await page.locator('#plumes').isHidden());
  await evaluate(()=>{qa.g.reset();qa.flush();qa.update(.1);});
  console.log('Windmill directions, journal, repairs, summons, save and dismissal passed.');
  const advance=sec=>evaluate(s=>{qa.update(s,qa.controls.sample(.016));return qa.g.p.action?.kind;},sec);
  await key('h');await button('keys');await expectScreen('keys');
  await button('bind-Space');await key('m');await expectScreen('keys');
  assert.match(await page.locator('.key-dock').innerText(),/reserved/);
  assert(await page.locator('[data-do="apply"]').isDisabled());
  await key('f');assert.equal(await page.locator('[data-do="bind-KeyF"] kbd').textContent(),'Space');
  await button('bind-KeyR');await key('Escape');await expectScreen('keys');
  await button('apply');await expectScreen('help');
  await key('Escape');await expectScreen('play');
  await key('f');assert.equal(await advance(.12),'roll');await advance(1.05);
  await page.keyboard.down('Space');assert.equal(await advance(.61),'heavy');
  assert(await evaluate(()=>qa.g.p.action.draw>.41&&document.querySelector('.sword').classList.contains('winding')));
  await page.keyboard.up('Space');await advance(.093);
  assert(await evaluate(()=>qa.g.p.action.committed&&qa.g.p.action.draw<.61));
  await advance(1.09);
  assert(!await evaluate(()=>document.querySelector('.sword').classList.contains('winding')));
  await key('h');await button('keys');await button('scheme-arrows');await button('apply');
  await key('Escape');await advance(.1);
  assert.equal(await page.locator('#slots .spell kbd').textContent(),'N7');
  assert.equal(await page.locator('#technique kbd').textContent(),'N5');
  assert.equal(await evaluate(()=>JSON.parse(localStorage.getItem('duskwake-options-1')).bindings.KeyW),'ArrowUp');
  await page.reload();await ready(page);await evaluate(()=>qa.pause());
  assert.equal(await evaluate(()=>qa.o.bindings.KeyW),'ArrowUp');
  await page.keyboard.down('ArrowUp');await advance(.54);await page.keyboard.up('ArrowUp');
  assert(await evaluate(()=>qa.g.p.z<-1.8));
  await key('Numpad1');assert.equal(await advance(.11),'light');
  await key('m');await expectScreen('map');
  const beforeAim=await evaluate(()=>qa.menu.atlas.at.y);
  await key('w');assert(await evaluate(()=>qa.menu.atlas.at.y)<beforeAim);
  await key('h');await button('keys');await button('scheme-standard');await button('undo');
  assert.equal(await evaluate(()=>qa.o.bindings.KeyW),'ArrowUp');
  await button('keys');await button('scheme-standard');await button('apply');await key('Escape');
  await evaluate(()=>{qa.g.reset();qa.flush();qa.update(.1);});
  console.log('Keyboard swaps, reserved keys, cancellation, reload, prompts and fixed map shortcuts passed.');
  await evaluate(()=>{qa.warp(5.24,-33.108,1.48);qa.update(.075);});
  assert.equal(await evaluate(()=>qa.g.prompt.kind),'fox');
  await key('e');await advance(.61);
  assert(await evaluate(()=>qa.fox.unit.visible&&qa.g.p.saddle===1&&qa.g.p.riding));
  assert.equal(await page.locator('#ride kbd').textContent(),'Z');
  await key('z');await advance(.51);assert(await evaluate(()=>!qa.g.p.riding&&!qa.fox.unit.visible));
  await click(page,'#ride');await advance(.56);
  assert(await evaluate(()=>qa.g.p.riding));
  await evaluate(()=>{
    qa.warp(0,0);qa.update(.69,{z:-1,yaw:0,run:true});
    qa.g.press('jump');qa.update(.367,{z:-1,run:true,yaw:0});
    if(!qa.g.p.air||qa.g.p.speed<13)throw Error('Missing riding leap');
    for(const light of [true,false,true]){
      qa.render(.016,light);
      qa.fox.unit.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid mount transform');});
    }
    qa.g.reset();qa.flush();qa.update(.1);
  });
  assert(await page.locator('#ride').isHidden());
  console.log('First ride, dismounting, recall, gallop, jump and mounted rig detail passed.');
  await page.keyboard.down('w');await advance(.52);await page.keyboard.up('w');await advance(.23);
  assert(await evaluate(()=>qa.g.p.z<-1.8));
  await page.mouse.move(712,347);await page.mouse.down();await page.mouse.move(782,342,{steps:2});await page.mouse.up();await advance(.25);
  assert(await evaluate(()=>qa.orbit.yaw>.12&&!qa.g.p.action));
  await page.mouse.click(512,328);assert.equal(await advance(.06),'light');await advance(.72);
  await page.mouse.down({button:'right'});await advance(.16);
  assert(await evaluate(()=>qa.g.p.block));await page.mouse.up({button:'right'});await advance(.4);
  await key('f');assert.equal(await advance(.1),'heavy');await advance(1.38);
  await key('Space');assert.equal(await advance(.09),'roll');await advance(1.03);
  await key('v');assert.equal(await advance(.13),'jump');await advance(1.3);
  await evaluate(()=>{qa.g.spawn(false);qa.flush();qa.warp(2,-3.45);qa.update(.01);});
  await key('e');await evaluate(()=>qa.flush());await expectScreen('rest');
  await button('map');await button('rest');await expectScreen('rest');
  await button('play');
  await evaluate(()=>{qa.g.spawn(false);qa.flush();qa.update(0);});
  await key('q');await advance(.1);assert.equal(await evaluate(()=>qa.g.lock),'loner');
  await key('c');assert.equal(await advance(.14),'cast');await advance(1.37);
  assert.equal(await evaluate(()=>qa.g.p.fp),53);
  await key('t');assert.equal(await advance(.12),'technique');await advance(1.43);
  assert.equal(await evaluate(()=>qa.g.p.fp),29);
  assert.match(await page.locator('#technique').innerText(),/Dawn arc/);
  await evaluate(()=>{qa.g.spawn(false);qa.flush();qa.update(.05);});
  await click(page,'#technique');assert.equal(await advance(.12),'technique');await advance(1.43);
  await key('g');await advance(.05);assert(await page.locator('#hud').evaluate(el=>el.classList.contains('hidden')));
  await key('g');
  const pad=async (buttons=[],axes=[0,0,0,0])=>evaluate(({buttons,axes})=>{
    window.pad={buttons:Array.from({length:17},(_,i)=>({pressed:buttons.includes(i)})),axes};
    const controls=qa.controls.sample(.016);qa.update(.083,controls);
    return [qa.g.p.action?.kind,qa.controls.displayMode,controls.z,qa.g.screen];
  },{buttons,axes});
  await evaluate(()=>{qa.g.save.loot.push('reins');qa.update(.01);});
  assert.equal((await pad([0,4]))[0],'mount');await pad();await advance(.61);
  assert(await evaluate(()=>qa.g.p.riding));
  await pad([0,4]);await pad();await advance(.28);
  assert(!await evaluate(()=>qa.g.p.riding));
  assert.equal((await pad([8]))[3],'map');
  await pad([],[0,-1,0,0]);await pad([0]);
  assert(await evaluate(()=>qa.g.pin?.z<0));await pad();await pad([0]);
  assert.equal(await evaluate(()=>qa.g.pin),null);
  await pad();assert.equal((await pad([8]))[3],'play');await pad();
  assert.equal((await pad([3,4]))[0],'technique');
  await pad();await advance(1.55);
  assert.equal(await evaluate(()=>qa.g.p.fp),27);
  await evaluate(()=>{qa.g.spawn(false);qa.flush();qa.update(.1);});
  assert.equal((await pad([7]))[0],'heavy');
  await advance(.93);assert.equal(await evaluate(()=>qa.g.p.action.draw),1);
  await pad();await advance(.97);assert.equal(await evaluate(()=>qa.g.p.action),null);
  await evaluate(()=>{qa.g.spawn(false);qa.flush();qa.update(.1);});
  assert.deepEqual((await pad([5],[0,-1,0,0])).slice(0,3),['light','pad',-1]);
  await pad();assert.equal((await pad([9]))[3],'pause');await pad();
  await pad([13]);assert(await page.locator('#overlay :focus').count());
  await pad();await evaluate(()=>qa.controls.nav('settings'));
  await page.locator('[data-set="music"]').focus();await pad([15]);
  assert.equal(await evaluate(()=>qa.o.music),66);
  await pad();await pad([14]);assert.equal(await evaluate(()=>qa.o.music),61);
  await pad();assert.equal((await pad([1]))[3],'play');await pad();
  await evaluate(()=>qa.warp(10,-19.4));
  await pad([11]);assert.equal(await evaluate(()=>qa.g.lock),'vigil');
  await pad();await evaluate(()=>qa.controls.nav('guide'));
  const leaf=await evaluate(()=>qa.menu.foe);
  await pad([5]);assert.notEqual(await evaluate(()=>qa.menu.foe),leaf);
  await pad();await pad([4]);assert.equal(await evaluate(()=>qa.menu.foe),leaf);
  const oldAngle=await evaluate(()=>qa.menu.studio.angle);await pad([],[0,0,.81,0]);
  assert.notEqual(await evaluate(()=>qa.menu.studio.angle),oldAngle);
  await pad([2]);assert(await evaluate(()=>qa.menu.studio.playing));
  await pad();await evaluate(()=>qa.controls.nav('help'));
  assert.match(await page.locator('.controls').innerText(),/Right stick/);
  await pad();assert.equal((await pad([1]))[3],'play');
  await evaluate(()=>{window.pad=null;qa.g.spawn(false);qa.flush();qa.pause(false);});
  // Real wall-time input and animation, independent of the deterministic hook.
  await page.keyboard.down('w');await page.waitForFunction(()=>qa.g.p.z<-.4);await page.keyboard.up('w');
  await key('Escape');await expectScreen('pause');
  const t=await evaluate(()=>qa.g.time);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await evaluate(()=>qa.g.time),t);
  console.log('Keyboard, mouse, simulated controller, and real-time pause passed.');
  await page.close();
  let ride;
  for(const difficulty of ['standard','story'])for(const reverse of [false,true]){
    const trip=campaign({mere:true,difficulty,reverse});
    if(difficulty==='standard'&&!reverse)ride=trip;
    console.log('Windmere delivery',difficulty,reverse?'mill first':'abbey first',trip.save.counters.kills,'kills');
  }
  const rider=await open(url,1100,640);
  await rider.evaluate(()=>qa.pause());
  const delivery=await rider.evaluate(playWebGL,ride);
  assert.deepEqual(delivery.out,ride.ledger.map(m=>[m[1],m[4],m[5]]));
  assert.deepEqual(delivery.save,ride.save);
  assert.deepEqual(delivery.letters,['The gardener’s letter','A miller’s tally','The last orders']);
  assert(delivery.delivered);
  await rider.reload();await ready(rider);
  await rider.evaluate(()=>qa.pause());
  assert.deepEqual(await rider.evaluate(()=>[qa.g.mere,qa.g.save.checkpoint,qa.g.save.charm,qa.g.p.riding]),[true,'meadow','sash',false]);
  await press(rider,'m');await rider.locator('#atlas').waitFor();
  assert.equal(await rider.evaluate(()=>qa.menu.atlasZone),'mere');
  await click(rider,'[data-do="atlas-march"]');
  assert.equal(await rider.evaluate(()=>qa.menu.atlasZone),'march');
  await click(rider,'[data-do="atlas-mere"]');
  await press(rider,'Escape');
  await press(rider,'Escape');await click(rider,'[data-do="journal"]');
  const journal=await rider.locator('.page-journal').innerText();
  for(const title of delivery.letters)assert(journal.includes(title));
  await rider.close();
  console.log('Windmere WebGL replay, letters, reward, atlas and checkpoint reload matched.');
  const touch=await open(url,390,844,true);
  await touch.evaluate(()=>qa.pause());
  assert.equal(await touch.locator('#hud').getAttribute('data-mode'),'touch');
  await touch.evaluate(()=>{qa.g.save.loot.push('reins');qa.update(.01);});
  await touch.locator('#ride').tap();
  assert(await touch.evaluate(()=>{qa.update(.58);return qa.g.p.riding&&qa.fox.unit.visible;}));
  await touch.locator('#ride').tap();
  assert(!await touch.evaluate(()=>{qa.update(.3);return qa.g.p.riding;}));
  await touch.evaluate(()=>{qa.warp(1617,-4.82);qa.update(.08);});
  await touch.locator('#interact button').tap();await touch.evaluate(()=>qa.flush());
  await touch.locator('[data-do="route-abbey"]').tap();
  assert.deepEqual(await touch.evaluate(()=>[qa.menu.atlasZone,qa.g.pin]),['mere',{x:1518.3,z:-120.22}]);
  await touch.locator('#overlay [data-do="play"]').first().tap();
  await touch.evaluate(()=>{qa.g.reset();qa.flush();qa.update(.1);});
  await touch.locator('#pad-light').tap();
  assert.equal(await touch.evaluate(()=>{qa.update(.069);return qa.g.p.action?.kind;}),'light');
  await touch.evaluate(()=>qa.update(.73));
  await touch.locator('#pad-roll').tap();
  assert.equal(await touch.evaluate(()=>{qa.update(.11);return qa.g.p.action?.kind;}),'roll');
  await touch.evaluate(()=>qa.update(.89));
  await touch.locator('#slots .sword').tap();
  assert.equal(await touch.evaluate(()=>{qa.update(.12);return qa.g.p.action?.kind;}),'technique');
  await touch.evaluate(()=>{qa.g.spawn(false);qa.flush();qa.warp(2.2,-3.37);qa.update(.13);});
  await touch.locator('#interact button').tap();await touch.evaluate(()=>qa.flush());
  assert.equal(await touch.evaluate(()=>qa.g.screen),'rest');
  await touch.locator('[data-do="armory"]').tap();
  await touch.locator('[data-do="look-glass"]').tap();
  assert.match(await touch.locator('.comparison').innerText(),/Cinder star/);
  assert.equal(await touch.locator('[data-do="wear"]').count(),0);
  await touch.locator('[data-do="turn-right"]').tap();
  await touch.locator('#overlay [data-do="pause"]').tap();
  await touch.locator('[data-do="guide"]').tap();
  assert.equal(await touch.evaluate(()=>qa.g.screen),'guide');
  await touch.locator('[data-do="motion-next"]').tap();
  assert.match(await touch.locator('.gesture').innerText(),/Overhead chop/);
  await touch.locator('#rehearse').tap();
  await touch.waitForFunction(()=>qa.menu.studio.fraction>.025);
  assert(await touch.locator('#tempo').isVisible());
  await touch.locator('[data-do="rest"]').tap();
  await touch.locator('[data-do="play"].primary').tap();
  const client=await touch.context().newCDPSession(touch);
  const hammer=await touch.locator('#pad-heavy').boundingBox();
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:hammer.x+hammer.width/2,y:hammer.y+hammer.height/2}]});
  assert(await touch.evaluate(()=>{qa.update(.55,qa.controls.sample(.01));return qa.g.p.action.draw>.34;}));
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert(await touch.evaluate(()=>{qa.update(.104,qa.controls.sample(.01));return qa.g.p.action.committed&&qa.g.p.action.draw<.52;}));
  await touch.evaluate(()=>{qa.g.spawn(false);qa.flush();qa.update(.1);});
  const stick=await touch.locator('#stick').boundingBox();
  const x=Math.round(stick.x+stick.width/2),y=Math.round(stick.y+stick.height/2);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-42}]});
  assert(await touch.evaluate(()=>qa.controls.stick.z<-.8));
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await touch.evaluate(()=>qa.controls.stick.z),0);
  await touch.setViewportSize({width:844,height:390});
  await touch.evaluate(()=>qa.update(.08));
  for(let name of ['guard','light','heavy','lock','run','roll','jump']){
    const b=await touch.locator('#pad-'+name).boundingBox();
    assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=844.01&&b.y+b.height<=390.01,'Offscreen '+name);
  }
  await touch.locator('#tools [data-do="map"]').tap();assert(await touch.locator('#atlas').isVisible());
  await touch.locator('#atlas').tap();assert(await touch.evaluate(()=>!!qa.g.pin));
  await touch.locator('[data-do="unpin"]').tap();assert.equal(await touch.evaluate(()=>qa.g.pin),null);
  await touch.locator('[data-do="help"]').tap();
  assert.match(await touch.locator('.controls').innerText(),/Tap prompt/);
  console.log('Touch stick, actions, shrine, help and landscape controls passed.');
  await touch.close();
  await compatibility(browser,url);
  assert.deepEqual(errors,[]);
  console.log('All browser checks passed.');
}finally{
  await browser?.close();
  server.kill();
  if(errors.length)console.error(errors);
}
