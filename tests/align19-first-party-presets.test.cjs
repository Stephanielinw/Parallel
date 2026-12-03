'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const wire=JSON.parse(read('tests/fixtures/align19-first-party.json'));
const offline=read('public/parallel/offline.js'),app=read('public/parallel/app.js');
const portable=read('public/Parallel_v0.5_直接打开.html');
assert.equal(portable,read('parallel_src/Parallel_v0.5_直接打开.html'));
const excerpt=(source,start,end)=>{
 const i=source.indexOf(start),j=source.indexOf(end,i);assert(i>=0&&j>i);return source.slice(i,j);
};
assert.equal(excerpt(portable,'  const validatePresetPackage=','  const diagnosePresets='),excerpt(offline,'  const validatePresetPackage=','  const diagnosePresets='));
assert.equal(excerpt(portable,'function makePresetPackage(','function downloadJson('),excerpt(app,'function makePresetPackage(','function downloadJson('));
assert.equal(excerpt(portable,'async function choosePresetImport(','async function refreshPresets('),excerpt(app,'async function choosePresetImport(','async function refreshPresets('));
const window={},local=new Map(),clone=value=>JSON.parse(JSON.stringify(value));
vm.runInNewContext(offline,{window,localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},crypto:webcrypto,URLSearchParams,AbortController,TextEncoder,TextDecoder,console,fetch:()=>{throw Error('presets must not use network')}});
const api=window.ParallelOffline.request,state={presetMode:'meeting',presets:[]};
const exportFn=new Function('state',app.slice(app.indexOf('function makePresetPackage('),app.indexOf('function downloadJson('))+';return makePresetPackage')(state);
const select=(entries,mode)=>entries.filter(x=>x.mode===mode);
async function testFirstPartyPresets(){
 const before=clone((await api('/presets')).entries);
 const broken={...wire,entries:select(wire.entries,'meeting'),modes:['meeting','chat']};
 await assert.rejects(api('/preset-import',{import_mode:'replace',preset:broken}),/没有条目/);
 for(const preset of [{...wire,format:'other-external-schema'},{...wire,modes:['group'],entries:[{...wire.entries[0],mode:'group'}]},{...wire,entries:[{...wire.entries[0],mode:'call',role:'user'},...wire.entries.slice(1)]}])
  await assert.rejects(api('/preset-import',{import_mode:'replace',preset}));
 assert.deepEqual(clone((await api('/presets')).entries),before,'invalid import is atomic');
 const meetingOnly={...wire,modes:['meeting'],entries:select(wire.entries,'meeting')};
 await api('/preset-import',{import_mode:'replace',preset:meetingOnly});
 state.presets=clone((await api('/presets')).entries);
 assert.deepEqual(select(state.presets,'chat'),select(before,'chat'),'no cross-mode replacement');
 const current=exportFn('current');
 assert.deepEqual(current.modes,['meeting']);
 assert.deepEqual(current.entries,select(wire.entries,'meeting').sort((a,b)=>a.sort_order-b.sort_order).map((e,i)=>({...e,sort_order:i})));
 await api('/preset-import',{import_mode:'append',preset:current});
 assert.deepEqual(select(clone((await api('/presets')).entries),'meeting').map(e=>[e.name,e.enabled]),[['开场',true],['对白',false],['开场',true],['对白',false]]);
 await api('/preset-import',{import_mode:'replace',preset:wire});
 state.presets=clone((await api('/presets')).entries);
 assert.equal(state.presets.find(e=>e.mode==='call').enabled,false);
 assert.deepEqual(exportFn('all').modes,['chat','meeting','call']);
 console.log('Native first-party cross-app schema, mode-local atomic replacement, ordering, disabled entries and all-mode export passed.');
}
if(require.main===module)testFirstPartyPresets().catch(err=>{console.error(err);process.exitCode=1;});
module.exports=testFirstPartyPresets;
