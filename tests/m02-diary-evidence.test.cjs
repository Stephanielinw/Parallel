const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
process.env.TZ='America/Los_Angeles';
const root=path.join(__dirname,'..');
const script=fs.readFileSync(path.join(root,'public/parallel/offline.js'),'utf8');
assert.equal(script,fs.readFileSync(path.join(root,'parallel_src/parallel_ai_date/static/offline.js'),'utf8'));
let now=Date.parse('2026-11-23T09:30:00-08:00');
class Clock extends Date{constructor(...x){super(...(x.length?x:[now]));}static now(){return now;}}
const calls=[];
let manualOutput;
const fetch=async(_url,options)=>{
 const data=JSON.parse(options.body),system=String(data.messages[0]?.content||'');
 if(system.includes('【实时模拟语音通话】'))return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({action:'accept',original:'喂，听得见。',zh:''})},finish_reason:'stop'}]})};
 assert(system.includes('日记'),'unexpected external request: '+system.slice(0,100));
 calls.push(data);
 return {ok:true,status:200,json:async()=>({choices:[{message:{role:'assistant',content:manualOutput??JSON.stringify({
   title:'《只写确认的记录》',weather:'夜风微凉',mood:'清醒',
   content:'我确实在公寓露台与 Lin 见了一面。那是我能够确认的事情。\n\n至于计划中的机场训练，我只知道那曾写在日程上，并没有证据表明我真的去了。\n\n今天还有很多不需要向别人解释的个人事务。我只记下有依据的部分。'
 })},finish_reason:'stop'}]})};
};
const store=new Map(),window={};
vm.runInNewContext(script,{window,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
 crypto:require('node:crypto').webcrypto,Date:Clock,JSON,Math,TextEncoder,TextDecoder,URLSearchParams,AbortController,setTimeout,clearTimeout,console,fetch});
const engine=window.ParallelOffline;
const pid='p-diary',cid='re-game:carlos:re3',pair=pid+'|'+cid,day='2026-11-22';
const p={id:pid,name:'Lin',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:'2026-11-20T00:00:00Z'};
const scene='我们真的在公寓露台一起喝了热汤。';
const meeting={id:'real-meeting',profile_id:pid,character_id:cid,
 started_at:'2026-11-22T17:10:00.000Z',ended_at:'2026-11-22T17:51:00.000Z',finished_at:'2026-11-22T17:51:00.000Z',
 location:'公寓露台',summary:'',ai_summary:'',message_ids:['real-1'],
 entries:[{id:'real-1',sender:'user',text:scene,created_at:'2026-11-22T17:22:00.000Z'}]};
