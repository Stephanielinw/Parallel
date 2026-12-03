'use strict';
process.env.TZ='UTC';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../public/parallel/offline.js'),'utf8');
const {webcrypto}=require('node:crypto');
let now=Date.parse('2026-12-02T12:00:00Z');
class Clock extends Date {constructor(...x){super(...(x.length?x:[now]));} static now(){return now;}}
const time=(day,h=10)=>`2026-12-${day}T${String(h).padStart(2,'0')}:00:00.000Z`;
const requests=[],model=[],store=new Map();
const diaryResult={title:'回想',weather:'微凉',mood:'平静',content:'翻开今天的日记，我想了一会儿。\n\n后来我弄清了这件事。\n\n余下的日子还很长，慢慢来。'};
function engine(){
 const window={};
 vm.runInNewContext(script,{window,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},crypto:webcrypto,Date:Clock,URLSearchParams,AbortController,TextEncoder,TextDecoder,setTimeout,clearTimeout,console,fetch:async(_url,o)=>{
   const v=JSON.parse(o.body);requests.push(v);const next=model.shift();assert.ok(next,'unexpected provider request');
   const result=typeof next==='function'?await next(v):next;
   return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify(typeof result==='string'?{bubbles:[{original:result,zh:''}]}:result)},finish_reason:'stop'}]})};
 }});
 return window.ParallelOffline;
}
const p={profileId:'p-align21',characterId:'re-game:carlos:re3'},other={...p,profileId:'p-other'},different={...p,characterId:'re-game:leon:re2'};
const key=q=>q.profileId+'|'+q.characterId;
const old='我从来不喝咖啡',fresh='我只是晚上不喝咖啡';
const pureDelete='删除指纹蓝松果',neverRewrite='原先写下的日记，咖啡旧说法。';
const state=e=>JSON.parse(e.exportData()).data;
const prompt=()=>JSON.stringify(requests.at(-1).messages.map(m=>({...m,content:m.content.split('【独立附带任务 · 广场】')[0]})));
const day='2026-12-01';
function seed(e) {
 const pack=JSON.parse(e.exportData()),d=pack.data;
 for(const scoped of [p,other,different]){
  if(!d.profiles.some(x=>x.id===scoped.profileId))d.profiles.push({id:scoped.profileId,name:'Lin',age:25,sources:[],interests:[],bio:'',intent:'',created_at:time('01',0)});
  d.relations[key(scoped)]={profile_id:scoped.profileId,character_id:scoped.characterId,status:'matched',mode:'chat',diary_created_at:time('01',0),updated_at:time('01')};
 }
 const row=(s,id,text,date=time('01'),sender='user')=>d.messages.push({id,profile_id:s.profileId,character_id:s.characterId,sender,mode:'chat',engine:sender==='user'?'human':'live',text,created_at:date});
 const memo=(s,id,ids,summary)=>d.episodicMemories.push({id,profile_id:s.profileId,owner_id:s.characterId,source_type:'dialogue',source_key:'turn:'+ids.at(-1),summary,tags:['咖啡','松果'],raw_msg_ids:ids,created_at:time('01',20),event_at:time('01',20)});
 row(p,'coffee',old+'。');row(p,'coffee-echo','我记住了：'+old+'。',time('01',11),'ai');
 row(p,'pine',pureDelete+'。');row(p,'pine-echo','我记住了：'+pureDelete+'。',time('01',11),'ai');
 row(p,'independent','我还保留着独立旁证白岩。');
 row(other,'pine','另一个身份独立来源。');row(different,'pine','另一个角色独立来源。');
 memo(p,'old-derived',['coffee','coffee-echo'],'派生旧说法ECHO '+old);
 memo(p,'deleted-derived',['pine','pine-echo'],'派生删除内容 '+pureDelete);
 memo(other,'other-derived',['pine'],'另一个身份独立来源。');
 memo(different,'different-derived',['pine'],'另一个角色独立来源。');
 d.diaries[key(p)]={byDate:{[day]:{id:'old-diary',profile_id:p.profileId,character_id:p.characterId,content:neverRewrite,created_at:time('01',23),engine:'live'}}};
 e.importData(JSON.stringify(pack));
}
const settings=e=>e.request('/settings',{base_url:'https://example.invalid/v1',api_key:'mock',model:'fixture',auto_translate:false});
async function ask(e,text,scope=p,result='好，我知道了。'){
 await e.request('/message',{...scope,text});
 model.push(result);
 await e.request('/chat-flush',{...scope,force:true});
 return prompt();
}
(async()=>{
 let e=engine();seed(e);await settings(e);
 await e.request('/message-edit',{...p,messageId:'coffee',text:fresh+'。'});
 let req=await ask(e,'所以咖啡呢？独立旁证白岩还在吗？');
 assert.doesNotMatch(req,/从来不喝咖啡|派生旧说法ECHO/);
 assert.match(req,/只是晚上不喝咖啡|独立旁证白岩/);
 assert.equal(state(e).diaries[key(p)].byDate[day].content,neverRewrite);
 await e.request('/message-forget',{...p,messageId:'pine'});
 assert.equal(state(e).diaries[key(p)].byDate[day].content,neverRewrite,'forget must not erase a saved diary');
 req=await ask(e,'我们最近记得什么？');
 assert.doesNotMatch(req,/删除指纹蓝松果|派生删除内容|另一个身份|另一个角色/);
 assert.match(await ask(e,'最近聊到什么？',other),/另一个身份独立来源/);
 assert.match(await ask(e,'最近聊到什么？',different),/另一个角色独立来源/);
 e=engine();await settings(e);
 req=await ask(e,'让我确认一下我们刚说的咖啡。');
 assert.doesNotMatch(req,/从来不喝咖啡|删除指纹蓝松果/);
 const oldDiary=JSON.stringify(state(e).diaries[key(p)].byDate[day]);
 // Explicit, structured correction of an earlier supported user fact.
 await ask(e,'我的职业是玻璃雕刻师。',p,'我记住了：我的职业是玻璃雕刻师。');
 const jobOld=state(e).messages.find(m=>m.text==='我的职业是玻璃雕刻师。');
 req=await ask(e,'更正，我的职业是灯塔编辑。');
 assert.match(req,/对方已修订的说法.*灯塔编辑/);
 assert.doesNotMatch(req,/玻璃雕刻师/);
 const correction=state(e).messages.find(m=>m.text==='更正，我的职业是灯塔编辑。');
 assert.ok(correction.memory_correction.priorImpression,'source-linked role explicitly stated its old understanding');
 assert.equal(correction.memory_correction.target.id,jobOld.id);
 await e.request('/message-delete',{...p,messageId:correction.id});
 const deleted=state(e).messages.find(m=>m.id===correction.id);
 assert.equal(deleted.text.includes('灯塔编辑'),false);
 req=await ask(e,'我是什么职业？');
 assert.doesNotMatch(req,/玻璃雕刻师|灯塔编辑/,'withdrawal of correction must not resurrect the invalidated prior version');
 req=await ask(e,'我的职业是玻璃雕刻师。');
 assert.match(req,/玻璃雕刻师/,'a fresh independent reaffirmation is still allowed');
 // Genuine changes across time are never interpreted as retroactive corrections.
 await ask(e,'以前我喜欢紫罗兰。');
 req=await ask(e,'我现在更喜欢郁金香。');
 assert.match(req,/以前我喜欢紫罗兰/);assert.match(req,/我现在更喜欢郁金香/);
 // Exact anchored correction projects only its surviving current statement.
 await ask(e,'我只买红铜钥匙。',p,'我记住了：我只买红铜钥匙。');
 req=await ask(e,'更正：「我只买红铜钥匙」应该是我只买乌木钥匙。');
 assert.match(req,/我只买乌木钥匙/);
 assert.doesNotMatch(req,/红铜钥匙/);
 const target=state(e).messages.find(m=>m.text==='我只买红铜钥匙。');
 await e.request('/message-forget',{...p,messageId:target.id});
 req=await ask(e,'乌木钥匙那件事？');
 assert.match(req,/乌木钥匙/);
 assert.doesNotMatch(req,/红铜钥匙/,'erasing the original must not return obsolete text via a surviving correction');
 const noEcho=await e.request('/message',{...p,text:'我在学弦乐。'});
 model.push('听到了。');await e.request('/chat-flush',{...p,force:true});
 await e.request('/message-edit',{...p,messageId:noEcho.user.id,text:'我在学陶艺。'});
 // A late provider completion must not save a reply from a now-invalid source.
 const late=await e.request('/message',{...p,text:'只在旧请求出现的紫蜡邮戳。'});
 let enter,release;const started=new Promise(r=>enter=r),beforeReply=new Promise(r=>release=r);
 model.push(async()=>{enter();await beforeReply;return '迟到的回复在说紫蜡邮戳';});
 const flushing=e.request('/chat-flush',{...p,force:true});await started;
 await e.request('/message-edit',{...p,messageId:late.user.id,text:'修改后现在是白蜡邮戳。'});
 release();
 assert.equal((await flushing).discarded,true);
 assert.ok(!state(e).messages.some(m=>m.sender==='ai'&&m.text.includes('迟到的回复')));
 model.push('知道了，是白色的。');
 await e.request('/chat-flush',{...p,force:true});
 assert.match(prompt(),/修改后现在是白蜡邮戳/);assert.doesNotMatch(prompt(),/紫蜡邮戳/);

 now=Date.parse('2026-12-03T12:00:00Z');
 model.push(diaryResult);
 assert.equal((await e.request('/diary-tick',{profileId:p.profileId,allow:true})).generated,true);
 req=prompt();
 assert.match(req,/今日可用的记忆修订/);
 assert.match(req,/只是晚上不喝咖啡.{0,80}角色先前确实表达过旧理解/);
 assert.match(req,/学陶艺.{0,80}不确定角色先前如何理解/);
 assert.doesNotMatch(req,/红铜钥匙|灯塔编辑/);
 assert.match(req,/只是晚上不喝咖啡/);
 assert.doesNotMatch(req,/从来不喝咖啡|删除指纹蓝松果/);
 assert.equal(JSON.stringify(state(e).diaries[key(p)].byDate[day]),oldDiary);
 assert.equal(model.length,0);
 // The existing memory-pane correction remains a current user statement after reload,
 // without making the disputed summary part of prompts again.
 const manual=await e.request('/memory-action',{...p,action:'add',summary:'对方在青铜钟厂工作。'});
 await e.request('/memory-action',{...p,action:'correct',memoryId:manual.id,correction:'更正：对方在银铃钟厂工作。'});
 e=engine();await settings(e);
 req=await ask(e,'钟厂那段工作怎么办？');
 assert.match(req,/银铃钟厂/);assert.doesNotMatch(req,/青铜钟厂/);
 // A post-midnight attempt invalidates if its fresh input disappears while generating.
 const wiped=await e.request('/message',{...p,text:'稍后会删掉的透明图钉。'});
 model.push('我知道透明图钉这回事。');await e.request('/chat-flush',{...p,force:true});
 now=Date.parse('2026-12-04T12:00:00Z');
 const startedDiary=new Promise(r=>enter=r),beforeDiary=new Promise(r=>release=r);
 model.push(async()=>{enter();await beforeDiary;return diaryResult;});
 const pendingDiary=e.request('/diary-tick',{profileId:p.profileId,allow:true});await startedDiary;
 await e.request('/message-delete',{...p,messageId:wiped.user.id});release();
 assert.equal((await pendingDiary).generated,false);
 assert.equal(state(e).diaries[key(p)].attempts['2026-12-03'].status,'invalidated');
 assert.equal(state(e).diaries[key(p)].byDate['2026-12-03'],undefined);
 assert.equal(model.length,0);

 console.log('ALIGN-21 edits, historical diary, pure erasure, scoped live prompt and next diary passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
