const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const o=read('public/parallel/offline.js'),a=read('public/parallel/app.js');
assert.equal(o,read('parallel_src/parallel_ai_date/static/offline.js'));assert.equal(a,read('parallel_src/parallel_ai_date/static/app.js'));
const helpers=o.slice(o.indexOf('  function isSleepingSlot('),o.indexOf('  const syncSurveillanceFromChat='));
const f=new Function('hhmmToMin','activeSlotIndex','localDateStr','fmtHHMM',helpers+'\nreturn {isSleepingSlot,wakeSlotFromMessage,chatClockContext,chatTemporalTopicHint,chatClockLabel}')(
s=>{const [h,m]=s.split(':').map(Number);return h*60+m},
(slots,n)=>slots.findLastIndex(s=>{const [h,m]=s.start.split(':').map(Number),[eh,em]=s.end.split(':').map(Number);return h*60+m<=n&&n<=eh*60+em}),
ts=>{const d=new Date(ts);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')},
ts=>{const d=new Date(ts);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')});
const slot={id:'one',start:'00:00',end:'07:00',location:'公寓',status:'夜间熟睡',activity:'深度睡眠休整',scene:'浅眠',source:'schedule'};
assert(f.isSleepingSlot(slot));
assert(!f.isSleepingSlot({...slot,status:'准备入睡',activity:'准备睡觉'}));
const arr=[slot,{id:'two',start:'07:00',end:'23:59',location:'公园',status:'晨跑',activity:'跑步',scene:'晨光',source:'schedule'}];
assert(f.wakeSlotFromMessage(arr,'02:15','Leon',()=> 'wake'));
assert.deepEqual(arr.map(x=>[x.start,x.end,x.status]),[['00:00','02:15','夜间熟睡'],['02:15','07:00','已醒来发消息'],['07:00','23:59','晨跑']]);
assert(!f.wakeSlotFromMessage(arr,'02:16','Leon',()=> 'duplicate'));
const now=new Date(2026,10,19,8,0).getTime(),last=new Date(2026,10,18,23,0).toISOString();
const hint=f.chatClockContext([{sender:'user',created_at:last}],now);
assert(hint.includes('2026-11-19 08:00'));assert(hint.includes('上午'));assert(hint.includes('2026-11-18 23:00'));assert(hint.includes('540 分钟'));

const midday=new Date(2026,10,21,13,16).getTime();
const flirtingHistory=[
 {sender:'user',text:'在梦里见面听起来不错，晚上再说。',created_at:new Date(midday-7200000).toISOString()},
 {sender:'ai',text:'今晚去梦里找你。赶紧钻被窝，晚安。',created_at:new Date(midday-4200000).toISOString()},
 {sender:'user',text:'啊啊啊…色情狂！',created_at:new Date(midday-21*60000).toISOString()},
 {sender:'user',text:'哼',created_at:new Date(midday-21*60000).toISOString()}
];
const guarded=f.chatClockContext(flirtingHistory,midday);
assert(guarded.includes('2026-11-21 13:16')&&guarded.includes('下午'),'real clock stays visible');
assert(guarded.includes('白天讨论夜晚·情境校准'),'future-night topic triggers focused guard');
assert(guarded.includes('不要把话题当作睡前告别'),'future plan must not cause premature goodnight');
assert(guarded.includes('对方没有明确表示此刻要睡'),'recent protest is NOT an immediate bedtime request');
const realNap=f.chatClockContext([...flirtingHistory,{sender:'user',text:'我现在要午睡一会，晚点聊',created_at:new Date(midday).toISOString()}],midday);
assert(realNap.includes('可以尊重并自然回应'),'explicit immediate nap can receive natural farewell');
const evening=f.chatClockContext(flirtingHistory,new Date(2026,10,21,22,0).getTime());
assert(!evening.includes('白天讨论夜晚·情境校准'),'evening cannot be falsely treated as daytime');
const noSleep=f.chatClockContext([{sender:'user',text:'今天天气很好',created_at:new Date(midday).toISOString()}],midday);
assert(!noSleep.includes('白天讨论夜晚·情境校准'),'ordinary chat does not get the topic-specific guard');
assert(!o.includes("role:'system',content:chatClockContext(workingHistory"),'do not add mid-history system messages incompatible with proxies');
assert(!a.includes("\${esc(s.start)} – \${esc(s.end)}"));assert(!a.includes("\${esc(cur.start||'00:00')} – \${esc(cur.end||'23:59')}"));
assert(o.includes("sys+='\\n'+chatClockContext(workingHistory,options.simulatedAt||Date.now())"),'clock context must come LAST in chat system instructions');
assert(o.includes("['live','demo'].includes(engine)&&!isChatArtifact(m))reconcilePhoneActivity"));
console.log('Sleep wake reconciliation, cross-midnight current time and start-only monitoring passed');

const displaySource=a.slice(a.indexOf('const fmtMessageTime='),a.indexOf('const genderText='));
const displayTime=new Function(displaySource+'\nreturn fmtMessageTime')();
assert.equal(displayTime(new Date(2026,10,30,21,45).toISOString()),'2026-11-30 21:45');
assert.equal(displayTime(new Date(2026,11,1,10,3).toISOString()),'2026-12-01 10:03');
assert.equal(displayTime(new Date(2027,0,1,0,0).toISOString()),'2027-01-01 00:00');
assert.equal(displayTime(undefined),'时间未知');
assert.equal(displayTime('invalid'),'时间未知');
assert.equal((a.match(/fmtMessageTime\(m\.created_at\)/g)||[]).length,2);
assert(a.includes('phoneTimeHtml(rec.started_at)')&&a.includes('phoneTimeHtml(e.at)'));
assert(a.includes('data.nowTime||fmtTime(new Date().toISOString())'),'monitor schedule remains time-only');
console.log('Full local date display for phone, calls, novel and daily record timestamps passed.');

const phoneDisplay=new Function(a.slice(a.indexOf('const fmtPhoneTime='),a.indexOf('function phoneTimeHtml'))+'\nreturn fmtPhoneTime')();
const local=(y,m,d,h=12,min=0)=>new Date(y,m-1,d,h,min).toISOString();
const ref=local(2026,12,1);
assert.equal(phoneDisplay(local(2026,12,1,0,3),ref),'00:03');
assert.equal(phoneDisplay(local(2026,11,30,23,59),ref),'昨天 23:59');
assert.equal(phoneDisplay(local(2026,11,29,20,15),ref),'前天 20:15');
assert.equal(phoneDisplay(local(2026,11,28,18,20),ref),'星期六 18:20');
assert.equal(phoneDisplay(local(2026,11,25),ref),'星期三 12:00');
assert.equal(phoneDisplay(local(2026,11,24),ref),'2026年11月24日 12:00');
assert.equal(phoneDisplay(local(2026,11,24),ref,true),'2026/11/24');
assert.equal(phoneDisplay(local(2026,11,30),ref,true),'昨天');
assert.equal(phoneDisplay(local(2026,12,31,23,59),local(2027,1,1,0,0)),'昨天 23:59');
assert.equal(phoneDisplay(local(2026,11,1,0,1),local(2026,11,2,0,0)),'昨天 00:01');
assert.equal(phoneDisplay(local(2026,12,2),ref),'2026年12月2日 12:00');
assert.equal(phoneDisplay('',ref),'时间未知');
assert.equal(phoneDisplay('invalid',ref),'时间未知');
assert.equal(phoneDisplay(local(2026,12,1),local(2026,12,2)),'昨天 12:00');
assert(a.includes('phoneTimeHtml(x.last.created_at,true)')&&a.includes('phoneTimeHtml(m.created_at)'));
assert(a.includes('setInterval(refreshPhoneTimeLabels,15000)'));
console.log('Relative phone dates, calendar rollover, list, invalid and future timestamps passed.');
