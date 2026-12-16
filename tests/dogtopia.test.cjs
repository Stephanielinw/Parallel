'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const local=new Map(),window={};
vm.runInNewContext(fs.readFileSync('public/parallel/offline.js','utf8'),{window,localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},crypto:webcrypto,URLSearchParams,AbortController,TextEncoder,TextDecoder,console,fetch:()=>{throw Error('unexpected network')}});
const api=window.ParallelOffline.request;
const read=async()=>JSON.parse(JSON.stringify((await api('/presets')).entries));
const mode=(rows,m)=>rows.filter(r=>r.mode===m).sort((a,b)=>a.sort_order-b.sort_order);
(async()=>{
 const defaults=await read();
 assert(defaults.every(x=>x.id.startsWith('dogtopia-v2-')));
 const phone=mode(defaults,'chat').filter(e=>e.enabled);
 assert.match(phone.find(e=>e.name==='人物自主性').content,/真有后续时可以接回之前的话题/);
 assert.match(phone.find(e=>e.name==='记忆与身份边界').content,/不把事情讲成自己已经做过/);
 assert.doesNotMatch(JSON.stringify(mode(defaults,'meeting')),/真有后续时可以接回之前的话题/);

 const wire=require('../parallel_src/parallel_ai_date/dogtopia-v2.json');
 assert.deepEqual(wire.modes,['chat','meeting']);
 assert.equal(wire.name,'Dogtopia V2.0 · 小狗乐园');
 assert.deepEqual(wire.modes.map(m=>mode(wire.entries,m).filter(r=>r.enabled).length),[4,24]);
 const plain=mode(wire.entries,'meeting').find(r=>r.name.includes('白水烹鲜'));
 assert.equal(plain.enabled,false);
 assert.match(plain.content,/原创例句/);
 assert.doesNotMatch(JSON.stringify(wire),/_____685745cf|HIGH_TENSION_DIRTY_TALK|STYLE_CARD_CINEMATIC_CRISP|造梦犬|高邮|明海|茉莉|\bLin\b/);
 for(const m of wire.modes){
   const entries=mode(defaults,m);
   assert(entries.length>1);
   assert.deepEqual(entries.map(({id,group,...row})=>row),mode(wire.entries,m).map(({group,...row})=>row));
 }
 await api('/preset',{mode:'call',name:'旧通话',role:'system',content:'old',enabled:true});
 for(const m of wire.modes){
   await api('/preset',{mode:m,name:'自定义',role:'system',content:'mine',enabled:true});
   const before=await read();
   await assert.rejects(api('/preset',{action:'restore_dogtopia',mode:m}));
   await assert.rejects(api('/preset',{action:'restore_dogtopia',mode:'call',confirmed:true}));
   assert.deepEqual(await read(),before);
   await api('/preset',{action:'restore_dogtopia',mode:m,confirmed:true});
   const after=await read();
   assert.deepEqual(mode(after,m),mode(defaults,m));
   assert.deepEqual(after.filter(x=>x.mode!==m),before.filter(x=>x.mode!==m));
 }
 console.log('Dogtopia packaged defaults, guarded per-mode restore and legacy call preservation passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
