import {test,expect} from '@playwright/test';

declare global {
  interface Window { ParallelOffline?: {exportData():string;importData(raw:string):unknown;request(path:string,data?:unknown):Promise<unknown>}; }
}
test.use({browserName:'webkit',viewport:{width:390,height:844},isMobile:true,hasTouch:true});

test('C-18: production bundle boots in mobile WebKit with matched browser scripts',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto('/Parallel/');
  try{
    await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline)),{timeout:6500}).toBe(true);
  }catch{
    const diagnostic=await page.evaluate(()=>({
      href:location.href,title:document.title,
      root:document.querySelector('#root')?.textContent?.slice(0,220),
      scripts:[...document.querySelectorAll('script[src]')].map(x=>x.getAttribute('src')),
      assets:performance.getEntriesByType('resource').filter(x=>x.name.includes('.js')).slice(-8).map(x=>x.name)
    }));
    throw new Error('WebKit startup diagnostic: '+JSON.stringify({diagnostic,errors}));
  }
  await expect(page.locator('#mobile-nav [data-action="nav"]')).toHaveCount(5);
  await expect(page.locator('#mobile-nav [data-tab="square"]')).toBeVisible();
  const loaded=await page.evaluate(()=>{
    const urls=[...document.querySelectorAll<HTMLScriptElement>('script[src]')].map(x=>x.src);
    return {
      engine: urls.find(x=>x.includes('/parallel/offline.js')),
      interface: urls.find(x=>x.includes('/parallel/app.js')),
      backup:JSON.parse(window.ParallelOffline!.exportData()).format
    };
  });
  expect(loaded.engine).toMatch(/\/Parallel\/parallel\/offline\.js\?v=[a-z0-9-]+$/i);
  expect(loaded.interface).toMatch(/\/Parallel\/parallel\/app\.js\?v=/);
  expect(loaded.backup).toBe('parallel-portable-backup');
  expect(errors).toEqual([]);
});

