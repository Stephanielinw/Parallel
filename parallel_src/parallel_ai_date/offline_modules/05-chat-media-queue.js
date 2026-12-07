  const getP=id=>db.profiles.find(p=>p.id===id)||bodyErr('请先选择有效的 Profile');
  const getC=id=>byId.get(id)||bodyErr('原作人物目录中不存在此角色');
  const relation=(pid,cid)=>db.relations[pairKey(pid,cid)];
  // ALIGN-07B: per-Profile, per-character remote-only state; independent of freeze.
  const remoteOnly=(r)=>r?.remote?.enabled===true;
  const switchRemote=(r,enabled,id,at)=>{
    if(!r||typeof enabled!=='boolean'||remoteOnly(r)===enabled||typeof id!=='string'||!id||!Number.isSafeInteger(at)||at<0||r.remote?.events?.some(e=>e.id===id)||r.mode==='meeting')return false;
    r.remote={enabled,revision:(r.remote?.revision||0)+1,events:[...(r.remote?.events||[]),{id,kind:enabled?'start':'end',at,status:'pending'}]};
    return true;
  };
  const claimRemoteEvent=(r)=>{
    const s=r?.remote,e=s?.events?.at(-1);if(!s||!e||e.status!=='pending')return null;
    e.status='attempted';return {id:e.id,revision:s.revision,kind:e.kind};
  };
  const recordRemoteEvent=(r,ticket,reason,announcement)=>{
    const s=r?.remote,e=s?.events?.at(-1);
    if(!s||!e||!ticket||s.revision!==ticket.revision||e.id!==ticket.id||e.kind!==ticket.kind||e.status!=='attempted'||typeof reason!=='string'||!reason.trim()||reason.length>1000||typeof announcement!=='string'||!announcement.trim()||announcement.length>2000)return false;
    e.status='confirmed';e.reason=reason.trim();e.announcement=announcement.trim();return true;
  };
  const remoteContext=(r,at=Date.now())=>{
    const e=r?.remote?.events?.filter(e=>e.at<=at).at(-1);if(!e)return '';
    if(e.kind==='start')return '\n【仅限线上】当前双方只能线上联系，暂时不能实际见面；角色仍正常生活、聊天和通话。不得把未来约定说成已发生的见面。'+(e.status==='confirmed'?'已建立的角色生活事件（资料）：'+JSON.stringify({reason:e.reason,at:e.at}):e.status==='quiet'&&(e.announcement||e.scene_farewell)?'角色此前已经告知对方（资料）：'+JSON.stringify(e.scene_farewell||e.announcement)+'。沿用这项说明，不必重复通知。':'阻碍的具体原因尚未确认，不自行编造或替玩家决定。');
    return e.status==='confirmed'?'\n此前无法见面的限制已结束。角色生活事件（资料）：'+JSON.stringify({reason:e.reason,at:e.at}):'\n此前无法见面的限制已解除；具体回归事件尚未确认，不假定已经见面。';
  };
  // Scheduled remote-only is a configuration boundary, not an AI-generated event.
  const remoteDue=(r,now=Date.now())=>Boolean(r?.remote_schedule?.at&&Date.parse(r.remote_schedule.at)<=now);
  const pendingRemoteAdvance=(r)=>{
    const plan=r?.remote_schedule;
    return plan&&!plan.notice_text&&!remoteDue(r)&&!remoteOnly(r)?plan.id:'';
  };
  const remoteAdvanceDirective=(r,options={})=>{
    if(options.rerollAt||!['chat_flush','chat_message','chat_continue','chat_proactive'].includes(options.entry_point))return '';
    const plan=r?.remote_schedule;
    if(!plan||remoteDue(r)||remoteOnly(r))return '';
    if(plan.notice_text)return '\n【角色个人安排，已告知】'+JSON.stringify({at:plan.at,notice:plan.notice_text})+' 是已说过的话。不要重复通知，未到时间仍可正常见面。';
    return '\n【角色个人安排 · 可附一条通知】你刚收到符合自己身份的通知，预计从 '+chatClockLabel(Date.parse(plan.at))+' 起要暂时离开、无法见面，但仍可线上聊天或通话。先正常答复；如果这一轮适合提起，在同一个 JSON 的 bubbles 字段之外另加 remote_notice: {"original":"一句自然的短信","zh":"忠实的中文译文"}，用你自己的说话方式告诉对方发生了什么和仍可保持线上联络。不要把这条提醒写进 bubbles，不提系统，不假定对方行动，不提前离开，不编造结束时间。留空也可以。';
  };
  function remoteAdvanceRow(r,planId,raw,rows,engine){
    if(engine!=='live'||!planId||pendingRemoteAdvance(r)!==planId||!rows.length||rows.length>=4)return null;
    try{
      const reply=JSON.parse(String(raw??'').trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'));
      const note=reply?.remote_notice;
      if(!note||typeof note.original!=='string'||typeof note.zh!=='string')return null;
      const original=note.original.trim(),zh=note.zh.trim();
      return original&&original.length<=1000&&zh.length<=2000&&!/[\r\n<>]|\[\[|[|｜]{2,}/.test(original)&&!isBareChatDivider(original)&&!isNarrationMarker(original)?{original,zh}:null;
    }catch{return null;}
  }
  function recordRemoteAdvance(r,planId,row){
    if(row&&pendingRemoteAdvance(r)===planId)r.remote_schedule.notice_text=row.original;
  }
  const remoteEventInstruction=r=>{
    const e=r?.remote?.events?.at(-1);if(!e)return '';
    const prior=r.remote.events.filter(x=>x.id!==e.id&&(x.status==='confirmed'||x.status==='quiet'&&x.announcement)).at(-1);
    return (e.kind==='start'?'此刻角色自己的生活突然发生一件事，导致暂时不能与对方实际见面。':'此刻此前妨碍见面的事情合理结束，恢复见面的可能性（不是已经见面）。')+
      '根据角色身份、当前实际生活和原作时期，自行决定具体事件。不要提及开关、系统或玩家控制；不要假设对方做过任何事，不改变关系，不制造无必要的危险。正常线上联系、通话与生活继续。'+
      (prior?'此前已建立的事件（资料）：'+JSON.stringify({reason:prior.reason,announcement:prior.announcement,at:prior.at}):'')+
      '\n最终仅输出 JSON 对象 {"reason":"角色实际发生的具体事件，简体中文，1至3句","original":"角色本人用原作语言发送的自然手机消息","zh":"忠实中文译文，原文为中文则为空"}。不输出额外文字，不使用特殊消息标记。';
  };
  const parseRemoteEvent=raw=>{
    const x=JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'));
    if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['reason','original','zh'].includes(k))||typeof x.reason!=='string'||!x.reason.trim()||x.reason.length>1000||typeof x.original!=='string'||!x.original.trim()||x.original.length>2000||typeof x.zh!=='string'||x.zh.length>4000||/[<>]|\[\[|\|\|\|/.test(x.original)||/[<>]|\[\[|\|\|\|/.test(x.reason))throw Error('角色生活事件格式无效');
    return {reason:x.reason.trim(),original:x.original.trim(),zh:x.zh.trim()};
  };
  const freezeDue=(rel,now=Date.now())=>Boolean(rel?.freeze_schedule?.at&&Date.parse(rel.freeze_schedule.at)<=now);
  const characterFrozen=(pid,cid)=>{const rel=relation(pid,cid);return Boolean(rel?.frozen_at||freezeDue(rel));};
  const pendingDeparturePlan=(pid,cid)=>{const r=relation(pid,cid),plan=r?.freeze_schedule;return plan&&!plan.farewell_text&&!freezeDue(r)?plan.id:'';};
  const recordDepartureNotice=(pid,cid,planId,text)=>{const plan=relation(pid,cid)?.freeze_schedule;if(planId&&plan?.id===planId&&!plan.farewell_text&&String(text||'').trim())plan.farewell_text=String(text).trim().slice(0,1000);};
  const demoDepartureNotice=(mode)=>mode==='meeting'?'\n他低头看了一眼刚亮起的手机，抬起头解释：“刚收到一条通知，有件事需要我去处理，到时候可能得离开一段时间。”':'|||刚收到一条通知，有件事需要我去处理，到时候可能得离开一段时间。';
  const freezeFarewellDirective=(pid,cid)=>{
    const plan=relation(pid,cid)?.freeze_schedule;
    if(!plan||freezeDue(relation(pid,cid)))return '';
    if(plan.farewell_text)return '\n【近期个人安排】你已经告诉对方：'+plan.farewell_text+'。计划于 '+chatClockLabel(Date.parse(plan.at))+' 起暂时无法联系。不要反复道别，不要把尚未发生的离开写成已经发生。';
    return '\n【本轮必须发生的角色个人事件】你刚刚突然收到一条符合原作身份的消息、电话或通知，因此预计从 '+chatClockLabel(Date.parse(plan.at))+' 起暂时离开并无法保持联系。本轮必须在正常回应对方的同时，自然明确地告诉对方你刚收到什么通知、为何需要离开一段时间；具体原因由你依照人设和现有剧情决定。面对面时可描写你自己查看通知并开口解释，手机聊天时自然发出消息。现在尚未到离开时间，不提前结束互动或移动，不编造返程时间、共同经历或对方反应；不写成分手，不要求承诺、见面或等待，不提系统、冻结或预约。';
  };
  const freezeEpoch=(pid,cid)=>Number(relation(pid,cid)?.freeze_revision||0);
  const pairModelControllers=new Map();
  const cancelPairModelCalls=(pid,cid)=>{
    const key=pairKey(pid,cid);
    for(const controller of pairModelControllers.get(key)||[])controller.abort();
    pairModelControllers.delete(key);
  };
  const freezeReconnect=(pid,cid)=>relation(pid,cid)?.freeze_reconnect||null;
  const reconnectDirective=(pid,cid)=>{
    const gap=freezeReconnect(pid,cid);
    if(!gap)return '';
    const from=chatClockLabel(Date.parse(gap.from)),to=chatClockLabel(Date.parse(gap.to));
    const prior=gap.farewell_text?' 此前你已亲口告诉对方：'+gap.farewell_text+'。后续原因必须与此一致，不得另编冲突原因。':'';
    if(gap.explanation)return '\n【角色个人生活间隔】你曾在 '+from+' 至 '+to+' 之间没有联系对方。你后来亲口说过：'+gap.explanation+'。以已发送内容为连续性依据，不要反复解释，不要编造共同经历。';
    return '\n【角色个人生活间隔 · 重要】从 '+from+' 到 '+to+'，是你因自身事务暂时没能联系对方，不是对方疏远你。根据原作身份、时长及已有事实选择自然原因，首次重新联系时用符合人设的简短口吻交代，随后正常交流。不要责怪、索取补偿、连环邀约或杜撰共同经历；不得提及系统、冻结、休眠。'+prior;
  };
  const recordReconnect=(pid,cid,text)=>{
    const gap=freezeReconnect(pid,cid);
    if(gap&&!gap.explanation&&String(text||'').trim())gap.explanation=String(text).trim().slice(0,500);
  };
  const pub=()=>{const {api_key,image_api_key,archive_api_key,...s}=db.connection;const hasApi=!!(s.base_url&&s.model&&api_key);const hasImg=!!(s.image_base_url&&s.image_model&&image_api_key);const demoEnabled=s.demo_enabled!==false;return {...s,proactive_mode:s.proactive_mode||'daily',auto_translate:s.auto_translate!==false,character_language_pref:['natural','zh','en','custom'].includes(s.character_language_pref)?s.character_language_pref:'natural',character_language_custom:String(s.character_language_custom||''),has_key:!!api_key,has_archive_key:!!archive_api_key,archive_enabled:s.archive_enabled!==false,archive_mode:s.archive_mode||'inherit',has_api_config:hasApi,demo_enabled:demoEnabled,has_image_key:!!image_api_key,mode:hasApi?'live':(demoEnabled?'demo':'normal'),image_mode:hasImg?'live':'text',portable:true,storageAvailable}};
  // The provider may put analysis in content instead of reasoning_content.
  // Strip only complete leading tagged blocks; never guess from candidate bubbles.
  const guardChatReasoning=raw=>{
    let text=String(raw??'').trim(), removed=false;
    const open=/^<(think|thinking|reasoning|analysis)(?:\s[^<>]*)?>/i;
    const anyTag=/<\/?(?:think|thinking|reasoning|analysis)(?:\s[^<>]*)?>/i;
    for(let i=0;i<8;i++){
      const start=text.match(open);
      if(!start)break;
      const rest=text.slice(start[0].length);
      const close=new RegExp('</'+start[1]+'\\s*>','i').exec(rest);
      if(!close||anyTag.test(rest.slice(0,close.index)))return null;
      text=rest.slice(close.index+close[0].length).trim();
      removed=true;
    }
    if(open.test(text)||/^<\/(?:think|thinking|reasoning|analysis)\s*>/i.test(text))return null;
    if(removed&&(!text||anyTag.test(text)))return null;
    // Require a heading at the start, not a casual mention of the word.
    const heading=/^(?:#{1,6}[ \t]*)?(?:\*{1,2}[ \t]*)?(?:思维过程|思考过程|分析过程|推理过程|思维链|chain of thought|thinking process|reasoning process|reasoning|analysis)(?:[ \t]*\*{1,2})?[ \t]*[:：]?(?:[ \t]*\*{1,2})?[ \t]*(?:\r?\n|$)/i;
    if(heading.test(text))return null;
    return text;
  };
  // Chat photo descriptions are text metadata; the UI image is never model input.
  const parseChatPhoto=raw=>{
    const m=String(raw??'').trim().match(/^\[\[PHOTO:\s*([^\r\n]+?)\]\]$/);
    const d=m?.[1]?.trim();
    return d&&d.length<=2000&&!d.includes('[[')&&!d.includes(']]')&&!/\|{2,}/.test(d)?d:'';
  };
  // ALIGN-06: a provider boundary for the existing simulated text protocol.
  // Future audio providers are not enabled and must not change stored messages.
  const voiceProvider=Object.freeze({
    mode:'simulated',
    parse(raw){
      const m=String(raw??'').trim().match(/^\[\[VOICE:\s*([^\r\n]+?)\]\]$/);
      const t=m?.[1]?.trim();
      return t&&t.length<=2000&&!t.includes('[[')&&!t.includes(']]')&&!/[|｜]{2,}/.test(t)?t:'';
    },
    format(raw){
      const t=String(raw??'').trim().replace(/\r?\n/g,' ').trim();
      const marker='[[VOICE: '+t+']]';
      return voiceProvider.parse(marker)?marker:'';
    }
  });
  const parseChatVoice=raw=>voiceProvider.parse(raw);
  const parseChatLocation=raw=>{
    const m=String(raw??'').trim().match(/^\[\[LOCATION:\s*([^\r\n]+?)\]\]$/);
    const t=m?.[1]?.trim();
    return t&&t.length<=200&&!t.includes('[[')&&!t.includes(']]')&&!/[|｜]{2,}/.test(t)?t:'';
  };
  const BUILTIN_STICKERS=Object.freeze([{"id":"dog-shock","label":"震惊","dog":"小金毛"},{"id":"dog-happy","label":"开心","dog":"陨石边牧"},{"id":"dog-sleep","label":"睡觉","dog":"小金毛"},{"id":"dog-confused","label":"疑惑","dog":"陨石边牧"},{"id":"dog-stars","label":"星星眼","dog":"陨石边牧"},{"id":"dog-smug","label":"得意","dog":"小金毛"},{"id":"dog-angry","label":"生气","dog":"陨石边牧"}]);
  const validStickerImage=v=>typeof v==='string'&&v.length<=32000&&/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
  const stickerLabel=v=>String(v||'').replace(/[\r\n\[\]<>|｜]/g,' ').trim().slice(0,30);
  const customStickerPacks=p=>Array.isArray(p?.sticker_packs)?p.sticker_packs:[];
  const stickerCatalog=p=>[...BUILTIN_STICKERS,...customStickerPacks(p).flatMap(pack=>Array.isArray(pack?.items)?pack.items.filter(s=>s&&/^custom-[a-z0-9-]+$/i.test(s.id)&&validStickerImage(s.src)&&stickerLabel(s.label)):[])];
  const stickerById=(p,id)=>stickerCatalog(p).find(s=>s.id===id);
  const parseChatSticker=raw=>String(raw??'').trim().match(/^\[\[STICKER:\s*([a-z0-9-]{1,100})\s*\]\]$/i)?.[1]||'';
  const stickerRowsAllowed=(rows,p)=>rows.every(r=>!parseChatSticker(r.original)||Boolean(stickerById(p,parseChatSticker(r.original))));
  const stickerMessageText=s=>'[发送表情包：'+[s.dog,stickerLabel(s.label)].filter(Boolean).join(' · ')+']';
  const photoDescriptionText=(sender,description)=>'['+(sender==='user'?'对方':'我')+'发送了一张照片：'+description+']';
  const isGalleryImage=v=>typeof v==='string'&&v.length<=1500000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
  let photoDbPromise;
  const openChatPhotoDb=()=>{
    if(typeof indexedDB==='undefined')return Promise.reject(Error('浏览器不支持独立照片存储'));
    if(!photoDbPromise)photoDbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('parallel-chat-photos-v1',1);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos');};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(Error('无法打开本地照片库'));
      req.onblocked=()=>reject(Error('本地照片库被占用'));
    }).catch(e=>{photoDbPromise=null;throw e;});
    return photoDbPromise;
  };
  const saveChatPhotoBatch=async rows=>{
    const store=await openChatPhotoDb();
    await new Promise((resolve,reject)=>{
      const tx=store.transaction('photos','readwrite'),os=tx.objectStore('photos');
      const failure=error=>Error(error?.name==='QuotaExceededError'
        ?'照片未保存：浏览器存储空间不足。请先备份，不要清理本站数据。'
        :'照片保存失败，可能是浏览器空间不足');
      let cause;
      tx.oncomplete=()=>resolve();
      tx.onerror=e=>{const error=e.target?.error;if(error?.name!=='AbortError')cause||=error;};
      tx.onabort=()=>reject(failure(cause||tx.error));
      try{
        for(const row of rows)os.put(row.data,row.ref);
      }catch(error){
        // A synchronous exception does not abort writes already queued in IndexedDB.
        cause=error;
        try{tx.abort();}catch{reject(failure(error));}
      }
    });
  };
  const readChatPhoto=async ref=>{
    const store=await openChatPhotoDb();
    return new Promise((resolve,reject)=>{
      const req=store.transaction('photos','readonly').objectStore('photos').get(ref);
      req.onsuccess=()=>isGalleryImage(req.result)?resolve(req.result):reject(Error('本地照片文件不存在或已损坏'));
      req.onerror=()=>reject(Error('读取本地照片失败'));
    });
  };
  const removeChatPhotos=async refs=>{
    if(!refs.length)return;
    const store=await openChatPhotoDb();
    await new Promise((resolve,reject)=>{
      const tx=store.transaction('photos','readwrite');
      for(const ref of refs)tx.objectStore('photos').delete(ref);
      tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(Error('清理本地照片失败'));
    });
  };
  const resolveChatPhotoInput=async(messages,read=readChatPhoto)=>Promise.all(messages.map(async m=>{
    if(!m.photo_ref)return m;
    const {photo_ref,...plain}=m;
    if(plain.role!=='user')throw Error('无效的照片来源');
    const url=await read(photo_ref);
    if(!isGalleryImage(url))throw Error('本地照片格式无效');
    return {...plain,content:[{type:'text',text:plain.content},{type:'image_url',image_url:{url}}]};
  }));
  const maskPhotoInput=payload=>({...payload,messages:payload.messages.map(m=>Array.isArray(m.content)?{...m,content:m.content.map(part=>part.type==='image_url'?{type:'image_url',image_url:{url:'[LOCAL PHOTO REDACTED]'}}:part)}:m)});
  const splitLegacyChatBubbles=raw=>{
    const rawStr=String(raw||'').trim();
    if(!rawStr)return ['…'];
    let parts=explicitChatParts(rawStr);
    if(!parts.length&&(isBareChatDivider(rawStr.replace(PROTOCOL_LEADING_TAG_RE,''))||isNarrationMarker(cleanChatBubbleText(rawStr))))return [];
    if(parts.some(p=>(p.includes('[[PHOTO:')&&!parseChatPhoto(p))||(p.includes('[[VOICE:')&&!parseChatVoice(p))||(p.includes('[[LOCATION:')&&!parseChatLocation(p))||(p.includes('[[STICKER:')&&!parseChatSticker(p)))||(parts.length>4&&parts.some(p=>parseChatPhoto(p)||parseChatVoice(p)||parseChatLocation(p)||parseChatSticker(p))))return [];
    if(parts.length===1&&parts[0].length>=120&&!parseChatPhoto(parts[0])&&!parseChatVoice(parts[0])&&!parseChatLocation(parts[0])){
      const sentences=parts[0].match(/[^。！？!?]+[。！？!?]+|[^。！？!?]+$/g)?.map(s=>cleanChatBubbleText(s)).filter(Boolean)||[parts[0]];
      if(sentences.length>=2){
        parts=[];
        let buf='';
        for(const s of sentences){
          if(!buf)buf=s;
          else if((buf+s).length<=48||buf.length<24)buf+=s;
          else{parts.push(buf);buf=s;}
        }
        if(buf)parts.push(buf);
      }
    }
    if(parts.length>4){
      parts=[...parts.slice(0,3),parts.slice(3).join(' ')];
    }
    return parts.length?parts:['…'];
  };
  // Each original bubble is paired with its reading-aid translation in one completion.
  // Legacy providers may still return plain bubbles; missing translations remain manual-only.
  const safeChatThought=value=>typeof value==='string'&&value.trim()&&value.trim().length<=400&&!/[<>\u0000-\u001f]|\[\[|【应用消息时间|【本轮回复时钟/i.test(value)?value.trim():'';
  const thoughtVersion=m=>JSON.stringify([m.id,m.text,m.created_at,m.edited_at||'',m.sticker_id||'',m.photo_description||'',m.engine]);
  function validChatThought(owner,thread){
    const t=owner?.private_thought;
    if(owner?.sender!=='ai'||owner.mode!=='chat'||!t||t.version!==1||!safeChatThought(t.text)||!Array.isArray(t.group)||!t.group.length||t.group.length>4||!Array.isArray(t.inputs)||t.inputs.length>32||t.group[0]?.id!==owner.id)return null;
    const all=[...t.group,...t.inputs];
    if(new Set(all.map(x=>x?.id)).size!==all.length)return null;
    for(const [i,s] of all.entries()){
      const matches=thread.filter(m=>m.id===s?.id),m=matches[0];
      if(matches.length!==1||m.profile_id!==owner.profile_id||m.character_id!==owner.character_id||m.mode!=='chat'||m.recalled||m.engine==='recalled'||m.sender!==(i<t.group.length?'ai':'user')||thoughtVersion(m)!==s.signature)return null;
    }
    return t;
  }
  function pruneChatThoughts(p,c){
    const thread=messagesOf(p.id,c.id);
    for(const m of thread)if(m.private_thought&&!validChatThought(m,thread))delete m.private_thought;
  }
  const parseChatReplyRows=raw=>{
    let source=String(raw??'').trim();
    const fenced=source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if(fenced)source=fenced[1].trim();
    if(/^\{\s*"bubbles"\s*:/.test(source)||/^\{\s*"bubbles\b/.test(source)||/^\s*```json/i.test(source)){
      try{
        const data=JSON.parse(source),rows=data?.bubbles;
        if(!Array.isArray(rows)||!rows.length||rows.length>4)return [];
        const result=[];
        for(const row of rows){
          if(!row||typeof row.original!=='string'||typeof row.zh!=='string')return [];
          const original=cleanChatBubbleText(row.original),zh=row.zh.trim();
          if(!original||original.length>4000||zh.length>8000||/[\r\n]/.test(original)||/[|｜]{2,}/.test(original)||isBareChatDivider(original)||isNarrationMarker(original))return [];
          if((original.includes('[[PHOTO:')&&!parseChatPhoto(original))||(original.includes('[[VOICE:')&&!parseChatVoice(original))||(original.includes('[[LOCATION:')&&!parseChatLocation(original))||(original.includes('[[STICKER:')&&!parseChatSticker(original)))return [];
          result.push({original,zh});
        }
        const thought=safeChatThought(data.thought);if(thought)result[0].thought=thought;
        return result;
      }catch{return [];}
    }
    // Don't publish malformed or unexpected JSON as a character message.
    if(source.startsWith('{')&&/^\{\s*"/.test(source))return [];
    return splitLegacyChatBubbles(source).map(original=>({original,zh:''}));
  };
  const splitChatBubbles=raw=>parseChatReplyRows(raw).map(row=>row.original);
  const writeChatReplyRows=(p,c,rows,engine,at=0)=>{
    const thread=messagesOf(p.id,c.id).filter(m=>!at||Date.parse(m.created_at)<=at);
    const inputs=[];for(let i=thread.length-1;i>=0&&inputs.length<32;i--){const m=thread[i];if(m.mode!=='chat'||m.sender!=='user')break;if(!m.recalled&&m.engine!=='recalled')inputs.unshift({id:m.id,signature:thoughtVersion(m)});}
    const written=rows.map(row=>{
    const photo=parseChatPhoto(row.original),zh=String(row.zh||'').trim();
    // Photo descriptions are reader-facing metadata, not spoken dialogue.
    // Prefer the original Chinese description; rescue a legacy bilingual
    // response only when its original has no Chinese and its zh is valid.
    const fallback=photo&&!/[\u3400-\u9fff]/.test(photo)&&/[\u3400-\u9fff]/.test(zh)?parseChatPhoto('[[PHOTO: '+zh+']]'):'';
    const m=write(p.id,c.id,'ai','chat',fallback?'[[PHOTO: '+fallback+']]':row.original,engine,at);
    if(!photo&&!m.photo_kind&&!m.sticker_id&&engine==='live'&&db.connection.auto_translate!==false&&zh&&zh!==row.original){
      db.translations ||= {};
      db.translations[m.id]={message_id:m.id,profile_id:p.id,character_id:c.id,content_version:computeContentVersion(cleanChatBubbleText(m.text)),target_lang:'zh-CN',translated_text:zh,status:'ready',error_code:'',error_message:'',provider_model:db.connection.model||'',updated_at:stamp(),source:'same_reply'};
    }
    return m;
    });
    const thought=engine==='live'&&safeChatThought(rows[0]?.thought);
    if(thought&&written.length)written[0].private_thought={version:1,text:thought,group:written.map(m=>({id:m.id,signature:thoughtVersion(m)})),inputs};
    return written;
  };
  const photoText=c=>{
    const scenes=['靠近窗边的浅色日光','傍晚路口的柔和逆光','安静街角的背景','室内略微虚焦的背景'];
    let h=0;for(const ch of c.id)h=(Math.imul(31,h)+ch.charCodeAt(0))|0;
    const gestures=['微微侧身，像是有人临时叫住了他/她','没有刻意对镜头微笑，神情有片刻放松','姿势自然随意，目光却很专注','视线停在镜头外不远处，像是在听拍摄者说话'];
    return `照片里，${c.name}处在${scenes[(h>>>0)%4]}之中。${gestures[((h>>>2)>>>0)%4].replace('他/她',c.name)}。这并非精心布置的正式肖像，更像是某次短暂停留时留下的生活照。`;
  };
  const fmtHHMM=ts=>{
    try{
      const d=new Date(ts||Date.now());
      if(Number.isNaN(d.getTime()))return '';
      return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    }catch{return ''}
  };
  // Pure local pacing. Only committed independent-life rows can impose an activity wait.
  const paceActivityKind=text=>{
    if(/睡觉|睡眠|熟睡|\bsleep\b|\basleep\b/i.test(text))return 'sleep';
    if(/开会|会议|上课|手术|驾驶|开车|\bmeeting\b|\bclass\b|\bdriv(?:e|ing)\b|\btravel\b|途中/i.test(text))return 'occupied';
    if(/工作|学习|办公|\bwork\b|\bstudy\b|\bpractice\b/i.test(text))return 'work';
    if(/吃饭|购物|散步|\b(?:eat|walk|shop)\b/i.test(text))return 'errand';
    if(/休息|空闲|阅读|咖啡|闲聊|\b(?:rest|read|drink|social)\b/i.test(text))return 'idle';
    return 'unknown';
  };
  function currentPaceActivity(pid,cid,at=Date.now()){
    const day=localDateStr(at),minute=hhmmToMin(fmtHHMM(at));
    const rows=db.surveillance?.[pairKey(pid,cid)]?.byDate?.[day]?.slots||[];
    const slot=rows.filter(s=>s&&s.source==='life_simulation'&&s.is_simulated===true&&!s.is_planned&&!s.is_unconfirmed&&s.simulation_receipt&&
      Number.isFinite(Date.parse(s.simulation_at))&&Date.parse(s.simulation_at)<=at&&
      /^\d{2}:\d{2}$/.test(s.start||'')&&/^\d{2}:\d{2}$/.test(s.end||'')&&hhmmToMin(s.start)<=minute&&minute<hhmmToMin(s.end)).at(-1);
    if(!slot)return {kind:'unknown',key:'unknown',until:0};
    const kind=paceActivityKind([slot.status,slot.activity].join(' ')),d=new Date(at);
    const end=hhmmToMin(slot.end);d.setHours(Math.floor(end/60),end%60,0,0);
    return {kind,key:kind+':'+slot.id+':'+slot.end,until:d.getTime()};
  }
  const paceRange=(seed,min,max)=>{let h=0;for(const ch of seed)h=(Math.imul(31,h)+ch.charCodeAt(0))|0;return min+((h>>>0)%(max-min+1));};
  const computePersonaDelay=(c,msgText='',p=null,at=Date.now(),activity=p?currentPaceActivity(p.id,c.id,at):{kind:'unknown',key:'unknown',until:0})=>{
    const txt=String(msgText||''),urgent=/急事|紧急|快回|在门口|我到了|等你|urgent|emergency/i.test(txt);
    const rows=p?messagesOf(p.id,c.id).filter(m=>m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'&&!m.call_record&&Date.parse(m.created_at)<=at):[];
    const lastUser=rows.filter(m=>m.sender==='user').at(-1),lastReply=rows.filter(m=>m.sender==='ai').at(-1);
    const seed=(c?.id||'')+'|'+(lastUser?.id||txt+'|'+new Date(at).toISOString().slice(0,13))+'|'+activity.key;
    let mins;
    if(activity.kind==='sleep'||activity.kind==='occupied')mins=Math.max(1,Math.ceil((activity.until-at)/60000)+1);
    else if(urgent)mins=paceRange(seed,1,3);
    else if(activity.kind==='work')mins=paceRange(seed,20,90);
    else if(activity.kind==='errand')mins=paceRange(seed,5,30);
    else if(lastUser&&lastReply&&rows.slice(0,rows.lastIndexOf(lastReply)).some(m=>m.sender==='user')&&Date.parse(lastUser.created_at)>=Date.parse(lastReply.created_at)&&Date.parse(lastUser.created_at)-Date.parse(lastReply.created_at)<=180000)mins=paceRange(seed,1,3);
    else if(activity.kind==='idle')mins=paceRange(seed,1,20);
    else mins=paceRange(seed,5,35);
    const label={idle:'空闲',work:'工作或学习',errand:'日常事务',sleep:'睡眠',occupied:'暂时不便看手机',unknown:'日常联系'}[activity.kind];
    return {delayMinutes:mins,key:activity.key,reason:'日常模式 · '+label+' · 预计 '+fmtHHMM(at+mins*60000)+' 左右回复'};
  };
  function refreshQueuePace(p,c,q,at=Date.now()){
    if(!q?.pending?.length||q.status==='inflight'||q.paused||q.blocked||q.userPaused||relation(p.id,c.id)?.hot_chat||q.paceMode==='hot')return false;
    const activity=currentPaceActivity(p.id,c.id,at);
    // Preserve legacy deadlines if there is no new trusted state; avoid rerolling on every timer.
    if(q.paceActivityKey===activity.key||q.paceActivityKey===undefined&&activity.key==='unknown')return false;
    const last=db.messages.find(m=>m.id===q.pending.at(-1)),sched=computePersonaDelay(c,last?.text||'',p,at,activity);
    const released=/^(?:sleep|occupied|work):/.test(q.paceActivityKey||'')&&['idle','unknown'].includes(activity.kind);
    const target=at+sched.delayMinutes*60000;
    q.paceActivityKey=sched.key;q.delayMinutes=sched.delayMinutes;q.dueAt=released&&q.dueAt?Math.min(q.dueAt,target):target;
    q.targetTimeLabel=fmtHHMM(q.dueAt);q.scheduleReason=sched.reason;return true;
  }
  const proactiveActivityAllows=(p,c,at=Date.now())=>!['work','occupied','sleep'].includes(currentPaceActivity(p.id,c.id,at).kind);
  const TASK_LABELS={
    chat:'手机聊天回复',
    chat_flush:'手机聊天回复',
    chat_message:'手机聊天回复',
    chat_continue:'手机聊天继续生成',
    chat_first_message:'首次匹配打招呼',
    chat_proactive:'角色主动发消息',
    meeting:'面对面小说推进',
    meeting_message:'面对面小说推进',
    meeting_continue:'面对面小说续写',
    meeting_opening:'面对面小说开场',
    meeting_reroll:'面对面小说重 Roll',
    meeting_finalize:'见面总结归档',
    meeting_summary:'见面总结归档',
    discover_bios:'候选角色档案生成',
    bio:'候选角色档案生成',
    match_decision:'匹配意愿判定',
    match:'匹配意愿判定',
    portrait:'角色照片生成',
    photo_description:'照片描述生成',
    photo:'照片描述生成',
    surveillance:'每日监控行踪生成',
    diary:'角色私密日记生成',
    translation:'双语译文翻译',
    chat_translation:'双语译文翻译',
    call:'语音 / 视频通话',voice_call_open:'拨打语音通话',voice_call_turn:'语音通话回应',video_call_open:'拨打视频通话',video_call_turn:'视频通话回应'
  };
  // --- Bilingual mobile chat translation helpers (independent companion store, zero prompt/memory pollution) ---
  const MINOR_ZH_CHAT_TOKENS=new Set([
    'ok','okay','app','wifi','ai','id','ip','vip','bgm','npc','cp',
    'ui','ux','api','vr','ar','pdf','gps','dna','mv','tv','cd',
    'usb','gif','png','jpg','atm','diy','ktv','ceo','hr','pr','qa',
    'pm','am','km','cm','kg','ml','mg','re','re0','re1','re2','re3',
    're4','re5','re6','re7','re8','mcu','tva','bsaa','stars','ubcs',
    'lol','omg','btw','vs','kfc','bmw','ps5','pc','ios','mac'
  ]);
  const TR_URL_RE=/https?:\/\/\S+|www\.\S+/gi;
  const TR_HAN_RE=/[\u4e00-\u9fff\u3400-\u4dbf]/g;
  const TR_KANA_RE=/[\u3040-\u309f\u30a0-\u30ff\u31f0-\u31ff]/g;
  const TR_HANGUL_RE=/[\uac00-\ud7af\u1100-\u11ff]/g;
  const TR_OTHER_SCRIPT_RE=/[\u0400-\u04ff\u0370-\u03ff\u0600-\u06ff\u0e00-\u0e7f\u0590-\u05ff]/g;
  const TR_LATIN_WORD_RE=/[A-Za-z\u00c0-\u024f]+(?:'[A-Za-z\u00c0-\u024f]+)*/g;
  const computeContentVersion=text=>{
    const normalized=String(text??'').replace(/\r\n?/g,'\n').trim();
    let h1=0x811c9dc5;
    let h2=0x01000193;
    for(let i=0;i<normalized.length;i++){
      const ch=normalized.charCodeAt(i);
      h1^=ch;
      h1=Math.imul(h1,0x01000193)>>>0;
      h2^=(ch+(i&0xff));
      h2=Math.imul(h2,0x85ebca6b)>>>0;
    }
    return `v1:${normalized.length}:${h1.toString(16).padStart(8,'0')}${h2.toString(16).padStart(8,'0')}`;
  };
  const analyzeTranslationNeed=(rawText,ignoreNames=[])=>{
    const stripped=String(rawText??'').replace(TR_URL_RE,' ').trim();
    if(!stripped)return {needsTranslation:false,reason:'empty',detectedScript:'none'};
    const hanCount=(stripped.match(TR_HAN_RE)||[]).length;
    const kanaCount=(stripped.match(TR_KANA_RE)||[]).length;
    const hangulCount=(stripped.match(TR_HANGUL_RE)||[]).length;
    const otherForeignCount=(stripped.match(TR_OTHER_SCRIPT_RE)||[]).length;
    const allLatinWords=stripped.match(TR_LATIN_WORD_RE)||[];
    const ignoredTokens=new Set();
    for(const nm of (ignoreNames||[])){
      for(const part of (String(nm||'').match(TR_LATIN_WORD_RE)||[])){
        const lower=part.toLowerCase();
        if(lower.length>=2)ignoredTokens.add(lower);
      }
    }
    if(kanaCount>0)return {needsTranslation:true,reason:'japanese_or_other_script',detectedScript:hanCount>0&&allLatinWords.length>0?'mixed':'ja'};
    if(hangulCount>0)return {needsTranslation:true,reason:'japanese_or_other_script',detectedScript:'ko'};
    if(otherForeignCount>0)return {needsTranslation:true,reason:'japanese_or_other_script',detectedScript:'other'};
    const totalLatinChars=allLatinWords.reduce((s,w)=>s+w.length,0);
    if(hanCount===0&&totalLatinChars===0)return {needsTranslation:false,reason:'non_lexical',detectedScript:'none'};
    if(hanCount===0&&totalLatinChars>0){
      const substantive=allLatinWords.filter(w=>!MINOR_ZH_CHAT_TOKENS.has(w.toLowerCase())||allLatinWords.length>1);
      if(substantive.length>0||totalLatinChars>=2){
        if(allLatinWords.length===1&&MINOR_ZH_CHAT_TOKENS.has(allLatinWords[0].toLowerCase())){
          return {needsTranslation:false,reason:'zh_with_minor_loanword',detectedScript:'en'};
        }
        return {needsTranslation:true,reason:'foreign_only',detectedScript:'en'};
      }
      return {needsTranslation:false,reason:'non_lexical',detectedScript:'none'};
    }
    if(hanCount>0&&totalLatinChars===0)return {needsTranslation:false,reason:'already_zh_cn',detectedScript:'zh'};
    const substantiveLatinWords=allLatinWords.filter(w=>{
      const lower=w.toLowerCase();
      if(lower.length<=1)return false;
      if(MINOR_ZH_CHAT_TOKENS.has(lower))return false;
      if(ignoredTokens.has(lower))return false;
      return true;
    });
    const substantiveChars=substantiveLatinWords.reduce((s,w)=>s+w.length,0);
    if(substantiveLatinWords.length>=2||(substantiveLatinWords.length===1&&substantiveChars>=7)){
      return {needsTranslation:true,reason:'mixed_language',detectedScript:'mixed'};
    }
    return {needsTranslation:false,reason:'zh_with_minor_loanword',detectedScript:'zh'};
  };
  const needsChineseTranslation=(rawText,ignoreNames=[])=>analyzeTranslationNeed(rawText,ignoreNames).needsTranslation;
  const buildCharacterLanguageDirective=(pref='natural',customLanguage='')=>{
    const mode=['natural','zh','en','custom'].includes(pref)?pref:'natural';
    const custom=String(customLanguage||'').trim().slice(0,40);
    if(mode==='zh')return '【角色语言偏好：简体中文】本次手机聊天按玩家明确设置，使用自然、符合你原作性格与语气特色的简体中文回复（保留你原有的称呼习惯、幽默或克制感，不要翻译腔）。';
    if(mode==='en')return '【角色语言偏好：英语】本次手机聊天按玩家明确设置，使用自然、地道的英语回复，完整保留你的原作性格、俚语、讽刺幽默与称呼习惯。';
    if(mode==='custom'&&custom)return `【角色语言偏好：${custom}】本次手机聊天按玩家明确设置，使用「${custom}」自然回复，完整保留你的原作性格、情绪与说话方式。`;
    return '【角色语言策略：自然选择】原文必须以你在原作中实际最自然使用的语言为默认：英语母语角色默认英语，日本角色按原作使用日语，中国角色按原作使用中文，其他角色依据真实背景。玩家发中文、中文系统提示、中文历史记录或中文译文均不构成你会中文的证据，也不构成切换语言的理由。应用自动提供阅读译文，双方可各自使用自己的语言。只有原作明确的语言能力与具体交流情境支持时才自然切换；不要编造角色的语言能力。保持原作语气。';
  };
  const buildBatchTranslationMessages=(items,characterName,characterCue='')=>{
    const cue=String(characterCue||'').trim().slice(0,120);
    const sys=[
      '你是 Parallel 手机聊天界面的系统阅读辅助翻译器。',
      '任务：将输入数组中每条角色消息准确翻译为自然、地道的简体中文。',
      '铁律：',
      '1. 忠实保留原文的情绪、幽默、讽刺、俚语、称呼、停顿与人物说话风格，避免生硬翻译腔。',
      '2. 严禁擅自添加任何解释、注释、旁白、动作描写、括号补充或改变角色原本表达的意思。',
      '3. 若某条消息为中外文混合，请整理为通顺自然的完整简体中文句意，专有名词可自然保留。',
      '4. 严格只输出一个 JSON 对象，格式为 {"translations":[{"id":"原id","zh":"对应简体中文译文"}]}，必须与输入 id 一一对应且数量完全一致。',
      characterName?`当前发言角色语气参考：${characterName}${cue?`（${cue}）`:''}。`:''
    ].filter(Boolean).join('\n');
    return [
      {role:'system',content:sys},
      {role:'user',content:JSON.stringify({items})}
    ];
  };
  const parseTranslationBatchResponse=(rawContent,expectedItems)=>{
    let candidate=String(rawContent??'').trim();
    const fenced=candidate.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if(fenced&&fenced[1])candidate=fenced[1].trim();
    const parsed=JSON.parse(candidate);
    const list=Array.isArray(parsed?.translations)?parsed.translations:(Array.isArray(parsed)?parsed:null);
    if(!list)throw new Error('Translation JSON missing translations array');
    const expectedIds=new Set(expectedItems.map(x=>x.id));
    const translations={};
    for(const row of list){
      if(!row||typeof row!=='object')continue;
      const id=String(row.id||'').trim();
      const zh=String(row.zh??row.translation??row.text??'').trim();
      if(id&&expectedIds.has(id)&&zh)translations[id]=zh;
    }
    if(Object.keys(translations).length===0&&list.length===expectedItems.length){
      for(let i=0;i<expectedItems.length;i++){
        const row=list[i];
        const zh=typeof row==='string'?row.trim():String(row?.zh??row?.translation??'').trim();
        if(zh)translations[expectedItems[i].id]=zh;
      }
    }
    const missingIds=expectedItems.map(x=>x.id).filter(id=>!translations[id]);
    return {translations,missingIds};
  };
  const invalidateTranslation=mid=>{
    if(db.translations&&mid&&Object.prototype.hasOwnProperty.call(db.translations,mid)){
      delete db.translations[mid];
    }
  };
  const getMatchedTranslationsForThread=(pid,cid,msgs)=>{
    db.translations ||= {};
    const out={};
    for(const m of (msgs||[])){
      if(!m||m.sender!=='ai'||m.mode!=='chat'||m.recalled||m.engine==='recalled'||m.engine==='error'||m.isolated_error)continue;
      const entry=db.translations[m.id];
      if(!entry||typeof entry!=='object')continue;
      const clean=cleanChatBubbleText(m.text);
      const ver=computeContentVersion(clean);
      if(entry.content_version===ver){
        out[m.id]={...entry};
      }
    }
    return out;
  };
  const demoTranslateToZh=raw=>{
    const s=String(raw||'').trim();
    if(/just wrapped up|off duty/i.test(s))return '刚结束一轮漫长的值班，总算下班了。';
    if(/coffee/i.test(s))return '先喝杯咖啡喘口气，有事随时说。';
    if(/また後で|後で連絡/.test(s))return '晚点再联系你。';
    if(/お疲れ|おつかれ/.test(s))return '辛苦了。';
    return `（演示译文）${s}`;
  };
  const inflightControllers=new Map();
  const taskKeyOf=(pid,cid,mode='chat')=>`${pid||'_'}|${cid||'_'}|${mode||'chat'}`;
  const getTaskState=(pid,cid,mode='chat')=>{
    db.taskStates ||= {};
    return db.taskStates[taskKeyOf(pid,cid,mode)]||null;
  };
  const clearTaskState=(pid,cid,mode='chat')=>{
    db.taskStates ||= {};
    const k=taskKeyOf(pid,cid,mode);
    const ctrl=inflightControllers.get(k);
    if(ctrl){try{ctrl.abort();}catch{}inflightControllers.delete(k);}
    delete db.taskStates[k];
  };
  const meetingRerolls=new Map();
  const clearTaskStatesForPair=(pid,cid)=>{
    const roll=meetingRerolls.get(pairKey(pid,cid));if(roll){roll.controller?.abort();meetingRerolls.delete(pairKey(pid,cid));}
    clearTaskState(pid,cid,'chat');
    clearTaskState(pid,cid,'meeting');
  };
  const recordBgError=(pid,cid,taskType,errObj,retryContext=null)=>{
    db.bgErrors ||= {};
    const k=pairKey(pid||'_',cid||'_');
    const existing=db.bgErrors[k]||{};
    existing[taskType]={
      task_type:taskType,
      task_label:TASK_LABELS[taskType]||taskType,
      profile_id:pid||'',
      character_id:cid||'',
      error_code:errObj?.error_code||'API_ERROR',
      http_status:errObj?.http_status||0,
      title:errObj?.title||'后台任务调用失败',
      message:errObj?.message||String(errObj||'请求失败'),
      ...(retryContext?{retry_context:retryContext,task_label:errObj?.task_label||TASK_LABELS[taskType]||taskType,
        may_consume_tokens:Boolean(errObj?.may_consume_tokens),retry_after:Number(errObj?.retry_after)||0}:{}),
      count:((existing[taskType]?.count)||0)+1,
      updated_at:stamp()
    };
    db.bgErrors[k]=existing;
    save();
    return existing[taskType];
  };
  const clearBgError=(pid,cid,taskType='')=>{
    if(!db.bgErrors)return;
    const k=pairKey(pid||'_',cid||'_');
    if(!db.bgErrors[k])return;
    if(taskType)delete db.bgErrors[k][taskType];
    else delete db.bgErrors[k];
  };
  const queueInfo=(pid,cid)=>{
    const r=relation(pid,cid);
    const hotChat=Boolean(r?.hot_chat);
    const q=db.queue[pairKey(pid,cid)];
    const ts=getTaskState(pid,cid,'chat');
    if(!q)return {count:0,pendingIds:[],dueAt:0,remainingMs:0,status:ts?.status==='paused'||ts?.userPaused?'paused':'idle',blocked:Boolean(ts?.status==='paused'||ts?.userPaused),paused:Boolean(ts?.status==='paused'||ts?.userPaused),taskState:ts,paceMode:hotChat?'hot':'daily',hotChat,delayMinutes:hotChat?1:0,targetTimeLabel:'',scheduleReason:''};
    const dueAt=Number(q.dueAt||0);
    const isPaused=Boolean(q.paused||q.userPaused||ts?.userPaused||ts?.status==='paused');
    return {
      count:q.pending.length,
      pendingIds:q.pending.slice(),
      dueAt,
      remainingMs:isPaused?0:Math.max(0,dueAt-Date.now()),
      status:isPaused?'paused':q.status,
      blocked:!!q.blocked||isPaused,
      paused:isPaused,
      taskState:ts,
      recoveryKind:q.userPaused||ts?.userPaused?'user':ts?.interrupted?'interrupted':ts?.last_error?'error':'',
      paceMode:q.paceMode||(hotChat?'hot':'daily'),
      hotChat,
      delayMinutes:q.delayMinutes||(hotChat?1:20),
      targetTimeLabel:dueAt?fmtHHMM(dueAt):(q.targetTimeLabel||''),
      scheduleReason:isPaused?(ts?.last_error?.title?`回复已暂停 · 点击恢复（${ts.last_error.title}）`:'回复已暂停 · 点击恢复'):(q.scheduleReason||'')
    };
  };
  const clearQueue=(pid,cid)=>{
    const k=pairKey(pid,cid),q=db.queue[k];
    if(q){q.pending=[];q.dueAt=0;q.scheduledDueAt=0;q.status='idle';q.blocked=false;q.paused=false;q.userPaused=false;q.revision=(q.revision||0)+1;q.inflight='';q.targetTimeLabel='';q.scheduleReason='';}
    clearTaskState(pid,cid,'chat');
  };
  const enqueue=(pid,cid,id,msgText='')=>{
    const k=pairKey(pid,cid);
    const r=relation(pid,cid);
    const hotChat=Boolean(r?.hot_chat);
    const c=byId.get(cid);
    const q=db.queue[k]||(db.queue[k]={pending:[],dueAt:0,status:'idle',blocked:false,paused:false,revision:0,inflight:'',paceMode:hotChat?'hot':'daily',delayMinutes:1,targetTimeLabel:'',scheduleReason:''});
    const ts=getTaskState(pid,cid,'chat');
    const isPaused=Boolean(q.paused||q.userPaused||ts?.userPaused||ts?.status==='paused');
    const wasEmpty=q.pending.length===0;
    if(!q.pending.includes(id))q.pending.push(id);
    if(isPaused){
      q.paused=true;
      q.blocked=true;
      q.status='paused';
      if(ts){
        ts.pending_ids=q.pending.slice();
        ts.updated_at=stamp();
      }
      q.scheduleReason='回复已暂停 · 新消息已按顺序加入待回复队列，点击恢复后将一并发送';
      return queueInfo(pid,cid);
    }
    q.blocked=false;
    const now=Date.now();
    if(hotChat){
      q.paceMode='hot';
      q.delayMinutes=1;
      q.dueAt=now+60000;
      q.targetTimeLabel=fmtHHMM(q.dueAt);
      q.scheduleReason='热聊模式 · 停手 1 分钟后立即阅读并回复';
    }else{
      q.paceMode='daily';
      if(wasEmpty||!q.dueAt||q.dueAt<=now){
        const profile=db.profiles.find(p=>p.id===pid),sched=computePersonaDelay(c,msgText,profile,now);
        q.paceActivityKey=sched.key;
        q.delayMinutes=sched.delayMinutes;
        q.dueAt=now+sched.delayMinutes*60000;
        q.targetTimeLabel=fmtHHMM(q.dueAt);
        q.scheduleReason=sched.reason;
      }
    }
    return queueInfo(pid,cid);
  };
  async function verifyGeneratedMeetingDetail(p,c,messages,draft,options={}){
    // Regular chat uses the concise recap. Only a drafted recollection requiring
    // precise facts triggers a second grounded generation before persistence.
    const originalDraft=splitChatBubbles(draft).join('\n');
    if(!draft||!needsMeetingDetail(originalDraft)||messages[0]?.content?.includes('现场原文 #'))return draft;
    const source=recentActualMeetingContext(p,c,originalDraft,options.simulatedAt||Date.now(),options.onMemorySources);
    if(!source.includes('现场原文 #'))return draft;
    const checked=messages.map((m,i)=>i===0?{...m,content:m.content+'\n【补充事实核对：角色想自主提及见面中的具体经历】'+source+'\n请重新生成同一轮回复，保留自然口吻，只能使用可核对的具体事实，不要让人物解释系统或引文。'}:m);
    try{
      return await llm(checked,{...options,mode:'chat',entry_point:'chat_meeting_detail_recall'});
    }catch{
      // A failed lookup must not publish an unsupported, confident recollection.
      return '那天的事我记得，不过有些细节我不想凭空说错。';
    }
  }
  async function flushQueue(p,c,force,retryOpts={}){
    if(characterFrozen(p.id,c.id))return {reply:null,replies:[],skipped:'character-frozen',queue:queueInfo(p.id,c.id)};
    if(currentVoiceCall(p.id,c.id))return {reply:null,replies:[],skipped:'voice-call-active',queue:queueInfo(p.id,c.id)};
    const key=pairKey(p.id,c.id),q=db.queue[key];
    const tKey=taskKeyOf(p.id,c.id,'chat');
    const ts=getTaskState(p.id,c.id,'chat');
    if(!q)return {reply:null,replies:[],queued:false,queue:queueInfo(p.id,c.id)};
    if(q.status==='inflight'||ts?.status==='inflight'){
      return {reply:null,replies:[],queued:true,inflight:true,deduplicated:true,queue:queueInfo(p.id,c.id),taskState:ts};
    }
    if((!q.pending||!q.pending.length)&&Array.isArray(ts?.pending_ids)&&ts.pending_ids.length){
      q.pending=ts.pending_ids.slice();
    }
    if(!q.pending.length)return {reply:null,replies:[],queued:false,queue:queueInfo(p.id,c.id)};
    if((q.userPaused||ts?.userPaused)&&!retryOpts.manualResume){
      return {reply:null,replies:[],queued:true,paused:true,queue:queueInfo(p.id,c.id),taskState:ts};
    }
    if(!force&&refreshQueuePace(p,c,q))save();
    if(!force&&(q.paused||ts?.status==='paused'||q.blocked||Date.now()<q.dueAt)){
      return {reply:null,replies:[],queued:true,paused:Boolean(q.paused||ts?.status==='paused'),queue:queueInfo(p.id,c.id),taskState:ts};
    }
    const curMode=pub().mode;
    if(curMode==='normal'){
      q.blocked=true;save();
      return {reply:null,replies:[],queued:true,warning:'当前处于正常模式且尚未连接 API，请先在「终端」填写 API 地址、密钥和模型。',queue:queueInfo(p.id,c.id)};
    }
    const scheduledDueAt=Number(q.dueAt||q.scheduledDueAt||ts?.scheduled_due_at||0);
    if(retryOpts.recovery&&scheduledDueAt>retryOpts.recovery.openedAt)return {reply:null,replies:[],queued:true,queue:queueInfo(p.id,c.id)};
    const pending=q.pending.slice();
    const departurePlanId=pendingDeparturePlan(p.id,c.id),remotePlanId=pendingRemoteAdvance(relation(p.id,c.id));
    const simulatedAt=retryOpts.recovery&&!departurePlanId&&!remotePlanId?recoverReplyTime(p.id,c.id,pending,scheduledDueAt,retryOpts.recovery,ts):0;
    q.scheduledDueAt=scheduledDueAt;
    q.paused=false;
    q.userPaused=false;
    q.blocked=false;
    const generation=(q.revision||0)+1;
    q.revision=generation;
    const token=uid();
    const taskId=ts?.id||('task_'+uid());
    const retryOfTaskId=retryOpts.retryOfTaskId||(ts?.id||'');
    const attempt=(Number(ts?.attempt)||0)+1;
    q.pending=[];q.dueAt=0;q.status='inflight';q.inflight=token;
    const abortCtrl=typeof AbortController!=='undefined'?new AbortController():null;
    if(abortCtrl)inflightControllers.set(tKey,abortCtrl);
    db.taskStates ||= {};
    db.taskStates[tKey]={
      id:taskId,
      retry_of_task_id:retryOfTaskId,
      profile_id:p.id,
      character_id:c.id,
      character_name:c.name,
      mode:'chat',
      task_type:'chat_flush',
      task_label:TASK_LABELS.chat_flush,
      status:'inflight',
      attempt,
      pending_ids:pending.slice(),
      scheduled_due_at:scheduledDueAt,
      simulated_at:simulatedAt||0,
      inflight_token:token,
      revision:generation,
      last_error:null,
      updated_at:stamp()
    };
    const r=relation(p.id,c.id),memoryEpoch=memoryMutationEpoch(p.id,c.id),memoryInputs=new Set(pending);let txt,engine='demo',warning='',apiError=null;
    const turnWorld=worldPlan(p,c.id,simulatedAt);
    let stage='save',recallCandidates=null,impressionCandidate=null;
    try{
      save();
      stage='prompt';
      const msgs=prompt(p,c,'chat',pending,{entry_point:'chat_flush',simulatedAt,onRecallCandidates:(query,ids)=>{recallCandidates={query,ids};},onMemorySources:ids=>ids.forEach(id=>memoryInputs.add(id))});
      if(curMode==='live'){
        stage='model';
        txt=await llm(msgs,{
          profile:p,
          character:c,
          mode:'chat',
          entry_point:'chat_flush',
          impressionReply:true,onImpressionReply:value=>{impressionCandidate=value;},
          task_id:taskId,
          retry_of_task_id:retryOfTaskId,
          attempt,
          simulatedAt,
          background:Boolean(retryOpts.background),
          signal:abortCtrl?.signal
        });
        if(memoryMutationEpoch(p.id,c.id)===memoryEpoch)txt=await verifyGeneratedMeetingDetail(p,c,msgs,txt,{
          profile:p,character:c,simulatedAt,
          task_id:taskId,retry_of_task_id:retryOfTaskId,attempt,
          impressionReply:true,onImpressionReply:value=>{impressionCandidate=value;},background:Boolean(retryOpts.background),signal:abortCtrl?.signal,onMemorySources:ids=>ids.forEach(id=>memoryInputs.add(id))
        });
        worldAssertCurrent(turnWorld);
        engine='live';
      }else{
        stage='demo';
        txt=demo(p,c,'chat')+(departurePlanId?demoDepartureNotice('chat'):'');
      }
    }catch(e){
      warning=String(e?.message||e);
      apiError=e?.apiError||null;
      if(!apiError){
        const errorCode=stage==='prompt'?'CHAT_PREPARE_ERROR':stage==='save'?'CHAT_STORAGE_ERROR':'CHAT_LOCAL_ERROR';
        const title=stage==='prompt'?'聊天上下文组装失败':stage==='save'?'待回复任务保存失败':'聊天任务内部异常';
        const logId='log_'+uid();
        apiError=createApiError({error_code:errorCode,title,message:'聊天任务未完成，可重试。',profile_id:p.id,character_id:c.id,character_name:c.name,task_type:'chat_flush',task_id:taskId,retry_of_task_id:retryOfTaskId,attempt,log_id:logId,background:Boolean(retryOpts.background)});
        recordSystemLog({id:logId,created_at:stamp(),profile_id:p.id,profile_name:p.name,character_id:c.id,character_name:c.name,mode:'chat',entry_point:'chat_flush',task_id:taskId,retry_of_task_id:retryOfTaskId,attempt,background:Boolean(retryOpts.background),status:'error',http_status:0,error_code:errorCode,error_type:errorCode,error:title,finish_reason:'local_'+stage,request_payload:null,raw_response:null,raw_content:'',parsed_content:''});
      }
      engine='error';
    }
    if(inflightControllers.get(tKey)===abortCtrl)inflightControllers.delete(tKey);
    if(q.inflight===token&&q.revision===generation&&memoryMutationEpoch(p.id,c.id)!==memoryEpoch){
      const projection=memoryProjection(p.id,c.id);
      q.pending=[...new Set([...pending,...q.pending])].filter(id=>projection.valid(projection.primary.get(id)));
      q.inflight='';q.status=q.pending.length?'queued':'idle';q.dueAt=q.pending.length?(q.dueAt||scheduledDueAt||Date.now()):0;
      clearTaskState(p.id,c.id,'chat');save();
      return {reply:null,replies:[],discarded:true,queue:queueInfo(p.id,c.id)};
    }
    if(characterFrozen(p.id,c.id)||q.inflight!==token||q.revision!==generation||r?.mode!=='chat'||r?.status!=='matched'){
      if(r?.mode==='chat'&&r?.status==='matched'&&q.status==='paused'){
        const newer=q.pending.slice();
        q.pending=[...pending.filter(m=>!newer.includes(m)),...newer];
        if(db.taskStates[tKey])db.taskStates[tKey].pending_ids=q.pending.slice();
        save();
      }
      return {reply:null,replies:[],discarded:true,queue:queueInfo(p.id,c.id)};
    }
    q.inflight='';
    let reply=null,replies=[];
    if(engine==='error'){
      const newer=q.pending.slice();
      q.pending=[...pending.filter(m=>!newer.includes(m)),...newer];
      q.scheduledDueAt=scheduledDueAt;
      if(!newer.length)q.dueAt=0;
      q.blocked=true;
      q.paused=true;
      q.status='paused';
      db.taskStates[tKey]={
        ...(db.taskStates[tKey]||{}),
        id:taskId,
        profile_id:p.id,
        character_id:c.id,
        character_name:c.name,
        mode:'chat',
        task_type:'chat_flush',
        task_label:TASK_LABELS.chat_flush,
        status:'paused',
        attempt,
        pending_ids:q.pending.slice(),
        scheduled_due_at:scheduledDueAt,
        simulated_at:simulatedAt||0,
        inflight_token:'',
        last_error:apiError||{
          error_code:'API_ERROR',
          http_status:0,
          title:'手机聊天回复生成失败',
          message:warning||'模型请求失败',
          character_id:c.id,
          character_name:c.name,
          task_type:'chat_flush',
          task_label:TASK_LABELS.chat_flush
        },
        updated_at:stamp()
      };
      save();
      return {reply:null,replies:[],queued:true,paused:true,warning,apiError:db.taskStates[tKey].last_error,taskState:db.taskStates[tKey],queue:queueInfo(p.id,c.id)};
    }else{
      q.status='idle';
      q.paused=false;
      q.blocked=false;
      q.scheduledDueAt=0;
      clearTaskState(p.id,c.id,'chat');
      clearBgError(p.id,c.id,'chat_flush_bg');
      const rows=parseChatReplyRows(txt),notice=remoteAdvanceRow(r,remotePlanId,txt,rows,engine);
      if(notice)rows.push(notice);
      replies=writeChatReplyRows(p,c,rows,engine,simulatedAt);
      bindReplyMemorySources(p,c,replies,memoryInputs);
      if(replies.length)recordRemoteAdvance(r,remotePlanId,notice);
      if(replies.length&&engine==='live'){worldAccept(p,c,txt,replies.map(m=>m.text).join(' / '));impressionAccept(p,c,impressionCandidate,txt,replies);}
      reply=replies[replies.length-1]||null;
      const combinedTxt=replies.map(m=>m.text).join(' / ');
      if(reply){recordDepartureNotice(p.id,c.id,departurePlanId,combinedTxt);recordReconnect(p.id,c.id,combinedTxt);}
      event(p.id,c.id,'ai_message',c.name+' 回应 '+p.name+'：'+combinedTxt.slice(0,180),simulatedAt);
      const userRows=pending.map(mid=>db.messages.find(m=>m.id===mid)).filter(Boolean);
      if(reply){
        if(engine==='live'&&recallCandidates){
          const source=userRows.findLast(m=>m.sender==='user'&&m.mode==='chat'&&String(m.text).trim()===recallCandidates.query);
          if(source&&!source.recalled&&source.engine==='human')source.recall_candidates={ids:recallCandidates.ids,version:computeContentVersion(source.text)};
        }
        recordDialogueEpisode(p,c,userRows,{...reply,text:combinedTxt},'chat');
        syncSurveillanceFromChat(p,c,userRows,combinedTxt,simulatedAt||Date.now(),replies);
      }
      if(r)r.updated_at=stamp();
      save();
      return {reply,replies,queued:false,warning:'',apiError:null,queue:queueInfo(p.id,c.id)};
    }
  }
  // Use authoritative dueAt only. Do not backdate beyond newer interactions.
  function recoverReplyTime(pid,cid,pending,due,recovery,task){
    const end=Number(recovery.openedAt),start=Number(recovery.offlineSince||0);
    const prior=Number(task?.simulated_at||0),candidate=prior||Number(due||0);
    if(!Number.isFinite(candidate)||candidate<=0||candidate>end||(!prior&&candidate<start))return 0;
    const rows=messagesOf(pid,cid).filter(m=>!isChatArtifact(m));
    if(pending.some(id=>!rows.some(m=>m.id===id)))return 0;
    if(rows.some(m=>!Number.isFinite(Date.parse(m.created_at))||Date.parse(m.created_at)>candidate))return 0;
    if(db.events.some(e=>e.profile_id===pid&&e.character_id===cid&&['matched','unmatched','meeting','return'].includes(e.type)&&Date.parse(e.created_at)>candidate))return 0;
    return candidate;
  }
  let recoveryRunning=null;
  const recoveredSessions=new Set();
  async function runQueueBatch(jobs,activePid,activeCid,recovery=null,concurrency=2){
    let next=0;const flushed=[];
    async function worker(){
      while(next<jobs.length){
        const {p,c,force}=jobs[next++];
        const isBackground=p.id!==activePid||!activeCid||activeCid!==c.id;
        try{
          const res=await flushQueue(p,c,Boolean(force),{recovery,background:isBackground});
          if(res.apiError&&isBackground)recordBgError(p.id,c.id,'chat_flush_bg',res.apiError);
          if(res.reply||res.warning||res.apiError)flushed.push({profileId:p.id,characterId:c.id,characterName:c.name,reply:res.reply,warning:res.warning||'',apiError:res.apiError||null,taskState:res.taskState||null,background:isBackground});
        }catch(e){flushed.push({profileId:p.id,characterId:c.id,characterName:c.name,warning:String(e.message||e),background:isBackground});}
      }
    }
    await Promise.all(Array.from({length:Math.min(concurrency,jobs.length)},()=>worker()));
    return {flushed};
  }
  async function recoverDueQueues(data){
    if(recoveryRunning)return recoveryRunning;
    if(pub().mode==='normal')return {flushed:[]};
    const openedAt=Math.min(Date.now(),Number(data.openedAt)||Date.now());
    const offlineSince=Math.max(0,Math.min(openedAt,Number(data.offlineSince)||0));
    const session=String(data.session||''),manual=data.manual===true;
    if(!manual&&(!session||recoveredSessions.has(session)))return {flushed:[]};
    if(!manual){recoveredSessions.add(session);if(recoveredSessions.size>32)recoveredSessions.delete(recoveredSessions.values().next().value);}
    const jobs=[];
    for(const p of db.profiles){
      if(manual&&p.id!==data.profileId)continue;
      for(const [k,q] of Object.entries(db.queue)){
        if(!k.startsWith(p.id+'|'))continue;
        const cid=k.slice(p.id.length+1),c=byId.get(cid),r=relation(p.id,cid),ts=getTaskState(p.id,cid,'chat');
        if(!c||r?.frozen_at||r?.status!=='matched'||r.mode!=='chat'||!q?.pending?.length||q.status==='inflight'||ts?.status==='inflight'||q.userPaused||ts?.userPaused)continue;
        const failed=Boolean(q.paused||q.blocked||ts?.status==='paused');
        const recoverable=Boolean(ts?.interrupted||ts?.last_error);
        if(!failed&&refreshQueuePace(p,c,q,openedAt))save();
        const due=Number(q.dueAt||q.scheduledDueAt||ts?.scheduled_due_at||0);
        if(failed&&!recoverable)continue;
        if(manual&&!failed)continue;
        if(due>openedAt||(!failed&&!due))continue;
        jobs.push({p,c,force:failed,due});
      }
    }
    jobs.sort((x,y)=>x.due-y.due||x.c.id.localeCompare(y.c.id));
    recoveryRunning=runQueueBatch(jobs,String(data.profileId||''),String(data.activeCharacterId||''),manual?null:{openedAt,offlineSince});
    try{return await recoveryRunning;}finally{recoveryRunning=null;}
  }
  async function flushDueQueues(p,activeCid=''){
    if(recoveryRunning)return {flushed:[]};
    const now=Date.now(),jobs=[];
    for(const [k,q] of Object.entries(db.queue)){
      if(!k.startsWith(p.id+'|'))continue;
      const cid=k.slice(p.id.length+1),ts=getTaskState(p.id,cid,'chat');
      if(!q||!q.pending?.length||q.status==='inflight'||q.paused||q.userPaused||ts?.userPaused||ts?.status==='paused'||ts?.status==='inflight'||q.blocked||!q.dueAt)continue;
      const c=byId.get(cid),r=relation(p.id,cid);
      if(!c||!r||r.frozen_at||r.status!=='matched'||r.mode!=='chat')continue;
      if(refreshQueuePace(p,c,q,now))save();
      if(q.dueAt>now)continue;
      jobs.push({p,c,force:false});
    }
    return runQueueBatch(jobs,p.id,activeCid,null,1);
  }
  const safeRoleAvatar=value=>typeof value==='string'&&value.length<=300000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:null;
  const char=(c,pid='')=>{
    const rel=pid?relation(pid,c.id):null;
    const nick=String(rel?.nickname||'').trim();
    return {...c,frozen:characterFrozen(pid,c.id),frozen_at:rel?.frozen_at||'',freeze_schedule:rel?.freeze_schedule||null,remote_only:remoteOnly(rel),remote_schedule:rel?.remote_schedule||null,remote_status:rel?.remote?.events?.at(-1)?.status||'',nickname:nick,display_name:nick||c.name,custom_avatar:safeRoleAvatar(rel?.custom_avatar),portrait:db.portraits[c.id]||null,bio:db.bios[c.id]||c.bio,tags:(Array.isArray(db.bioTags?.[c.id])&&db.bioTags[c.id].length)?db.bioTags[c.id]:c.tags};
  };