const pack=JSON.parse(engine.exportData());
pack.data.profiles=[p];
pack.data.relations[pair]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',active_meeting_id:'',updated_at:meeting.ended_at};
pack.data.messages=[
 {id:'real-1',profile_id:pid,character_id:cid,mode:'meeting',meeting_id:meeting.id,sender:'user',engine:'human',text:scene,created_at:'2026-11-22T17:22:00.000Z'},
 {id:'future-claim',profile_id:pid,character_id:cid,mode:'chat',sender:'user',engine:'human',text:'下周准备去冰岛',created_at:'2026-11-22T20:50:00.000Z'}
];
for(let i=0;i<10;i++)pack.data.messages.push({
 ...pack.data.messages[1],id:'busy-chat-'+i,sender:i%2?'ai':'user',created_at:new Date(Date.parse('2026-11-22T22:00:00.000Z')+i*600000).toISOString(),
 text:'聊天原话'+i+'。'+'聊天长句'.repeat(45)
});
pack.data.meetings=[meeting];
pack.data.surveillance={
 [pair]:{byDate:{[day]:{date:day,profile_id:pid,character_id:cid,engine:'live',
  slots:[
   {id:'own-morning',start:'07:00',end:'08:00',source:'life_simulation',is_simulated:true,simulation_receipt:'morning',location:'修理铺',activity:'找替换零件',scene:'配错尺寸，白跑一趟。'},
   ...Array.from({length:8},(_,i)=>({id:'own-'+i,start:`${12+i}:00`,end:`${13+i}:00`,source:'life_simulation',is_simulated:true,simulation_receipt:'receipt-'+i,location:'营地',activity:'忙自己的事'+i,scene:'忙得来不及吃东西。'})),
   {id:'invalidated-life',start:'19:15',end:'20:00',source:'life_simulation',is_simulated:true,simulation_receipt:'stale',memory_source_refs:[{id:'deleted-reference'}],location:'删掉的夜市',activity:'不该进日记'},
   {id:'fantasy',start:'07:00',end:'09:00',source:'schedule',location:'虚构特训基地',activity:'完成极限任务',scene:'已经完成挑战'},
   {id:'actual',start:'09:10',end:'09:51',source:'meeting',meeting_id:meeting.id,location:'公寓露台',activity:'面对面见面',scene:'一起喝了热汤'},
   {id:'future',start:'10:00',end:'23:59',source:'meeting_shift',meeting_id:meeting.id,is_planned:true,location:'计划中的机场',activity:'下一步计划训练',scene:'只是假设'}
  ]}}}
};
engine.importData(JSON.stringify(pack));
(async()=>{
 const first=await engine.request('/diary',{profileId:pid,characterId:cid,date:day});
 assert.equal(first.diary,null);assert.equal(calls.length,0);
 const before=await engine.request('/diary',{profileId:pid,characterId:cid,date:'2026-11-19'});
 assert.equal(before.diary,null);
 await engine.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock-key',model:'fixture',auto_translate:false});
 assert.equal((await engine.request('/diary',{profileId:pid,characterId:cid,date:day})).diary,null);
 await engine.request('/diary-mode',{profileId:pid,characterId:cid,mode:'off'});
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,false);
 await engine.request('/diary-mode',{profileId:pid,characterId:cid,mode:'active'});
 const concurrent=await Promise.all([engine.request('/diary-tick',{profileId:pid,allow:true}),engine.request('/diary-tick',{profileId:pid,allow:true})]);
 assert.equal(concurrent.filter(x=>x.generated).length,1,'concurrent settlement claims only one paid diary');
 const live=await engine.request('/diary',{profileId:pid,characterId:cid,date:day});
 assert.equal(live.diary.engine,'live');assert.equal(calls.length,1);
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,false);
 const text=JSON.stringify(calls[0].messages);
 assert(text.includes('已确认的现场足迹'),'AI must receive an observed-only section');
 assert(text.includes('【已发生的线下见面'),'AI must receive original meeting evidence');
 const input=calls[0].messages.at(-1).content;
 const ownBlock=input.split('【已发生的角色独立生活】')[1].split('\n\n')[0];
 const chatBlock=input.split('【真实聊天，只代表当时说了什么】')[1].split('\n\n')[0];
 assert(input.startsWith('【已发生的角色独立生活】'),'the writer starts with offscreen life even on an interaction-heavy day');
 assert.match(ownBlock,/配错尺寸，白跑一趟/,'morning detail must survive even when there are several later life entries');
 assert.match(ownBlock,/忙自己的事7/,'also preserve the latest eligible detail');
 assert.doesNotMatch(input,/删掉的夜市/,'revoked source evidence may not reappear through the independent-life channel');
 assert(chatBlock.split('\n').filter(Boolean).length<=6);
 assert.doesNotMatch(chatBlock,/聊天长句(?:聊天长句){34}/,'conversation excerpts must not dominate the request');
 assert.match(calls[0].messages[0].content,/不是在记录玩家的一天/);
 assert(text.includes(scene),'meeting raw transcript must ground diary when summary is absent');
 assert(!text.includes('虚构特训基地')&&!text.includes('计划中的机场'),'unexecuted plans are omitted instead of turned into a report');
 assert(text.includes('不在正文提监控'),'source bookkeeping is not character prose');
 assert(!text.includes('日记主要来源于你这一天的监控行踪'),'old treating-all-slots-as-facts rule must be removed');
 assert(!text.includes('OTHER_PROFILE_PRIVATE'),'no external Profile evidence');
 const second=await engine.request('/diary',{profileId:pid,characterId:cid,date:day});
 assert.equal(calls.length,1,'reopening an existing live diary must never silently regenerate paid content');
 assert.equal(second.diary.content,live.diary.content);
 const backup=JSON.parse(engine.exportData());
 assert(backup.data.meetings[0].entries.some(x=>x.text===scene));
 assert(backup.data.messages.some(x=>x.text===scene));
 assert(backup.data.diaries[pair].byDate[day].content.includes('公寓露台'));
 assert.equal(second.diaryMode,'daily');assert.equal(second.manualDiary.available,true);
 const regenerate=date=>engine.request('/diary',{profileId:pid,characterId:cid,date,regenerate:true});
 for(const date of ['2026-11-23','2026-11-31','2026-11-21']){
   assert.equal((await regenerate(date)).status,'blocked');
 }
 assert.equal(calls.length,1,'today, malformed or empty dates must not spend');
 manualOutput='invalid JSON';
 const fail=await regenerate(day);
 assert.equal(fail.status,'failed');
 assert.deepEqual((await engine.request('/diary',{profileId:pid,characterId:cid,date:day})).diary,second.diary);
 manualOutput=JSON.stringify({skip:true});
 assert.equal((await regenerate(day)).status,'failed','a skipped rewrite also keeps the saved entry');
 assert.deepEqual((await engine.request('/diary',{profileId:pid,characterId:cid,date:day})).diary,second.diary);
 await engine.request('/diary-mode',{profileId:pid,characterId:cid,mode:'off'});
 manualOutput=JSON.stringify({title:'露台',content:'汤已经凉了。Lin 还是和我把它喝完了。那一刻我一点也不想回营地。'});
 const manual=await Promise.all([regenerate(day),regenerate(day)]);
 assert.equal(manual.filter(r=>r.status==='generated').length,1,'a duplicate explicit rewrite must not dispatch again');
 assert.equal(calls.length,4);
 const rewritten=(await engine.request('/diary',{profileId:pid,characterId:cid,date:day})).diary;
 assert.equal(rewritten.title,second.diary.title,'rewriting does not invent or replace archived title metadata');
 assert.equal(rewritten.id,second.diary.id);assert.equal(rewritten.created_at,second.diary.created_at);
 assert.deepEqual(JSON.parse(engine.exportData()).data.meetings,backup.data.meetings);
 assert.deepEqual(JSON.parse(engine.exportData()).data.messages,backup.data.messages);
 const noSource=JSON.parse(engine.exportData());
 noSource.data.meetings=[];noSource.data.diaries={};
 noSource.data.messages=[{...pack.data.messages[1],text:'嗯。'}];
 noSource.data.surveillance[pair].byDate[day].slots=[pack.data.surveillance[pair].byDate[day].slots[0]];
 noSource.data.relations[pair].diary_mode='active'; // Imported legacy mode.
 engine.importData(JSON.stringify(noSource));
 await engine.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock-key',model:'fixture',auto_translate:false});
 assert.equal((await engine.request('/diary',{profileId:pid,characterId:cid,date:day})).diaryMode,'daily');
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,false);
 assert.equal(calls.length,4,'an empty day with only a plan and filler does not call the model');
 const independent=JSON.parse(engine.exportData()),otherDay='2026-11-23';
 independent.data.surveillance[pair].byDate[otherDay]={...independent.data.surveillance[pair].byDate[day],date:otherDay,slots:[
  {id:'confirmed-life',start:'13:00',end:'14:00',source:'life_simulation',is_simulated:true,simulation_receipt:'test',location:'营地',activity:'打磨生锈的钢锁',scene:'铜刷断了几根毛。'}
 ]};
 now=Date.parse('2026-11-24T01:00:00-08:00');
 engine.importData(JSON.stringify(independent));
 await engine.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock-key',model:'fixture',auto_translate:false});
 manualOutput=JSON.stringify({title:'锁',content:'铜刷又断了几根毛。下次给工具箱多留一把，免得修一半卡住。'});
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,true);
 assert.match(JSON.stringify(calls[4].messages),/打磨生锈的钢锁/);
 const independentDiary=(await engine.request('/diary',{profileId:pid,characterId:cid,date:otherDay})).diary;
 assert.equal(independentDiary.title,'');assert.match(independentDiary.content,/铜刷又断了/);
 assert(JSON.stringify(calls[4].messages).includes('不加标题'));
 assert(!calls[4].messages[0].content.includes('"title"'),'the model is not asked for a diary title');
 const failurePack=JSON.parse(JSON.stringify(pack));
 failurePack.data.diaries={};
 engine.importData(JSON.stringify(failurePack));
 await engine.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock-key',model:'fixture',auto_translate:false});
 manualOutput='invalid JSON';
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,false);
 let unsuccessful=await engine.request('/diary',{profileId:pid,characterId:cid,date:day});
 assert.equal(unsuccessful.attempt.status,'failed');assert.equal(unsuccessful.diary,null,'failure must not write a template');
 assert.equal(calls.length,6);
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,false);
 assert.equal(calls.length,6,'failed days do not retry silently');
 assert.equal((await regenerate(day)).message,'日记生成失败，可以手动再试。');
 unsuccessful=await engine.request('/diary',{profileId:pid,characterId:cid,date:day});
 assert.equal(unsuccessful.attempt.status,'failed');assert.equal(unsuccessful.diary,null);
 assert.equal(calls.length,7);
 const ongoing=JSON.parse(JSON.stringify(pack)),yesterday='2026-12-03';
 const older='2026-11-21',fallback='2026-11-24';
 const original=(date,content,engine)=>({id:'old-'+date,date,profile_id:pid,character_id:cid,content,engine});
 const originals={
   [older]:original(older,'这是原来手写感的正文。','live'),
   [fallback]:original(fallback,'今天没有完整、可核对的现场行踪记录。','fallback'),
 };
 const recentEntries=[
   {id:'before-midnight',sender:'user',text:'今天一起把餐桌擦干净了。',created_at:'2026-12-04T07:22:00.000Z'},
   {id:'after-midnight',sender:'user',text:'今天已经换了一间新房。',created_at:'2026-12-04T08:12:00.000Z'},
 ];
 const ongoingMeeting={...meeting,id:'long-running-scene',started_at:recentEntries[0].created_at,ended_at:'',finished_at:'',location:'次日才到的新房',
   location_history:[{at:recentEntries[0].created_at,location:'旧公寓'},{at:recentEntries[1].created_at,location:'次日才到的新房'}],
   entries:recentEntries,message_ids:recentEntries.map(x=>x.id)};
 ongoing.data.meetings.push(ongoingMeeting);
 ongoing.data.messages.push(...recentEntries.map(e=>({...e,profile_id:pid,character_id:cid,mode:'meeting',meeting_id:ongoingMeeting.id,engine:'human'})));
 Object.assign(ongoing.data.relations[pair],{mode:'meeting',active_meeting_id:ongoingMeeting.id,diary_mode:'daily',diary_mode_since:yesterday});
 ongoing.data.diaries={[pair]:{byDate:originals}};
 now=Date.parse('2026-12-04T00:32:00-08:00');
 engine.importData(JSON.stringify(ongoing));
 await engine.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock-key',model:'fixture',auto_translate:false});
 const firstOpened=await engine.request('/diary',{profileId:pid,characterId:cid});
 assert.equal(firstOpened.selectedDate,yesterday,'old template is not the initial view when yesterday is missing');
 assert.equal(firstOpened.latestDate,fallback);
 assert.deepEqual(Array.from(firstOpened.availableDates),[fallback,older]);
 assert.equal((await engine.request('/diary',{profileId:pid,characterId:cid,date:older})).diary.content,originals[older].content);
 assert.equal((await engine.request('/diary',{profileId:pid,characterId:cid,date:fallback})).diary.content,originals[fallback].content);
 assert.equal(firstOpened.manualDiary.available,true,'closed day can be written during the same ongoing meeting');
 assert.equal(calls.length,7,'visiting archive dates must not spend tokens');
 assert.equal((await regenerate('2026-12-04')).status,'blocked','never write the current day');
 manualOutput=JSON.stringify({content:'桌子终于擦干净了。我们坐下来，谁都不想先起身。'});
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,true,'daily run does not depend on closing the ongoing scene');
 const pastInput=JSON.stringify(calls.at(-1).messages);
 assert.match(pastInput,/把餐桌擦干净/);
 assert.match(pastInput,/旧公寓/);
 assert.doesNotMatch(pastInput,/换了一间新房|次日才到的新房/);
 const beforeRewrite=JSON.parse(engine.exportData()).data;
 manualOutput=JSON.stringify({content:'我又把杯子挪开了一点。灯下那块干净的桌面让我安静下来。'});
 assert.equal((await regenerate(yesterday)).status,'generated','can also manually rewrite a closed day without ending the scene');
 const afterRewrite=JSON.parse(engine.exportData()).data;
 assert.equal(afterRewrite.relations[pair].active_meeting_id,ongoingMeeting.id);
 assert.deepEqual(afterRewrite.meetings,beforeRewrite.meetings);
 assert.deepEqual(afterRewrite.messages,beforeRewrite.messages);
 for(const date of [older,fallback])assert.deepEqual(afterRewrite.diaries[pair].byDate[date],originals[date]);
 const voice=JSON.parse(JSON.stringify(pack));
 voice.data.diaries={};
 now=Date.parse('2026-11-22T23:56:00-08:00');
 engine.importData(JSON.stringify(voice));
 await engine.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock-key',model:'fixture',auto_translate:false});
 const callArgs={profileId:pid,characterId:cid,callId:'diary-live-call'};
 const active=await engine.request('/voice-call-start',callArgs);
 assert.equal(active.call.status,'connected');
 now=Date.parse('2026-11-23T00:17:00-08:00');
 assert.equal((await engine.request('/diary',{profileId:pid,characterId:cid,date:day})).manualDiary.available,true);
 assert.equal((await engine.request('/diary-tick',{profileId:pid,allow:true})).generated,true,'diary generation continues while a call is open');
 manualOutput=JSON.stringify({content:'外面已经安静下来。我听着电话另一头的声音，终于不再盯着钟。'});
 assert.equal((await regenerate(day)).status,'generated');
 const stillCalling=JSON.parse(engine.exportData()).data.messages.find(m=>m.call_record?.id===callArgs.callId);
 assert.equal(stillCalling.call_record.status,'connected','regeneration must not hang up or restart the call');
 console.log('M02 C-11 diary: fallback/AI actual-vs-predicted, raw meeting, no phantom completion, persistence, and no surprise paid overwrite passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
