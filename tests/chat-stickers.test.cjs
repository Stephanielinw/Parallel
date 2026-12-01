const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('public/parallel/offline.js'),app=read('public/parallel/app.js');
assert.equal(source,read('parallel_src/parallel_ai_date/static/offline.js'));
assert.equal(app,read('parallel_src/parallel_ai_date/static/app.js'));
for(const id of ["dog-shock","dog-happy","dog-sleep","dog-confused","dog-stars","dog-smug","dog-angry","dog-cover"]){const name='sticker-'+id+'.png';assert(fs.readFileSync(path.join(root,'public/parallel',name)).equals(fs.readFileSync(path.join(root,'parallel_src/parallel_ai_date/static',name))));}
const store=new Map(),calls=[],responses=[];
function engine(){const win={};vm.runInNewContext(source,{window:win,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},crypto:webcrypto,URLSearchParams,AbortController,TextEncoder,TextDecoder,Date,JSON,Math,setTimeout,clearTimeout,console,fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body));const value=responses.shift();if(!value)throw Error('Unexpected model call');return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify(value)},finish_reason:'stop'}]})};}});return win.ParallelOffline;}
const pid='p-sticker',cid='re-game:leon:re6',payload={profileId:pid,characterId:cid};
(async()=>{let e=engine(),pack=JSON.parse(e.exportData());
const profile=id=>({id,name:id,age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',intent:'',avatar:'',role_character_id:'',created_at:new Date().toISOString()});
pack.data.profiles=[profile(pid),profile('other')];pack.data.relations[pid+'|'+cid]={profile_id:pid,character_id:cid,status:'matched',mode:'chat',hot_chat:true,updated_at:new Date().toISOString()};e.importData(JSON.stringify(pack));
await e.request('/settings',{base_url:'https://example.com/v1',api_key:'fake-key',model:'mock',auto_translate:true});
let list=await e.request('/stickers',{profileId:pid});assert.equal(list.builtin.length,7);assert(!list.builtin.some(s=>s.id==='dog-cover'));
const data='data:image/png;base64,iVBORw0KGgo=';const custom=await e.request('/sticker-pack',{profileId:pid,name:'测试系列',items:[{label:'捂脸',src:data}]});const id=custom.pack.items[0].id;
assert.equal((await e.request('/stickers',{profileId:'other'})).packs.length,0);
await assert.rejects(e.request('/message',{...payload,text:'[[STICKER: dog-cover]]'}),/表情包不存在/);
let sent=await e.request('/message',{...payload,text:'[[STICKER: dog-shock]]'});assert.equal(sent.user.sticker_id,'dog-shock');assert(sent.user.text.includes('震惊'));assert.equal(sent.queued,true);
responses.push({bubbles:[{original:'[[STICKER: '+id+']]',zh:''},{original:'Hey.',zh:'嘿。'}],thought:'PRIVATE_FIXTURE：只是想先缓一缓。'});
let result=await e.request('/chat-flush',{...payload,force:true});assert.equal(result.replies[0].sticker_id,id,JSON.stringify(result));assert(result.replies[0].text.includes('捂脸'));assert.equal(result.replies[1].text,'Hey.');assert(calls[0].messages[0].content.includes(id));assert(calls[0].messages.some(m=>m.role==='user'&&m.content.includes('震惊')));
assert.equal(calls.length,1);assert.equal(result.replies[0].private_thought.text,'PRIVATE_FIXTURE：只是想先缓一缓。');assert.equal(result.replies[0].private_thought.group.length,2);assert(!result.replies[0].text.includes('PRIVATE_FIXTURE'));assert(!result.replies[1].text.includes('PRIVATE_FIXTURE'));
let backup=JSON.parse(e.exportData());assert(!backup.data.translations[result.replies[0].id]);e=engine();e.importData(JSON.stringify(backup));assert.equal((await e.request('/stickers',{profileId:pid})).packs[0].items[0].src,data);
const restored=await e.request('/thread?profileId='+pid+'&characterId='+encodeURIComponent(cid));assert(restored.messages.some(m=>m.sticker_id===id));
assert(restored.messages.some(m=>m.private_thought?.text.includes('PRIVATE_FIXTURE')));const wire=e.buildPromptPreview(pid,cid,'chat',{});assert(wire.some(m=>m.role==='system'&&m.content.includes('PRIVATE_FIXTURE')));assert(!wire.some(m=>m.role!=='system'&&m.content.includes('PRIVATE_FIXTURE')));
await e.request('/message-edit',{...payload,messageId:result.replies[1].id,text:'Edited.'});const revised=await e.request('/thread?profileId='+pid+'&characterId='+encodeURIComponent(cid));assert(!revised.messages.some(m=>m.private_thought));assert(!e.buildPromptPreview(pid,cid,'chat',{}).some(m=>m.content.includes('PRIVATE_FIXTURE')));assert(app.includes('data-action="open-chat-thought"'));
assert(app.includes("if(el.dataset.feature==='sticker')return openStickerPicker();"));console.log('Sticker catalog, user queue, character sticker selection, profile isolation and backup passed');})().catch(e=>{console.error(e);process.exitCode=1;});