test('C-18: long Unicode archive survives iPhone-size reload and opens a real thread',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/Parallel/');
  try{
    await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline)),{timeout:6500}).toBe(true);
  }catch{
    const diagnostic=await page.evaluate(()=>({
      href:location.href,title:document.title,
      root:document.querySelector('#root')?.textContent?.slice(0,220),
      scripts:[...document.querySelectorAll('script[src]')].map(x=>x.getAttribute('src')),
      assets:performance.getEntriesByType('resource').filter(x=>x.name.includes('.js')).slice(-8).map(x=>x.name)
    }));
    throw new Error('WebKit startup diagnostic: '+JSON.stringify({diagnostic,errors}));
  }
  await page.evaluate(()=>{
    const engine=window.ParallelOffline!;
    const pack=JSON.parse(engine.exportData());
    const pid='m02-webkit',cid='re-game:carlos:re3',pair=pid+'|'+cid;
    pack.data.profiles=[{
      id:pid,name:'M02 Test Profile',age:25,gender:'female',
      interested_in:['all'],min_age:18,max_age:65,sources:[],
      interests:['电影'],bio:'只存在于自动测试里',intent:'了解彼此',
      avatar:'',role_character_id:'',created_at:'2026-11-20T00:00:00Z'
    }];
    pack.data.relations[pair]={
      profile_id:pid,character_id:cid,status:'matched',mode:'chat',
      active_meeting_id:'',updated_at:'2026-11-22T20:50:00Z'
    };
    pack.data.messages=Array.from({length:280},(_,i)=>({
      id:'m02-webkit-msg-'+i,profile_id:pid,character_id:cid,
      mode:'chat',sender:i%2?'ai':'user',engine:i%2?'live':'human',
      text:'M02长记录 '+i+'：电影、热汤、卷毛与表情 🐕‍🦺 汉字的安全保存。'.repeat(4),
      created_at:new Date(Date.parse('2026-11-20T12:00:00Z')+i*60_000).toISOString()
    }));
    // The archive card must reference a real original meeting message.
    // Orphan cards without source messages are intentionally pruned by
    // ensureMeetingRecords; the test must not inject an impossible state.
    pack.data.messages.push({
      id:'archive-only',profile_id:pid,character_id:cid,
      mode:'meeting',meeting_id:'m02-webkit-meeting',
      sender:'ai',engine:'live',text:'很长的历史也要记住。',
      created_at:'2026-11-22T17:30:00Z'
    });
    pack.data.messages.push({
      id:'m02-webkit-last',profile_id:pid,character_id:cid,
      mode:'chat',sender:'user',engine:'human',
      text:'WebKit 刷新后的消息没有消失 🐕‍🦺',
      created_at:'2026-11-22T20:50:00Z'
    });
    pack.data.meetings=[{
      id:'m02-webkit-meeting',profile_id:pid,character_id:cid,
      started_at:'2026-11-22T16:00:00Z',ended_at:'2026-11-22T17:51:00Z',
      finished_at:'2026-11-22T17:51:00Z',location:'宿舍露台',
      summary:'在露台见过面。',ai_summary:'在露台见过面。',
      message_ids:['archive-only'],entries:[{id:'archive-only',sender:'ai',text:'很长的历史也要记住。',created_at:'2026-11-22T17:30:00Z'}]
    }];
    engine.importData(JSON.stringify(pack));
    localStorage.setItem('parallel-active-profile',pid);
  });
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>window.ParallelOffline&&JSON.parse(window.ParallelOffline.exportData()).data.messages.length)).toBe(282);
  // A new isolated mobile browser legitimately prompts for Demo vs Normal
  // if no API key is configured. Exercise the real no-API choice instead of
  // forcing a click through the blocking dialog.
  const modeChoice=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
  await modeChoice.waitFor({state:'visible',timeout:10000});
  await modeChoice.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await page.locator('#mobile-nav [data-action="nav"][data-tab="messages"]').click();
  await expect(page.locator('.thread-card')).toHaveCount(1);
  await page.locator('.thread-card').first().click();
  await expect(page.locator('#view')).toContainText('WebKit 刷新后的消息没有消失');
  const body=page.locator('#chat-body');
  const first=body.locator('[data-message-id]').first();
  const firstId=await first.getAttribute('data-message-id');
  expect(await body.locator('[data-message-id]').count()).toBeLessThanOrEqual(80);
  await expect(body.locator('[data-message-id="m02-webkit-msg-0"]')).toHaveCount(0);
  const edge=()=>body.evaluate(el=>{
    const top=el.getBoundingClientRect().top;
    const anchor=[...el.querySelectorAll('[data-message-id]')].find(n=>n.getBoundingClientRect().bottom>top+1);
    return {id:anchor?.getAttribute('data-message-id'),offset:anchor?anchor.getBoundingClientRect().top-top:0};
  });
  await body.evaluate(el=>{el.scrollTop=6;});
  await expect.poll(()=>first.getAttribute('data-message-id')).not.toBe(firstId);
  const reading=await edge();
  expect(reading.id).toBe(firstId);
  await page.locator('[data-action=back-threads]').click();
  await page.locator('.thread-card').first().click();
  await expect.poll(async()=> (await edge()).id).toBe(reading.id);
  expect(Math.abs((await edge()).offset-reading.offset)).toBeLessThan(3);
  await expect(body.locator('.meeting-card')).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>{
    const data=JSON.parse(window.ParallelOffline!.exportData()).data;
    return data.meetings[0].entries[0].text;
  })).toBe('很长的历史也要记住。');
  await page.reload();
  try{
    await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline)),{timeout:6500}).toBe(true);
  }catch{
    const diagnostic=await page.evaluate(()=>({
      href:location.href,title:document.title,
      root:document.querySelector('#root')?.textContent?.slice(0,220),
      scripts:[...document.querySelectorAll('script[src]')].map(x=>x.getAttribute('src')),
      assets:performance.getEntriesByType('resource').filter(x=>x.name.includes('.js')).slice(-8).map(x=>x.name)
    }));
    throw new Error('WebKit startup diagnostic: '+JSON.stringify({diagnostic,errors}));
  }
  const state=await page.evaluate(()=>{
    const d=JSON.parse(window.ParallelOffline!.exportData()).data;
    return {count:d.messages.length,tail:d.messages.at(-1)?.text,meeting:d.meetings[0]?.id,profile:d.profiles[0]?.name};
  });
  expect(state).toEqual({count:282,tail:'WebKit 刷新后的消息没有消失 🐕‍🦺',
    meeting:'m02-webkit-meeting',profile:'M02 Test Profile'});
  expect(errors).toEqual([]);
});
test('Square: user post, home, public feed and reload on mobile WebKit',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const engine=window.ParallelOffline!;
    const result=await engine.request('/profile',{name:'Square UI',age:25,gender:'female',bio:'公开签名'}) as {profile:{id:string}};
    localStorage.setItem('parallel-active-profile',result.profile.id);
  });
  await page.reload();
  const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
  await choose.waitFor({state:'visible',timeout:10000});
  await choose.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await expect(page.locator('#mobile-nav [data-tab="square"]')).toBeVisible();
  await page.locator('#mobile-nav [data-tab="square"]').click();
  await expect(page.locator('#sq-post-text')).toHaveCount(0);
  await page.locator('[data-action="square-compose-open"]').click();
  await expect(page.locator('#sq-post-text')).toBeVisible();
  await page.locator('#sq-post-text').fill('广场测试：今天的电影很好看。');
  await page.locator('[data-action="square-add-photo"]').click();
  await page.locator('#sq-virtual-pick').click();
  await page.locator('#sq-photo-description').fill('电影结束时的灯光。');
  await page.locator('#sq-add-virtual').click();
  await expect(page.locator('#sq-post-text')).toHaveValue('广场测试：今天的电影很好看。');
  await expect(page.locator('.sq-draft-photo')).toHaveCount(1);
  await page.locator('#modal-overlay .modal-actions [data-action="close-modal"]').click();
  await expect(page.locator('#sq-post-text')).toHaveCount(0);
  await page.locator('[data-action="square-compose-open"]').click();
  await expect(page.locator('#sq-post-text')).toHaveValue('广场测试：今天的电影很好看。');
  await expect(page.locator('.sq-draft-photo')).toHaveCount(1);
  await page.locator('[data-action="square-post"]').click();
  await expect(page.locator('#sq-post-text')).toHaveCount(0);
  await expect(page.locator('.sq-feed')).toContainText('广场测试：今天的电影很好看。');
  await expect(page.locator('.sq-feed .sq-photo img')).toHaveAttribute('src',/chat-photo-user\.webp/);
  await page.locator('.sq-feed [data-action="square-open-photo"]').first().click();
  await expect(page.locator('.photo-description-paper')).toContainText('电影结束时的灯光。');
  await page.locator('[data-action="square-photo-back"]').click();
  await page.locator('.sq-feed [data-action="square-comment"]').first().click();
  await page.locator('#sq-comment-text').fill('补充一条评论');
  await page.locator('[data-action="square-comment-send"]').click();
  await expect(page.locator('.sq-feed .sq-comment')).toContainText('补充一条评论');
  await expect(page.locator('.sq-feed .sq-comment .mini-avatar')).toHaveCount(0);
  await expect(page.locator('.sq-feed .sq-comment')).toHaveCSS('font-size','12px');
  await page.locator('.sq-notice-entry').click();
  await expect(page.locator('#modal-overlay')).toContainText('暂时没有广场消息');
  await page.locator('#modal-overlay .modal-actions [data-action="close-modal"]').click();
  await page.locator('.sq-feed .sq-avatar-btn').first().click();
  await expect(page.locator('.sq-home')).toContainText('公开签名');
  await expect(page.locator('.sq-home')).toContainText('广场测试：今天的电影很好看。');
  await page.reload();
  await choose.waitFor({state:'visible',timeout:10000});
  await choose.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await expect(page.locator('#mobile-nav [data-tab="square"]')).toBeVisible();
  await page.locator('#mobile-nav [data-tab="square"]').click();
  await expect(page.locator('.sq-feed')).toContainText('广场测试：今天的电影很好看。');
  expect(errors).toEqual([]);
});

