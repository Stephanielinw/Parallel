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
 let w=await e.request('/world-anomaly',{profileId:pid,action:'create',name:'兽化',description:'突然长出兽耳和兽尾。'});
 const id=w.rules[0].id;assert.equal(w.rules[0].active,false);assert.equal(calls.length,0);
 assert(!JSON.stringify(e.buildPromptPreview(pid,cid)).includes('兽化'));
 w=await e.request('/world-anomaly',{profileId:pid,action:'toggle',id,active:true,expectedRevision:w.revision});
 assert.equal(w.rules[0].active,true);assert.equal(calls.length,0);
 assert.equal((await e.request('/world-anomalies',{profileId:'other'})).rules.length,0);
 assert(JSON.stringify(e.buildPromptPreview(pid,cid)).includes('突然出现'));
 const otherCharacter='re-game:carlos:re3';assert(JSON.stringify(e.buildPromptPreview(pid,otherCharacter)).includes('突然出现'));
 assert(!JSON.stringify(e.buildPromptPreview('other',cid)).includes('兽化'));
 await e.request('/message',{...payload,text:'怎么了？'});
 responses.push({bubbles:[{original:'I have wolf ears.',zh:'我长出了狼耳。'}],__parallel_world:{[id]:'狼耳和狼尾',__noticed:{1:'突然发现自己长出了狼耳和狼尾。'}}});
 let result=await e.request('/chat-flush',{...payload,force:true});
 assert.equal(result.replies[0].text,'I have wolf ears.',JSON.stringify(result));
 let saved=JSON.parse(e.exportData()).data.profiles.find(p=>p.id===pid).world_anomalies;
 assert.equal(saved.actors[cid].seen,1);assert.equal(saved.actors[cid].facts[id],'狼耳和狼尾');
 let prompt=JSON.stringify(e.buildPromptPreview(pid,cid));assert(prompt.includes('狼耳和狼尾'));assert(!prompt.includes('突然出现'));assert(prompt.includes('I have wolf ears.'));
 assert(!JSON.stringify(e.buildPromptPreview(pid,otherCharacter)).includes('狼耳和狼尾'));
 w=await e.request('/world-anomaly',{profileId:pid,action:'toggle',id,active:false,expectedRevision:w.revision});
 prompt=JSON.stringify(e.buildPromptPreview(pid,cid));assert(prompt.includes('突然解除'));assert(prompt.includes('狼耳和狼尾'));
 await e.request('/message',{...payload,text:'吃饭了吗？'});
 responses.push({bubbles:[{original:'Not yet.',zh:'还没。'}]});
 await e.request('/chat-flush',{...payload,force:true});
 saved=JSON.parse(e.exportData()).data.profiles.find(p=>p.id===pid).world_anomalies;assert.equal(saved.actors[cid].seen,1,'unacknowledged closure must remain pending');
 assert(JSON.stringify(e.buildPromptPreview(pid,cid)).includes('突然解除'));
 await e.request('/message',{...payload,text:'现在呢？'});
 responses.push({bubbles:[{original:'They vanished.',zh:'它们消失了。'}],__parallel_world:{__noticed:{2:'我注意到狼耳和狼尾消失了。'}}});
 result=await e.request('/chat-flush',{...payload,force:true});assert.equal(result.replies[0].text,'They vanished.');
 saved=JSON.parse(e.exportData()).data.profiles.find(p=>p.id===pid).world_anomalies;assert.equal(saved.actors[cid].seen,2);assert.equal(saved.actors[cid].facts[id],'狼耳和狼尾');
 const backup=e.exportData();e=engine();e.importData(backup);assert.equal((await e.request('/world-anomalies',{profileId:pid})).rules[0].active,false);assert(JSON.stringify(e.buildPromptPreview(pid,cid)).includes('狼耳和狼尾'));
 assert.equal(calls.length,3);console.log('World anomalies: inactive creation, no extra model calls, Profile isolation, activation, individual continuity, removal and backup passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

// The deployed toolkit uses the same entry as the original world rules.
require('./world-toolkit.test.cjs');
