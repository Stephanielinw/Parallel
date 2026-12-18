'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const ui=fs.readFileSync('public/parallel/app.js','utf8');
const from=ui.indexOf('async function flushChat('),to=ui.indexOf('async function checkProactiveMessages(',from);
const state={activeId:'p',threadId:'foreground',chatMode:'chat',tab:'messages',chatBusy:false,flushBusy:false,revealingBubbles:false};
let finishBackground;const calls=[];
const api=async(route,data)=>{
  calls.push({route,data});
  if(route==='/chat-flush-due')return new Promise(resolve=>{finishBackground=()=>resolve({flushed:[]});});
  return {reply:{id:'new'},replies:[]};
};
const {flushChat,flushBackgroundQueues}=new Function('state','api','renderMessages','loadThreads','refreshInboxSnapshot','recoveryBusy',ui.slice(from,to)+';return {flushChat,flushBackgroundQueues};')(state,api,()=>{},async()=>{},async()=>{},false);
(async()=>{
  const background=flushBackgroundQueues();
  await flushBackgroundQueues();
  assert.equal(calls.filter(c=>c.route==='/chat-flush-due').length,1,'no duplicate background batches');
  await flushChat(true);
  assert.equal(calls.filter(c=>c.route==='/chat-flush'&&c.data.characterId==='foreground').length,1,'a slow background role must not prevent the visible role from replying');
  finishBackground();await background;
  assert.equal(state.flushBusy,false);
  console.log('Background queue: slow batch deduplicated without blocking foreground replies.');
})().catch(e=>{console.error(e);process.exitCode=1});
