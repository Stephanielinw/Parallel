'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../public/parallel');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=path.join(root,pathname==='/'?'index.html':pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  if(pathname==='/')return res.end(fs.readFileSync(file,'utf8').replace('<script src="/app.js" defer>','<script src="/offline.js" defer></script><script src="/app.js" defer>'));
  fs.createReadStream(file).pipe(res);
});
const CID='re-game:carlos:re3',OTHER='re-game:leon:re2';
function expectAttr(page,sel,attr,value){return page.waitForFunction(([selector,key,v])=>document.querySelector(selector)?.getAttribute(key)===v,[sel,attr,value]);}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port,engine=process.env.TEST_BROWSER==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined}:{});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const page=await context.newPage(),errors=[],remote=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      if(route.request().url().startsWith(origin))return route.continue();
      remote.push(route.request().url());return route.abort();
    });
    await page.goto(origin);
    await page.waitForFunction(()=>Boolean(window.ParallelOffline));
    await page.evaluate(([cid,other])=>{
      const engine=window.ParallelOffline,pack=JSON.parse(engine.exportData()),iso='2026-12-02T10:00:00Z';
      pack.data.profiles=['a','b'].map(id=>({id,name:'Profile '+id,age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:iso}));
      pack.data.relations={};
      pack.data.messages=[];
      for(const [pid,c] of [['a',cid],['b',cid],['a',other]]){
        pack.data.relations[pid+'|'+c]={profile_id:pid,character_id:c,status:'matched',mode:'chat',updated_at:iso};
        for(const [sender,text] of [['ai','回信示例'],['user','你好，聊天外观']])pack.data.messages.push({id:pid+c+sender,profile_id:pid,character_id:c,sender,mode:'chat',engine:'live',text,created_at:iso});
      }
      engine.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile','a');
    },[CID,OTHER]);
    const showMessages=async()=>{
      const mode=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
      await mode.waitFor({timeout:12000});await mode.click();
      await page.locator('#mobile-nav [data-tab="messages"]').click();
    };
    const chat=async name=>{
      await page.locator('.thread-card').filter({hasText:name}).first().click();
      await page.locator('#chat-input').waitFor();
      assert.equal(await page.locator('.chat-header [data-action="open-chat-appearance"]').count(),0);
    };
    const avatar=page.locator('.chat-avatar-trigger[data-action="open-char-hub"]');
    const open=async()=>{
      await avatar.click();
      const card=page.locator('#modal-overlay .char-hub-grid').getByRole('button',{name:'聊天外观',exact:true});
      await card.click();
      await page.getByRole('dialog',{name:'聊天外观',exact:true}).waitFor();
    };
    const mine='.chat-body .bubble-row.mine .ordinary-text-bubble',role='.chat-body .bubble-row:not(.mine) .ordinary-text-bubble';
    await page.reload();await showMessages();
    const world=page.locator('#world-anomaly-entry');
    const originalWorldRect=await world.boundingBox();
    assert.ok(originalWorldRect,'world launcher starts in its existing position');
    const cdp=engine===chromium?await context.newCDPSession(page):null;
    const moveWorld=async(x,y,{cancel=false}={})=>{
      const b=await world.boundingBox(),from={x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};
      if(cdp){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
        await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
      }else{
        await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(x,y);
        if(cancel)await world.dispatchEvent('pointercancel',{pointerId:1});
        await page.mouse.up();
      }
      await page.waitForTimeout(50);
      assert.equal(await page.locator('#modal-overlay').count(),0,'moving the launcher never opens the dialog');
    };
    await moveWorld(120,340);
    assert.ok(Math.abs((await world.boundingBox()).x-98)<2,'touch or mouse moves the launcher freely without snapping');
    const beforeCancel=await world.boundingBox();
    if(cdp){
      await moveWorld(220,480,{cancel:true});
      assert.deepEqual(await world.boundingBox(),beforeCancel,'cancellation restores the previous location');
    }
    await page.reload();await showMessages();
    assert.deepEqual(await world.boundingBox(),beforeCancel,'launcher location persists across reloads');
    const worldRect=await world.boundingBox(),worldNode=await world.elementHandle();
    assert.ok(worldRect,'world launcher is visible on the messages list');
    for(const tab of ['profile','square','messages']){
      await page.locator('#mobile-nav [data-tab="'+tab+'"]').click();
      await page.locator('#mobile-nav [data-tab="'+tab+'"].active').waitFor();
      assert.deepEqual(await world.boundingBox(),worldRect,'world launcher keeps its saved location across '+tab);
      assert.ok(await world.evaluate((el,node)=>el===node,worldNode),'tab changes preserve the launcher DOM node');
    }
    await chat('Carlos');
    await moveWorld(387,841);
    const bounded=await world.boundingBox(),bottomForm=await page.locator('#chat-form').boundingBox();
    assert.ok(bounded.x+bounded.width<=382&&bounded.y+bounded.height<=bottomForm.y,'launcher clamps away from right and composer boundaries');
    await moveWorld(160,212);
    for(const width of [320,390]){
      await page.setViewportSize({width,height:680});
      await page.locator('[data-action="toggle-chat-plus"]').click();
      const plus=page.locator('#chat-plus-panel'),composer=page.locator('#chat-form'),nav=page.locator('#mobile-nav');
      await plus.waitFor({state:'visible'});
      const box=await world.boundingBox();
      assert.ok(box&&box.x>=0&&box.x+box.width<=width,'world launcher is on screen');
      for(const avoid of [plus,composer,nav]){
        const r=await avoid.boundingBox();
        assert.ok(r&&box.y+box.height<=r.y,'world launcher is above the mobile composer, expanded tools and tabs');
      }
      await page.locator('[data-action="toggle-chat-plus"]').click();
      await plus.waitFor({state:'hidden'});
    }
    await page.locator('#chat-input').focus();
    await page.setViewportSize({width:320,height:340});
    await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--parallel-visible-height').trim()==='340px');
    const shrunken=await world.boundingBox(),shrunkenComposer=await page.locator('#chat-form').boundingBox();
    assert.ok(shrunken&&shrunkenComposer&&shrunken.y+shrunken.height<=shrunkenComposer.y,'launcher follows the reduced visual viewport with composer focused');
    await page.locator('#chat-input').blur();
    await page.setViewportSize({width:390,height:844});
    await world.tap();
    await page.locator('#world-name').fill('测试扰动');
    assert.equal(await world.isVisible(),false,'world launcher does not receive input through a modal');
    await page.locator('#world-description').fill('验证跨页显示');
    await page.locator('#world-create-btn').click();
    const toggle=page.getByRole('switch',{name:'测试扰动'});
    await expectAttr(page,'[role="switch"]','aria-checked','false');
    await toggle.click();
    await expectAttr(page,'#world-anomaly-entry','data-count','1');
    await page.keyboard.press('Escape');
    assert.equal(await world.getAttribute('aria-label'),'世界扰动，1 项生效');
    assert.equal(await world.count(),1,'only one launcher renders its badge');
    const beforeArrow=await world.boundingBox();
    await world.press('ArrowRight');
    assert.equal((await world.boundingBox()).x,beforeArrow.x+12,'focused launcher can be repositioned with arrow keys');
    await world.press('Enter');
    await page.locator('#world-name').waitFor();
    assert.equal(await page.getByRole('switch',{name:'测试扰动'}).count(),1,'keyboard opens the same existing world rule once');
    await page.keyboard.press('Escape');
    await world.click();
    await page.locator('#world-name').waitFor();
    await page.keyboard.press('Escape');
    await open();await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.activeElement?.matches('.chat-avatar-trigger'));
    await open();await page.getByRole('button',{name:'取消',exact:true}).click();
    await page.waitForFunction(()=>document.activeElement?.matches('.chat-avatar-trigger'));
    await expectAttr(page,mine,'data-bubble-shape',null);
    await open();
    await page.locator('#chat-look-mine-shape').selectOption('ticket');
    await page.locator('#chat-look-role-shape').selectOption('paper');
    await page.locator('summary').filter({hasText:'高级气泡 CSS'}).click();
    await page.locator('#chat-look-mine-css').fill('background-image: url(https://example.com/unwanted);');
    await page.locator('#chat-look-save').click();
    await page.locator('#chat-look-error').waitFor({state:'visible'});
    await expectAttr(page,mine,'data-bubble-shape',null);
    await page.locator('#chat-look-mine-css').fill('box-shadow: 9999rem 0 red;');
    await page.locator('#chat-look-save').click();
    await page.locator('#chat-look-error').waitFor({state:'visible'});
    await expectAttr(page,mine,'data-bubble-shape',null);
    await page.locator('#chat-look-mine-css').fill('.bubble { border-radius: 7px 24px; border-style: dashed; box-shadow: 2px 4px 8px currentColor; background-image: linear-gradient(120deg, #fce8ee, #f1e7ff); }');
    assert.equal(await page.locator('#chat-look-mine-preset option').count(),4,'default and three distinct built-ins');
    await page.locator('#chat-look-mine-css').fill('border-color:#d090c1;border-width:2px;border-style:solid;border-radius:7px 24px;background-color:#fce8ee;');
    await page.locator('#chat-look-night').click();
    await page.locator('#chat-look-mine-css').fill('border-color:#9076be;border-width:3px;border-style:dashed;border-radius:12px;background-color:#39215e;');
    await page.locator('#chat-look-day').click();
    await page.locator('#chat-look-preset-name').fill('我的信纸');
    await page.locator('#chat-look-preset-save').click();
    const presetValue=await page.locator('#chat-look-mine-preset').inputValue();
    assert.match(presetValue,/^user-/);
    await page.locator('#chat-look-role-preset').selectOption(presetValue);
    assert.equal(await page.locator('#chat-look-role-preset option:checked').textContent(),'我的信纸');
    assert.equal(await page.locator('#chat-look-preview .ordinary-text-bubble').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(252, 232, 238)');

    await page.locator('#chat-look-font').selectOption('serif');
    await page.locator('#chat-look-size').selectOption('large');
    await expectAttr(page,'#chat-look-preview .chat-look-preview-mine','data-bubble-shape','ticket');
    await expectAttr(page,mine,'data-bubble-shape',null);
    await page.locator('#chat-look-night').click();
    await page.locator('#chat-look-mine-shape').selectOption('pill');
    await page.locator('#chat-look-role-shape').selectOption('outline');
    await expectAttr(page,'#chat-look-preview','data-chat-preview-theme','night');
    await page.locator('#chat-look-day').click();
    assert.equal(await page.locator('#chat-look-mine-shape').inputValue(),'ticket');
    if(process.env.CHAT_APPEARANCE_SCREENSHOT){
      await page.locator('summary').filter({hasText:'高级气泡 CSS'}).click();
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('#toast')).opacity==='0');
      await page.locator('#chat-look-title').evaluate(el=>el.closest('.modal').scrollTop=0);
      await page.screenshot({path:process.env.CHAT_APPEARANCE_SCREENSHOT});
    }
    await page.locator('#chat-look-save').click();
    await expectAttr(page,mine,'data-bubble-shape','ticket');
    await expectAttr(page,role,'data-bubble-shape','paper');
    await expectAttr(page,mine,'data-chat-font','serif');
    assert.equal(await page.locator(mine).evaluate(el=>getComputedStyle(el).fontSize),'18px');
    assert.equal(await page.locator(mine).evaluate(el=>getComputedStyle(el).borderTopStyle),'solid');
    assert.equal(await page.locator(mine).evaluate(el=>getComputedStyle(el).borderTopWidth),'2px');
    assert.equal(await page.locator(role).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(252, 232, 238)');
    await open();await page.locator('#chat-look-reset').click();
    await page.getByRole('button',{name:'取消',exact:true}).click();
    await expectAttr(page,mine,'data-bubble-shape','ticket');
    await page.locator('[data-action="back-threads"]').click();
    await chat('Leon');await expectAttr(page,mine,'data-bubble-shape',null);
    await open();await page.locator('#chat-look-role-preset').selectOption(presetValue);
    await page.locator('#chat-look-save').click();
    assert.equal(await page.locator(role).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(252, 232, 238)');

    const fontFile=process.env.CHAT_APPEARANCE_FONT_FIXTURE;
    const fontInput=page.locator('#chat-look-font-file');
    const loadedFont=selector=>page.waitForFunction(sel=>getComputedStyle(document.querySelector(sel)).fontFamily.includes('ParallelChatFont_'),selector);
    if(fontFile){
      await open();
      const malformed=Buffer.alloc(24);malformed.writeUInt32BE(0x00010000);
      await fontInput.setInputFiles({name:'corrupt.ttf',mimeType:'font/ttf',buffer:malformed});
      await page.getByText('无法读取这个字体文件；未更改现有字体。').waitFor();
      assert.equal(await page.locator('#chat-look-font').inputValue(),'');
      await fontInput.setInputFiles(fontFile);
      await loadedFont('#chat-look-preview .ordinary-text-bubble');
      await expectAttr(page,mine,'data-chat-font',null);
      await page.getByRole('button',{name:'取消',exact:true}).click();
      assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('parallel-chat-appearance-v1:')).length),2);
      await open();await fontInput.setInputFiles(fontFile);await loadedFont('#chat-look-preview .ordinary-text-bubble');
      await page.locator('#chat-look-save').click();await loadedFont(mine);
      await page.locator('[data-action="back-threads"]').click();
      await chat('Carlos');await expectAttr(page,mine,'data-chat-font','serif');
      await open();await fontInput.setInputFiles(fontFile);await loadedFont('#chat-look-preview .ordinary-text-bubble');
      await page.locator('#chat-look-save').click();await loadedFont(mine);
    }
    await page.evaluate(()=>{localStorage.setItem('parallel-active-profile','b');localStorage.setItem('parallel-ui-theme','night');});
    await page.reload();await showMessages();await chat('Carlos');
    await expectAttr(page,mine,'data-bubble-shape',null);
    await open();
    assert.equal(await page.locator('#chat-look-mine-preset option').count(),4,'custom CSS presets must not leak across Profiles');
    await page.getByRole('button',{name:'取消',exact:true}).click();
    await page.evaluate(()=>localStorage.setItem('parallel-active-profile','a'));
    await page.reload();await showMessages();await chat('Carlos');
    await expectAttr(page,mine,'data-bubble-shape','pill');
    await expectAttr(page,role,'data-bubble-shape','outline');
    assert.equal(await page.locator(mine).evaluate(el=>getComputedStyle(el).borderTopWidth),'3px');
    assert.equal(await page.locator(role).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(57, 33, 94)');
    if(fontFile)await loadedFont(mine);
    await open();await page.locator('#chat-look-reset').click();await page.locator('#chat-look-save').click();
    await page.waitForFunction(()=>document.activeElement?.matches('.chat-avatar-trigger'));
    await expectAttr(page,mine,'data-bubble-shape',null);
    await expectAttr(page,role,'data-chat-font',null);
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('parallel-chat-appearance-v1:')).length),1);
    if(fontFile){
      await page.locator('[data-action="back-threads"]').click();await chat('Leon');await loadedFont(mine);
      const fonts=await page.evaluate(async()=>new Promise((resolve,reject)=>{
        const r=indexedDB.open('parallel-chat-appearance',1);r.onerror=()=>reject(r.error);
        r.onsuccess=()=>{const db=r.result,g=db.transaction('fonts').objectStore('fonts').count();g.onsuccess=()=>{db.close();resolve(g.result);};};
      }));
      assert.equal(fonts,1,'reset cleans only that conversation’s saved font; cancel creates no record');
    }
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log('Parallel UI browser: floating World Anomalies, dedicated-space chat appearance, defensive CSS, preview isolation, save/cancel, reload, two Profiles, sibling chat, day/night variants, reset and optional font import passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