test('Main IndexedDB: verified cutover, real quota rescue and stale tab write rejection',async({page,context})=>{
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const initial=await page.evaluate(async()=>{
    const e=(window as any).ParallelOffline;await e.ready;
    const p=(await e.request('/profile',{name:'Migration',age:25,gender:'female'})).profile;
    await e.request('/square-action',{profileId:p.id,type:'post',text:'原文 🐕‍🦺 不丢失'});
    const legacy=localStorage.getItem('parallel-portable-v2');
    const original=JSON.parse(e.exportData()).data;
    // Simulate exhaustion of the old store, but allow the small pointer.
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k==='parallel-portable-v2'&&!String(v).startsWith('PARALLEL-IDB-V1:'))throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v);};
    try{await e.request('/square-action',{profileId:p.id,type:'post',text:'超出旧配额后仍保存'});}finally{Storage.prototype.setItem=set;}
    const status=e.storageStatus(),saved=JSON.parse(e.exportData()).data;
    const before=JSON.parse(await e.exportLegacyData()).data;
    return {pid:p.id,legacy,mode:status.mode,marker:localStorage.getItem('parallel-portable-v2'),posts:saved.square[p.id].posts.map((x:any)=>x.text),legacyPosts:before.square[p.id].posts.map((x:any)=>x.text),sameProfile:original.profiles[0].id===saved.profiles[0].id};
  });
  expect(initial.mode).toBe('indexeddb');expect(initial.marker).toMatch(/^PARALLEL-IDB-V1:/);
  expect(initial.posts).toEqual(['原文 🐕‍🦺 不丢失','超出旧配额后仍保存']);expect(initial.legacyPosts).toEqual(['原文 🐕‍🦺 不丢失']);expect(initial.sameProfile).toBe(true);
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const read=await page.evaluate(async pid=>{const e=(window as any).ParallelOffline;await e.ready;return (await e.request('/square',{profileId:pid})).posts.map((x:any)=>x.text);},initial.pid);
  expect(read).toEqual(['超出旧配额后仍保存','原文 🐕‍🦺 不丢失']);
  const stale=await context.newPage();await stale.goto('/Parallel/');await expect.poll(()=>stale.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await stale.evaluate(async()=>{await (window as any).ParallelOffline.ready;});
  await page.evaluate(async pid=>{await (window as any).ParallelOffline.request('/square-action',{profileId:pid,type:'post',text:'新页面写入'});},initial.pid);
  const result=await stale.evaluate(async pid=>{const e=(window as any).ParallelOffline;try{await e.request('/square-action',{profileId:pid,type:'post',text:'旧页面不能覆盖'});return 'UNSAFE';}catch(err){return String((err as Error).message);}},initial.pid);
  expect(result).toContain('主存档未成功保存');
  await stale.close();
  await page.reload();await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const final=await page.evaluate(async pid=>{const e=(window as any).ParallelOffline;await e.ready;return (await e.request('/square',{profileId:pid})).posts.map((x:any)=>x.text);},initial.pid);
  expect(final).toEqual(['新页面写入','超出旧配额后仍保存','原文 🐕‍🦺 不丢失']);
});

test('Main IndexedDB: failed pointer switch preserves old localStorage and retries exact snapshot',async({page})=>{
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const result=await page.evaluate(async()=>{
    const e=(window as any).ParallelOffline;await e.ready;
    const p=(await e.request('/profile',{name:'Failure recovery',age:25,gender:'female'})).profile;
    await e.request('/square-action',{profileId:p.id,type:'post',text:'保留旧数据'});
    const original=localStorage.getItem('parallel-portable-v2');
    const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='parallel-portable-v2')throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v);};
    let failure='';
    try{await e.request('/square-action',{profileId:p.id,type:'post',text:'未落盘的新数据'});}catch(err){failure=String((err as Error).message);}finally{Storage.prototype.setItem=set;}
    const untouched=localStorage.getItem('parallel-portable-v2')===original;
    const backup=JSON.parse(e.exportData()).data.square[p.id].posts.map((x:any)=>x.text);
    await e.retryStorage();
    return {failure,untouched,backup,mode:e.storageStatus().mode,marker:localStorage.getItem('parallel-portable-v2')};
  });
  expect(result.failure).toContain('主存档未成功保存');
  expect(result.untouched).toBe(true);
  expect(result.backup).toEqual(['保留旧数据','未落盘的新数据']);
  expect(result.mode).toBe('indexeddb');expect(result.marker).toMatch(/^PARALLEL-IDB-V1:/);
});

