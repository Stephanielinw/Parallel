const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('public/parallel/offline.js');
const store=new Map(),calls=[],responses=[];
function engine(){const win={};vm.runInNewContext(source,{window:win,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},crypto:webcrypto,URLSearchParams,AbortController,TextEncoder,TextDecoder,Date,JSON,Math,setTimeout,clearTimeout,console,fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body));const value=responses.shift();if(!value)throw Error('Unexpected model call');return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify(value)},finish_reason:'stop'}]})};}});return win.ParallelOffline;}
const pid='p-sticker',cid='re-game:leon:re6',payload={profileId:pid,characterId:cid};

(async()=>{
 let e=engine(),pack=JSON.parse(e.exportData());
 const profile=id=>({id,name:id,age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:new Date().toISOString()});
 pack.data.profiles=[profile(pid),profile('other')];pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',hot_chat:true,updated_at:new Date().toISOString()};e.importData(JSON.stringify(pack));
 await e.request('/settings',{base_url:'https://example.com/v1',api_key:'fake-key',model:'mock',auto_translate:true});
 const pair=()=>JSON.parse(e.exportData()).data.relations[pid+'|'+cid];
 const remote=()=>pair().remote;
 const tick=()=>e.request('/character-remote-tick',{profileId:pid,allow:true});
 await e.request('/character-remote',{...payload,enabled:true});assert.equal(remote().enabled,true);assert.equal(calls.length,0);
 await assert.rejects(e.request('/mode',{...payload,mode:'meeting'}),/仅限线上/);
 responses.push({reason:'临时外派工作',original:'I have to work out of town.',zh:'我得去外地工作。'});
 let result=await tick();assert.equal(result.sent.length,1,JSON.stringify(result));assert.equal(remote().events[0].reason,'临时外派工作');
 assert.equal(calls.length,1);assert.equal((await tick()).sent.length,0);assert.equal(calls.length,1);
 assert(JSON.stringify(e.buildPromptPreview(pid,cid)).includes('临时外派工作'));assert(!JSON.stringify(e.buildPromptPreview('other',cid)).includes('临时外派工作'));
 await e.request('/message',{...payload,text:'Are you okay?'});
 responses.push({bubbles:[{original:'I can still text you.',zh:'我仍然可以和你发消息。'}]});
 result=await e.request('/chat-flush',{...payload,force:true});assert(result.replies.some(x=>x.text==='I can still text you.'),JSON.stringify(result));assert.equal(calls.length,2);
 const backup=e.exportData();e=engine();e.importData(backup);assert.equal(remote().enabled,true);assert.equal((await tick()).sent.length,0);
 // Portable backups deliberately exclude credentials; reconnect the synthetic provider after import.
 await e.request('/settings',{base_url:'https://example.com/v1',api_key:'fake-key',model:'mock',auto_translate:true});
 await e.request('/character-freeze',{...payload,frozen:true});assert.equal(remote().enabled,true);await e.request('/character-freeze',{...payload,frozen:false});assert.equal(remote().enabled,true);
 await e.request('/character-remote',{...payload,enabled:false});
 responses.push({reason:'外派工作已结束',original:'I am back in town.',zh:'我回城了。'});
 result=await tick();assert.equal(result.sent.length,1,JSON.stringify(result));assert.equal(remote().enabled,false);assert.equal(remote().events.length,2);assert.equal(remote().events[1].status,'confirmed');
 assert(JSON.stringify(calls.at(-1).messages).includes('临时外派工作'));assert.equal(calls.length,3);
 console.log('Remote-only engine: model event start/end, blocked meeting, normal chat, role isolation, backup, freeze independence and no duplicate requests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
