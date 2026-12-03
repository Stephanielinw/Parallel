import {test,expect} from '@playwright/test';

// WebKit, mobile viewport and touch configuration come from playwright.m02.config.ts.
test('M03: two JSON copies are checked locally without changing the active save',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).ParallelOffline))).toBe(true);
  const prompt=page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]');
  await prompt.waitFor({state:'visible',timeout:10000});
  await prompt.click();
  await expect(page.locator('#modal-overlay')).toHaveCount(0);
  await page.locator('#mobile-nav [data-action="nav"][data-tab="terminal"]').click();
  await expect(page.locator('#portable-backup-check')).toHaveCount(1);
  const snapshot=await page.evaluate(()=>JSON.parse((window as any).ParallelOffline.exportData()).data);
  const fileData=await page.evaluate(()=>{
    const pack=JSON.parse((window as any).ParallelOffline.exportData());
    pack.data.messages.push({
      id:'m03-json-only',profile_id:'m03-fixture',character_id:'re-game:leon:re6',
      mode:'chat',sender:'user',text:'这段长文本绝不能出现在核验报告里 🐕‍🦺',
      created_at:'2026-11-22T17:45:00Z'
    });
    return JSON.stringify(pack);
  });
  const buffer=Buffer.from(fileData,'utf8');
  await page.locator('#portable-backup-check').setInputFiles([
    {name:'M03_backup_copy_A.json',mimeType:'application/json',buffer},
    {name:'M03_backup_copy_B.json',mimeType:'application/json',buffer}
  ]);
  await expect(page.locator('#modal-overlay')).toContainText('两份文件的 SHA-256 一致');
  await expect(page.locator('#modal-overlay')).toContainText('消息 1');
  await expect(page.locator('#modal-overlay')).not.toContainText('这段长文本绝不能出现在核验报告里');
  const after=await page.evaluate(()=>JSON.parse((window as any).ParallelOffline.exportData()).data);
  expect(after).toEqual(snapshot);
  await page.locator('#modal-overlay [data-action="close-modal"]').first().click();
  await page.locator('#portable-backup-check').setInputFiles({
    name:'M03_broken.json',mimeType:'application/json',buffer:Buffer.from('not valid JSON')
  });
  await expect(page.locator('#modal-overlay')).toContainText('备份检查未通过');
  expect(await page.evaluate(()=>JSON.parse((window as any).ParallelOffline.exportData()).data)).toEqual(snapshot);
  expect(errors).toEqual([]);
});
test('ALIGN-25: complete photos round-trip; incomplete backup needs explicit text-only restore',async({page,context})=>{
  const pid='a25-profile',cid='re-game:leon:re6';
  const start=async(p:typeof page)=>{
    await p.goto('/Parallel/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>Boolean((window as any).ParallelOffline));
    await p.evaluate(()=> (window as any).ParallelOffline.ready);
    await p.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]').click();
    await p.locator('#mobile-nav [data-tab="terminal"]').click();
  };
  const upload=async(p:typeof page,pack:unknown)=>{
    await p.locator('#portable-restore').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});
  };
  const saved=async(p:typeof page)=>p.evaluate(()=>JSON.parse((window as any).ParallelOffline.exportData()).data);
  const photo=async(p:typeof page)=>p.evaluate(async({pid,cid})=>
    (await (window as any).ParallelOffline.request('/chat-photo-read',{profileId:pid,characterId:cid,messageId:'photo'})).data,{pid,cid});

  await start(page);
  const fixture=await page.evaluate(async({pid,cid})=>{
    const e=(window as any).ParallelOffline,pack=JSON.parse(e.exportData()),d=pack.data,at=new Date().toISOString();
    d.profiles=[{id:pid,name:'需要保护的原档',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:at}];
    d.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',updated_at:at};
    const base={profile_id:pid,character_id:cid,mode:'chat',sender:'user',engine:'human',created_at:at};
    d.messages=[{...base,id:'photo',text:'[照片]',photo_kind:'gallery',photo_ref:'seed'},{...base,id:'plain',text:'原始聊天'}];
    const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4;
    const g=canvas.getContext('2d')!;g.fillStyle='#086ad8';g.fillRect(0,0,4,4);
    const image=canvas.toDataURL('image/jpeg');
    pack.chatPhotoFiles=[{ref:'seed',data:image}];
    await e.importDataWithPhotos(JSON.stringify(pack));
    await e.upgradeStorage();
    return {pack:JSON.parse(await e.exportDataWithPhotos()),image};
  },{pid,cid});
  const before=await saved(page);
  expect(await photo(page)).toBe(fixture.image);

  // A new page on a different origin is not needed: use another isolated context.
  const isolated=await context.browser()!.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,baseURL:page.url()});
  try{
    const out=await isolated.newPage();
    await start(out);
    await upload(out,fixture.pack);
    await out.locator('[data-action=confirm-restore-backup]').click();
    await expect(out.locator('#toast')).toContainText('已恢复');
    await out.reload({waitUntil:'domcontentloaded'});
    await out.waitForFunction(()=>Boolean((window as any).ParallelOffline));
    await out.evaluate(()=> (window as any).ParallelOffline.ready);
    expect((await saved(out)).messages.find((x:any)=>x.id==='plain').text).toBe('原始聊天');
    expect(await photo(out)).toBe(fixture.image);
  }finally{await isolated.close();}

  const bad=structuredClone(fixture.pack);delete bad.chatPhotoFiles;
  bad.data.profiles[0].name='文字备份';
  await upload(page,bad);
  const modal=page.locator('#modal-overlay');
  await expect(modal).toContainText('当前存档未改动');
  await expect(modal).toContainText('1 条聊天照片');
  await expect(modal.locator('[data-action=confirm-restore-backup]')).toHaveCount(0);
  await modal.getByRole('button',{name:'取消',exact:true}).click();
  expect((await saved(page)).messages).toEqual(before.messages);
  expect(await photo(page)).toBe(fixture.image);

  await upload(page,bad);
  await modal.getByRole('button',{name:'仅恢复文字并覆盖',exact:true}).click();
  await expect(page.locator('#toast')).toContainText('照片未导入');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean((window as any).ParallelOffline));
  await page.evaluate(()=> (window as any).ParallelOffline.ready);
  const recovered=await saved(page);
  expect(recovered.profiles[0].name).toBe('文字备份');
  expect(recovered.messages.find((x:any)=>x.id==='plain').text).toBe('原始聊天');
  expect(recovered.messages.find((x:any)=>x.id==='photo').text).toBe('[照片未恢复]');
  expect(recovered.messages.find((x:any)=>x.id==='photo').photo_ref).toBeUndefined();
});
