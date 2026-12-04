const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
process.env.TZ='America/Los_Angeles';
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const offline=read('public/parallel/offline.js'),appSource=read('public/parallel/app.js');
assert.equal(offline,read('parallel_src/parallel_ai_date/static/offline.js'));
assert.equal(appSource,read('parallel_src/parallel_ai_date/static/app.js'));
new Function(offline);new Function(appSource);
const store=new Map(),calls=[];let seq=0;
let now=Date.parse('2026-11-21T09:29:00-08:00');
class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
const fetchMock=async(url,opts)=>{
 const request=JSON.parse(opts.body);calls.push(request);
 const system=request.messages.find(m=>m.role==='system')?.content||'';
 let content='Leon 随手收起外套，在 Lin 家里继续和她说话。';
 if(system.includes('你是角色个人日程规划器')){
   content=JSON.stringify({slots:[
    {start:'18:00',end:'20:00',location:'Lin 家附近街道',status:'返程途中',activity:'从 Lin 家慢慢离开，步行回去',scene:'Leon 收拾装备，沿街返回日常岗位。'},
    {start:'20:00',end:'24:00',location:'警局附近',status:'值班整备',activity:'恢复自己的日常工作',scene:'天色转暗后，他整理档案。'}
   ]});
 }else if(system.includes('完整一日生活足迹监控表')){
   content=JSON.stringify({slots:Array.from({length:8},(_,i)=>({start:String(i*3).padStart(2,'0')+':00',end:i===7?'23:59':String((i+1)*3).padStart(2,'0')+':00',location:'警局附近',status:'日常',activity:'值班',scene:'整理卷宗。'}))});
 }else if(request.response_format)content=JSON.stringify({summary:'先在警局相遇，之后到 Lin 家待在一起，下午结束了见面。'});
 return {ok:true,status:200,json:async()=>({choices:[{message:{content},finish_reason:'stop'}]})};
};
function start(){
 const window={};
 vm.runInNewContext(offline,{window,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},crypto:{randomUUID:()=> 'id'+(++seq)},URLSearchParams,Date:Clock,JSON,Math,TextEncoder,AbortController,setTimeout,clearTimeout,console,fetch:fetchMock});
 return window.ParallelOffline;
}
(async()=>{
 const app=start(),p=(await app.request('/profile',{name:'Lin',age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:['生化危机']})).profile;
 const pair={profileId:p.id,characterId:'re-game:leon:re2'},uri='/thread?profileId='+encodeURIComponent(p.id)+'&characterId='+encodeURIComponent(pair.characterId);
 for(let i=0;i<30;i++)if((await app.request('/swipe',{...pair,direction:'right'})).matched)break;
 await app.request('/settings',{base_url:'https://example.com/v1',api_key:'not-real',model:'mock',auto_translate:false});
 const first=await app.request('/surveillance',{...pair,date:'2026-11-21'});
 assert.equal(first.totalSlots,8,'opening the monitor for a new day generates a full day');
 const firstDay=JSON.parse(app.exportData()).data.surveillance[p.id+'|'+pair.characterId].byDate['2026-11-21'];
 assert.equal(firstDay.slots[0].start,'00:00');
 assert.equal(firstDay.slots.at(-1).end,'23:59');
 const beforeReopen=calls.length;
 await app.request('/surveillance',{...pair,date:'2026-11-21'});
 assert.equal(calls.length,beforeReopen,'reading a saved day does not regenerate it');
 const initial=await app.request('/mode',{...pair,mode:'meeting',location:'警局二楼警员休息室',triggerOpening:false});
 assert(initial.active_meeting_id);
 now=Date.parse('2026-11-21T10:17:00-08:00');
 const actual=await app.request('/message',{...pair,text:'已经把你带回我家了，我们在我的家里继续说话。'});
 assert(actual.user&&actual.reply);
 now=Date.parse('2026-11-21T14:14:00-08:00');
 let surv=await app.request('/surveillance',{...pair,date:'2026-11-21'});
 assert.equal(surv.current.location,'Lin 的家','last real on-site scene overrides police station');
 assert.equal(surv.current.source,'meeting');
 assert(surv.unlockedSlots.some(x=>x.source==='meeting'&&x.location==='Lin 的家'));
 assert(!surv.unlockedSlots.some(x=>x.source==='schedule'&&x.start>='09:29'),'future schedule cannot masquerade as actual during the live meeting');
 const afterStart=JSON.parse(app.exportData()).data.surveillance[p.id+'|'+pair.characterId].byDate['2026-11-21'];
 assert(!afterStart.slots.some(s=>s.source==='schedule'&&s.start>='09:29'),'starting meeting invalidates all future planned rows in the store');
 const before=calls.length;
 await app.request('/surveillance',{...pair,date:'2026-11-21',refresh:true});
 assert.equal(calls.length,before,'refresh while meeting must not re-roll a contradictory full day');
 now=Date.parse('2026-11-21T18:00:00-08:00');
 const beforeClose=calls.length;
 const closed=await app.request('/mode',{...pair,mode:'chat',finalizeMeeting:false});
 assert.equal(closed.meetingRecord.location,'Lin 的家');
 assert((closed.meetingRecord.location_history||[]).some(e=>e.location==='Lin 的家'),'meeting archives its own on-scene transitions, not just a summary string');
 assert.equal(closed.meetingRecord.started_at,new Date(Date.parse('2026-11-21T09:29:00-08:00')).toISOString());
 assert(calls.some(x=>(x.messages?.[0]?.content||'').includes('你是角色个人日程规划器')),'end meeting must trigger one post-meeting replan');
 const plannerCall=calls.find(x=>(x.messages?.[0]?.content||'').includes('你是角色个人日程规划器'));
 assert(JSON.stringify(plannerCall).includes('Lin 的家'),'new schedule must anchor to last real place');
 assert.equal(calls.length-beforeClose,1,'a meeting end makes one schedule request');
 assert.match(plannerCall.messages[0].content,/从 18:00 开始.*当天24:00.*不安排次日/);
 const plannedDays=JSON.parse(app.exportData()).data.surveillance[p.id+'|'+pair.characterId].byDate;
 const remaining=plannedDays['2026-11-21'].slots.filter(s=>s.is_planned&&s.source==='meeting_shift');
 assert.deepEqual(remaining.map(s=>[s.start,s.end]),[['18:00','20:00'],['20:00','23:59']],'18:00 starts the generated plan, midnight stays on the current day');
 assert(!plannedDays['2026-11-22'],'meeting close does not create a plan for tomorrow');
 assert(!remaining.some(s=>s.id.startsWith('slot_post_on_site_')),'no extra artificial break before the plan');
 surv=await app.request('/surveillance',{...pair,date:'2026-11-21'});
 assert(surv.unlockedSlots.some(s=>s.source==='meeting'&&s.location==='Lin 的家'));
 assert(surv.unlockedSlots.some(s=>s.source==='meeting_shift'&&s.start==='18:00'),'post-meeting begins at actual finish');
 assert(!surv.unlockedSlots.some(s=>s.source==='schedule'&&s.start==='14:14'),'old afternoon route must be superseded');
 now=Date.parse('2026-11-21T18:45:00-08:00');
 // Reproduce the exact regression: after ending the meeting the current monitor
 // and relationship now suggest a police location. They must NOT override the
 // archived on-scene snapshot from the earlier date.
 const archive=JSON.parse(app.exportData());
 const staleRelation=Object.values(archive.data.relations).find(r=>r.profile_id===p.id&&r.character_id===pair.characterId);
 staleRelation.meeting_location='警局二楼警员休息室';
 staleRelation.meeting_location_history=[{at:new Date(now).toISOString(),location:'警局二楼警员休息室',source:'manual'}];
 const target=Object.values(archive.data.surveillance).find(r=>r.byDate&&r.byDate['2026-11-21']);
 if(target){
   const today=target.byDate['2026-11-21'];
   today.slots=[{id:'fake_police',start:'00:00',end:'23:59',location:'警局二楼警员休息室',status:'错误监控预排',activity:'值班',scene:'虚构的日程',source:'schedule'}];
 }
 app.importData(JSON.stringify(archive));
 const resumed=await app.request('/mode',{...pair,mode:'meeting',resumeMeetingId:initial.active_meeting_id,triggerOpening:false});
 assert.equal(resumed.location,'Lin 的家','reopening reads the archived scene despite monitor and relation falsely saying police station');
 surv=await app.request('/surveillance',{...pair,date:'2026-11-21'});
 assert.equal(surv.current.location,'Lin 的家');
 assert(!surv.unlockedSlots.some(s=>s.source==='meeting_shift'&&s.start==='18:00'),'previous post-meeting plan disappears on reopening');
 assert(!surv.unlockedSlots.some(s=>s.source==='schedule'&&s.start>='09:29'));
 const corrected=await app.request('/mode',{...pair,mode:'meeting',location:'Lin 的卧室'});
 assert.equal(corrected.surveillance.current.location,'Lin 的卧室','manual correction must override old scene');
 const full=await app.request(uri);
 assert.equal(full.relation.meeting_location,'Lin 的卧室');
 assert.equal(full.meetings.length,1,'resumed meeting remains one card');
 assert(appSource.includes('resume-meeting-place'),'UI supports one-time correction from archive modal');
 console.log('Meeting supersedes speculative timeline; home is restored on resume; future is replanned after end, and old plans clear on reopening.');
})().catch(e=>{console.error(e);process.exitCode=1});
