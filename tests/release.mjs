import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {SAVE_ID} from '../src/rules.js';

// The final game must run with no debug hooks, external network requests or
// pre-existing storage. Test one-file delivery with the browser fully offline.
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']
});
try{
  const args=process.argv.slice(2);
  if(!args.length)args.push('../Duskwake.html');
  for(const name of args){
    const offline=!/^https?:/.test(name);
    const local=offline&&!process.env.DIRECT_FILE;
    const url=offline?(local?'http://127.0.0.1:3991/Duskwake.html':pathToFileURL(resolve(name)).href):name;
    const context=await browser.newContext({viewport:{width:1440,height:900},offline});
    const page=await context.newPage(),errors=[];
    if(local)await page.route(url,route=>route.fulfill({path:resolve(name),contentType:'text/html; charset=utf-8'}));
    page.on('pageerror',err=>errors.push(err.stack));
    page.on('console',m=>{if(m.type()==='error'||/unavailable|shader error/i.test(m.text()))errors.push(m.text().slice(0,200));});
    page.on('request',req=>{
      const u=req.url();
      if(u!==url&&!u.startsWith('data:')&&!u.startsWith('blob:')&&(offline||new URL(u).origin!==new URL(url).origin))errors.push(u.slice(0,200));
    });
    page.on('requestfailed',req=>errors.push(req.url().slice(0,200)));
    await page.addInitScript(()=>{
      window.decoded=[];
      const original=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(...args){
        const buffer=await original.apply(this,args);window.decoded.push(Math.round(buffer.duration));return buffer;
      };
    });
    const start=Date.now();
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:60000}).catch(err=>{throw Error(errors.join('\n')||err.message);});
    await page.locator('#loading').waitFor({state:'hidden',timeout:15000});
    console.log(url,'ready in',Date.now()-start,'ms');
    assert(await page.evaluate(()=>!window.qa&&document.querySelector('#world').width>=560&&document.querySelector('#world').height>=335));
    assert.deepEqual(errors,[]);
    if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT,quality:96});
    await page.keyboard.press('Escape');
    await page.locator('.page-pause').waitFor();
    const painted=await page.locator('.vista').evaluate(el=>getComputedStyle(el).backgroundImage);
    assert(painted.includes(offline?'data:image/webp':'art/sky.webp'));
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)));
    await page.locator('#overlay [data-do="settings"]').click();
    await page.locator('[data-do="opt-mute"]').click();
    await page.waitForFunction(()=>window.decoded.length===10,null,{timeout:30000});
    console.log('Audio decoded',await page.evaluate(()=>window.decoded.sort((a,b)=>a-b)));
    await page.keyboard.press('Escape');
    await page.keyboard.down('w');
    await page.waitForFunction(()=>getComputedStyle(document.getElementById('area')).opacity==='0',null,{timeout:25000});
    await page.keyboard.up('w');
    await page.keyboard.press('m');
    assert(await page.locator('#atlas').isVisible());
    const time=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).counters.time,SAVE_ID);
    assert(time>0);
    await page.keyboard.press('i');
    assert(await page.locator('.page-satchel').isVisible());
    await page.locator('[data-do="armory"]').click();
    await page.locator('[data-do="look-pyre"]').click();
    await page.locator('[data-do="turn-left"]').click();
    assert.match(await page.locator('.comparison').innerText(),/Pyre plate/);
    await page.waitForFunction(()=>{
      const cn=document.getElementById('dress');
      return cn.getContext('2d').getImageData(cn.width/2,cn.height/2,1,1).data[3]>0;
    },null,{timeout:10000});
    await page.keyboard.press('b');
    assert(await page.locator('.page-guide').isVisible());
    await page.locator('#rehearse').click();
    await page.waitForFunction(()=>Number(document.getElementById('tempo').value)>2);
    await page.keyboard.press('Space');
    await page.locator('[data-do="track"]').click();
    assert(await page.locator('#atlas').isVisible());
    assert.deepEqual(errors,[]);
    await page.keyboard.press('h');
    await page.locator('[data-do="keys"]').click();
    await page.locator('[data-do="bind-KeyC"]').click();
    await page.keyboard.press('z');
    await page.locator('[data-do="apply"]').click();
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.querySelector('#slots .spell kbd')?.textContent==='Z');
    assert.deepEqual(errors,[]);
    console.log('Release passes with no third-party fetches or test API.');
    await context.close();
  }
}finally{await browser.close();}