test('Chat: avatar opens character space and simulated voice stays a transcript bubble',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const engine=window.ParallelOffline!;await (engine as any).ready;
    const pack=JSON.parse(engine.exportData()),pid='voice-ui',cid='re-game:leon:re6';
    pack.data.profiles=[{id:pid,name:'Voice UI',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:new Date().toISOString()}];
    pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:new Date().toISOString()};
    pack.data.messages=[{id:'voice-ai-fixture',profile_id:pid,character_id:cid,mode:'chat',sender:'ai',engine:'live',text:'[[VOICE: （压低声音）你还醒着吗？]]',created_at:new Date().toISOString()}];
    engine.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile',pid);
  });
  const openThread=async()=>{
    await page.reload();
    const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
    await choose.waitFor({state:'visible',timeout:10000});
    await choose.click();
    await expect(page.locator('#modal-overlay')).toHaveCount(0);
    await page.locator('#mobile-nav [data-tab="messages"]').click();
    await page.locator('.thread-card').first().click();
  };
  await openThread();
  await expect(page.locator('.chat-header-actions [data-action="open-char-hub"]')).toHaveCount(0);
  await page.locator('.chat-avatar-trigger').click();
  await expect(page.locator('#modal-overlay')).toContainText('角色专属空间');
  await expect(page.locator('#modal-overlay [data-action="open-square-home"]')).toBeVisible();
  await page.locator('#modal-overlay .modal-close').click();
  await expect(page.locator('.chat-voice-bubble')).toHaveCount(1);
  await expect(page.locator('#chat-body')).not.toContainText('你还醒着吗？');
  await page.locator('.chat-voice-bubble').first().click();
  await expect(page.locator('.voice-transcript')).toContainText('（压低声音）你还醒着吗？');
  await page.locator('#modal-overlay .modal-close').click();
  await page.locator('[data-action="toggle-chat-plus"]').click();
  await page.locator('[data-feature="voice"]').click();
  await expect(page.locator('#chat-voice-mic')).toBeVisible();
  await expect(page.locator('#chat-input')).not.toBeVisible();
  await page.locator('#chat-voice-mic').click();
  await page.locator('#chat-voice-text').fill('（嗓音沙哑）刚醒，怎么了？');
  await page.locator('#send-chat-voice').click();
  await expect(page.locator('.chat-voice-bubble')).toHaveCount(2);
  await expect(page.locator('#chat-body')).not.toContainText('刚醒，怎么了？');
  await page.locator('.chat-voice-bubble').last().click();
  await expect(page.locator('.voice-transcript')).toContainText('（嗓音沙哑）刚醒，怎么了？');
  await page.locator('#modal-overlay .modal-close').click();
  await page.locator('[data-action="chat-voice-keyboard"]').click();
  await expect(page.locator('#chat-input')).toBeVisible();
  await page.locator('[data-action="toggle-chat-plus"]').click();
  await page.locator('[data-feature="location"]').click();
  await page.locator('#chat-location-name').fill('学校图书馆');
  await page.locator('#send-chat-location').click();
  await expect(page.locator('.chat-location-card')).toContainText('学校图书馆');
  await expect.poll(()=>page.locator('.chat-location-card img').evaluate((img:HTMLImageElement)=>[img.naturalWidth,img.naturalHeight])).toEqual([1672,941]);
  await page.locator('.chat-location-card').click();
  await expect(page.locator('#modal-overlay')).toContainText('学校图书馆');
  await page.locator('#modal-overlay .modal-close').click();
  await openThread();
  await expect(page.locator('.chat-location-card')).toContainText('学校图书馆');
  await expect(page.locator('.chat-voice-bubble')).toHaveCount(2);
  await page.locator('.chat-voice-bubble').last().click();
  await expect(page.locator('.voice-transcript')).toContainText('（嗓音沙哑）刚醒，怎么了？');
  expect(errors).toEqual([]);
});

test('Location: both sides use one edge-to-edge card in day and night',async({page})=>{
  const longName='北校区图书馆东侧一楼靠近花园的第三个入口和旁边的长椅';
  await page.goto('/Parallel/',{waitUntil:'domcontentloaded'});
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async(longName)=>{
    const engine=window.ParallelOffline!;await (engine as any).ready;
    const pack=JSON.parse(engine.exportData()),pid='location-ui',cid='re-game:leon:re6';
    const now=new Date();
    pack.data.profiles=[{id:pid,name:'Location UI',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:now.toISOString()}];
    pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:now.toISOString()};
    const message={profile_id:pid,character_id:cid,mode:'chat',engine:'live'};
    pack.data.messages=[
      {...message,id:'ordinary-fixture',sender:'user',text:'你在哪里？',created_at:new Date(+now-2000).toISOString()},
      {...message,id:'role-location',sender:'ai',text:'[[LOCATION: '+longName+']]',quote:{id:'ordinary-fixture',sender:'user',text:'你在哪里？'},created_at:new Date(+now-1000).toISOString()},
      {...message,id:'user-location',sender:'user',text:'[[LOCATION: 学校正门]]',created_at:now.toISOString()}
    ];
    engine.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile',pid);
  },longName);
  for(const theme of ['day','night']){
    await page.evaluate(theme=>localStorage.setItem('parallel-ui-theme',theme),theme);
    await page.reload({waitUntil:'domcontentloaded'});
    const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
    await choose.click();
    await expect(page.locator('#modal-overlay')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-parallel-theme',theme);
    await page.locator('#mobile-nav [data-tab="messages"]').click();
    await page.locator('.thread-card').first().click();
    const role=page.locator('[data-message-id="role-location"]');
    const mine=page.locator('[data-message-id="user-location"]');
    await expect(page.locator('[data-message-id="ordinary-fixture"] .ordinary-text-bubble')).toBeVisible();
    await expect(role.locator('.mini-avatar').first()).toBeVisible();
    await expect(role.locator('.chat-quoted-content')).toContainText('你在哪里？');
    for(const row of [role,mine]){
      const card=row.locator('.chat-location-card');
      await expect(card).toBeVisible();
      await expect(row.locator('.bubble')).toHaveCount(0,{timeout:3000});
      await expect(row.locator('.chat-time')).toBeVisible();
      await expect(card.locator('.chat-time')).toHaveCount(0);
      await expect.poll(()=>card.locator('img').evaluate((img:HTMLImageElement)=>[img.naturalWidth,img.naturalHeight])).toEqual([1672,941]);
      const fit=await card.evaluate(card=>{
        const label=card.querySelector('.chat-location-label')!,img=card.querySelector('img')!,r=card.getBoundingClientRect(),i=img.getBoundingClientRect(),t=label.getBoundingClientRect();
        return Math.abs(i.left-r.left)<1 && Math.abs(i.right-r.right)<1 && Math.abs(i.top-t.bottom)<1 && Math.abs(i.bottom-r.bottom)<1;
      });
      expect(fit).toBe(true);
    }
    await expect(mine.locator('.chat-time .msg-receipt')).toBeVisible();
    expect(await role.locator('.chat-location-title').evaluate(el=>{
      const css=getComputedStyle(el);
      return el.scrollWidth>el.clientWidth && css.textOverflow==='ellipsis' && css.whiteSpace==='nowrap';
    })).toBe(true);
    const positions=await page.locator('.chat-location-card').evaluateAll(cards=>cards.map(card=>card.getBoundingClientRect().left));
    expect(positions[0]).toBeLessThan(positions[1]);
    await role.locator('.chat-location-card').click();
    await expect(page.locator('#modal-overlay h2')).toHaveText(longName);
    await page.locator('#modal-overlay').getByRole('button',{name:'消息操作'}).click();
    await page.locator('#modal-overlay').getByRole('button',{name:'引用',exact:true}).click();
    await expect(page.locator('.chat-quote-compose')).toContainText(longName);
    await page.locator('[data-action="cancel-chat-quote"]').click();
    await mine.locator('.chat-location-card').click();
    await page.locator('#modal-overlay').getByRole('button',{name:'消息操作'}).click();
    const recall=page.locator('#modal-overlay').getByRole('button',{name:'撤回',exact:true});
    if(theme==='night'){
      await recall.click();
      await expect(page.locator('[data-recalled-id="user-location"]')).toContainText('你撤回了一条消息');
      await expect(mine).toHaveCount(0);
    }else{
      await expect(recall).toBeVisible();
      await page.locator('#modal-overlay .modal-close').click();
    }
  }
});

