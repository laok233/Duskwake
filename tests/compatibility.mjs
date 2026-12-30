import assert from 'node:assert/strict';

export async function compatibility(browser,url){
  // A local file or an embedded game may have no storage access whatsoever.
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(/invalid_operation|shader error/i.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Storage denied','SecurityError');}});
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.qa&&document.body.dataset.ready==='true',null,{timeout:75000});
  await page.keyboard.press('Escape');
  await page.locator('.page-pause').waitFor();
  assert.match(await page.locator('.page-pause').innerText(),/Export your save/);
  assert(await page.evaluate(()=>qa.g.noSave));
  await page.locator('[data-do="settings"]').click();
  const download=page.waitForEvent('download');
  await page.locator('[data-do="export"]').click();
  assert.match((await download).suggestedFilename(),/Duskwake-P1-Lv1/);
  await page.keyboard.press('Escape');
  await page.keyboard.down('w');
  await page.waitForFunction(()=>qa.g.p.z<-.4,null,{timeout:15000}).catch(async e=>{
    console.error('First movement failed',errors,await page.evaluate(()=>[qa.g.screen,qa.g.time,qa.g.p.z,[...qa.controls.keys]]));
    throw e;
  });
  await page.keyboard.up('w');
  const simulated=await page.evaluate(()=>{
    window.loss=qa.r.gl.getContext().getExtension('WEBGL_lose_context');
    window.loss?.loseContext();return !!window.loss;
  });
  if(simulated){
    await page.locator('#device').waitFor({state:'visible'});
    await page.locator('.page-pause').waitFor();
    const before=await page.evaluate(()=>[qa.g.time,qa.g.p.z]);
    await page.evaluate(()=>window.loss.restoreContext());
    await page.locator('#device').waitFor({state:'hidden',timeout:45000});
    assert.deepEqual(await page.evaluate(()=>[qa.g.time,qa.g.p.z]),before);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>qa.r.count>0&&qa.r.gl.info.render.triangles>1000);
  }
  assert.deepEqual(errors,[]);
  console.log('Blocked storage, manual backup, motion and'+(simulated?' WebGL context recovery':' no loss extension')+' passed.');
  await page.close();
  // A missing graphics API must leave a legible explanation and a retry path.
  const none=await browser.newPage({viewport:{width:390,height:844}});
  await none.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){return name==='webgl2'?null:get.call(this,name,...args);};
  });
  await none.goto(url);
  await none.locator('#loading button').waitFor();
  assert.match(await none.locator('#loading p').innerText(),/WebGL 2/);
  assert(await none.locator('#loading button').isVisible());
  console.log('No-WebGL fallback passed.');
  await none.close();
}
