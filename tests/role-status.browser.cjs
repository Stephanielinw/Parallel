'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const dir=path.resolve(__dirname,'../public/parallel'),realEngine=process.env.ROLE_STATUS_REAL_ENGINE==='1';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname,source=path.join(dir,pathname==='/'?'index.html':pathname);
  if(!source.startsWith(dir+path.sep)||!fs.existsSync(source)||!fs.statSync(source).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',mime[path.extname(source)]||'application/octet-stream');
  if(pathname==='/')return res.end(fs.readFileSync(source,'utf8').replace('<script src="/app.js" defer>','<script src="/offline.js" defer></script><script src="/app.js" defer>'));
  fs.createReadStream(source).pipe(res);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port,engine=process.env.TEST_BROWSER==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined}:{});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'America/Los_Angeles',isMobile:true,hasTouch:true});
    const page=await context.newPage(),errors=[],remote=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{if(route.request().url().startsWith(origin))return route.continue();remote.push(route.request().url());return route.abort();});
    await page.goto(origin);
    await page.waitForFunction(()=>Boolean(window.ParallelOffline));
    await page.evaluate(()=>{
      const e=window.ParallelOffline,pack=JSON.parse(e.exportData()),cid='re-game:carlos:re3',pid='role-status-test',iso='2026-12-02T10:00:00Z';
      pack.data.profiles=[{id:pid,name:'Role status fixture',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:iso}];
      pack.data.relations={[pid+'|'+cid]:{profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:iso}};
      pack.data.messages=[];
      e.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile',pid);
    });
    await page.reload();
    const chooser=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
    await chooser.waitFor({timeout:12000});await chooser.click();
    await page.evaluate(real=>{
      const e=window.ParallelOffline,request=e.request.bind(e);
      let appointment=null;
      window.__roleStatusOps=[];
      window.__rejectRoleSchedule=false;
      e.request=async(path,body)=>{
        if(path==='/character-remote'){
          window.__roleStatusOps.push(structuredClone(body));
          if(body.startAt&&window.__rejectRoleSchedule)throw Error('预约未保存：模拟的服务拒绝。');
          if(!real&&(body.startAt||body.cancelSchedule)){
            appointment=body.startAt?{id:'test-appointment',at:body.startAt,created_at:new Date().toISOString()}:null;
            const t=await request('/thread?profileId='+encodeURIComponent(body.profileId)+'&characterId='+encodeURIComponent(body.characterId));
            return {character:{...t.character,remote_schedule:appointment},relation:t.relation};
          }
        }
        const data=await request(path,body);
        if(!real&&path.startsWith('/thread?')&&data.character)data.character={...data.character,remote_schedule:appointment};
        return data;
      };
    },realEngine);
    await page.locator('#mobile-nav [data-tab="messages"]').click();
    await page.locator('.thread-card').first().click();
    const act=n=>page.locator('#modal-root [data-action="'+n+'"]');
    await page.locator('.chat-avatar-trigger').click();
    assert.equal(await act('open-character-status').count(),1);
    assert.equal(await act('toggle-character-freeze').count(),0);
    await act('open-character-status').click();
    await page.getByRole('heading',{name:/角色状态 · Carlos/}).waitFor();
    await act('open-character-remote').click();
    await page.getByText(/到点还在见面，会结束并归档/).waitFor();
    const when=page.locator('#remote-start-at'),future=await when.inputValue();
    await when.fill('2025-01-01T12:00');
    await act('role-remote-schedule').click();
    await page.getByText('请选择未来有效的本地时间，精确到分钟。').waitFor();
    assert.equal(await page.evaluate(()=>window.__roleStatusOps.length),0);
    await when.fill(future);
    await page.evaluate(()=>window.__rejectRoleSchedule=true);
    await act('role-remote-schedule').click();
    await page.getByText('预约未保存：模拟的服务拒绝。').waitFor();
    assert.equal(await when.inputValue(),future);
    await page.evaluate(()=>window.__rejectRoleSchedule=false);
    await act('role-remote-schedule').click();
    await page.getByText(/^已预约：/).waitFor();
    assert.equal(await page.evaluate(()=>window.__roleStatusOps.at(-1).startAt),await page.evaluate(t=>new Date(t).toISOString(),future));
    if(realEngine){
      await page.reload();await chooser.waitFor({timeout:12000});await chooser.click();await page.locator('#mobile-nav [data-tab="messages"]').click();
      await page.locator('.thread-card').first().click();await page.locator('.chat-avatar-trigger').click();await act('open-character-status').click();await act('open-character-remote').click();
      await page.getByText(/^已预约：/).waitFor();
      assert.equal(await when.inputValue(),future);
    }
    await act('role-remote-cancel').click();
    await page.getByText('当前：未开启').waitFor();
    await act('role-remote-now').click();
    await page.getByText('当前：仅限线上').waitFor();
    assert.equal(await when.count(),0);
    await act('role-remote-end').click();
    await page.getByText('当前：不见面已结束').waitFor();
    await act('open-character-status').click();
    await act('toggle-character-freeze').click();
    await page.locator('#freeze-start-at').waitFor();
    assert.equal(await page.locator('#freeze-farewell').isChecked(),true);
    await act('freeze-save-schedule').click();
    await page.getByText('预约冻结已保存').waitFor();
    await page.locator('.chat-avatar-trigger').click();await act('open-character-status').click();await act('toggle-character-freeze').click();
    await act('freeze-cancel-schedule').click();
    await page.getByText('已取消预约').waitFor();
    await page.locator('.chat-avatar-trigger').click();await act('open-character-status').click();await act('toggle-character-freeze').click();
    await act('freeze-now').click();
    await page.locator('#view [data-action="toggle-character-freeze"]').waitFor();
    assert.equal(await page.locator('#chat-input').count(),0);
    await page.locator('#view [data-action="toggle-character-freeze"]').click();
    await page.locator('#chat-input').waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log('390px role status: single tile; validated local minute; route errors retain input; '+(realEngine?'real scheduling/reload':'contract-mocked scheduling')+', cancellation, immediate/stop, schedule/undo/resume freeze all passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