test('Voice call: ring, connect, simulated mic, hang up and reopen transcript in mobile WebKit',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const engine=window.ParallelOffline!;await (engine as any).ready;
    const pack=JSON.parse(engine.exportData()),pid='live-call-ui',cid='re-game:leon:re6';
    pack.data.profiles=[{id:pid,name:'Call UI',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:new Date().toISOString()}];
    pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:new Date().toISOString()};
    engine.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile',pid);
  });
  await page.reload();
  const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="yes"]');
  await choose.waitFor({state:'visible',timeout:10000});await choose.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await page.locator('#mobile-nav [data-tab="messages"]').click();
  await page.locator('.thread-card').first().click();
  await page.locator('[data-action="toggle-chat-plus"]').click();
  await page.locator('[data-feature="call"]').click();
  const screen=page.locator('#voice-call-screen');
  await expect(screen).toBeVisible();
  await expect(screen).toContainText('正在拨打');
  await expect(screen.locator('[data-call-action="mic"]')).toBeDisabled();
  await expect(screen).toContainText('正在和 Leon S. Kennedy 通话',{timeout:10000});
  await expect(screen).toContainText('Hey, what’s up?');
  await screen.locator('[data-call-action="mic"]').click();
  await screen.locator('#voice-call-input').fill('（轻声）想你了。');
  await screen.locator('[data-call-action="send"]').click();
  await expect(screen.locator('.voice-call-transcript')).toContainText('I’m listening.');
  await expect(screen.locator('.voice-call-transcript')).toContainText('（轻声）想你了。');
  await screen.locator('[data-call-action="hangup"]').click();
  await expect(screen).toHaveCount(0);
  await expect(page.locator('.voice-call-card')).toHaveCount(1);
  await page.locator('.voice-call-card').click();
  await expect(page.locator('.voice-call-archive')).toContainText('（轻声）想你了。');
  await expect(page.locator('.voice-call-archive')).toContainText('I’m listening.');
  expect(errors).toEqual([]);
});

test('Video call: original square artwork, visual and spoken turns, hangup and archive',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const engine=window.ParallelOffline!;await (engine as any).ready;
    const pack=JSON.parse(engine.exportData()),pid='video-call-ui',cid='re-game:leon:re6';
    pack.data.profiles=[{id:pid,name:'Video UI',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:new Date().toISOString()}];
    pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:new Date().toISOString()};
    engine.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile',pid);
  });
  await page.reload();
  const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="yes"]');
  await choose.waitFor({state:'visible',timeout:10000});await choose.click();
  await page.locator('#mobile-nav [data-tab="messages"]').click();
  await page.locator('.thread-card').first().click();
  await page.locator('[data-action="toggle-chat-plus"]').click();
  await page.locator('[data-feature="videocall"]').click();
  const screen=page.locator('#voice-call-screen');
  await expect(screen).toHaveClass(/video-call-screen/);
  const preview=screen.locator('.video-call-frame img');
  await expect.poll(()=>preview.evaluate((img:HTMLImageElement)=>[img.naturalWidth,img.naturalHeight])).toEqual([1254,1254]);
  await expect(preview).toHaveCSS('object-fit','contain');
  await expect(screen).toContainText('正在和 Leon S. Kennedy 视频通话',{timeout:10000});
  await expect(screen.locator('.video-call-visual').first()).toContainText('镜头接通');
  await screen.locator('[data-call-action="mic"]').click();
  await screen.locator('#video-call-visual-input').fill('我举起咖啡。');
  await screen.locator('#voice-call-input').fill('早上好。');
  await screen.locator('[data-call-action="send"]').click();
  await expect(screen.locator('.voice-call-transcript')).toContainText('I’m listening.');
  await expect(screen.locator('.voice-call-transcript')).toContainText('我举起咖啡。');
  await expect(screen.locator('.voice-call-transcript')).toContainText('早上好。');
  await screen.locator('[data-call-action="hangup"]').click();
  await expect(screen).toHaveCount(0);
  await expect(page.locator('.voice-call-card')).toContainText('视频通话');
  await page.locator('.voice-call-card').click();
  await expect(page.locator('.voice-call-archive')).toContainText('我举起咖啡。');
  await expect(page.locator('.voice-call-archive')).toContainText('对方微微偏头');
  expect(errors).toEqual([]);
});

