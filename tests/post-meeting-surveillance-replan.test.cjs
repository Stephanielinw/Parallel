const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
process.env.TZ='America/Los_Angeles';
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'public/parallel/offline.js'),'utf8');
const ui=fs.readFileSync(path.join(root,'public/parallel/app.js'),'utf8');
assert.equal(source,fs.readFileSync(path.join(root,'parallel_src/parallel_ai_date/static/offline.js'),'utf8'));
assert.equal(ui,fs.readFileSync(path.join(root,'parallel_src/parallel_ai_date/static/app.js'),'utf8'));
new Function(source);new Function(ui);
let now=Date.parse('2026-11-22T13:05:00-08:00');
class Clock extends Date{
  constructor(...args){super(...(args.length?args:[now]));}
  static now(){return now;}
}
const meetingEnd='2026-11-22T17:51:00.000Z',meetingId='meeting-carlos-85';
const p={id:'lin-surveillance',name:'Lin',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:'2026-11-20T10:00:00.000Z'};
const cid='re-game:carlos:re3',pair={profileId:p.id,characterId:cid},key=p.id+'|'+cid;
const msg=(id,mode,sender,text,when)=>({id,profile_id:p.id,character_id:cid,mode,sender,engine:sender==='user'?'human':'live',text,created_at:when,meeting_id:mode==='meeting'?meetingId:''});
const messages=[
  msg('scene-a','meeting','user','我们已经在宿舍外廊露台吃完了热汤。','2026-11-22T17:20:00.000Z'),
  msg('scene-b','meeting','ai','Carlos整理好衣服，答应晚些时候回营地，之后才再联系Lin。','2026-11-22T17:45:00.000Z'),
  msg('scene-c','meeting','user','今天见面先到这里，晚点手机聊。','2026-11-22T17:50:00.000Z'),
  msg('chat-a','chat','user','今天小狗好安静啊。','2026-11-22T20:50:00.000Z'),
  msg('chat-b','chat','ai','待会我还有自己的事，晚些再找你。','2026-11-22T20:52:00.000Z')
];
const meeting={id:meetingId,profile_id:p.id,character_id:cid,started_at:'2026-11-22T06:38:00.000Z',ended_at:meetingEnd,finished_at:meetingEnd,
  location:'宿舍外廊露台',summary:'本次见面原文已完整保存，剧情小结尚未生成成功；可点击「重新整理整场梗概」补全。',
  ai_summary:'',message_ids:messages.slice(0,3).map(x=>x.id),
  entries:messages.slice(0,3).map(x=>({id:x.id,sender:x.sender,text:x.text,created_at:x.created_at}))};
