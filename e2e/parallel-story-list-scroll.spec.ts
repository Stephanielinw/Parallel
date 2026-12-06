import {test,expect} from '@playwright/test';

for(const {width,height} of [{width:320,height:568},{width:390,height:844}]){
  test(`Parallel story list scrolls without moving its footer at ${width}×${height}`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto('/Parallel/');
    await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
    await page.evaluate(async()=>{
      const engine=window.ParallelOffline!;
      const pack=JSON.parse(engine.exportData());
      const pid='p-story-scroll',cid='re-game:carlos:re3',date=new Date().toISOString();
      pack.data.profiles=[{id:pid,name:'Story Test',age:25,gender:'female',
        interested_in:['all'],min_age:18,max_age:65,sources:[],created_at:date}];
      pack.data.relations={[`${pid}|${cid}`]:{profile_id:pid,character_id:cid,status:'matched',
        mode:'chat',updated_at:date}};
      await engine.importData(JSON.stringify(pack));
      localStorage.setItem('parallel-active-profile',pid);
      await engine.request('/settings',{demo_enabled:true});
      await engine.request('/parallel-story',{profileId:pid,action:'create',characterId:cid,name:'故事 1',premise:'虚构测试。'});
    });
    await page.reload();
    await page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]').click();
    const openList=async()=>{
      await page.locator('#world-anomaly-entry').click();
      await page.getByRole('button',{name:'平行世界',exact:true}).click();
    };
    await openList();
    const list=page.getByRole('region',{name:'已保存的平行世界'});
    const rows=list.locator('[data-parallel-story-open]');
    const create=page.getByRole('button',{name:'新建平行世界',exact:true});
    await expect(rows).toHaveCount(1);
    expect(await list.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
    await expect(create).toBeInViewport();

    await page.locator('#modal-overlay .modal-close').click();
    await page.evaluate(async()=>{
      for(let i=2;i<=9;i++)await window.ParallelOffline!.request('/parallel-story',
        {profileId:'p-story-scroll',action:'create',characterId:'re-game:carlos:re3',name:'故事 '+i,premise:'虚构测试。'});
    });
    await openList();
    await expect(rows).toHaveCount(9);
    await expect(create).toBeInViewport();
    const metrics=await list.evaluate(el=>{
      const b=el.getBoundingClientRect();
      return {overflows:el.scrollHeight>el.clientHeight,
        visible:[...el.querySelectorAll('button')].filter(row=>{
          const r=row.getBoundingClientRect();return r.top>=b.top-1&&r.bottom<=b.bottom+1;
        }).length, modal:el.closest('.modal')!.scrollTop};
    });
    expect(metrics.overflows).toBe(true);
    expect(metrics.visible).toBeGreaterThanOrEqual(3);
    expect(metrics.visible).toBeLessThanOrEqual(5);
    const buttonBox=await create.boundingBox();
    await list.evaluate(el=>{el.scrollTop=el.scrollHeight});
    expect(await list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
    expect(await list.evaluate(el=>el.closest('.modal')!.scrollTop)).toBe(metrics.modal);
    expect((await create.boundingBox())!.y).toBeCloseTo(buttonBox!.y,0);
    const lastTitle=await rows.last().locator('b').innerText();
    await rows.last().click();
    await expect(page.locator('.parallel-story-dialog h2')).toHaveText(lastTitle);
  });
}

test('Parallel story picker shows the version of every matched character with a shared name',async({page})=>{
  await page.goto('/Parallel/');
  await expect.poll(()=>page.evaluate(()=>Boolean(window.ParallelOffline))).toBe(true);
  await page.evaluate(async()=>{
    const engine=window.ParallelOffline!,pack=JSON.parse(engine.exportData());
    const pid='p-story-cast',date=new Date().toISOString();
    const ids=['re-game:leon:re2','re-game:leon:re4','re-game:leon:re6',
      're-game:ada:re2','re-game:ada:re4','re-game:carlos:re3'];
    pack.data.profiles=[{id:pid,name:'Story Cast',age:25,gender:'female',
      interested_in:['all'],min_age:18,max_age:65,sources:[],created_at:date}];
    pack.data.relations=Object.fromEntries(ids.map(id=>[`${pid}|${id}`,{
      profile_id:pid,character_id:id,status:'matched',mode:'chat',updated_at:date
    }]));
    await engine.importData(JSON.stringify(pack));
    localStorage.setItem('parallel-active-profile',pid);
    await engine.request('/settings',{demo_enabled:true});
  });
  await page.reload();
  await page.locator('#modal-overlay [data-action="choose-api-mode"][data-demo="no"]').click();
  await page.locator('#world-anomaly-entry').click();
  await page.getByRole('button',{name:'平行世界',exact:true}).click();
  await page.getByRole('button',{name:'新建平行世界',exact:true}).click();
  const picker=page.getByLabel('角色',{exact:true});
  for(const [role,name,versions] of [
    ['leon','Leon S. Kennedy',[2,4,6]],['ada','Ada Wong',[2,4]]
  ] as const){
    for(const version of versions){
      await expect(picker.locator(`option[value="re-game:${role}:re${version}"]`))
        .toHaveText(new RegExp(`^${name} · Resident Evil ${version} · `));
    }
  }
  await expect(picker.locator('option[value="re-game:carlos:re3"]')).toHaveText('Carlos Oliveira · 生化危机 · 游戏');
  await picker.selectOption('re-game:leon:re4');
  await expect(picker.locator('option:checked')).toHaveText(/Resident Evil 4/);
  await page.getByLabel('名称',{exact:true}).fill('指定版本');
  await page.getByLabel('开头',{exact:true}).fill('虚构测试。');
  await page.getByRole('button',{name:'保存开头',exact:true}).click();
  await expect(page.getByRole('region',{name:'已保存的平行世界'})).toContainText('指定版本');
  await expect.poll(()=>page.evaluate(async()=>{
    const engine=window.ParallelOffline!;
    const list=await engine.request('/parallel-story',{profileId:'p-story-cast',action:'list'});
    const state=await engine.request('/parallel-story',{profileId:'p-story-cast',action:'open',id:list.stories[0].id});
    return state.story.characterId;
  })).toBe('re-game:leon:re4');
});