test('Appearance: night palette is optional, persistent and reversible in mobile WebKit',async({page})=>{
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
  await choose.waitFor({state:'visible',timeout:10000});await choose.click();
  await page.locator('#mobile-nav [data-tab="terminal"]').click();
  const day=page.locator('[data-action="ui-theme"][data-theme="day"]'),night=page.locator('[data-action="ui-theme"][data-theme="night"]');
  await expect(day).toHaveAttribute('aria-pressed','true');
  await night.click();
  await expect(page.locator('html')).toHaveAttribute('data-parallel-theme','night');
  await expect(night).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.main-panel')).toHaveCSS('background-color','rgb(27, 43, 67)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content','#121d30');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-parallel-theme','night');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  // A fresh page boot schedules the no-API prompt asynchronously. Wait for
  // the actual dialog rather than sampling visibility before it is mounted.
  await choose.waitFor({state:'visible',timeout:10000});
  await choose.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await page.locator('#mobile-nav [data-tab="terminal"]').click();
  await expect(night).toHaveAttribute('aria-pressed','true');
  await day.click();
  await expect(page.locator('html')).toHaveAttribute('data-parallel-theme','day');
  await expect(page.locator('.main-panel')).toHaveCSS('background-color','rgb(255, 253, 249)');
});

test('World anomalies: create inactive, switch globally, reload and turn off in mobile WebKit',async({page})=>{
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const e=window.ParallelOffline!;
    const r=await e.request('/profile',{name:'World UI',age:25,gender:'female'}) as {profile:{id:string}};
    localStorage.setItem('parallel-active-profile',r.profile.id);
  });
  await page.reload();
  const choose=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
  await choose.waitFor({state:'visible',timeout:10000});await choose.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  const entry=page.locator('#world-anomaly-entry');
  await entry.click();
  await page.locator('#world-name').fill('兽化');
  await page.locator('#world-description').fill('所有角色长出兽耳兽尾。');
  await page.locator('#world-create-btn').click();
  const toggle=page.getByRole('switch',{name:'兽化'});
  await expect(toggle).toHaveAttribute('aria-checked','false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked','true');
  await page.reload();
  await choose.waitFor({state:'visible',timeout:10000});await choose.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await expect(entry).toHaveAttribute('data-count','1');
  await entry.click();
  await expect(toggle).toHaveAttribute('aria-checked','true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked','false');
  await expect(entry).toHaveAttribute('data-count','');
});

test('Border collie stickers retain their opaque chin in both palettes',async({page})=>{
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const stickers=['dog-confused','dog-angry','dog-happy','dog-stars'];
  await page.evaluate((stickers)=>{
    const engine=window.ParallelOffline!,pack=JSON.parse(engine.exportData()),pid='sticker-matte-ui',cid='re-game:leon:re6';
    const now=Date.now(),at=new Date(now).toISOString();
    pack.data.profiles=[{id:pid,name:'Sticker fixture',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:at}];
    pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:at};
    pack.data.messages=stickers.map((id,i)=>({id,profile_id:pid,character_id:cid,mode:'chat',engine:'live',sender:i%2?'user':'ai',text:'[发送表情包]',sticker_id:id,created_at:new Date(now+i).toISOString()}));
    engine.importData(JSON.stringify(pack));localStorage.setItem('parallel-active-profile',pid);
  },stickers);

  for(const theme of ['day','night']){
    await page.evaluate(theme=>localStorage.setItem('parallel-ui-theme',theme),theme);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-parallel-theme',theme);
    await page.locator('#mobile-nav [data-tab="messages"]').click();
    await page.locator('.thread-card').first().click();
    for(const id of stickers){
      const img=page.locator('[data-message-id="'+id+'"] .chat-sticker-image');
      await expect(img).toBeVisible();
      const [chin,margin]=await img.evaluate(async (image:HTMLImageElement)=>{
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
        const ctx=canvas.getContext('2d')!;
        ctx.drawImage(image,0,0);
        return [ctx.getImageData(Math.round(canvas.width*250/512),Math.round(canvas.height*345/512),1,1).data[3],ctx.getImageData(8,8,1,1).data[3]];
      });
      expect(chin,id+' white chin alpha').toBeGreaterThanOrEqual(240);
      expect(margin,id+' background alpha').toBe(0);
    }
  }
});

