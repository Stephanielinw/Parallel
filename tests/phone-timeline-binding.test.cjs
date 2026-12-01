const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
process.env.TZ='America/Los_Angeles';
const src=fs.readFileSync(path.join(__dirname,'../public/parallel/offline.js'),'utf8');
let now=Date.parse('2026-12-01T10:42:00-08:00');const calls=[],responses=[],storage=new Map();
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
function boot(){const window={};vm.runInNewContext(src,{window,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},Date:Clock,JSON,Math,crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,URLSearchParams,AbortController,setTimeout,clearTimeout,console,fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body));const v=responses.shift();if(!v)throw Error('Unexpected model call');return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify(v)},finish_reason:'stop'}]})}}});return window.ParallelOffline}
(async()=>{
 const e=boot(),pack=JSON.parse(e.exportData()),pid='clock-fixture',cid='re-game:leon:re2',other='re-game:carlos:re3',key=pid+'|'+cid;
 const profile=id=>({id,name:id,age:25,gender:'female',interested_in:['all'],sources:[],interests:[],bio:'',intent:'',min_age:18,max_age:99});
 pack.data.profiles=[profile(pid),profile('other-profile')];
 for(const [p,c] of [[pid,cid],[pid,other],['other-profile',cid]])pack.data.relations[p+'|'+c]={profile_id:p,character_id:c,status:'matched',mode:'chat',updated_at:new Date(now).toISOString()};
 const msg=(id,sender,text,at,p=pid,c=cid)=>({id,profile_id:p,character_id:c,mode:'chat',sender,text,created_at:new Date(at).toISOString(),engine:sender==='user'?'human':'live'});
 const history=[
  msg('u1','user','I had a headache after dinner.','2026-11-30T21:45:00-08:00'),
  msg('a1','ai','Try some water.','2026-12-01T10:03:00-08:00'),
  msg('u2','user','Good morning!','2026-12-01T10:04:00-08:00'),
  msg('a2','ai','We have been chatting about your dinner for half an hour.','2026-12-01T10:22:00-08:00'),
  msg('u3','user','That was yesterday, check the time.','2026-12-01T10:24:00-08:00'),
  {...msg('recalled','user','PRIVATE_RECALLED_SENTINEL','2026-12-01T10:24:01-08:00'),recalled:true,engine:'recalled'},
  msg('other-role','user','OTHER_ROLE_SENTINEL','2026-12-01T10:24:00-08:00',pid,other),
  msg('other-profile','user','OTHER_PROFILE_SENTINEL','2026-12-01T10:24:00-08:00','other-profile',cid)
 ];
 pack.data.messages=history;pack.data.queue[key]={pending:['u3'],dueAt:now,status:'idle',revision:1};e.importData(JSON.stringify(pack));
 await e.request('/settings',{base_url:'https://example.com/v1',api_key:'synthetic-clock',model:'mock',auto_translate:true});
 const preview=e.buildPromptPreview(pid,cid,'chat',{simulatedAt:now}),system=preview[0].content;
 const byBody=txt=>preview.find(m=>typeof m.content==='string'&&m.content.endsWith('\n'+txt));
 assert.match(byBody(history[0].text).content,/【短信发送时间：2026-11-30 21:45】/);
 assert.match(byBody(history[1].text).content,/2026-12-01 10:03；跨日期；距上一条 738 分钟/);
 assert.match(byBody(history[4].text).content,/2026-12-01 10:24/);
 assert(!system.includes('近期活跃对话时间与模式索引'));
 assert.match(system,/2026-12-01 10:42/);assert.match(system,/相隔 738 分钟/);
 assert.match(system,/消息时间戳只证明这条消息在何时发出/);assert.match(system,/角色之前的台词、估计或误解不是系统事实/);
 assert.match(system,/可以坚持有明确证据的观点/);assert(!JSON.stringify(preview).includes('PRIVATE_RECALLED_SENTINEL'));
 assert(!JSON.stringify(preview).includes('OTHER_ROLE_SENTINEL'));assert(!JSON.stringify(preview).includes('OTHER_PROFILE_SENTINEL'));
 assert.equal(preview.filter(m=>m.role==='system').length,1);
 responses.push({bubbles:[{original:'Oh, yesterday. My mistake.',zh:'哦，是昨天。我搞错了。'}]});
 const result=await e.request('/chat-flush',{profileId:pid,characterId:cid,force:true});
 assert(result.replies.some(m=>m.text==='Oh, yesterday. My mistake.'),JSON.stringify(result));
 assert.equal(calls.length,1);
 const wire=calls[0].messages;assert(wire.some(m=>m.role==='user'&&m.content==='【短信发送时间：2026-11-30 21:45】\n'+history[0].text));
 assert(wire.some(m=>m.role==='assistant'&&m.content.includes('跨日期；距上一条 738 分钟')));
 const persisted=JSON.parse(e.exportData()).data.messages;
 for(const row of history.filter(m=>!m.recalled))assert.equal(persisted.find(m=>m.id===row.id).text,row.text);
 assert(persisted.some(m=>m.text==='Oh, yesterday. My mistake.'));
 assert(!persisted.some(m=>String(m.text).startsWith('【短信发送时间：')));
 console.log('BUG-TIME-01: cross-day bound timestamps, independent actual event time, correction authority, scope, recall, wire and original history passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
