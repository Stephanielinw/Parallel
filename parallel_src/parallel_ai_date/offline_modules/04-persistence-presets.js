  const inferPresetGroup=p=>{
    if(p&&typeof p.group==='string'&&p.group.trim())return p.group.trim();
    const nm=String(p?.name||'');
    const slashIdx=nm.indexOf(' / ');
    return slashIdx>0?nm.slice(0,slashIdx).trim():'';
  };
  // Only the three shipped V2.0 phone bodies immediately preceding 6e0fc10.
  // Exact matching is intentional: no renamed, imported or edited preset is rewritten.
  const PRIOR_DOGTOPIA_CHAT_BODIES=new Map([
    ["dogtopia-v2-chat-1","你是拥有持续人生的角色。延续当前人物真正经历过的相处历史；应用中的联系状态改变，不等于角色突然失忆。不同 Profile 可能是不同的人，玩家与同名 AI 人物不是同一实例。区分亲历、听闻、推测、计划、监控草案及尚未发生的路线；只按角色当时掌握的信息行动。遵循应用当前时间、状态及约定，不虚构紧急事务。可以自然想起与本次聊天有关的旧事、称呼、共同笑话和承诺；不确定就保留不确定，不编造出处。不机械查证日常话语。"],
    ["dogtopia-v2-chat-2","以角色当前阶段的性格、经历、关系、目标与意愿决定消息，而不是表演职业或性格标签。留住人物自己的声线：常用词、句长、幽默方式、称呼、直接或委婉的习惯；工作场合与熟人面前可以不同。角色可以主动分享一件生活小事、讲自己的观点、寻求陪伴、坦率关心、撒娇、接受、拒绝、改口或结束话题。普通关心和玩笑按语境理解；不把自主性演成对抗，也不把喜欢演成讨好。已有的默契、偏爱和信任自然延续。允许说得不够漂亮、被逗笑、暂时没接住话；不强制每次反问、冷幽默、训话或叮嘱。"],
    ["dogtopia-v2-chat-3","【小狗乐园 V2.0 · 手机消息校准】简短判断本轮真实交流意图、角色此刻在意的事、与当前关系有关的记忆及自然表达方式。需要时核对时间、地点、知情范围和约定。回复应像这个具体的人在这个时刻发出的消息，而非写给读者的性格展示；几字、长消息或多条气泡由实际交流决定。可以自然流露情绪，不必分析对方。表达完成即止。简单交流直接回应；不输出检查过程，不增加模型调用。严格使用应用现有原文、译文及特殊消息协议。"]
  ]);
  function upgradeUntouchedDogtopiaChatBodies(rows){
    for(const [id,oldBody] of PRIOR_DOGTOPIA_CHAT_BODIES){
      const matches=rows.filter(row=>row?.id===id);
      if(matches.length!==1)continue;
      const row=matches[0],current=DEFAULT_PRESETS.find(p=>p.id===id&&p.mode==='chat');
      if(!current||row.mode!==current.mode||row.name!==current.name||row.role!==current.role||
        row.group!==current.group||row.content!==oldBody||'origin' in row||'source_id' in row)continue;
      row.content=current.content;
    }
  }
  const ensureDbFields=target=>{
    target.photoDescriptions ||= {};
    target.discoveredCharacters ||= {};
    target.discoverSeen ||= {};
    if(!target.discoverSessions||typeof target.discoverSessions!=='object'||Array.isArray(target.discoverSessions))target.discoverSessions={};
    target.queue ||= {};
    target.taskStates ||= {};
    target.bgErrors ||= {};
    target.portraits ||= {};
    target.bios ||= {};
    target.bioTags ||= {};
    target.proactiveLog ||= {};
    target.surveillance ||= {};
    target.diaries ||= {};
    target.translations ||= {};
    target.meetings ||= [];
    if(!Array.isArray(target.meetingCheckpoints))target.meetingCheckpoints=[];
    target.episodicMemories ||= [];
    if(!target.square||typeof target.square!=='object'||Array.isArray(target.square))target.square={};
    target.episodeArchive ||= {since:Date.now(),jobs:[],deleted:[]};
    target.episodeArchive.jobs ||= [];
    target.episodeArchive.deleted ||= [];
    for(const q of Object.values(target.queue)){
      if(!q||typeof q!=='object')continue;
      q.pending=Array.isArray(q.pending)?q.pending:[];
      if(q.status==='inflight'){
        q.status=q.paused?'paused':'idle';
        q.inflight='';
        if(q.paused)q.blocked=true;
      }
      if(q.paused){
        q.scheduledDueAt=Number(q.scheduledDueAt||q.dueAt||0);
        q.blocked=true;
        q.status='paused';
        q.dueAt=0;
      }
    }
    for(const [tk,t] of Object.entries(target.taskStates)){
      if(!t||typeof t!=='object'){delete target.taskStates[tk];continue;}
      if(t.status==='inflight'){
        t.interrupted=true;
        t.status='paused';
        t.paused=true;
        t.inflight_token='';
      }
      if((t.paused||t.status==='paused')&&t.mode==='chat'&&t.profile_id&&t.character_id){
        const qk=pairKey(t.profile_id,t.character_id);
        const q=target.queue[qk]||(target.queue[qk]={pending:[],dueAt:0,status:'paused',blocked:true,paused:true,revision:1,inflight:'',paceMode:'daily',delayMinutes:1,targetTimeLabel:'',scheduleReason:''});
        if(Array.isArray(t.pending_ids)){
          for(const mid of t.pending_ids){
            if(mid&&!q.pending.includes(mid))q.pending.push(mid);
          }
        }
        q.scheduledDueAt=Number(t.scheduled_due_at||q.scheduledDueAt||q.dueAt||0);
        q.paused=true;
        q.blocked=true;
        q.status='paused';
        q.dueAt=0;
      }
    }
    // Repair only orphaned pause flags from older clearQueue() versions.
    for(const [key,q] of Object.entries(target.queue)){
      const rel=target.relations?.[key];
      if(q?.userPaused===true&&q.status==='idle'&&!q.paused&&!q.blocked&&!q.inflight&&
         !target.taskStates[key+'|chat']&&rel?.status==='matched'&&rel.mode==='chat'&&!rel.frozen_at){
        q.userPaused=false;
        if(q.pending.length&&!Number(q.dueAt))q.dueAt=Number(q.scheduledDueAt)||Date.now();
      }
    }
    if(target.connection){
      target.connection.image_base_url ||= '';
      target.connection.image_api_key ||= '';
      target.connection.image_model ||= '';
      target.connection.proactive_mode ||= 'daily';
      if(target.connection.auto_translate===undefined)target.connection.auto_translate=true;
      if(!['natural','zh','en','custom'].includes(target.connection.character_language_pref))target.connection.character_language_pref='natural';
      if(typeof target.connection.character_language_custom!=='string')target.connection.character_language_custom='';
      target.connection.max_tokens=validTokenBudget(target.connection.max_tokens)||4096;
      target.connection.task_max_tokens=taskTokenOverrides(target.connection.task_max_tokens);
    }
    if(Array.isArray(target.presets)){
      upgradeUntouchedDogtopiaChatBodies(target.presets);
      for(const p of target.presets){
        if(p&&typeof p==='object'&&!p.group){
          const g=inferPresetGroup(p);
          if(g)p.group=g;
        }
      }
    }
    sanitizeStoredData(target);
  };
  let legacySystemLogs=[];
  // Main snapshots use a distinct database from photos/logs. The old localStorage
  // key becomes a tiny verified pointer only AFTER the migration transaction.
  const MAIN_IDB_PREFIX='PARALLEL-IDB-V1:',MAIN_IDB_SENTINEL='parallel-main-idb-active-v1';
  const mainCanUseIDB=typeof window.indexedDB?.open==='function'&&!!window.document;
  let mainMode='localStorage',mainHandle=null,mainRevision=0,mainToken='',mainQueue=Promise.resolve(),mainPending=0,mainFailure=null,mainLoading=false,mainBootFailed=false,mainMigrating=false,mainRequestCount=0;
  const mainError=()=>Error('主存档未成功保存。请先导出完整备份，再在终端重试保存；不要清理网站数据。');
  function mainOpen(){
    return new Promise((resolve,reject)=>{
      let done=false,req;const finish=(error,value)=>{if(done){try{value?.close();}catch{}return;}done=true;clearTimeout(timer);error?reject(error):resolve(value);};
      const timer=setTimeout(()=>finish(Error('IndexedDB 打开超时')),5000);
      try{req=window.indexedDB.open('parallel-main-snapshot-v1',1);
        req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('snapshots'))req.result.createObjectStore('snapshots');};
        req.onsuccess=()=>{const handle=req.result;handle.onversionchange=()=>{handle.close();mainHandle=null;mainFailure=Error('数据库版本已变化');storageAvailable=false;};finish(null,handle);};
        req.onerror=()=>finish(req.error||Error('IndexedDB 打开失败'));req.onblocked=()=>finish(Error('其他页面占用数据库'));
      }catch(e){finish(e);}
    });
  }
  function mainRead(handle,key){
    return new Promise((resolve,reject)=>{try{const tx=handle.transaction('snapshots','readonly'),req=tx.objectStore('snapshots').get(key);let value;
      req.onsuccess=()=>{value=req.result;};tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||Error('读取主存档失败'));
    }catch(e){reject(e);}});
  }
  function mainWrite(handle,token,expected,raw,legacyRaw){
    return new Promise((resolve,reject)=>{
      let revision=0,failure=null;try{
        const tx=handle.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots'),req=store.get('active');
        req.onsuccess=()=>{try{
          const prior=req.result;
          if(expected===0?!!prior:!prior||prior.token!==token||prior.revision!==expected)throw Error('存档已在其他页面更新，禁止覆盖；请导出本页备份。');
          revision=expected+1;
          if(expected===0)store.put({token,raw:legacyRaw},'legacy');
          store.put({token,revision,raw},'active');
        }catch(e){failure=e;try{tx.abort();}catch{}}};
        tx.oncomplete=()=>resolve(revision);tx.onabort=tx.onerror=()=>reject(failure||tx.error||Error('IndexedDB 写入失败'));
      }catch(e){reject(e);}
    });
  }
  function mainDecode(raw){
    const parsed=JSON.parse(raw);if(!parsed||!Array.isArray(parsed.profiles)||!Array.isArray(parsed.messages))throw Error('主存档格式无效');return parsed;
  }
  function mainPointerCurrent(){try{const live=localStorage.getItem(STORE_KEY);return live===lastSavedRaw&&(mainMode!=='indexeddb'||live===MAIN_IDB_PREFIX+mainToken);}catch{return false;}}
  function mainLoad(raw){
    const loaded=mainDecode(raw);legacySystemLogs=Array.isArray(loaded.systemLogs)?loaded.systemLogs:[];delete loaded.systemLogs;
    ensureDbFields(loaded);db=loaded;syncDiscoveredCatalog(db);
  }
  let mainInitialPointer='';
  try {
    const raw=localStorage.getItem(STORE_KEY),sentinel=localStorage.getItem(MAIN_IDB_SENTINEL);
    lastSavedRaw=raw;
    if(raw?.startsWith(MAIN_IDB_PREFIX)||sentinel?.startsWith(MAIN_IDB_PREFIX)){
      mainInitialPointer=raw?.startsWith(MAIN_IDB_PREFIX)?raw:sentinel;
      mainLoading=true;db=empty();storageAvailable=false;
    }else{
      const decoded=raw?decompressStoredJson(raw):'';
      lastSavedDataRaw=decoded||null;
      if(decoded)mainLoad(decoded);else{db=empty();ensureDbFields(db);syncDiscoveredCatalog(db);}
    }
  }catch(err){db=empty();storageAvailable=false;mainStoreReadable=false;mainBootFailed=true;}
  const mainReady=mainLoading?(async()=>{
    try{
      if(!mainCanUseIDB)throw Error('当前浏览器不支持主存档数据库');
      mainHandle=await mainOpen();const row=await mainRead(mainHandle,'active');
      if(!row||MAIN_IDB_PREFIX+row.token!==mainInitialPointer||!Number.isInteger(row.revision)||row.revision<1||typeof row.raw!=='string')throw Error('IndexedDB 主存档指针校验失败');
      mainLoad(row.raw);mainMode='indexeddb';mainToken=row.token;mainRevision=row.revision;lastSavedDataRaw=row.raw;
      if(!mainPointerCurrent()||lastSavedRaw!==mainInitialPointer){mainFailure=Error('旧页面修改了存档入口；已读取数据库，但禁止覆盖');storageAvailable=false;}
      else storageAvailable=true;
    }catch(e){mainFailure=e;mainBootFailed=true;mainStoreReadable=false;storageAvailable=false;}
    finally{mainLoading=false;}
  })():Promise.resolve();
  function mainEnqueue(work){
    mainPending++;
    mainQueue=mainQueue.then(async()=>{if(mainFailure)throw mainFailure;await work();}).catch(e=>{mainFailure=e;storageAvailable=false;}).finally(()=>{mainPending--;});
  }
  async function mainFlush(){
    // Include writes queued while an earlier transaction is finishing.
    for(;;){const pending=mainQueue;await pending;if(pending===mainQueue)break;}
    if(mainFailure)throw mainError();
  }
  async function mainMigrate(raw){
    if(!mainCanUseIDB)throw Error('当前浏览器不能使用 IndexedDB');
    if(!mainPointerCurrent())throw Error('存档已在其他页面更新，请先备份');
    const legacyRaw=lastSavedRaw,handle=mainHandle||await mainOpen();
    mainHandle=handle;
    const existing=await mainRead(handle,'active');
    // If an earlier migration reached IDB but not the pointer, only resume when
    // the exact immutable source is still the current legacy localStorage.
    let token,revision;
    if(existing){
      const legacy=await mainRead(handle,'legacy');
      if(!legacy||legacy.token!==existing.token||legacy.raw!==legacyRaw)throw Error('检测到另一个已保存的数据库，禁止自动覆盖');
      // Resume only the exact already-verified candidate; never overwrite it.
      if(existing.revision!==1||existing.raw!==raw)throw Error('存在尚未完成切换的数据库；请保留原存档并导出备份');
      token=existing.token;revision=existing.revision;
    }else{token=uid();revision=await mainWrite(handle,token,0,raw,legacyRaw);}
    const verified=await mainRead(handle,'active'),original=await mainRead(handle,'legacy');
    if(verified?.token!==token||verified.revision!==revision||verified.raw!==raw||original?.raw!==legacyRaw||original.token!==token)throw Error('迁移读回校验失败');
    if(!mainPointerCurrent())throw Error('迁移期间旧存档变化，未切换');
    const marker=MAIN_IDB_PREFIX+token;
    localStorage.setItem(STORE_KEY,marker);
    if(localStorage.getItem(STORE_KEY)!==marker)throw Error('迁移入口写入失败');
    lastSavedRaw=marker;lastSavedDataRaw=raw;mainToken=token;mainRevision=revision;mainMode='indexeddb';storageAvailable=true;
    try{localStorage.setItem(MAIN_IDB_SENTINEL,marker);}catch{}
  }
  function mainQueueSnapshot(raw){
    mainEnqueue(async()=>{
      if(mainMode!=='indexeddb'){await mainMigrate(raw);mainMigrating=false;return;}
      if(!mainPointerCurrent()||!mainHandle)throw Error('存档入口或数据库状态已变化');
      if(raw===lastSavedDataRaw){storageAvailable=true;return;}
      mainRevision=await mainWrite(mainHandle,mainToken,mainRevision,raw);
      lastSavedDataRaw=raw;storageAvailable=true;
    });
  }
  const save=()=>{
    if(!mainStoreReadable||mainLoading||mainBootFailed)throw Error('无法安全读取原存档，已停止覆盖；请先导出备份。');
    if(mainFailure)throw mainError();
    const raw=JSON.stringify(db);
    if(mainMode==='indexeddb'||mainMigrating){mainQueueSnapshot(raw);return;}
    try{
      if(mainCanUseIDB&&!mainPointerCurrent())throw Error('存档已在其他页面更新');
      if(raw===lastSavedDataRaw&&lastSavedRaw&&lastSavedRaw.startsWith(STORAGE_COMPRESSED_PREFIX)){storageAvailable=true;return;}
      const stored=encodeStoredJson(raw);
      localStorage.setItem(STORE_KEY,stored);
      lastSavedRaw=stored;lastSavedDataRaw=raw;storageAvailable=true;
    }catch(err){
      if(mainCanUseIDB&&mainPointerCurrent()&&(/quota|storage|容量|空间/i.test(String(err?.name||'')+' '+String(err?.message||err)))){mainMigrating=true;mainQueueSnapshot(raw);return;}
      storageAvailable=false;throw Error('浏览器本地空间不足或禁止保存。请先导出备份并释放空间。后续保存会继续尝试，不会静默跳过。');
    }
  };
  async function mainUpgrade(){
    await mainReady;
    if(mainBootFailed||!mainStoreReadable)throw mainError();
    if(mainRequestCount>0)throw Error('仍有聊天或生成任务正在运行，请完成后迁移');
    await mainFlush();
    if(mainMode==='indexeddb')return {mode:mainMode};
    mainMigrating=true;mainQueueSnapshot(JSON.stringify(db));await mainFlush();
    return {mode:mainMode};
  }
  async function mainRetry(){
    await mainReady;
    if(mainBootFailed||!mainStoreReadable||mainRequestCount>0)throw mainError();
    try{await mainFlush();}catch{}
    if(mainMode!=='indexeddb'&&mainFailure){mainFailure=null;mainMigrating=true;mainQueueSnapshot(JSON.stringify(db));await mainFlush();return {mode:mainMode};}
    mainFailure=null;save();await mainFlush();return {mode:mainMode};
  }
  async function mainLegacyBackup(){
    await mainReady;if(!mainHandle||mainMode!=='indexeddb')throw Error('尚未迁移');
    const old=await mainRead(mainHandle,'legacy');if(!old||old.token!==mainToken||!old.raw)throw Error('没有旧版存档快照');
    const data=mainDecode(decompressStoredJson(old.raw));if(data.connection){data.connection.api_key='';data.connection.image_api_key='';data.connection.archive_api_key='';}delete data.systemLogs;
    return JSON.stringify({format:'parallel-portable-backup',schemaVersion:1,createdAt:stamp(),data},null,2);
  }
  function mainStatus(){return {mode:mainMode,loading:mainLoading,pending:mainPending,error:mainFailure?String(mainFailure.message||mainFailure):'',bytes:mainLoading?0:JSON.stringify(db).length,can_migrate:mainCanUseIDB};}
  if(mainCanUseIDB&&typeof window.addEventListener==='function')window.addEventListener('beforeunload',e=>{if(mainPending||mainFailure||!storageAvailable){e.preventDefault();e.returnValue='';}});
  // Diagnostics never share the authoritative save or its failure state.
  const LOG_MAX_COUNT=40,LOG_MAX_BYTES=4*1024*1024;
  const logByteSize=x=>{const s=JSON.stringify(x);return typeof TextEncoder==='function'?new TextEncoder().encode(s).length:s.length*3;};
  const boundedLogs=entries=>{
    const out=[],seen=new Set();let bytes=0;
    for(const row of entries){
      if(!row||typeof row!=='object'||!row.id||seen.has(row.id))continue;
      let item=row,n=logByteSize(item)+64;
      if(n>LOG_MAX_BYTES){
        item={...row,request_payload:null,raw_response:null,raw_content:'',parsed_content:'',reasoning_content:'',active_presets:[],disabled_presets:[],storage_warning:'本条日志超过独立存储容量，仅保留元数据。'};
        n=logByteSize(item)+64;
      }
      if(out.length>=LOG_MAX_COUNT||bytes+n>LOG_MAX_BYTES)continue;
      seen.add(item.id);out.push(item);bytes+=n;
    }
    return out;
  };
  const safeLog=entry=>{
    let serialized=JSON.stringify(entry);
    for(const secret of [db.connection.api_key,db.connection.image_api_key,db.connection.archive_api_key]){
      if(secret&&secret.length>=8)serialized=serialized.split(JSON.stringify(secret).slice(1,-1)).join('***REDACTED***');
    }
    return JSON.parse(serialized);
  };
  let logState={enabled:true,logs:boundedLogs(legacySystemLogs.map(safeLog))},logDb=null,logStorage='session',logSettled=false,logPending=[],logWrites=Promise.resolve();
  legacySystemLogs=[];
  const openLogDb=()=>new Promise(resolve=>{
    if(typeof indexedDB==='undefined'){resolve(null);return;}
    let settled=false;
    const finish=value=>{if(settled){try{value?.close();}catch{}return;}settled=true;resolve(value);};
    try{
      const req=indexedDB.open('parallel-generation-logs-v1',1);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('logs'))req.result.createObjectStore('logs');};
      req.onsuccess=()=>finish(req.result);req.onerror=()=>finish(null);req.onblocked=()=>finish(null);
      if(typeof setTimeout==='function')setTimeout(()=>{if(!settled)finish(null);},1500);
    }catch{finish(null);}
  });
  const readLogState=()=>new Promise((resolve,reject)=>{
    try{const tx=logDb.transaction('logs','readonly'),req=tx.objectStore('logs').get('state');
      req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error);}
    catch(e){reject(e);}
  });
  const writeLogState=()=>new Promise((resolve,reject)=>{
    if(!logDb){resolve();return;}
    try{const tx=logDb.transaction('logs','readwrite');tx.objectStore('logs').put({enabled:logState.enabled,logs:logState.logs},'state');
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);}
    catch(e){reject(e);}
  });
  const disableLogPersistence=()=>{try{logDb?.close();}catch{}logDb=null;logStorage='session';};
  const persistLogState=()=>{
    logWrites=logWrites.then(()=>writeLogState()).catch(()=>{disableLogPersistence();});
    return logWrites;
  };
  const logReady=(async()=>{
    try{
      logDb=await openLogDb();
      if(logDb){
        const prior=await readLogState();
        if(prior){
          logState.enabled=prior.enabled!==false;
          logState.logs=boundedLogs([...logState.logs,...(Array.isArray(prior.logs)?prior.logs:[])].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))));
        }
        logStorage='indexeddb';
      }
    }catch{disableLogPersistence();}
    logSettled=true;
    if(logState.enabled)logState.logs=boundedLogs([...logPending,...logState.logs]);
    logPending=[];
    await persistLogState();
  })();
  // Keep the authoritative in-memory save if the first write fails.
  if(mainStoreReadable&&!mainLoading){try{save();}catch{}}
  const bodyErr=s=>{throw Error(s)};
  const validatePresetPackage=(pack)=>{
    if(pack&&new TextEncoder().encode(JSON.stringify(pack)).length>4*1024*1024)bodyErr('预设文件超过 4 MB');
    if(pack&&pack.format==='elsewhere-preset'){
      if(pack.schemaVersion!==1||!Array.isArray(pack.entries)||pack.entries.length<1||pack.entries.length>200)bodyErr('Elsewhere 自有预设结构无效');
      const ids=new Set(),entries=pack.entries.map((x,i)=>{
        if(!x||typeof x.id!=='string'||ids.has(x.id)||typeof x.name!=='string'||!x.name.trim()||typeof x.content!=='string'||x.content.length>60000||!['system','user','assistant'].includes(x.role)||typeof x.enabled!=='boolean')bodyErr('Elsewhere 条目 '+(i+1)+' 格式无效');
        ids.add(x.id);const group=String(x.group||'').trim().slice(0,70);const rawName=x.name.trim();
        return {mode:'meeting',name:((group?group+' / ':'')+rawName).slice(0,100),raw_name:rawName.slice(0,100),group,source_id:x.id,origin:'elsewhere',role:x.role,content:x.content,enabled:x.enabled,sort_order:i};
      });return {modes:['meeting'],entries};
    }
    if(!pack||typeof pack!=='object'||Array.isArray(pack)||pack.format!=='parallel-text-preset'||pack.schemaVersion!==1)
      bodyErr('仅支持 Parallel 或 Elsewhere 自有预设 JSON（v1）');
    const modes=pack.modes,entries=pack.entries;
    if(!Array.isArray(modes)||modes.length<1||modes.length>3||new Set(modes).size!==modes.length||modes.some(x=>!['chat','meeting','call'].includes(x)))bodyErr('预设的模式列表无效');
    if(!Array.isArray(entries)||entries.length<1||entries.length>200)bodyErr('预设应包含 1–200 个条目');
    if(modes.some(mode=>!entries.some(entry=>entry?.mode===mode)))bodyErr('所声明的预设模式没有条目，未替换任何预设');
    const reqFields=['mode','name','role','enabled','content','sort_order'];
    const optFields=new Set(['mode','name','role','enabled','content','sort_order','group','source_id','origin','raw_name']);
    return {modes,entries:entries.map((x,i)=>{
      const valid=x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>optFields.has(k))&&reqFields.every(k=>Object.prototype.hasOwnProperty.call(x,k))&&modes.includes(x.mode)&&['system','user','assistant'].includes(x.role)&&typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=100&&typeof x.content==='string'&&x.content.length<=60000&&typeof x.enabled==='boolean'&&(!Object.prototype.hasOwnProperty.call(x,'group')||typeof x.group==='string')&&Number.isInteger(x.sort_order)&&x.sort_order>=0&&x.sort_order<=10000;
      if(!valid||(x.mode==='call'&&x.role!=='system'))bodyErr('预设条目 '+(i+1)+' 格式无效（语音通话仅支持 System 条目）');
      const group=String(x.group||inferPresetGroup(x)||'').trim().slice(0,70);
      return {mode:x.mode,name:x.name.trim(),raw_name:String(x.raw_name||x.name).trim().slice(0,100),group,source_id:String(x.source_id||''),origin:String(x.origin||'parallel'),role:x.role,enabled:x.enabled,content:x.content,sort_order:x.sort_order};
    })};
  };
  const diagnosePresets=(mode='meeting')=>{
    const all=(db.presets||[]).filter(x=>x.mode===mode).sort((a,b)=>a.sort_order-b.sort_order);
    const enabled=all.filter(x=>x.enabled);
    const disabled=all.filter(x=>!x.enabled);
    const isDefaultEntry=x=>DEFAULT_PRESET_IDS.has(x.id)||(mode==='meeting'&&(x.name==='面对面 · 小说模式'||x.name==='线下见面 · 小说模式'||x.name==='克制与连贯')&&!x.group);
    const defaultEnabled=enabled.filter(isDefaultEntry);
    const customEnabled=enabled.filter(x=>!isDefaultEntry(x));
    const defaultAndCustomCoexist=defaultEnabled.length>0&&customEnabled.length>0;
    const seenContent=new Map();
    const duplicateEntries=[];
    for(const item of all){
      const key=`${item.role}::${String(item.name||'').trim()}::${String(item.content||'').trim().slice(0,240)}`;
      if(seenContent.has(key)){
        duplicateEntries.push({id:item.id,name:item.name,enabled:!!item.enabled,duplicateOf:seenContent.get(key)});
      }else{
        seenContent.set(key,item.id);
      }
    }
    const styleEntries=all.filter(x=>{
      const g=inferPresetGroup(x);
      return g.includes('文风')||String(x.name||'').startsWith('文风');
    });
    const enabledStyleEntries=styleEntries.filter(x=>x.enabled);
    const cotEntries=enabled.filter(x=>{
      const g=inferPresetGroup(x);
      return g.toUpperCase()==='COT'||String(x.name||'').includes('动笔前')||String(x.name||'').toUpperCase().includes('COT /');
    });
    const pledgeEntries=enabled.filter(x=>x.role==='assistant'||inferPresetGroup(x).includes('誓约')||String(x.name||'').includes('誓约'));
    const warnings=[];
    if(defaultAndCustomCoexist){
      warnings.push(`检测到系统默认保底预设（${defaultEnabled.map(x=>x.name).join('、')}）与导入的自定义预设同时启用。这通常是因为导入时选择了「追加导入」，可能导致简短保底指令稀释自定义预设的文风与篇幅规则。`);
    }
    if(duplicateEntries.length>0){
      warnings.push(`检测到 ${duplicateEntries.length} 个重复的预设条目（可能是多次点击「追加导入」所致），重复注入会浪费上下文预算。`);
    }
    if(styleEntries.length>0&&enabledStyleEntries.length>1){
      warnings.push(`「文风（单选）」分组当前同时启用了 ${enabledStyleEntries.length} 个文风条目（${enabledStyleEntries.map(x=>x.name).join('、')}），建议仅启用 1 个以防文风打架。`);
    }else if(styleEntries.length>0&&enabledStyleEntries.length===0){
      warnings.push(`「文风（单选）」分组当前未启用任何文风条目（共 ${styleEntries.length} 个均已停用）。`);
    }
    const rolesBreakdown={
      system:enabled.filter(x=>x.role==='system').length,
      user:enabled.filter(x=>x.role==='user').length,
      assistant:enabled.filter(x=>x.role==='assistant').length
    };
    return {
      mode,
      totalCount:all.length,
      enabledCount:enabled.length,
      disabledCount:disabled.length,
      totalEnabledChars:enabled.reduce((acc,x)=>acc+String(x.content||'').length,0),
      hasCustomPresets:customEnabled.length>0,
      defaultAndCustomCoexist,
      defaultEnabledIds:defaultEnabled.map(x=>x.id),
      duplicateCount:duplicateEntries.length,
      duplicateEntries,
      styleGroupTotal:styleEntries.length,
      enabledStyleCount:enabledStyleEntries.length,
      enabledStyleNames:enabledStyleEntries.map(x=>x.name),
      disabledStyleNames:styleEntries.filter(x=>!x.enabled).map(x=>x.name),
      hasCotCheck:cotEntries.length>0,
      hasBottomPledge:pledgeEntries.length>0,
      rolesBreakdown,
      warnings
    };
  };