test('Diary: saved dates and an old rewrite stay accessible during a meeting',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-04T00:32:00Z'));
  const requests:string[]=[];
  await page.route('https://diary-ui.test/**',async route=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    const body=route.request().postDataJSON();
    requests.push(String(body.messages?.[0]?.content||''));
    await route.fulfill({status:200,headers,json:{choices:[{message:{content:JSON.stringify({content:'白天在窗边那一小会儿，我其实不想起身。'})},finish_reason:'stop'}]}});
  });
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const engine=window.ParallelOffline!,pack=JSON.parse(engine.exportData());
    const pid='diary-ui',cid='re-game:carlos:re3',pair=pid+'|'+cid;
    pack.data.profiles=[{id:pid,name:'Diary UI',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],created_at:'2026-11-20T01:00:00Z'}];
    pack.data.relations[pair]={profile_id:pid,character_id:cid,status:'matched',mode:'meeting',active_meeting_id:'diary-ui-meeting',diary_mode:'off',updated_at:'2026-12-03T17:30:00Z'};
    pack.data.messages=[
      {id:'diary-ui-old',profile_id:pid,character_id:cid,mode:'chat',sender:'user',engine:'human',text:'今天我在窗边多陪了你一会。',created_at:'2026-11-24T16:00:00Z'},
      {id:'diary-ui-new',profile_id:pid,character_id:cid,mode:'meeting',meeting_id:'diary-ui-meeting',sender:'user',engine:'human',text:'这场见面还在继续。',created_at:'2026-12-03T18:00:00Z'}
    ];
    pack.data.meetings=[{id:'diary-ui-meeting',profile_id:pid,character_id:cid,started_at:'2026-12-03T17:30:00Z',ended_at:'',finished_at:'',location:'家里',entries:[{id:'diary-ui-new',sender:'user',text:'这场见面还在继续。',created_at:'2026-12-03T18:00:00Z'}]}];
    pack.data.diaries={[pair]:{byDate:{
      '2026-11-20':{id:'migration-only',date:'2026-11-20',engine:'live',content:'只有迁移前副本还存着的那篇。'},
      '2026-11-22':{id:'kept',date:'2026-11-22',engine:'live',title:'旧标题',content:'这篇较早的原文还在。'},
      '2026-11-24':{id:'template',date:'2026-11-24',engine:'fallback',content:'今天没有完整、可核对的现场行踪记录。'}
    }}};
    await engine.importData(JSON.stringify(pack));
    await (engine as typeof engine & {upgradeStorage():Promise<unknown>}).upgradeStorage();
    // Simulate the exact prior version: an entry survives only in the immutable copy.
    delete pack.data.diaries[pair].byDate['2026-11-20'];
    await engine.importData(JSON.stringify(pack));
    localStorage.setItem('parallel-active-profile',pid);
    await engine.request('/settings',{base_url:'https://diary-ui.test/v1',api_key:'test-only',model:'mock',auto_translate:false});
  });
  await page.reload();
  await page.locator('#mobile-nav [data-tab="messages"]').click();
  await page.locator('.thread-card').first().click();
  await page.locator('[data-action="open-char-hub"]').first().click();
  await page.locator('[data-action="open-diary"]').click();
  await expect(page.locator('#modal-root')).toContainText('已存日记（2 篇）');
  const dates=page.locator('#diary-history-select');
  await expect(dates).toHaveValue('2026-12-03');
  await dates.selectOption('2026-11-22');
  await expect(page.locator('.diary-prose')).toContainText('这篇较早的原文还在');
  await expect(page.locator('#modal-root')).not.toContainText('旧标题');
  await page.locator('[data-action="open-legacy-diary"]').click();
  await page.locator('#legacy-diary-date').selectOption('2026-11-20');
  await expect(page.locator('.diary-prose')).toContainText('只有迁移前副本还存着的那篇');
  await page.getByRole('button',{name:'回当前日记本'}).click();
  await expect(page.locator('#modal-root')).toContainText('已存日记（2 篇）');
  await dates.selectOption('2026-11-24');
  await expect(page.locator('#modal-root')).toContainText('旧版模板');
  expect(requests).toHaveLength(0);
  await expect(page.locator('[data-action="ask-diary-regenerate"]')).toBeEnabled();
  await page.locator('[data-action="ask-diary-regenerate"]').click();
  await page.locator('[data-action="confirm-diary-regenerate"]').click();
  await expect(page.locator('.diary-prose')).toContainText('我其实不想起身');
  expect(requests.filter(x=>x.includes('第一人称私密日记'))).toHaveLength(1);
  const retained=await page.evaluate(()=>{
    const {data}=JSON.parse(window.ParallelOffline!.exportData());
    const pair='diary-ui|re-game:carlos:re3';
    return {scene:data.relations[pair].active_meeting_id,older:data.diaries[pair].byDate['2026-11-22'].content};
  });
  expect(retained).toEqual({scene:'diary-ui-meeting',older:'这篇较早的原文还在。'});
});

