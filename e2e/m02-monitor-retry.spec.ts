import {test,expect} from '@playwright/test';

test.use({timezoneId:'UTC'});

test('monitor error banner retries just the failed daily plan on mobile',async({page})=>{
  await page.clock.install({time:new Date('2026-11-22T13:05:00Z')});
  const calls:string[]=[];
  await page.route('**/mock-monitor/v1/chat/completions',async route=>{
    const body=route.request().postDataJSON();
    calls.push(String(body?.messages?.[0]?.content||''));
    const slots=Array.from({length:8},(_,i)=>({
      start:String(i*3).padStart(2,'0')+':00',end:i===7?'23:59':String((i+1)*3).padStart(2,'0')+':00',
      location:'训练区',status:'日常',activity:'整理物资',scene:'他带着当天所需的物资去了训练区。'
    }));
    await route.fulfill({status:200,json:{choices:[{message:{role:'assistant',
      content:calls.length<=3?'{"slots":[':JSON.stringify({slots})},finish_reason:'stop'}]}});
  });
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const e=window.ParallelOffline!,pack=JSON.parse(e.exportData());
    const pid='daily-monitor-retry',cid='re-game:leon:re6',key=pid+'|'+cid;
    const at='2026-11-22T13:00:00.000Z';
    pack.data.profiles=[{id:pid,name:'Monitor tester',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:at}];
    pack.data.relations[key]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:at};
    pack.data.messages=[{id:'keep-chat',profile_id:pid,character_id:cid,mode:'chat',engine:'live',sender:'ai',text:'已保存的短信不用重发',created_at:at}];
    pack.data.bgErrors={[key]:{surveillance:{task_type:'surveillance',task_label:'每日监控行踪生成',profile_id:pid,character_id:cid,error_code:'INVALID_STRUCTURED_JSON',http_status:200,title:'模型返回了无效 JSON',message:'本次生成失败。',count:1,updated_at:at}}};
    e.importData(JSON.stringify(pack));
    await e.request('/surveillance',{profileId:pid,characterId:cid,readOnly:true});
    await e.request('/settings',{base_url:location.origin+'/mock-monitor/v1',api_key:'test-key-no-live-requests',model:'mock',auto_translate:false});
    localStorage.setItem('parallel-active-profile',pid);
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#mobile-nav [data-tab="messages"]').click();
  await page.locator('.thread-card').first().click();
  await expect(page.locator('#view')).toContainText('已保存的短信不用重发');
  const banner=page.getByTestId('bg-error-banner');
  const bannerRetry=banner.getByRole('button',{name:'一键重试'});
  const dialog=page.getByTestId('api-error-modal');
  const dialogRetry=page.getByTestId('api-error-retry-btn');
  await expect(banner).toContainText('每日监控行踪生成');
  await expect(banner).toContainText('INVALID_STRUCTURED_JSON');
  expect(calls).toHaveLength(0);
  await bannerRetry.click();
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('api-error-code')).toContainText('INVALID_STRUCTURED_JSON');
  await expect(page.getByTestId('api-error-task-type')).toHaveText('每日监控行踪生成');
  expect(calls).toHaveLength(1);
  await page.getByTestId('api-error-pause-btn').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('paused-task-banner')).toHaveCount(0);
  await bannerRetry.click();
  await expect(dialog).toBeVisible();
  expect(calls).toHaveLength(2);
  await dialogRetry.click();
  await expect(dialogRetry).toBeEnabled();
  expect(calls).toHaveLength(3);
  await dialogRetry.click();
  await expect(page.locator('#modal-root')).toContainText('训练区');
  expect(calls).toHaveLength(4);
  expect(calls.every(prompt=>prompt.includes('完整一日生活足迹监控表'))).toBe(true);
  const archive=await page.evaluate(()=>JSON.parse(window.ParallelOffline!.exportData()).data.messages.map((m:{id:string;text:string})=>[m.id,m.text]));
  expect(archive).toEqual([['keep-chat','已保存的短信不用重发']]);
});
