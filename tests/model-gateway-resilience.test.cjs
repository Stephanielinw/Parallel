'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('public/parallel/offline.js','utf8');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
async function open(fetch){
  const store=new Map(),window={},deadlines=new Map();let next=0;
  vm.runInNewContext(code,{window,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},URLSearchParams,TextEncoder,TextDecoder,AbortController,console,fetch,
    setTimeout:(fn,ms)=>{const id=++next;deadlines.set(id,{fn,ms});return id;},clearTimeout:id=>deadlines.delete(id)});
  const e=window.ParallelOffline;
  const p=(await e.request('/profile',{name:'Test',age:24,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:['生化危机 · 游戏']})).profile;
  const cid='re-game:leon:re4',pair={profileId:p.id,characterId:cid};
  for(let i=0;i<15;i++){if((await e.request('/swipe',{...pair,direction:'right'})).matched)break;}
  await e.request('/settings',{base_url:'https://example.com/v1',api_key:'fake-test-key',model:'gemini-3.8-flash',max_tokens:4096});
  return {e,pair,deadlines,store};
}
const response=(content,finish_reason='stop',usage={prompt_tokens:2716,completion_tokens:699,total_tokens:6808})=>({ok:true,status:200,text:async()=>JSON.stringify({choices:[{message:{content,reasoning_content:'Planning...'},finish_reason}],usage})});
async function waitDeadline(deadlines){
  for(let i=0;i<25;i++){
    const x=[...deadlines.values()].find(t=>t.ms>=60000);
    if(x)return x;await turn();
  }
  assert.fail('Model call did not install a bounded deadline');
}
(async()=>{
  const requests=[];let networkMode='headers',held=null;
  const {e,pair,deadlines}=await open(async(url,init)=>{
    requests.push(JSON.parse(init.body));
    if(networkMode==='headers')return new Promise(resolve=>{held=()=>resolve(response('Late reply.'));});
    if(networkMode==='body')return {ok:true,status:200,text:()=>new Promise(resolve=>{held=()=>resolve(JSON.stringify({choices:[{message:{content:'Late reply.'},finish_reason:'stop'}]}));})};
    return response('I made it back safely. | 我平安回来了。');
  });
  for(const mode of ['headers','body']){
    networkMode=mode;
    await e.request('/message',{...pair,text:'Are you okay? '+mode});
    const pending=e.request('/chat-flush',{...pair,force:true,manualResume:true});
    const deadline=await waitDeadline(deadlines);deadline.fn();
    const settled=await Promise.race([pending,new Promise((_,reject)=>setTimeout(()=>reject(Error('queue stayed blocked after the deadline')),500))]);
    assert.equal(settled.apiError?.error_code,'REQUEST_TIMEOUT');assert.equal(settled.queue.status,'paused');
    const db=JSON.parse(e.exportData()).data,k=pair.profileId+'|'+pair.characterId;
    assert.equal(db.queue[k].inflight,'');assert.ok(db.queue[k].pending.length>0);
    assert.equal(e.getSystemLogs().at(0).finish_reason,'timeout');
    assert(![...deadlines.values()].some(t=>t.ms>=60000),'deadline timer released');
    held?.();await turn();
    assert(!JSON.parse(e.exportData()).data.messages.some(m=>m.text.includes('Late reply.')),'late response must not be committed');
    networkMode='ok';
    const retry=await e.request('/chat-flush',{...pair,force:true,manualResume:true});
    assert(retry.reply,'manual retry can complete');assert.equal(retry.queue.status,'idle');
  }
  assert.equal(requests.length,4,'no automatic billable retries');
  console.log('Gateway: header and body timeout, queue recovery, manual retry and late-response rejection passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