test('World toolkit: frozen mainline does not block isolated stories, reload, retries, or deletion',async({page})=>{
  const requests:string[]=[];
  await page.route('https://world-toolkit.test/**',async route=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    requests.push(JSON.stringify(route.request().postDataJSON().messages));
    if(requests.length===1||requests.length===3){await route.fulfill({status:503,headers,json:{error:{message:'试验服务暂时不可用'}}});return;}
    const content=requests.length===2?'旧唱片在雨夜的便利店又转了起来。':'他借着便利店的灯认出了那把钥匙。';
    await route.fulfill({status:200,headers,json:{choices:[{message:{content},finish_reason:'stop'}]}});
  });
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  const cid='re-game:carlos:re3';
  await page.evaluate(async cid=>{
    const e=window.ParallelOffline!,pack=JSON.parse(e.exportData()),pid='toolkit-profile';
    const at=new Date(Date.now()-60_000).toISOString();
    pack.data.profiles=[{id:pid,name:'Toolkit',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],created_at:at}];
    for(const c of [cid,'re-game:leon:re6']){
      pack.data.relations[pid+'|'+c]={profile_id:pid,character_id:c,status:'matched',mode:'chat',diary_mode:'off',updated_at:at};
    }
    pack.data.messages=[{id:'joint-record',profile_id:pid,character_id:cid,mode:'chat',sender:'user',engine:'human',text:'我们一起整理过那批旧唱片。',created_at:at}];
    await e.importData(JSON.stringify(pack));
    localStorage.setItem('parallel-active-profile',pid);
    await e.request('/settings',{base_url:'https://world-toolkit.test/v1',api_key:'test-only',model:'mock',auto_translate:false,archive_enabled:false,proactive_mode:'off'});
  },cid);
  await page.reload();
  await page.locator('#world-anomaly-entry').click();
  await page.getByRole('button',{name:'记忆注入',exact:true}).click();
  await page.locator('#impression-name').fill('钟楼');
  await page.locator('#impression-text').fill('一个未发生的钟楼梦境。');
  await page.getByRole('button',{name:'保存草稿'}).click();
  await expect(page.locator('[data-impression-open]')).toHaveText(/钟楼/);
  await expect(page.locator('#impression-text')).toHaveValue('');
  await page.locator('[data-impression-open]').click();
  await expect(page.locator('#impression-text')).toHaveValue('一个未发生的钟楼梦境。');
  await page.locator('#impression-summary').click();
  const picks=page.locator('[data-impression-recipient]');
  await expect(picks).toHaveCount(2);
  await expect(page.locator('#impression-inject')).toBeDisabled();
  await page.locator('[data-impression-recipient][value="'+cid+'"]').check();
  await page.getByRole('button',{name:'注入',exact:true}).click();
  await expect(page.locator('#impression-status')).toContainText('不能撤回');
  await page.getByRole('button',{name:'确认注入'}).click();
  await expect(page.locator('#impression-status')).toContainText('已注入');
  await expect(page.locator('[data-impression-recipient][value="'+cid+'"]')).toBeDisabled();
  await expect(page.locator('[data-impression-recipient][value="re-game:leon:re6"]')).toBeEnabled();
  await expect(page.locator('.impression-receipt')).toHaveText('待消化');
  const deliveries=()=>page.evaluate(()=>{
    const {profiles}=JSON.parse(window.ParallelOffline!.exportData()).data;
    return profiles.find((p:{id:string})=>p.id==='toolkit-profile').memory_impressions.deliveries;
  });
  const originalDeliveries=await deliveries();
  expect(originalDeliveries).toHaveLength(1);
  expect(originalDeliveries[0]).toMatchObject({character_id:cid,text:'一个未发生的钟楼梦境。'});
  await page.locator('#impression-text').fill('后来才写下的版本。');
  await page.getByRole('button',{name:'保存修改'}).click();
  await expect(page.locator('#impression-status')).toContainText('只用于以后的注入');
  await expect(page.locator('[data-impression-recipient][value="'+cid+'"]')).toBeEnabled();
  await expect(page.locator('#impression-inject')).toBeDisabled();
  expect(await deliveries()).toEqual(originalDeliveries);
  await page.getByRole('button',{name:'删除条目'}).click();
  await expect(page.locator('#impression-status')).toContainText('不会消失');
  await page.getByRole('button',{name:'删除条目'}).click();
  await expect(page.locator('[data-impression-open]')).toHaveCount(0);
  const overlap=await page.locator('.world-toolkit-tabs').evaluate(nav=>nav.getBoundingClientRect().right>document.querySelector('.modal-close')!.getBoundingClientRect().left);
  expect(overlap).toBe(false);
  expect(requests).toHaveLength(0);
  const main=()=>page.evaluate(()=>{
    const d=JSON.parse(window.ParallelOffline!.exportData()).data;
    return {profiles:d.profiles.map(({parallel_stories,...p}:Record<string,unknown>)=>p),messages:d.messages,diaries:d.diaries,events:d.events,episodes:d.episodicMemories,monitor:d.surveillance,relations:d.relations};
  });
  const frozenAt=await page.evaluate(async cid=>{
    const e=window.ParallelOffline!,p={profileId:'toolkit-profile',characterId:cid};
    await e.request('/character-freeze',{...p,frozen:true});
    return JSON.parse(e.exportData()).data.relations[p.profileId+'|'+cid].frozen_at;
  },cid);
  expect(frozenAt).toBeTruthy();
  const before=await main();
  await page.getByRole('button',{name:'平行世界',exact:true}).click();
  await page.getByRole('button',{name:'新建平行世界'}).click();
  await page.locator('#parallel-story-name').fill('雨夜唱片');
  await page.locator('#parallel-story-character').selectOption(cid);
  await page.locator('#parallel-story-premise').fill('如果我们在雨夜的便利店听到那张旧唱片。');
  await page.getByRole('button',{name:'保存开头'}).click();
  await expect(page.locator('[data-parallel-story-open]')).toHaveText(/雨夜唱片/);
  expect(requests).toHaveLength(0);
  await page.locator('[data-parallel-story-open]').click();
  await page.getByRole('button',{name:'开始故事'}).click();
  await expect(page.locator('#parallel-story-status')).toContainText('续写失败');
  await expect(page.locator('#parallel-story-thread')).toContainText('如果我们在雨夜的便利店听到那张旧唱片。');
  await page.getByRole('button',{name:'一键重试'}).click();
  await expect(page.locator('#parallel-story-thread')).toContainText('旧唱片在雨夜的便利店又转了起来。');
  await page.reload();
  await page.locator('#world-anomaly-entry').click();
  await page.getByRole('button',{name:'平行世界',exact:true}).click();
  await page.locator('[data-parallel-story-open]').click();
  await expect(page.locator('#parallel-story-thread')).toContainText('旧唱片在雨夜的便利店又转了起来。');
  await page.locator('#parallel-story-input').fill('我拿出刚捡到的钥匙。');
  await page.getByRole('button',{name:'发送续写'}).click();
  await expect(page.locator('#parallel-story-status')).toContainText('续写失败');
  await expect(page.locator('#parallel-story-input')).toHaveValue('我拿出刚捡到的钥匙。');
  await page.getByRole('button',{name:'一键重试'}).click();
  await expect(page.locator('#parallel-story-thread')).toContainText('他借着便利店的灯认出了那把钥匙。');
  await expect(page.locator('#parallel-story-thread')).toContainText('我拿出刚捡到的钥匙。');
  expect(requests).toHaveLength(4);
  expect(requests[1]).toContain('我们一起整理过那批旧唱片');
  expect(requests[1]).not.toContain('一个未发生的钟楼梦境');
  expect(requests[3]).toContain('旧唱片在雨夜的便利店又转了起来。');
  expect(await main()).toEqual(before);
  await page.getByRole('button',{name:'删除故事'}).click();
  await page.getByRole('button',{name:'确认删除'}).click();
  await expect(page.locator('[data-parallel-story-open]')).toHaveCount(0);
  expect(requests).toHaveLength(4);
  expect(await main()).toEqual(before);
});
