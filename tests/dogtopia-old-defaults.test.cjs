'use strict';
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const assert=require('node:assert/strict');
const prior=require('./fixtures/dogtopia-prior-phone-defaults.json');
const code=readFileSync('public/parallel/offline.js','utf8'),key='parallel-portable-v2';
const old=prior.map(x=>({...x,id:'dogtopia-v2-chat-'+x.sort_order,group:x.group||''}));
function open(store){
 const window={};runInNewContext(code,{window,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},URLSearchParams,TextEncoder,TextDecoder,AbortController,console,fetch:()=>{throw Error('unexpected network')}});
 return window.ParallelOffline;
}
const snapshot=e=>JSON.parse(e.exportData());
(async()=>{
 const fresh=open(new Map()),defaults=snapshot(fresh).data.presets;
 const expect=id=>defaults.find(x=>x.id===id).content;
 let preserved=0;
 for(const route of ['boot','import']){
  for(const row of old){
   const customCases=[
    {content:row.content+' 自定义'},{name:'改过的名字'},{group:'改过的组'},{role:'assistant'},{origin:'parallel'},
    {id:'imported-id',source_id:'elsewhere-preset'}
   ];
   for(const patch of [null,...customCases]){
    const archive=snapshot(fresh);
    const source={...row,enabled:false,sort_order:80,...patch};
    archive.data.presets=archive.data.presets.filter(x=>x.mode==='meeting').concat(source,{...source,id:'another',mode:'call'});
    const data=archive.data;
    const store=new Map(route==='boot'?[[key,JSON.stringify(data)]]:[]),engine=open(store);
    if(route==='import')engine.importData(JSON.stringify(archive));
    const rows=snapshot(engine).data.presets,actual=rows.find(x=>x.id===source.id);
    const expected=patch?source:{...source,content:expect(source.id)};
    assert.deepEqual(actual,expected,route+' must update only exact untouched body');
    assert.equal(rows.filter(x=>x.mode==='chat').length,1,'deleted defaults must not reappear');
    assert.deepEqual(rows.filter(x=>x.mode!=='chat'),data.presets.filter(x=>x.mode!=='chat'));
    if(route==='import')assert.deepEqual(snapshot(open(store)).data.presets,rows,'saved migration is idempotent');
    if(patch)preserved++;
   }
  }
 }
 const archive=snapshot(fresh);archive.data.presets=[old[0],old[0]];
 const e=open(new Map([[key,JSON.stringify(archive.data)]]));
 assert.deepEqual(snapshot(e).data.presets,archive.data.presets,'ambiguous duplicate ids must not change');
 assert.deepEqual(snapshot(fresh).data.presets,defaults);
 console.log('Dogtopia upgrade: 6 exact defaults upgraded, '+preserved+' custom/imported cases preserved; deletions, duplicates, other modes, disabled state, order, backup restore and reload passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