const initialSurv={byDate:{'2026-11-22':{
  date:'2026-11-22',profile_id:p.id,character_id:cid,engine:'demo',updated_at:meetingEnd,
  post_meeting_anchor:meetingEnd,post_meeting_location:'宿舍外廊露台',post_meeting_id:meetingId,
  slots:[
    {id:'meeting-historical',start:'00:00',end:'09:51',location:'宿舍外廊露台',status:'线下见面足迹',activity:'与 Lin 当面见面',scene:'真实见面',source:'meeting',meeting_id:meetingId},
    {id:'slot_meeting_shift_'+meetingId+'_591',start:'09:51',end:'23:59',location:'宿舍外廊露台',status:'见面后安排待定',activity:'刚结束见面，尚未确认离开当前地点',scene:'角色仍在露台',source:'meeting_shift',meeting_id:meetingId}
  ]
}}};
function makeEngine(failOnce=false,beforeReply,modifyPack){
  const calls=[],storage=new Map(),win={};let attempted=0;
  const fetchMock=async(url,opts)=>{
    const data=JSON.parse(opts.body),system=data.messages.find(x=>x.role==='system')?.content||'';
    if(!system.includes('你是角色个人日程规划器')&&!system.includes('尚未发生的日程'))throw Error('Unexpected model call: '+system.slice(0,120));
    calls.push(data);attempted++;
    if(beforeReply)await beforeReply();
    let content=JSON.stringify({elapsed:[{start:'10:10',end:'11:00',location:'营地',status:'整理',activity:'整理物资',scene:'Carlos安静整理自己的物资。'},{start:'10:20',end:'10:40',location:'街角',status:'约会',activity:'与 Lin 一起喝咖啡',scene:'两人聊天。'}],slots:[
      {start:'13:05',end:'18:00',location:'U.B.C.S.训练区',status:'返回工作',activity:'结束休息准备训练',scene:'Carlos回到自己的工作与队友之间。'},
      {start:'18:00',end:'23:59',execute:true,location:'营地休息区',status:'休息整理',activity:'与同伴吃饭整理装备',scene:'他处理完今天的工作，回住处休整。'}
    ]});
    if(failOnce&&attempted===1)content='{"slots":['; // HTTP 200 but invalid JSON
    return {ok:true,status:200,json:async()=>({choices:[{message:{role:'assistant',content},finish_reason:'stop'}]})};
  };
  vm.runInNewContext(source,{
    window:win,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    crypto:require('node:crypto').webcrypto,Date:Clock,URLSearchParams,JSON,Math,TextEncoder,TextDecoder,
    AbortController,setTimeout,clearTimeout,console,fetch:fetchMock
  });
  const engine=win.ParallelOffline;
  const pack=JSON.parse(engine.exportData());
  pack.data.profiles=[p];
  pack.data.relations[key]={profile_id:p.id,character_id:cid,status:'matched',mode:'chat',active_meeting_id:'',updated_at:meetingEnd};
  pack.data.messages=structuredClone(messages);
  pack.data.meetings=structuredClone([meeting]);
  pack.data.surveillance=structuredClone({[key]:initialSurv});
  pack.data.connection.base_url='https://mock.example/v1';
  pack.data.connection.api_key='mock-no-real-requests';
  pack.data.connection.model='mock';
  pack.data.connection.auto_translate=false;
  if(modifyPack)modifyPack(pack.data);
  engine.importData(JSON.stringify(pack));
  return {engine,calls};
}
(async()=>{
  // Saved iPhone data from the reported broken state: 09:51 placeholder still
  // current at 13:05. A normal read, not just a manual refresh, must repair it.
  const a=makeEngine();
  await a.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false});
  const actual=await a.engine.request('/surveillance',pair);
  assert.equal(a.calls.length,1,'open surveillance automatically triggers missing replan');
  const prompt=JSON.stringify(a.calls[0].messages);
  assert(prompt.includes('晚些时候回营地'),'actual ending is visible when summary API failed');
  assert(prompt.includes('待会我还有自己的事'),'post-meeting SMS informs the planner');
  assert(prompt.includes('13:05'),'recovery uses current wall clock, not old 09:51 time');
  assert.equal(actual.current.location,'U.B.C.S.训练区');
  assert.equal(actual.current.is_planned,true,'forecast clearly labeled rather than confirmed movement');
  const simulated=actual.unlockedSlots.filter(s=>s.source==='life_simulation');assert.equal(simulated.length,1);assert.equal(simulated[0].activity,'整理物资');assert.equal(simulated[0].is_simulated,true);
  assert(actual.unlockedSlots.some(x=>x.source==='meeting'&&x.location==='宿舍外廊露台'),'historic meeting still present');
  const orig=JSON.parse(a.engine.exportData()).data;
  assert.equal(orig.messages.length,messages.length);
  assert.equal(orig.meetings[0].entries.length,meeting.entries.length);
  await a.engine.request('/surveillance',pair);
  assert.equal(a.calls.length,1,'no repeated paid model calls when plan is current');
  // An additional SMS after the plan should trigger a new forecast after a
  // cooldown, rather than silently ignoring all subsequent conversation.
  const changed=JSON.parse(a.engine.exportData());
  changed.data.messages.push(msg('chat-c','chat','user','晚上如果要加班就记得带好装备。','2026-11-22T21:06:00.000Z'));
  a.engine.importData(JSON.stringify(changed));
  // JSON restore intentionally strips credentials; reattach the mock provider.
  await a.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false});
  now=Date.parse('2026-11-22T13:26:00-08:00');
  await a.engine.request('/surveillance',pair);
  assert.equal(a.calls.length,2,'new SMS after cooldown updates remaining itinerary');
  assert.equal(JSON.parse(a.engine.exportData()).data.surveillance[key].byDate['2026-11-22'].slots.filter(s=>s.source==='life_simulation').length,1,'same elapsed window not regenerated');
  assert(JSON.stringify(a.calls[1].messages).includes('晚上如果要加班'),'new chat included in replan');
  now=Date.parse('2026-11-22T18:10:00-08:00');
  const executed=await a.engine.request('/surveillance',pair);
  assert.equal(executed.current.source,'life_simulation');assert.equal(executed.current.is_simulated,true);assert.equal(a.calls.length,2,'executing accepted plan does not call the model again');
  await a.engine.request('/settings',{life_daily_limit:2});
  await a.engine.request('/surveillance',{...pair,refresh:true});assert.equal(a.calls.length,2,'explicit refresh still respects shared budget');
  // A provider failure should not be mistaken for a completed replan, nor
  // should repeated modal opens immediately burn tokens.
  now=Date.parse('2026-11-22T13:05:00-08:00');
  const b=makeEngine(true);
  await b.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false});
  const failed=await b.engine.request('/surveillance',pair);
  assert.equal(b.calls.length,1);
  assert.equal(failed.current.is_unconfirmed,true,'legacy placeholder is labeled unconfirmed after a failed retry');
  assert.equal(failed.current.location,'地点未确认');
  assert.equal(failed.current.last_confirmed_location,'宿舍外廊露台');
  assert(failed.bgError,'a failed replan has a visible diagnostic');
  await b.engine.request('/surveillance',pair);
  assert.equal(b.calls.length,1,'failed replan respects retry cooldown');
  now+=3*60000;
  const recovered=await b.engine.request('/surveillance',pair);
  assert.equal(b.calls.length,2,'a later normal open automatically retries');
  assert.equal(recovered.current.is_planned,true);
  assert.equal(recovered.current.location,'U.B.C.S.训练区');
  assert(!recovered.bgError,'successful replan clears its background error');
  now=Date.parse('2026-11-22T13:05:00-08:00');
  const stuck=makeEngine(true,null,data=>{
    const rec=data.surveillance[key].byDate['2026-11-22'];
    rec.engine='live';
    rec.post_meeting_planned_at='2026-11-22T16:35:00.000Z';
    rec.post_meeting_evidence_at=rec.post_meeting_planned_at;
  });
  await stuck.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false});
  const stale=await stuck.engine.request('/surveillance',pair);
  assert.equal(stuck.calls.length,1,'new meeting placeholder disqualifies a stale success marker from an earlier meeting');
  assert.equal(stale.recovery.kind,'after-meeting');assert.equal(stale.recovery.failed,true);assert.equal(stale.recovery.available,true);
  const original=JSON.parse(stuck.engine.exportData()).data;
  const [retried]=await Promise.all([stuck.engine.request('/surveillance',{...pair,retryLife:true}),stuck.engine.request('/surveillance',{...pair,retryLife:true})]);
  assert.equal(stuck.calls.length,2,'manual retry bypasses cooldown but a double click joins one paid call');
  assert.equal(retried.current.location,'U.B.C.S.训练区');assert.equal(retried.recovery,null);
  const after=JSON.parse(stuck.engine.exportData()).data;
  assert.deepEqual(after.meetings,original.meetings);assert.deepEqual(after.messages,original.messages);
  await stuck.engine.request('/surveillance',{...pair,retryLife:true});
  await stuck.engine.request('/surveillance',{...pair,date:'2026-11-21',retryLife:true});
  assert.equal(stuck.calls.length,2,'retry is limited to a current unresolved life plan, never an archived day');
  const limited=makeEngine(true);
  await limited.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',life_daily_limit:1,auto_translate:false});
  const lv=await limited.engine.request('/surveillance',pair);assert.equal(lv.recovery.available,false);
  await limited.engine.request('/surveillance',{...pair,retryLife:true});assert.equal(limited.calls.length,1,'manual retry cannot spend above the existing user setting');
  // Historical saves can have a placeholder after a meeting but no usable
  // anchor, archived user entry, or current failure receipt.
  const orphan=makeEngine(false,()=>{now+=60000;},data=>{
    const rec=data.surveillance[key].byDate['2026-11-22'];
    rec.engine='live';rec.post_meeting_anchor='2026-11-22T17:50:00.000Z';
    data.meetings[0].entries=[];
    delete rec.slots[1].id;
    data.surveillance[key].byDate['2026-11-21']={...rec,date:'2026-11-21',slots:rec.slots.map(slot=>({...slot}))};
  });
  const archivedInput=JSON.parse(orphan.engine.exportData()).data.surveillance[key].byDate['2026-11-21'];
  const disconnected=await orphan.engine.request('/surveillance',{...pair,readOnly:true});
  assert.equal(disconnected.manualLife.available,false);assert.match(disconnected.manualLife.reason,/连接模型/);
  await orphan.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false,life_daily_limit:1});
  const legacy=await orphan.engine.request('/surveillance',{...pair,readOnly:true});
  assert.equal(legacy.recovery,null);assert.equal(legacy.manualLife.available,true);
  assert.equal(legacy.current.is_unconfirmed,true);assert.equal(legacy.unlockedSlots[0].location,'地点未确认');
  const originalOrphan=JSON.parse(orphan.engine.exportData()).data;
  const oldDay=await orphan.engine.request('/surveillance',{...pair,date:'2026-11-21',continueLife:true});
  assert.equal(oldDay.manualLife,null);assert.equal(orphan.calls.length,0);
  const [continued,duplicate]=await Promise.all([orphan.engine.request('/surveillance',{...pair,continueLife:true}),orphan.engine.request('/surveillance',{...pair,continueLife:true})]);
  assert.equal(orphan.calls.length,1,'double-click joins one future-only generation');
  assert.deepEqual(continued.current,duplicate.current);
  assert.equal(continued.current.start,'13:06','slots start at apply time instead of filling elapsed minutes');
  assert.equal(continued.current.location,'U.B.C.S.训练区');assert.equal(continued.current.is_planned,true);
  assert.equal(continued.manualLife.available,false);assert.match(continued.manualLife.reason,/额度/);
  assert(!continued.unlockedSlots.some(slot=>slot.source==='life_simulation'),'a manual generation never adds elapsed simulation');
  const nextOrphan=JSON.parse(orphan.engine.exportData()).data;
  assert.deepEqual(nextOrphan.meetings,originalOrphan.meetings);assert.deepEqual(nextOrphan.messages,originalOrphan.messages);
  assert.deepEqual(nextOrphan.surveillance[key].byDate['2026-11-21'],archivedInput);
  const reopen=await orphan.engine.request('/surveillance',pair);
  assert.equal(reopen.current.location,'U.B.C.S.训练区');assert.equal(orphan.calls.length,1,'opening must retain successful manual plan');
  await orphan.engine.request('/surveillance',{...pair,continueLife:true});
  assert.equal(orphan.calls.length,1,'blocked manual action does not call model');
  now=Date.parse('2026-11-22T13:05:00-08:00');
  const normalMeeting=makeEngine();
  await normalMeeting.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false});
  const meetingManual=await normalMeeting.engine.request('/surveillance',{...pair,continueLife:true});
  const manualPrompt=normalMeeting.calls[0].messages.map(x=>x.content).join(' ');
  assert.match(manualPrompt,/今天剩下尚未发生/);assert.match(manualPrompt,/elapsed 必须为空/);
  assert.equal(meetingManual.current.is_planned,true);assert(!meetingManual.unlockedSlots.some(x=>x.source==='life_simulation'));
  const auto=makeEngine(true);
  await auto.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',life_auto_enabled:true,auto_translate:false});
  await auto.engine.request('/surveillance',pair);
  now+=3*60000;
  await auto.engine.request('/surveillance-life-tick',{profileId:p.id,allow:true});
  const autoRecovered=await auto.engine.request('/surveillance',{...pair,readOnly:true});
  assert.equal(auto.calls.length,2,'a paused post-meeting replan resumes from an eligible background tick');
  assert.equal(autoRecovered.current.location,'U.B.C.S.训练区');
  now=Date.parse('2026-11-22T23:50:00-08:00');
  const delayed=makeEngine(false,()=>{now=Date.parse('2026-11-23T00:05:00-08:00');});
  await delayed.engine.request('/settings',{base_url:'https://mock.example/v1',api_key:'fake',model:'mock',auto_translate:false});
  await delayed.engine.request('/surveillance',pair);
  const old=JSON.parse(delayed.engine.exportData()).data.surveillance[key].byDate['2026-11-22'];
  assert(!old.slots.some(s=>String(s.id).startsWith('slot_replanned_')),'a result from yesterday must not rewrite yesterday after rollover');
  assert(ui.includes('当前动态')&&ui.includes('今日生活足迹')&&!ui.includes('尚未现场确认')&&!ui.includes('当前地点未确认 · 请先在聊天中约定'),'daily surveillance uses clean presentation');
  assert(ui.includes('当前去向未确认')&&ui.includes('上次确认地点：')&&ui.includes('data-action="retry-surveillance-life"'));
  assert(ui.includes('!cur.is_planned&&!cur.is_unconfirmed'),'unconfirmed location still cannot offer a direct meeting action');
  console.log('Post-meeting surveillance: old stuck save recovers, scene+SMS grounding, cooldown/retry, independent schedule, safe archive and simplified daily display passed.');
})().catch(e=>{console.error(e);process.exitCode=1});