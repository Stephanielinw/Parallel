  const localDateStr=ts=>{
    try{
      const d=new Date(ts||Date.now());
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }catch{return new Date().toISOString().slice(0,10)}
  };
  const hhmmToMin=str=>{
    const m=String(str||'00:00').match(/^(\d{1,2}):(\d{2})/);
    if(!m)return 0;
    return Math.min(1439,Math.max(0,Number(m[1])*60+Number(m[2])));
  };
  const minToHHMM=mins=>{
    const clamped=Math.min(1439,Math.max(0,Math.round(mins)));
    return `${String(Math.floor(clamped/60)).padStart(2,'0')}:${String(clamped%60).padStart(2,'0')}`;
  };
  const offsetDateStr=(baseDateStr,deltaDays)=>{
    try{
      const [y,m,d]=String(baseDateStr||localDateStr()).split('-').map(Number);
      const dt=new Date(y,(m||1)-1,(d||1)+deltaDays);
      return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    }catch{return localDateStr(Date.now()+deltaDays*86400000)}
  };
  const buildDefaultSurveillanceSlots=(p,c,dateStr)=>{
    const src=String(c.source||'');
    let h=0;for(const ch of (c.id+dateStr))h=(Math.imul(31,h)+ch.charCodeAt(0))|0;
    const shift=((h>>>0)%3)*10;
    const variant=((h>>>2)>>>0)%3;
    let raw=[];
    if(src.includes('巫师')){
      const morningLocs=['城郊林间小径','旧磨坊外围林地','河谷旧哨站遗址'];
      const morningActs=['沿途勘查与采集草药','排查委托留下的痕迹','巡视周边地形与水源'];
      const afternoonLocs=['工匠铺与市集街口','炼金材料铺与铁匠坊','城门告示板与草药摊'];
      const afternoonActs=['补充物资与修整银剑','采购炼金基底与保养皮具','核对近期委托与购置补给'];
      raw=[
        ['00:00','06:50','旅店二楼客房','深眠休整','夜间休整与冥想',`${c.name}在安静的木屋客房里休整，常用的随身装备整齐搁在床尾矮凳上，呼吸平缓。`],
        ['06:50','08:30','旅店后院与马厩','清晨整备','晨起洗漱与擦拭装备',`晨雾还未散尽，${c.name}坐在院子长凳上检查随身护具与行囊，为白天的行程做准备。`],
        ['08:30','11:30',morningLocs[variant],'外出巡查',morningActs[variant],`林间光线斑驳，${c.name}沿着小路缓步前行，步伐沉稳，留意着四周的风吹草动。`],
        ['11:30','13:30','旧城区酒馆靠窗座','午间小憩','吃简餐与稍作休息',`酒馆里人不算多，${c.name}选了最僻静的角落位置坐下用午餐，目光偶尔投向窗外街道。`],
        ['13:30','16:30',afternoonLocs[variant],'处理日常事务',afternoonActs[variant],`与熟识的匠人交谈了几句，仔细清点完所需物资，正准备前往下一个歇脚处。`],
        ['16:30','19:00','约定的街角咖啡馆','傍晚闲暇','坐在靠窗位置喝热饮放松',`${c.name}坐在靠窗的木桌旁，手边放着一杯温热的饮品，难得享受片刻安静时光。`],
        ['19:00','21:00','河畔石桥步道','傍晚散步','沿河岸慢步透气',`夕阳余晖洒在水面上，${c.name}双手插在衣袋里沿河岸慢走，难得没有紧绷的任务压力。`],
        ['21:00','22:45','落脚处 · 起居室','夜间独处','擦拭随身器械与翻阅手记',`室内点着柔和的暖灯，${c.name}卸下外衣靠在椅背上，整理着白天的见闻与手记。`],
        ['22:45','23:59','落脚处 · 卧室','准备入睡','熄灯休息',`结束了白天的奔波，房间归于安静，随身物品妥善放在床头。`]
      ];
    }else if(src.includes('赛博朋克')){
      const morningLocs=['工作室与设备间','地下超梦剪辑室','车库改装台'];
      const morningActs=['调试设备与处理手头委托','校准超梦轨道与清理缓存','检修引擎线路与改装配件'];
      const afternoonLocs=['城区外勤路线','日本街电子零件铺','河谷区旧仓库街口'];
      const afternoonActs=['在城里跑腿与交接事务','淘换绝版芯片与老旧零件','完成中间人交代的收尾工作'];
      raw=[
        ['00:00','07:30','沃森区公寓 · 卧室','深夜熟睡','拉下百叶窗休息',`百叶窗滤掉了窗外霓虹广告牌的微光，${c.name}在安静的房间里熟睡，手机连着充电线放在床头。`],
        ['07:30','09:00','街角合成咖啡摊','晨间醒神','买热咖啡与早点',`${c.name}站在清晨人还不多的街角摊位前等一杯热美式，迎着微凉的晨风活动了一下肩膀。`],
        ['09:00','12:00',morningLocs[variant],'专注忙碌',morningActs[variant],`工作台上亮着几块全息屏幕，${c.name}专注地处理着手头的工作，偶尔停下来喝口水。`],
        ['12:00','13:45','丽姿街区简餐店','午休时间','吃午餐与放空',`挑了个离音响远一点的卡座，${c.name}慢条斯理地解决午餐，看着窗外匆忙的行人。`],
        ['13:45','16:30',afternoonLocs[variant],'外出办事',afternoonActs[variant],`穿过午后车流密集的街区，${c.name}刚办完手头的一桩正事，靠在路边栏杆旁歇脚。`],
        ['16:30','19:00','约定的街角咖啡馆','傍晚小憩','喝咖啡听歌放松',`店里放着舒缓的旧时代音乐，${c.name}坐在靠窗的位置，手指轻轻叩着杯壁。`],
        ['19:00','21:15','海边观景栈道','吹风散步','看日落与晚风散步',`晚风带着一点微凉的湿气，${c.name}站在栏杆边望着远处的灯火，神色平静柔和。`],
        ['21:15','23:00','沃森区公寓 · 客厅','居家独处','窝在沙发里听老唱片与整理工具',`换上了舒适的居家T恤，室内留了一盏落地灯，${c.name}正半靠在沙发上听音乐放松。`],
        ['23:00','23:59','沃森区公寓 · 卧室','夜间休整','准备入睡',`洗漱完毕后关掉了客厅大灯，房间里只余下微弱的待机指示灯。`]
      ];
    }else if(src.includes('漫威')){
      const morningLocs=['总部简报室与训练区','战术模拟训练馆','市区联络站档案室'];
      const morningActs=['审阅简报与日常格斗训练','完成高强度体能与战术对抗','复盘近期行动记录与安全巡检'];
      const afternoonLocs=['装备维护区与档案室','布鲁克林旧街区书店','后勤保障中心'];
      const afternoonActs=['核对档案与维护随身装备','翻看历史旧刊与补充日用品','测试新调校的战术护具'];
      raw=[
        ['00:00','07:00','私人公寓 · 卧室','夜间熟睡','深度睡眠休整',`房间里十分安静，窗外是城市凌晨的微光，${c.name}呼吸均匀，正在休息。`],
        ['07:00','08:30','晨间公园跑道','晨练与买早餐','晨跑后顺路买咖啡',`刚结束清晨的例行锻炼，${c.name}手里拎着热咖啡和纸袋早餐，步履轻快地走回住处。`],
        ['08:30','11:45',morningLocs[variant],'日常勤务',morningActs[variant],`${c.name}正在专注处理白天的日常勤务与训练，神情认真投入。`],
        ['11:45','13:30','街区复古简餐厅','午间休息','吃午饭与看报',`阳光透过玻璃窗照在餐桌上，${c.name}摘下外套搭在椅背上，享受安静的午餐时间。`],
        ['13:30','16:30',afternoonLocs[variant],'午后事务',afternoonActs[variant],`下午的事务不算紧急，${c.name}有条不紊地收尾手头的事情。`],
        ['16:30','19:00','约定的街角咖啡馆','傍晚闲暇','喝咖啡看书小憩',`选了店里最安静的靠窗角落，${c.name}面前放着一杯热饮，目光温和地望向窗外行人。`],
        ['19:00','21:00','旧唱片行与河岸步道','傍晚散步','逛旧书店与散步回程',`顺路逛了逛街角的旧书与唱片店，随后沿着河岸步道慢慢走回家。`],
        ['21:00','22:50','私人公寓 · 客厅','居家放松','听黑胶老歌与阅读书籍',`留声机里放着轻柔的爵士乐，${c.name}坐在沙发旁看书，享受夜晚的独处时光。`],
        ['22:50','23:59','私人公寓 · 卧室','睡前休息','准备熄灯入睡',`夜色渐深，${c.name}整理好明天的安排，靠在床头准备休息。`]
      ];
    }else{
      const morningLocs=['外勤联络处与靶场','战术射击训练场','行动简报室与装备库'];
      const morningActs=['战术训练与装备校准','进行例行射击考核与体能训练','整理外勤装备与查阅行动简报'];
      const afternoonLocs=['档案室与街区巡查点','西区安全屋与器材室','市政街区外围巡查线'];
      const afternoonActs=['整理卷宗与外勤巡查','清点应急物资与核对路线','完成例行街区安全排查'];
      raw=[
        ['00:00','07:00','个人住所 · 卧室','深夜休整','安静熟睡休息',`房间窗帘拉得很严，随身物品整齐放在床头柜上，${c.name}呼吸平稳克制。`],
        ['07:00','08:30','街角晨间咖啡店','晨间醒神','买热美式与简餐',`趁早高峰前靠在吧台边等一杯黑咖啡，${c.name}顺手规划着白天的勤务安排。`],
        ['08:30','11:40',morningLocs[variant],'日常勤务',morningActs[variant],`${c.name}刚完成上午的例行训练与装备维护，正在擦拭随身器械并核对勤务记录。`],
        ['11:40','13:30','旧城区小餐馆','午间简餐','靠窗位置用餐小憩',`选了视野开阔的角落位置吃午饭，${c.name}神情比工作时松弛了不少。`],
        ['13:30','16:30',afternoonLocs[variant],'午后事务',afternoonActs[variant],`${c.name}翻阅着近期的报告卷宗，偶尔停下笔望向窗外街道，指尖轻轻敲击桌面。`],
        ['16:30','19:00','约定的街角咖啡馆','傍晚小憩','喝咖啡与看书放松',`靠窗的位置放着一杯喝了一半的咖啡，${c.name}正低头翻阅旧书，享受片刻清闲。`],
        ['19:00','20:45','河畔步道与便利超市','傍晚散步','采购日用品与散步',`拎着刚买的日用品沿河岸慢步走回住处，晚风吹动${c.name}的外套衣角。`],
        ['20:45','22:45','个人住所 · 客厅','居家独处','换上便服保养装备与看书',`换上了宽松舒适的居家便服，电台低声放着背景音，${c.name}正坐在桌旁整理私人物品。`],
        ['22:45','23:59','个人住所 · 书桌旁','睡前整理','夜读与准备休息',`台灯亮着暖黄色的光，结束了白天的忙碌，${c.name}正准备洗漱休息。`]
      ];
    }
    return raw.map((item,idx)=>{
      let sMin=hhmmToMin(item[0]);
      let eMin=hhmmToMin(item[1]);
      if(idx>0&&idx<raw.length-1){
        sMin=Math.min(1400,sMin+shift);
        eMin=Math.min(1425,eMin+shift);
      }else if(idx===0){
        eMin=Math.min(1400,eMin+shift);
      }else if(idx===raw.length-1){
        sMin=Math.min(1425,sMin+shift);
      }
      return {
        id:`slot_${idx+1}`,
        start:idx===0?'00:00':minToHHMM(sMin),
        end:idx===raw.length-1?'23:59':minToHHMM(eMin),
        location:item[2],
        status:item[3],
        activity:item[4],
        scene:item[5],
        source:'schedule'
      };
    });
  };
  const getSurveillanceStore=(p,c)=>{
    db.surveillance ||= {};
    const key=pairKey(p.id,c.id);
    let store=db.surveillance[key];
    // Migrate legacy single-day record if needed
    if(store&&store.date&&Array.isArray(store.slots)){
      const legacy=store;
      store={byDate:{[legacy.date]:legacy}};
      db.surveillance[key]=store;
    }
    if(!store||typeof store.byDate!=='object'||!store.byDate){
      store={byDate:{}};
      db.surveillance[key]=store;
    }
    const today=localDateStr();
    const yesterday=offsetDateStr(today,-1);
    const twoDaysAgo=offsetDateStr(today,-2);
    for(const dStr of [twoDaysAgo,yesterday,today]){
      if(!store.byDate[dStr]||!Array.isArray(store.byDate[dStr].slots)||!store.byDate[dStr].slots.length){
        store.byDate[dStr]={
          date:dStr,
          profile_id:p.id,
          character_id:c.id,
          engine:'demo',
          updated_at:stamp(),
          slots:buildDefaultSurveillanceSlots(p,c,dStr)
        };
      }
    }
    // Also ensure any date that had historical meetings or messages has a surveillance record
    for(const m of (db.meetings||[])){
      if(m.profile_id===p.id&&m.character_id===c.id&&m.started_at){
        const mDate=localDateStr(m.started_at);
        if(/^\d{4}-\d{2}-\d{2}$/.test(mDate)&&!store.byDate[mDate]){
          store.byDate[mDate]={
            date:mDate,
            profile_id:p.id,
            character_id:c.id,
            engine:'demo',
            updated_at:stamp(),
            slots:buildDefaultSurveillanceSlots(p,c,mDate)
          };
        }
      }
    }
    return store;
  };
  const getOrInitSurveillance=(p,c,targetDate='')=>{
    const store=getSurveillanceStore(p,c);
    const today=localDateStr();
    const dStr=(targetDate&&/^\d{4}-\d{2}-\d{2}$/.test(targetDate))?targetDate:today;
    if(!store.byDate[dStr]||!Array.isArray(store.byDate[dStr].slots)||!store.byDate[dStr].slots.length){
      store.byDate[dStr]={
        date:dStr,
        profile_id:p.id,
        character_id:c.id,
        engine:'demo',
        updated_at:stamp(),
        slots:buildDefaultSurveillanceSlots(p,c,dStr)
      };
    }
    return store.byDate[dStr];
  };
  const provisionalMeetingSlot=s=>s?.source==='meeting_shift'&&!s.is_planned&&(s.is_unconfirmed||String(s.id||'').startsWith('slot_meeting_shift_')||Boolean(s.meeting_id));
  const markProvisionalLocation=s=>provisionalMeetingSlot(s)?{...s,last_confirmed_location:s.location,location:'地点未确认',is_unconfirmed:true,status:'见面后去向待核实',activity:'见面结束，后续去向未确认',scene:''}:s;
  const getCurrentSurveillanceSlot=(p,c,at=Date.now())=>{
    const rec=getOrInitSurveillance(p,c,localDateStr(at));
    const r=relation(p.id,c.id);
    const nowHHMM=fmtHHMM(at)||'12:00';
    const nowMin=hhmmToMin(nowHHMM);
    if(r?.mode==='meeting'){
      const segments=meetingSurveillanceSegments(p,c,localDateStr(at),at);
      const current=segments.at(-1);
      return {
        ...(current||{id:'live_meeting',start:fmtHHMM(r.meeting_started_at||at)||nowHHMM,end:nowHHMM,
          location:r.meeting_location||'见面地点待确认',status:'见面中',activity:'等待现场描写',scene:'',
          source:'meeting',meeting_id:r.active_meeting_id||'',actual_started_at:r.meeting_started_at||new Date(at).toISOString()}),
        isCurrent:true,isMeetingLive:true
      };
    }
    const active=rec.slots[activeSlotIndex(rec.slots,nowMin)]||rec.slots.filter(s=>hhmmToMin(s.start)<=nowMin).at(-1)||rec.slots[0];
    if(active?.memory_source_refs&&!memoryRefsValid(active.memory_source_refs,memoryProjection(p.id,c.id,at))){
      return {source:'unverified',location:'地点未确认',activity:'行踪待核实',scene:'',status:'待核实',start:nowHHMM,isCurrent:true,isMeetingLive:false};
    }
    // Older saved builds may still contain the 09:51–23:59 placeholder.
    // Display it as unknown whereabouts, never as a verified 13:00 scene.
    const display=worldMonitorStale(p,rec)&&!['meeting','chat_update','life_simulation'].includes(active?.source)?{...active,location:'地点待核实',status:'世界变化待同步',activity:'等待更新生活安排',scene:'',is_unconfirmed:true,source:'unverified'}:markProvisionalLocation(active);
    const observed={...witnessedSurveillanceSlot(p,c,display),isCurrent:true,isMeetingLive:false};
    const live=currentVoiceCall(p.id,c.id),recCall=live&&callCard(p.id,c.id,live.id)?.call_record;
    if(recCall?.status==='connected'&&at>=Date.parse(recCall.connected_at))return {...observed,location:recCall.location||observed.location,activity:'与 '+p.name+' '+callKindLabel(recCall)+(recCall.activity?' · '+recCall.activity:''),scene:recCall.scene||c.name+' 正在与 '+p.name+' 通话。',status:callKindLabel(recCall)+'中',isCallLive:true,source:recCall.location?'call_update':observed.source};
    return observed;
  };
  // Meeting is a live wall-clock interval, not a guessed future schedule.
  const syncSurveillanceOnMeetingStart=(p,c,loc,meetingId)=>{
    const rec=getOrInitSurveillance(p,c,localDateStr());
    const cut=hhmmToMin(fmtHHMM(Date.now()));
    // Invalidate all speculative future rows as soon as the real scene starts.
    rec.slots=rec.slots.flatMap(slot=>{
      const start=hhmmToMin(slot.start),end=hhmmToMin(slot.end);
      if(start>=cut)return [];
      return [end>cut?{...slot,end:minToHHMM(cut)}:slot];
    });
    rec.live_override={meeting_id:meetingId,location:loc,started_at:relation(p.id,c.id)?.meeting_started_at||stamp()};
    delete rec.post_meeting_anchor;delete rec.post_meeting_location;delete rec.post_meeting_id;delete rec.post_meeting_simulated_at;
    rec.updated_at=stamp();
    return rec;
  };
  const syncSurveillanceOnMeetingEnd=(p,c,meetingRecord)=>{
    if(!meetingRecord||!meetingRecord.entries?.some(m=>m.sender==='user'))return null;
    const begin=Date.parse(meetingRecord.started_at),finish=Date.parse(meetingRecord.ended_at);
    if(!Number.isFinite(begin)||!Number.isFinite(finish)||finish<begin)return null;
    const loc=meetingRecord.location||'约定的街角咖啡馆';
    let rec=null;
    // The surveillance store retains recent days. Do not synthesize future minutes
    // or pretend a cross-midnight meeting occurred on just one calendar day.
    const dates=[...new Set([localDateStr(begin),offsetDateStr(localDateStr(finish),-2),offsetDateStr(localDateStr(finish),-1),localDateStr(finish)])].sort();
    for(const date of dates){
      if(date<localDateStr(begin)||date>localDateStr(finish))continue;
      rec=getOrInitSurveillance(p,c,date);
      const segmentRows=meetingSurveillanceSegments(p,c,date,finish,meetingRecord.summary).map(x=>({...x,meeting_id:meetingRecord.id,actual_ended_at:meetingRecord.ended_at,isCurrent:false}));
      const slots=segmentRows.length?segmentRows:[{id:'slot_meet_'+meetingRecord.id+'_'+date,start:date===localDateStr(begin)?fmtHHMM(begin):'00:00',end:date===localDateStr(finish)?fmtHHMM(finish):'23:59',location:loc,status:'线下见面足迹',activity:'与 '+p.name+' 在「'+loc+'」当面见面',scene:meetingRecord.summary,source:'meeting',meeting_id:meetingRecord.id}];
      const base=rec.slots.filter(x=>x.meeting_id!==meetingRecord.id);
      rec.slots=overlayActualSlots(base,slots);rec.updated_at=stamp();
      if(date===localDateStr(finish))anchorRemainingDayAfterMeeting(p,c,meetingRecord,finish);
    }
    return rec;
  };
  // A finished real meeting invalidates only the *remaining* tentative itinerary.
  // Keep everything before the meeting end, including confirmed physical events.
  function anchorRemainingDayAfterMeeting(p,c,meetingRecord,fromMs=Date.parse(meetingRecord?.ended_at||'')){
    if(!Number.isFinite(fromMs))return null;
    const rec=getOrInitSurveillance(p,c,localDateStr(fromMs));
    const end=hhmmToMin(fmtHHMM(fromMs)),last=1439;
    if(end>=last)return null;
    const loc=String(meetingRecord.location||'约定的见面地点');
    const known={
      id:'slot_meeting_shift_'+meetingRecord.id+'_'+end,
      start:minToHHMM(end),end:'23:59',location:loc,
      status:'见面后去向待核实',
      activity:'最近一次确认在见面地点；之后没有位置证据',
      scene:c.name+'与 '+p.name+' 的见面已结束，最后确认地点是「'+loc+'」。目前并无证据证明仍在原地，待日程重排。',
      source:'meeting_shift',meeting_id:meetingRecord.id,is_unconfirmed:true
    };
    rec.slots=overlayActualSlots(rec.slots,[known]);
    if(rec.post_meeting_id!==meetingRecord.id||rec.post_meeting_anchor!==meetingRecord.ended_at){
      for(const k of ['planned_at','evidence_at','retry_at','attempts','attempted_at','simulated_at'])delete rec['post_meeting_'+k];
    }
    rec.post_meeting_anchor=meetingRecord.ended_at;
    rec.post_meeting_location=loc;
    rec.post_meeting_id=meetingRecord.id;
    rec.updated_at=stamp();
    return rec;
  }
  // At most one model call per character while resuming an unfinished replan.
  const pendingPostMeetingPlans=new Map();
  // Explicit simulated life is separate from witnessed interaction and old forecasts.
  function personalSimulationRow(p,c,row){
    if(!row||typeof row!=='object'||incompatibleCharacterSlot(c,row))return false;
    const body=[row.location,row.status,row.activity,row.scene].map(x=>String(x||'')).join(' ');
    return Boolean(String(row.activity||'').trim()&&String(row.location||'').trim())&&
      !/(?:两人|双方|我们俩|共同|约会|相伴|共进|和你|与你|跟你|陪你|用户|玩家|\byou\b|\bplayer\b)/i.test(body)&&
      !(p?.name&&body.includes(p.name));
  }
  const strictLifeMinute=value=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value||''))?hhmmToMin(value):NaN;
  function acceptSimulatedElapsed(p,c,rec,rows,from,to,receipt){
    if(!Array.isArray(rows)||!Number.isFinite(from)||!Number.isFinite(to)||to<=from||!receipt)return [];
    const protectedRows=rec.slots.filter(s=>['meeting','chat_update','life_simulation'].includes(s.source));
    const accepted=[];
    for(const row of rows.slice(0,8)){
      const a=strictLifeMinute(row?.start),b=strictLifeMinute(row?.end);
      if(!Number.isFinite(a)||!Number.isFinite(b)||a<from||b>to||b<=a||!personalSimulationRow(p,c,row)||
        [...protectedRows,...accepted].some(s=>a<hhmmToMin(s.end)&&b>hhmmToMin(s.start)))continue;
      accepted.push({id:'life_'+receipt+'_'+a+'_'+b,start:minToHHMM(a),end:minToHHMM(b),
        location:String(row.location).trim().slice(0,40),status:String(row.status||'独立生活').slice(0,16),
        activity:String(row.activity).trim().slice(0,90),scene:String(row.scene||'').trim().slice(0,170),
        source:'life_simulation',is_simulated:true,simulation_at:stamp(),simulation_receipt:receipt});
    }
    return accepted;
  }
  function simulationFloor(p,c,at){
    const resumed=Date.parse(freezeReconnect(p.id,c.id)?.to||'')||0;
    const earliest=Math.max(at-6*3600000,resumed);
    return localDateStr(earliest)===localDateStr(at)?hhmmToMin(fmtHHMM(earliest)):0;
  }
  function markLifePlan(p,c,slot,row,at){
    if(row?.execute!==true||!personalSimulationRow(p,c,row)||!Number.isFinite(strictLifeMinute(slot.start))||!Number.isFinite(strictLifeMinute(slot.end))||hhmmToMin(slot.end)<=hhmmToMin(slot.start)||hhmmToMin(slot.start)<hhmmToMin(fmtHHMM(at)))return slot;
    return {...slot,simulation_plan_at:at,simulation_epoch:freezeEpoch(p.id,c.id)};
  }
  // Only explicitly accepted future plans can execute; a mere forecast cannot.
  function advanceSurveillanceLife(p,c,rec,at=Date.now()){
    if(rec.date!==localDateStr(at)||worldMonitorStale(p,rec)||characterFrozen(p.id,c.id)||relation(p.id,c.id)?.mode==='meeting'||currentVoiceCall(p.id,c.id))return false;
    const minute=hhmmToMin(fmtHHMM(at)),floor=simulationFloor(p,c,at),accepted=[];
    let changed=false;
    rec.slots=rec.slots.map(slot=>{
      if(!Number.isFinite(slot.simulation_plan_at)||slot.is_simulated||!['schedule','meeting_shift'].includes(slot.source)||hhmmToMin(slot.start)>minute)return slot;
      const start=hhmmToMin(slot.start),end=hhmmToMin(slot.end);
      const occupied=[...rec.slots,...accepted].some(s=>s!==slot&&['meeting','chat_update','life_simulation'].includes(s.source)&&start<hhmmToMin(s.end)&&end>hhmmToMin(s.start));
      const callConflict=messagesOf(p.id,c.id).some(m=>{const call=m.call_record;if(!call?.connected_at)return false;const a=Date.parse(call.connected_at),b=Date.parse(call.ended_at||'')||at;return a<b&&a<at&&localDateStr(a)<=rec.date&&localDateStr(b)>=rec.date&&start<(localDateStr(b)>rec.date?1439:hhmmToMin(fmtHHMM(b)))&&end>(localDateStr(a)<rec.date?0:hhmmToMin(fmtHHMM(a)));});
      const next={...slot};delete next.simulation_plan_at;delete next.simulation_epoch;changed=true;
      if(start<floor||end<=start||slot.simulation_epoch!==freezeEpoch(p.id,c.id)||occupied||callConflict||!personalSimulationRow(p,c,slot))return next;
      delete next.meeting_id;
      const executed={...next,source:'life_simulation',is_planned:false,is_unconfirmed:false,is_simulated:true,simulation_at:stamp(),simulation_receipt:'plan_'+slot.id};
      accepted.push(executed);return executed;
    });
    if(changed)rec.updated_at=stamp();return changed;
  }
  // Replanning may change the future, but must preserve every elapsed part.
  function elapsedLifeRows(rows,minute){
    return rows.flatMap(s=>s.source!=='life_simulation'?[s]:hhmmToMin(s.start)<minute?[hhmmToMin(s.end)>minute?{...s,end:minToHHMM(minute)}:s]:[]);
  }
  function interruptSurveillanceLifeForCall(p,c,at=Date.now()){
    const rec=db.surveillance?.[pairKey(p.id,c.id)]?.byDate?.[localDateStr(at)];
    if(!rec)return;
    const minute=hhmmToMin(fmtHHMM(at));
    rec.slots=rec.slots.flatMap(s=>{
      if(s.source!=='life_simulation'||hhmmToMin(s.start)>minute||hhmmToMin(s.end)<=minute)return [s];
      return hhmmToMin(s.start)<minute?[{...s,end:minToHHMM(minute),simulation_interrupted:true}]:[];
    });
    rec.updated_at=stamp();
  }
  async function replanRemainingDayAfterMeeting(p,c,meetingRecord,fromMs=Date.parse(meetingRecord?.ended_at||''),manualFutureOnly=false){
    if(characterFrozen(p.id,c.id)||currentVoiceCall(p.id,c.id))return null;
    if(pub().mode!=='live'||!Number.isFinite(fromMs)||!meetingRecord?.id||!meetingRecord.entries?.some(m=>m.sender==='user'))return null;
    const originalFinish=Date.parse(meetingRecord.ended_at||'');
    if(!Number.isFinite(originalFinish))return null;
    const anchor=Math.max(fromMs,originalFinish);
    if(localDateStr(anchor)!==localDateStr())return null; // do not rewrite history
    const key=pairKey(p.id,c.id);
    if(pendingPostMeetingPlans.has(key))return pendingPostMeetingPlans.get(key);
    const task=(async()=>{
      let rec=getOrInitSurveillance(p,c,localDateStr(anchor));
      // The ending is anchored only once. Retrying later must preserve intervening
      // confirmed SMS locations rather than overwriting the whole afternoon.
      if(rec.post_meeting_id!==meetingRecord.id||!rec.post_meeting_anchor){
        rec=anchorRemainingDayAfterMeeting(p,c,meetingRecord,originalFinish)||rec;
      }
      const meetingId=rec.post_meeting_id,meetingAnchor=rec.post_meeting_anchor,epoch=freezeEpoch(p.id,c.id),remoteRevision=relation(p.id,c.id)?.remote?.revision||0,requestedWorld=worldRevision(p);
      const minute=hhmmToMin(fmtHHMM(anchor)),last=1439;
      if(minute>=last)return rec;
      const isDelayed=manualFutureOnly||anchor-originalFinish>=10*60000;
      const planFrom=minToHHMM(minute);
      const elapsedFrom=Math.max(simulationFloor(p,c,anchor),localDateStr(originalFinish)===localDateStr(anchor)?hhmmToMin(fmtHHMM(originalFinish)):0);
      const canCatchUp=!manualFutureOnly&&isDelayed&&!rec.post_meeting_simulated_at&&elapsedFrom<minute;
      // A chat can confirm a subsequent location. Such evidence outranks the
      // last meeting room; speculative itinerary does not.
      const observed=rec.slots.filter(x=>x.source==='chat_update'&&hhmmToMin(x.start)<=minute)
        .sort((a,b)=>hhmmToMin(a.start)-hhmmToMin(b.start)).at(-1);
      const lastKnown=String(observed?.location||meetingRecord.location||'地点未确认').slice(0,40);
      const postChat=messagesOf(p.id,c.id).filter(m=>m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'&&!isChatArtifact(m))
        .filter(m=>{const at=Date.parse(m.created_at);return Number.isFinite(at)&&at>originalFinish&&at<=Date.now();})
        .slice(-12);
      const latestChatAt=postChat.at(-1)?.created_at||meetingRecord.ended_at;
      const chatEvidence=postChat.map(m=>
        '['+chatClockLabel(m.created_at)+' '+(m.sender==='user'?p.name:c.name)+'] '+
        String(m.text||'').replace(/\s+/g,' ').slice(0,200)).join('\n');
      const realTurns=(meetingRecord.entries||[]).filter(m=>['user','ai'].includes(m?.sender))
        .slice(-8).map(m=>
          '['+String(m.created_at||'').slice(0,19)+' '+(m.sender==='user'?p.name:c.name)+'] '+
          String(m.text||'').replace(/\s+/g,' ').slice(0,260)).join('\n');
      const digest=String(meetingRecord.ai_summary||meetingRecord.summary||'').slice(0,600);
      await mainFlush();
      if(characterFrozen(p.id,c.id)||currentVoiceCall(p.id,c.id)||freezeEpoch(p.id,c.id)!==epoch||relation(p.id,c.id)?.mode==='meeting'||rec.post_meeting_id!==meetingId)return rec;
      rec.post_meeting_attempted_at=stamp();
      try{
        const rules='你是角色个人日程规划器。按照已经发生的面对面见面、之后的手机聊天，以及角色独立的工作与生活，重排今天剩下尚未发生的日程。'+
          '见面已于 '+fmtHHMM(originalFinish)+' 结束，最近一次确认的地点是「'+lastKnown+'」。'+
          (isDelayed?'现在已是 '+fmtHHMM(anchor)+'；中间未记录的行动属于未知，不得声称已证实角色这几小时始终停留在见面地点，也不得把模拟生活冒充亲历事实。':'见面刚刚结束，后续移动必须有合理的步行、交通或工作衔接。')+
          '已说出的计划不等于真的完成；明确取消的计划不应执行。没有发生的约会不能当作事实。'+
          '合理安排角色自己的工作、补给、休息或社交，不得让角色永远停在见面场景，也不要全天围绕对方打转。'+
          '首段从 '+planFrom+' 开始，按实际可用时间给出1至4段，连续覆盖至当天24:00（23:59亦可），不安排次日。移动所需的时间要写进日程，不要瞬移。它们属于安排；角色可改变计划。独立低影响且可执行的活动可附 execute:true，任何共同约会或重大事件不得标记执行。'+
          '只输出JSON：{"slots":[{"start":"HH:MM","end":"HH:MM","location":"地点","status":"简短状态","activity":"具体行为","scene":"第三人称画面"}],"elapsed":[]}。'+(canCatchUp?'elapsed 可补演 '+minToHHMM(elapsedFrom)+' 至 '+minToHHMM(minute)+' 内尚未记录的少量独立低影响日常，字段同 slots。不得代替玩家行动，不得新增共同经历、重大事件或承诺；明确区分模拟和见证，移动交代合理衔接，可留白。':'elapsed 必须为空。')+(remoteContext(relation(p.id,c.id),anchor)||'');
        const raw=await llm([{role:'system',content:rules},
          {role:'user',content:'角色：'+c.name+'；原作时期：'+c.version+'；原作资料：'+String(c.canon||'').slice(0,350)+
            '\n结束见面时间：'+chatClockLabel(originalFinish)+'；现在：'+chatClockLabel(anchor)+
            '\n见面摘要（如果是生成失败提示则不能作为事件依据）：'+digest+
            '\n【见面最后真实现场原文】\n'+(realTurns||'未取得现场原文')+
            '\n【见面结束后真正发生的手机聊天】\n'+(chatEvidence||'尚无后续聊天')+
            '\n请据此推演今后日程，明确区分亲历事实、谈话计划及合理推测。'}],
          {json_mode:true,profile:p,character:c,mode:'surveillance',entry_point:'surveillance_after_meeting',surveillanceOnly:manualFutureOnly,background:true,temperature:0.35,max_tokens:2048});
        const result=JSON.parse(raw);
        const rows=Array.isArray(result?.slots)?result.slots:[];
        if(!rows.length)throw Error('见面后日程生成未提供有效时间段');
        // Ignore obsolete replies if a new meeting began while the model was busy.
        const fresh=getOrInitSurveillance(p,c,localDateStr(anchor));
        if(fresh!==rec||requestedWorld!==worldRevision(p)||characterFrozen(p.id,c.id)||currentVoiceCall(p.id,c.id)||freezeEpoch(p.id,c.id)!==epoch||(relation(p.id,c.id)?.remote?.revision||0)!==remoteRevision||relation(p.id,c.id)?.mode==='meeting'||localDateStr(anchor)!==localDateStr()||
          rec.post_meeting_id!==meetingId||rec.post_meeting_anchor!==meetingAnchor)return rec;
        let cursor=manualFutureOnly?Math.max(minute,hhmmToMin(fmtHHMM(Date.now()))):minute;
        const actualStart=cursor;
        if(cursor>=last)return rec;
        const planned=[];
        for(const row of rows.slice(0,5)){
          if(!row||typeof row!=='object')continue;
          const endRaw=row.end==='24:00'?last:strictLifeMinute(row.end);
          if(!Number.isFinite(endRaw)||endRaw<=cursor)continue;
          const end=Math.min(last,endRaw);
          const loc=String(row.location||lastKnown).trim().slice(0,30)||lastKnown;
          if(incompatibleCharacterSlot(c,row))continue;
          planned.push(markLifePlan(p,c,{
            id:'slot_replanned_'+meetingId+'_'+planned.length+'_'+cursor,
            start:minToHHMM(cursor),end:minToHHMM(end),location:loc,
            status:String(row.status||'调整后行程').slice(0,16),
            activity:String(row.activity||'根据实际见面调整后续安排').slice(0,90),
            scene:String(row.scene||'后续日程根据最新互动重新安排。').slice(0,170),
            source:'meeting_shift',meeting_id:meetingId,is_planned:true
          },row,anchor));
          cursor=end;
          if(cursor>=last)break;
        }
        if(!planned.length)throw Error('见面后日程没有可用的未来时间段');
        if(cursor<last)planned[planned.length-1].end='23:59';
        // Keep actual chat-derived locations authoritative even if the future
        // planner generated an incompatible location for the same minute.
        const known=rec.slots.filter(x=>['chat_update','meeting','life_simulation'].includes(x.source));
        const confirmed=manualFutureOnly?known.flatMap(s=>hhmmToMin(s.start)<actualStart?
          [hhmmToMin(s.end)>actualStart?{...s,end:minToHHMM(actualStart)}:s]:[]):elapsedLifeRows(known,minute);
        const elapsed=canCatchUp?acceptSimulatedElapsed(p,c,rec,result.elapsed,elapsedFrom,minute,'meeting_'+meetingId):[];
        rec.slots=overlayActualSlots(overlayActualSlots(rec.slots,[...elapsed,...planned]),confirmed);
        if(canCatchUp)rec.post_meeting_simulated_at=stamp();
        rec.engine='live';rec.world_revision=requestedWorld;
        rec.post_meeting_planned_at=stamp();
        rec.post_meeting_evidence_at=latestChatAt;
        rec.post_meeting_retry_at=0;
        rec.post_meeting_attempts=0;
        rec.updated_at=stamp();
        clearBgError(p.id,c.id,'surveillance');
        save();
      }catch(e){
        // Do not silently freeze at "just ended meeting" for the entire day.
        const stillCurrent=getOrInitSurveillance(p,c,localDateStr(anchor));
        if(stillCurrent===rec&&requestedWorld===worldRevision(p)&&!characterFrozen(p.id,c.id)&&!currentVoiceCall(p.id,c.id)&&freezeEpoch(p.id,c.id)===epoch&&(relation(p.id,c.id)?.remote?.revision||0)===remoteRevision&&relation(p.id,c.id)?.mode!=='meeting'&&localDateStr(anchor)===localDateStr()&&rec.post_meeting_id===meetingId&&rec.post_meeting_anchor===meetingAnchor){
          const attempts=Math.min(8,Number(rec.post_meeting_attempts||0)+1);
          rec.post_meeting_attempts=attempts;
          rec.post_meeting_retry_at=Date.now()+Math.min(20*60000,(2**Math.min(attempts-1,4))*2*60000);
          rec.updated_at=stamp();
          recordSurveillanceFailure(p,c,rec,e,manualFutureOnly?'continue':'after_meeting');
        }
      }
      return rec;
    })();
    pendingPostMeetingPlans.set(key,task);
    try{return await task}finally{if(pendingPostMeetingPlans.get(key)===task)pendingPostMeetingPlans.delete(key)}
  }
  function activeSlotIndex(slots,minute){
    for(let i=slots.length-1;i>=0;i--)if(hhmmToMin(slots[i].start)<=minute&&minute<=hhmmToMin(slots[i].end))return i;
    return -1;
  }
  function overlayActualSlots(base,actual){
    let result=base.slice();
    for(const observed of actual){
      const start=hhmmToMin(observed.start),end=hhmmToMin(observed.end);
      if(end<start)continue;
      const next=[];
      for(const slot of result){
        const a=hhmmToMin(slot.start),b=hhmmToMin(slot.end);
        if(b<=start||a>=end){next.push(slot);continue;}
        if(a<start)next.push({...slot,end:observed.start});
        if(b>end)next.push({...slot,id:slot.id+'_after_'+observed.end,start:observed.end});
      }
      next.push(observed);result=next.sort((a,b)=>hhmmToMin(a.start)-hhmmToMin(b.start));
    }
    return result;
  }
  // An accepted outgoing phone message is evidence of wakefulness, not a claim
  // that the character slept until the planned end or will remain awake forever.
  function isSleepingSlot(slot){
    if(!slot||['meeting','chat_update'].includes(slot.source))return false;
    const status=String(slot.status||''),activity=String(slot.activity||''),scene=String(slot.scene||'');
    const actual=/(?:熟睡|深眠|浅眠|睡眠|沉睡|已入睡|正在睡|睡着|已睡|安睡|\basleep\b|\bsleeping\b|\bdeep sleep\b|\bslumber\b)/i;
    const preparing=/(?:准备(?:入睡|睡觉)|睡前|即将入睡|打算睡|\bprepar(?:e|ing) (?:to sleep|for bed)\b|\bgetting ready for bed\b)/i;
    if(actual.test(status))return true;
    if(preparing.test(status)||preparing.test(activity))return false;
    return actual.test(activity)||actual.test(scene);
  }
  function wakeSlotFromMessage(slots,hhmm,characterName,makeId){
    const minute=hhmmToMin(hhmm),idx=activeSlotIndex(slots,minute);
    if(idx<0||!isSleepingSlot(slots[idx]))return false;
    const old=slots[idx];
    const observed={...old,id:makeId(),start:hhmm,status:'已醒来发消息',activity:'已醒来查看并发送手机消息，尚未确认再次入睡',scene:characterName+'已经发出手机消息，原先的睡眠安排被打断。',source:'chat_update'};
    delete observed.is_planned;delete observed.is_unconfirmed;delete observed.is_simulated;delete observed.simulation_at;delete observed.simulation_receipt;delete observed.simulation_plan_at;delete observed.simulation_epoch;
    if(hhmmToMin(old.start)<minute)slots.splice(idx,1,{...old,end:hhmm},observed);
    else slots.splice(idx,1,observed);
    return true;
  }
  function reconcilePhoneActivity(pid,cid,at=Date.now()){
    const p=db.profiles.find(x=>x.id===pid),c=byId.get(cid);
    if(!p||!c||relation(pid,cid)?.mode==='meeting')return;
    const rec=getOrInitSurveillance(p,c,localDateStr(at));
    if(wakeSlotFromMessage(rec.slots,fmtHHMM(at)||'12:00',c.name,()=> 'slot_chat_'+uid()))rec.updated_at=stamp();
  }
  function chatClockLabel(ts){
    const d=new Date(ts??Date.now());
    if(!Number.isFinite(d.getTime()))return '时间未知';
    return localDateStr(d.getTime())+' '+fmtHHMM(d.getTime());
  }
  // This is a time-anchor for content, not a time-of-day keyword ban.
  // In particular, future-night talk must not automatically become a "go to bed now" reply.
  function chatTemporalTopicHint(history,now=Date.now()){
    const hour=new Date(now).getHours();
    if(hour<5||hour>=18)return '';
    const recent=(history||[]).slice(-12).filter(m=>m.engine!=='recalled'&&!m.recalled).map(m=>String(m.text??'')).join(' ');
    if(!/(?:今晚|今夜|晚上|夜里|晚安|梦里|做梦|梦见|梦到|睡觉|洗漱|钻被窝|上床|休息)/.test(recent))return '';
    const lastUsers=(history||[]).slice(-5).filter(m=>m.sender==='user'&&m.engine!=='recalled').map(m=>String(m.text??'')).join(' ');
    const explicitlyRestingNow=/(?:我现在|现在就|这会儿|我先|我要|我准备|马上|立刻|刚好).{0,10}(?:睡觉|睡了|睡一觉|午睡|睡午觉|睡午觉了|睡午觉啦|休息|眯一会)|(?:我去睡了|我去睡觉|困得不行|要睡了)/.test(lastUsers);
    return '\n【白天讨论夜晚·情境校准】最近的短信涉及晚上、梦境或睡眠话题，但现在仍是'+(hour<12?'上午':'下午')+'。这些是谈论中的时间，不表示对方已经准备立刻睡觉或当前已经入夜。'+(explicitlyRestingNow?'对方最近可能明确提到当前要休息；可以尊重并自然回应，但不要把下午误写成夜晚。':'对方没有明确表示此刻要睡：不要把话题当作睡前告别，不要直接催其现在洗漱、钻被窝或以“晚安”结束当前聊天。可以自然说“今晚再说”“晚上做个好梦”，但必须保持时间指向正确。');
  }
  // M10: background outreach must respect the phone owner's local night and
  // an explicit recent request to sleep. This is a send gate, not an AI hint:
  // the model cannot override it by narrating a different time of day.
  // Manual "trigger now" is a deliberate user action and bypasses quiet hours.
  function proactiveQuietReason(history,now=Date.now(),manual=false){
    if(manual)return '';
    const hour=new Date(now).getHours();
    if(hour>=23||hour<8)return 'overnight-quiet-hours';
    const rows=(Array.isArray(history)?history:[]).filter(m=>
      m&&m.sender==='user'&&m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'&&
      Number.isFinite(Date.parse(m.created_at)));
    const last=rows.at(-1);
    if(!last)return '';
    const latest=Date.parse(last.created_at);
    if(latest>now+60000||now-latest>4*3600000)return '';
    const grouped=rows.slice(-12).filter(m=>latest-Date.parse(m.created_at)<=15*60000&&
      Date.parse(m.created_at)<=latest).map(m=>String(m.text||''));
    const tail=String(last.text||'');
    if(/(?:醒了|起床了|睡醒了|不睡了|还没睡|我不困|i(?:'| a)?m awake|woke up)/i.test(tail))return '';
    if(grouped.some(s=>/(?:准备.{0,8}(?:睡|躺平)|(?:我|先|要|去|准备|打算).{0,6}(?:睡觉|睡了|睡一觉|大睡|休息|补觉)|(?:晚安|good ?night|going to bed|off to bed|going to sleep|need some sleep|我困了|睡不动了))/i.test(s)))
      return 'recent-explicit-sleep';
    return '';
  }
  // A conservative last-resort rejection for obviously impossible
  // "it's noon / the sun is overhead" assertions during deep night.
  // Do not rewrite AI text: suppress that proactive turn instead.
  function proactiveTimeContradiction(text,now=Date.now()){
    if(new Date(now).getHours()>=5)return false;
    return /(?:太阳.{0,10}(?:升到头顶|升到正头顶|晒屁股|已经当空|正当空)|(?:都|已经|这都|现在|马上|快)(?:.{0,5})(?:大中午|中午了|早上了|上午了|天亮了)|大白天了|早上好|good morning|good afternoon)/i.test(String(text||''));
  }
  // Transport-only metadata; saved dialogue and retrieval text stay unchanged.
  function phoneHistoryStamp(row,previous){
    const at=Date.parse(row?.created_at||''),before=Date.parse(previous?.created_at||'');
    if(!Number.isFinite(at))return '【短信发送时间：未知】\n';
    let gap='';
    if(Number.isFinite(before)&&at>=before){
      const minutes=Math.floor((at-before)/60000),dayChanged=localDateStr(at)!==localDateStr(before);
      if(dayChanged||minutes>=60)gap='；'+(dayChanged?'跨日期；':'')+'距上一条 '+minutes+' 分钟';
    }
    return '【短信发送时间：'+chatClockLabel(at)+gap+'】\n';
  }
  function phoneHistoryContinuity(history,now){
    const rows=(history||[]).filter(m=>m&&!m.recalled&&m.engine!=='recalled'&&Number.isFinite(Date.parse(m.created_at||''))&&Date.parse(m.created_at)<=now);
    const gaps=[];
    for(let i=1;i<rows.length;i++){
      const from=Date.parse(rows[i-1].created_at),to=Date.parse(rows[i].created_at);
      if(to<from)continue;
      const minutes=Math.floor((to-from)/60000),crossDay=localDateStr(from)!==localDateStr(to);
      if(crossDay||minutes>=60)gaps.push({from,to,minutes,crossDay});
    }
    const lastGap=gaps.at(-1),last=rows.at(-1);
    const latest=last?'最后一条可核对的历史短信发送于 '+chatClockLabel(last.created_at)+'。':'没有可核对的历史短信时间。';
    const boundary=lastGap?'最近一次明确的对话间隔：'+chatClockLabel(lastGap.from)+' → '+chatClockLabel(lastGap.to)+'，相隔 '+lastGap.minutes+' 分钟'+(lastGap.crossDay?'（跨日期）':'')+'。不把这个间隔两端的消息视作连续几分钟内发生的交谈。':'';
    return '\n【短信时间与事实核对】'+latest+boundary+
      '每条短信前的【短信发送时间】为应用附加的可信元数据，不是说话者正文，也不是话题中所述事件的发生时间；不要在气泡里输出这些标签。根据各条消息自己的发送日期理解“昨天/今天/刚刚/明天”，按当前回复时钟理解现在。一个旧话题可以在第二天继续讨论，最近回复的时间不能证明旧事件刚发生。消息时间戳只证明这条消息在何时发出，不证明消息内描述的事件确实在那一刻发生。角色之前的台词、估计或误解不是系统事实。若对方纠正时间、地点或其他事实，先重新核对原始消息与可信元数据；有证据时自然承认并修正自己先前的错误，证据不足时保留不确定性或自然询问，不虚构时间戳，不为维持面子而把先前错误当证据，不把正常纠正默认理解为狡辩或操控。可以坚持有明确证据的观点，保留原作性格、自主性和幽默，不必无条件同意，也不必每次道歉。';
  }
  function chatClockContext(history,now=Date.now()){
    const d=new Date(now),offset=-d.getTimezoneOffset(),sign=offset>=0?'+':'-',abs=Math.abs(offset);
    const zone='UTC'+sign+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0');
    const hours=d.getHours(),period=hours<5?'凌晨':hours<12?'上午':hours<18?'下午':'晚上';
    const last=[...history].reverse().find(m=>m.sender==='user'&&!m.recalled&&m.engine!=='recalled'&&Number.isFinite(Date.parse(m.created_at))&&Date.parse(m.created_at)<=now);
    const previous=last?'最近一条用户消息实际发送于 '+chatClockLabel(last.created_at)+'，距现在约 '+Math.max(0,Math.floor((now-Date.parse(last.created_at))/60000))+' 分钟。':'';
    return '\n【本次手机回复的当前时间 · 事实优先级最高】'+chatClockLabel(now)+'（'+period+'，'+zone+'，应用本地时钟）。'+previous+'现实时钟与用户最新的明确行动决定当前状态；历史聊天中的“今晚、晚安、睡觉、做梦”仅表示说话时的内容，不是现在已经入夜或正在睡觉的证据。绝不因为当前话题在谈将来的晚上，就把现在改写成夜晚、催对方立即入睡或提前结束对话。只有对方当前明确表示现在要睡/休息、或角色明说是提前祝福时，才在白天自然使用睡前告别。发送前默默检查时间指向：讨论未来的夜晚与此刻的白天必须区分；不要机械报时，不要输出时间元数据，也不要把现实日期改变为原作年份。'+chatTemporalTopicHint(history,now)+phoneHistoryContinuity(history,now);
  }
  const syncSurveillanceFromChat=(p,c,userRows,aiText,at=Date.now(),replyRows=[])=>{
    const txt=String(aiText||'').trim();
    if(!txt||relation(p.id,c.id)?.mode==='meeting')return;
    const newLoc=txt.split(/\s+\/\s+|\|\|\||\n/).map(locationFromReport).filter(Boolean).at(-1);
    if(!newLoc||incompatibleCharacterSlot(c,{location:newLoc}))return;
    const rec=getOrInitSurveillance(p,c,localDateStr(at));
    const nowHHMM=fmtHHMM(at)||'12:00',nowMin=hhmmToMin(nowHHMM),idx=activeSlotIndex(rec.slots,nowMin);
    if(idx<0)return;
    const slot=rec.slots[idx];
    if(slot.location===newLoc&&slot.source==='chat_update')return;
    const observed={...slot,id:'slot_chat_'+uid(),start:nowHHMM,location:newLoc,status:'聊天动态同步',activity:`在「${newLoc}」活动（角色亲自提及）`,scene:`${c.name}在消息里提到此刻身处「${newLoc}」。`,source:'chat_update'};
    const sourceRows=replyRows.filter(x=>locationFromReport(x.text)===newLoc);
    delete observed.memory_source_refs;
    if(sourceRows.length)observed.memory_source_refs=sourceRows.map(memorySourceRef);
    // A direct current-location report is new evidence, not the prior forecast.
    delete observed.is_planned;delete observed.is_unconfirmed;delete observed.meeting_id;delete observed.is_simulated;delete observed.simulation_at;delete observed.simulation_receipt;delete observed.simulation_plan_at;delete observed.simulation_epoch;
    if(hhmmToMin(slot.start)<nowMin)rec.slots.splice(idx,1,{...slot,end:nowHHMM},observed);
    else rec.slots.splice(idx,1,observed);
    rec.updated_at=stamp();
  };
  const appointmentPlanningEvidence=(p,c,dateStr)=>{
    const chat=messagesOf(p.id,c.id).filter(m=>m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'&&!isChatArtifact(m));
    const target=new Date(dateStr+'T12:00:00').getTime();
    const relevant=/约|见面|见你|碰面|接你|接我|咖啡|电影|吃饭|晚饭|午饭|烧烤|火锅|约会|见(?:一面|一见)|meet|date|dinner|lunch|movie|coffee|tomorrow|明天|后天|周末|星期|下周/i;
    const dated=/点半?|[0-2]?\d:\d\d|明天|后天|今天|今晚|周末|星期|下周|月\d{1,2}日|\d{1,2}号|约好|定好|确定|不见不散|meet|tomorrow/i;
    const matches=[];
    chat.forEach((m,i)=>{
      const when=Date.parse(m.created_at);
      if(Number.isFinite(when)&&when<=target+12*3600000&&target-when<=31*86400000&&relevant.test(m.text)&&dated.test(m.text))matches.push(i);
    });
    const selected=new Set();
    for(const i of matches.slice(-12))for(let j=Math.max(0,i-2);j<Math.min(chat.length,i+4);j++)selected.add(j);
    return [...selected].sort((a,b)=>a-b).slice(-28).map(i=>{
      const m=chat[i];return '['+chatClockLabel(m.created_at)+'] '+(m.sender==='user'?p.name:c.name)+'：'+String(m.text||'').slice(0,130);
    }).join('\n').slice(-3500);
  };
  const pendingDailyLife=new Map();
  const surveillanceFailureKey=error=>String(error?.retry_context?.id||error?.updated_at||'');
  function recordSurveillanceFailure(p,c,rec,error,operation){
    const labels={daily:'每日监控行踪生成',after_meeting:'见面后日程重排',continue:'继续生成今日日程'};
    const apiError=error?.apiError||{
      error_code:error instanceof SyntaxError?'INVALID_STRUCTURED_JSON':'INVALID_SURVEILLANCE_PLAN',
      title:'监控日程生成失败',
      message:error instanceof SyntaxError?'模型返回的日程无法读取，已保留原有记录。':String(error?.message||'未收到有效日程。')
    };
    const saved=recordBgError(p.id,c.id,'surveillance',{...apiError,task_label:labels[operation]},{
      id:'surv_failure_'+uid(),date:rec.date,operation,meeting_id:rec.post_meeting_id||'',
      anchor:rec.post_meeting_anchor||'',freeze_epoch:freezeEpoch(p.id,c.id),
      remote_revision:relation(p.id,c.id)?.remote?.revision||0
    });
    rec._lastApiError={...apiError,...saved};
  }
  async function retrySurveillanceFailure(p,c,date,failureKey){
    if(date!==localDateStr())return '这次日程不是今天的，不能重新生成。';
    const key=pairKey(p.id,c.id),error=db.bgErrors?.[key]?.surveillance;
    const errorAt=Date.parse(error?.updated_at||'');
    if(!error||!failureKey||surveillanceFailureKey(error)!==failureKey||!Number.isFinite(errorAt)||localDateStr(errorAt)!==date)return '这次失败记录已更新，不会重复生成。';
    if(error.error_code==='UPSTREAM_OAUTH_REQUIRED')return '请先在终端修复上游认证。';
    const rec=db.surveillance?.[key]?.byDate?.[date];
    if(!rec)return '没有找到这次失败对应的日程。';
    const retry=error.retry_context,rel=relation(p.id,c.id);
    if(retry?(retry.date!==date||retry.meeting_id!==(rec.post_meeting_id||'')||retry.anchor!==(rec.post_meeting_anchor||'')||
      retry.freeze_epoch!==freezeEpoch(p.id,c.id)||retry.remote_revision!==(rel?.remote?.revision||0)):
      (Date.parse(rec.post_meeting_anchor||'')>errorAt)){
      return '见面或角色状态已变更，不会重试旧日程。';
    }
    const availability=manualLifeState(p,c,rec);
    if(!availability?.available)return availability?.reason||'暂时无法重试。';
    // Never re-run a meeting or chat operation. Older records only support a
    // future continuation when they have a meeting anchor; never infer a past.
    const operation=retry?.operation||(rec.post_meeting_anchor?'after_meeting':'daily');
    if(operation==='daily'&&!rec.post_meeting_id)await ensureLiveSurveillance(p,c,true,date,false,false);
    else await continueTodayLife(p,c,date);
    return '';
  }
  function surveillanceRecovery(p,c,rec){
    if(!rec||rec.date!==localDateStr()||pub().mode!=='live'||characterFrozen(p.id,c.id)||
      relation(p.id,c.id)?.mode==='meeting'||currentVoiceCall(p.id,c.id))return null;
    const error=db.bgErrors?.[pairKey(p.id,c.id)]?.surveillance;
    const errorAt=Date.parse(error?.updated_at||'');
    const bg=Number.isFinite(errorAt)&&localDateStr(errorAt)===rec.date?error:null;
    const hasAnchor=Boolean(rec.post_meeting_anchor&&rec.post_meeting_id);
    const realPlan=hasAnchor&&rec.slots.some(s=>String(s.id||'').startsWith('slot_replanned_'+rec.post_meeting_id+'_'));
    const now=Date.now(),minute=hhmmToMin(fmtHHMM(now));
    const brokenAnchor=hasAnchor&&!realPlan&&rec.slots.some(s=>s.meeting_id===rec.post_meeting_id&&provisionalMeetingSlot(s)&&hhmmToMin(s.end)>minute);
    if(!brokenAnchor&&!bg)return null;
    if(hasAnchor&&!db.meetings?.some(m=>m.id===rec.post_meeting_id&&m.profile_id===p.id&&m.character_id===c.id&&m.ended_at===rec.post_meeting_anchor&&m.entries?.some(e=>e.sender==='user')))return null;
    if(minute>=1437)return null;
    return {kind:hasAnchor?'after-meeting':'daily',failed:Boolean(bg||rec.post_meeting_attempts),available:true,after:Number((hasAnchor?rec.post_meeting_retry_at:rec.daily_surveillance_retry_at)||0)};
  }
  // Manual recovery is an explicit continuation, not a prerequisite to viewing
  // the monitor or dependent on a save having a specific error receipt format.
  function manualLifeState(p,c,rec,now=Date.now()){
    const key=pairKey(p.id,c.id),rel=relation(p.id,c.id);
    if(rec?.date!==localDateStr(now))return null;
    const blocking=pub().mode!=='live'?'请先在终端连接模型。':
      characterFrozen(p.id,c.id)?'角色当前已冻结。':
      rel?.mode==='meeting'?'请先结束当前见面。':
      currentVoiceCall(p.id,c.id)?'请先结束当前通话。':
      hhmmToMin(fmtHHMM(now))>=1439?'今天已接近结束，没有足够时间接续。':
      pendingDailyLife.has(key+'|'+rec.date)||pendingPostMeetingPlans.has(key)?'正在生成生活安排，请稍等。':'';
    const active=rec.slots[activeSlotIndex(rec.slots,hhmmToMin(fmtHHMM(now)))];
    const bg=db.bgErrors?.[key]?.surveillance,bgAt=Date.parse(bg?.updated_at||'');
    return {available:!blocking,reason:blocking,
      failed:Boolean(rec.post_meeting_attempts||rec.daily_surveillance_retry_at||Number.isFinite(bgAt)&&localDateStr(bgAt)===rec.date),
      incomplete:provisionalMeetingSlot(active)};
  }
  async function continueTodayLife(p,c,date){
    const now=Date.now();
    if(date!==localDateStr(now))return;
    const key=pairKey(p.id,c.id),ongoing=pendingDailyLife.get(key+'|'+date)||pendingPostMeetingPlans.get(key);
    if(ongoing)return await ongoing;
    const rec=getOrInitSurveillance(p,c,date);
    if(!manualLifeState(p,c,rec,now)?.available)return;
    return await ensureLiveSurveillance(p,c,true,date,true);
  }
  async function ensureLiveSurveillance(p,c,forceRefresh=false,targetDate='',manualFutureOnly=false,allowPastSimulation=true){
    const key=pairKey(p.id,c.id)+'|'+(targetDate||localDateStr());
    if(pendingDailyLife.has(key))return pendingDailyLife.get(key);
    const task=ensureLiveSurveillanceInner(p,c,forceRefresh,targetDate,manualFutureOnly,allowPastSimulation);pendingDailyLife.set(key,task);
    try{return await task;}finally{if(pendingDailyLife.get(key)===task)pendingDailyLife.delete(key);}
  }
  async function ensureLiveSurveillanceInner(p,c,forceRefresh=false,targetDate='',manualFutureOnly=false,allowPastSimulation=true){
    if(characterFrozen(p.id,c.id))return null;
    const today=localDateStr();
    const dStr=(targetDate&&/^\d{4}-\d{2}-\d{2}$/.test(targetDate))?targetDate:today;
    const rec=getOrInitSurveillance(p,c,dStr);
    delete rec._lastApiError;
    if(pub().mode!=='live'||dStr!==today)return rec;
    const worldStale=worldMonitorStale(p,rec);if(worldStale){if(!forceRefresh&&Number(rec.daily_surveillance_retry_at||0)>Date.now())return rec;manualFutureOnly=true;forceRefresh=true;}
    if(!manualFutureOnly&&advanceSurveillanceLife(p,c,rec))save();
    // Live meeting truth wins; re-generating a fake day while together is counterproductive.
    if(dStr===today&&(relation(p.id,c.id)?.mode==='meeting'||currentVoiceCall(p.id,c.id)))return rec;
    const errorAt=Date.parse(db.bgErrors?.[pairKey(p.id,c.id)]?.surveillance?.updated_at||'');
    const anchorAt=Date.parse(rec.post_meeting_anchor||'');
    const failedCurrentPlan=Number.isFinite(errorAt)&&localDateStr(errorAt)===today&&(!Number.isFinite(anchorAt)||errorAt>=anchorAt);
    if(!worldStale&&dStr===today&&rec.post_meeting_anchor&&rec.post_meeting_id){
      // Earlier versions saved a full-day "just ended meeting" placeholder even
      // when the replan model failed. Upgrade those saves without touching scenes.
      const oldPlan=rec.slots.some(x=>String(x.id||'').startsWith('slot_replanned_'+rec.post_meeting_id+'_'));
      if(!manualFutureOnly&&oldPlan&&!rec.post_meeting_planned_at){
        rec.post_meeting_planned_at=rec.updated_at||rec.post_meeting_anchor;
        rec.post_meeting_evidence_at=rec.post_meeting_anchor;
      }
      const meeting=(db.meetings||[]).find(x=>x.id===rec.post_meeting_id&&x.profile_id===p.id&&x.character_id===c.id);
      const now=Date.now(),lastPlan=oldPlan||surveillanceRecovery(p,c,rec)?.kind!=='after-meeting'?Date.parse(rec.post_meeting_planned_at||'')||0:0;
      // A visit to the monitor can initialize missing plans, but must not
      // retry a failed request or continually replan on new messages.
      const shouldInitialize=!lastPlan&&!failedCurrentPlan&&!rec.post_meeting_attempted_at&&!rec.post_meeting_attempts;
      const verifiedMeeting=meeting&&meeting.entries?.some(m=>m.sender==='user')&&
        Number.isFinite(Date.parse(meeting.ended_at||''))&&Date.parse(meeting.ended_at)<=now&&
        Date.parse(meeting.ended_at)===Date.parse(rec.post_meeting_anchor);
      if((manualFutureOnly?verifiedMeeting:meeting)&&(forceRefresh||shouldInitialize)){
        return await replanRemainingDayAfterMeeting(p,c,meeting,now,manualFutureOnly);
      }
      // Legacy/orphaned anchors cannot establish a past meeting; a deliberate
      // button press can still fill the future without using that missing evidence.
      if(!manualFutureOnly)return rec;
    }
    if(rec.engine==='live'&&!forceRefresh)return rec;
    if(!forceRefresh&&(failedCurrentPlan||rec.daily_surveillance_retry_at))return rec;
    await mainFlush();
    // Capture the current scene/ledger authority before a potentially slow model request.
    const authority=()=>JSON.stringify([worldRevision(p),freezeEpoch(p.id,c.id),currentVoiceCall(p.id,c.id)?.id||'',rec.live_override||null,rec.post_meeting_id||'',rec.post_meeting_anchor||'',relation(p.id,c.id)?.mode||'',relation(p.id,c.id)?.active_meeting_id||'',remoteContext(relation(p.id,c.id),Date.now())||'']);
    const requestedAuthority=authority(),requestedWorld=worldRevision(p),requestedAt=Date.now(),wasLive=rec.engine==='live';
    const catchUp=allowPastSimulation&&!manualFutureOnly&&dStr===today&&!rec.life_simulated_at,catchFrom=simulationFloor(p,c,requestedAt),catchTo=hhmmToMin(fmtHHMM(requestedAt));
    try{
      const appointmentEvidence=appointmentPlanningEvidence(p,c,dStr);
      const relSummary=relationshipBaselineSummary(p.id,c.id,p.name);
      const sys=`你是日程与世界线生成引擎。请为角色 ${c.name}（来源：${c.source} · ${c.version}，背景：${c.canon}）生成 ${dStr} 从 00:00 到 23:59 的完整一日生活足迹监控表（共 8 到 9 个连续时间段，无缝覆盖全天）。现实日历日期仅用于应用调度与记录；原作时期、人物年龄、历史事件与技术水平保持对应版本，不因现实年份改变。
要求：
1. 严密贴合 ${c.name} 的原作职业、性格与独立生活习惯，角色有自己的工作、同伴与日常，不要整天围着 ${p.name} 转（当前关系：${relSummary}）。
2. 每个时间段包含：start ("HH:MM"), end ("HH:MM"), location (具体地点，不超过14字), status (简短状态标签，4-6字), activity (正在做的事，不超过16字), scene (极具画面感的第三人称现场微描写，35-70字，描写环境光影、小动作或神态，严禁使用任何 emoji)。
3. 只输出 JSON 对象，格式严格为：{"slots":[{"start":"00:00","end":"07:00","location":"...","status":"...","activity":"...","scene":"..."}]}`;
      const remoteRule=remoteContext(relation(p.id,c.id),Math.min(Date.now(),Date.parse(dStr+'T23:59:59')||Date.now()));
      const appointmentRules=(remoteRule?'\n'+remoteRule+'\n若目标时段仅限线上，不安排与玩家实际见面、共同出行或虚构共同经历。':'')+'\n已确认的约会优先于普通日程。根据以下带日期的短信往来判断双方是否明确同意，只有已经相互确认、日期匹配的安排才预留相应时间和往返交通；单方面建议、模糊邀约、已经取消的约定不能写成真实计划。必须区分发送日的“明天”与目标日。约好不代表已经发生，实际见面会覆盖计划。';
      const executeRule='\n独立低影响、时间尚未到达且可灵活执行的活动可附 execute:true；预约、玩家共同活动、重大结果不得标记执行。执行时真实见面、通话、冻结优先，允许中断。';
      const simulationRule=catchUp?'\n可另返回 elapsed 数组，字段同 slots，独立低影响虚拟日常补演范围仅 '+minToHHMM(catchFrom)+' 至 '+minToHHMM(catchTo)+'，允许留白。只写角色个人行为，不得编造玩家参与、共同经历、重大事件或承诺；不得与实际记录冲突。':'\nelapsed 必须为空。';
      const start=fmtHHMM(requestedAt);
      const provisional=rec.slots[activeSlotIndex(rec.slots,hhmmToMin(start))];
      const lastKnown=provisionalMeetingSlot(provisional)||worldStale&&['meeting','chat_update','life_simulation'].includes(provisional?.source)?String(provisional?.location||'').slice(0,40):'';
      const continuation='你是 '+c.name+'（'+c.source+' · '+c.version+'；'+c.canon+'）的日程规划器。只规划今天 '+start+' 到 23:59 尚未发生的日程。过去未记录的行动保持未知，不补写，不能把计划描述成已经发生。'+
        (lastKnown?'上次记录的地点是「'+lastKnown+'」，不是当前地点；不要假定角色还在这里。':'')+(worldStale?'世界规则刚发生变化；首段体现角色注意到身体或环境的真实变化，当前及后续不再沿用已解除的异常；不重写过去，不凭空移动。':'')+
        '按角色自身的生活和原作身份合理安排工作、交通与休息。用 JSON 格式 {"slots":[{"start":"HH:MM","end":"HH:MM","location":"地点","status":"状态","activity":"具体活动","scene":"第三人称描写"}],"elapsed":[]}。返回 1 至 5 个连续时段，首段从 '+start+' 开始，末段覆盖 23:59。';
      const out=await llm([{role:'system',content:(manualFutureOnly?continuation:sys)+appointmentRules+simulationRule+executeRule},{role:'user',content:`目标日期 ${dStr}；可供核对的邀约上下文（不一定已经确认）：\n${appointmentEvidence||'无可核对的约会证据'}\n请生成 ${c.name} 的${manualFutureOnly?'今日剩余日程':'全天足迹'} JSON。`}],{json_mode:true,profile:p,character:c,mode:'surveillance',entry_point:'surveillance',worldDate:dStr,surveillanceOnly:manualFutureOnly||!allowPastSimulation,background:!forceRefresh});
      const parsed=JSON.parse(out);
      // Do not apply an obsolete schedule after a new encounter, freeze, restore or date rollover.
      if(characterFrozen(p.id,c.id)||getOrInitSurveillance(p,c,dStr)!==rec||requestedAuthority!==authority()||dStr===today&&(localDateStr()!==today||relation(p.id,c.id)?.mode==='meeting'))return rec;
      if(!Array.isArray(parsed?.slots)||parsed.slots.length<(manualFutureOnly?1:5)||parsed.slots.some(s=>!s||typeof s!=='object'))throw Error('日程未返回足够的有效时间段');
      if(manualFutureOnly){
        const cutoff=Math.max(hhmmToMin(fmtHHMM(requestedAt)),hhmmToMin(fmtHHMM(Date.now())));
        if(cutoff>=1439)return rec;
        let cursor=cutoff;
        const future=[];
        for(const row of parsed.slots.slice(0,5)){
          const end=strictLifeMinute(row.end),location=String(row.location||'').trim().slice(0,24);
          if(!location||!Number.isFinite(end)||end<=cursor||incompatibleCharacterSlot(c,row))continue;
          future.push(markLifePlan(p,c,{id:'slot_manual_life_'+requestedAt+'_'+future.length,start:minToHHMM(cursor),end:minToHHMM(end),location,
            status:String(row.status||'后续计划').slice(0,12),activity:String(row.activity||'日常活动').slice(0,28),
            scene:String(row.scene||'').slice(0,160),source:'schedule',is_planned:true},row,Date.now()));
          cursor=end;
        }
        if(!future.length)throw Error('没有可用的后续生活安排');
        future[future.length-1].end='23:59';
        const past=rec.slots.flatMap(s=>hhmmToMin(s.start)<cutoff?
          [hhmmToMin(s.end)>cutoff?{...s,end:minToHHMM(cutoff)}:s]:[]);
        // Chat-confirmed position is retained as evidence, but its old
        // slot's provisional end does not mask the new forward schedule.
        rec.slots=[...past,...future];
        rec.engine='live';rec.world_revision=requestedWorld;rec.updated_at=stamp();
        delete rec.daily_surveillance_retry_at;delete rec.post_meeting_attempts;
        if(rec.post_meeting_id){rec.post_meeting_planned_at=rec.updated_at;rec.post_meeting_evidence_at=rec.updated_at;}
        clearBgError(p.id,c.id,'surveillance');save();
        return rec;
      }
      {
        const cutoff=dStr===today?hhmmToMin(fmtHHMM(requestedAt)):1439;
        const elapsed=wasLive?rec.slots.flatMap(s=>hhmmToMin(s.start)<cutoff?[hhmmToMin(s.end)>cutoff?{...s,end:minToHHMM(cutoff)}:s]:[]):[];
        const preserved=elapsedLifeRows(rec.slots.filter(s=>['meeting','chat_update','meeting_shift','life_simulation'].includes(s.source)),cutoff);
        const aiSlots=parsed.slots.slice(0,12).map((s,i)=>markLifePlan(p,c,{
          id:`slot_ai_${i+1}`,
          start:/^\d{2}:\d{2}$/.test(String(s.start||''))?String(s.start):'08:00',
          end:/^\d{2}:\d{2}$/.test(String(s.end||''))?String(s.end):'10:00',
          location:String(s.location||'日常地点').trim().slice(0,24),
          status:String(s.status||'日常动态').trim().slice(0,12),
          activity:String(s.activity||'日常活动').trim().slice(0,28),
          scene:String(s.scene||'').trim().slice(0,160),
          source:'schedule'
        },s,requestedAt));
        const simulation=catchUp?acceptSimulatedElapsed(p,c,rec,parsed.elapsed,catchFrom,catchTo,'day_'+dStr):[];
        rec.slots=overlayActualSlots(overlayActualSlots(overlayActualSlots(aiSlots.map(slot=>verifiedSlotForDisplay(c,slot)),elapsed),simulation),preserved);
        if(catchUp)rec.life_simulated_at=stamp();
        rec.engine='live';rec.world_revision=requestedWorld;
        delete rec.daily_surveillance_retry_at;
        rec.updated_at=stamp();
        clearBgError(p.id,c.id,'surveillance');
        save();
      }
    }catch(e){
      if(characterFrozen(p.id,c.id)||getOrInitSurveillance(p,c,dStr)!==rec||requestedAuthority!==authority()||localDateStr()!==today)return rec;
      rec.daily_surveillance_retry_at=Date.now()+2*60000;
      recordSurveillanceFailure(p,c,rec,e,manualFutureOnly?'continue':'daily');
    }
    return rec;
  }
  const buildSurveillancePayload=(p,c,requestedDate='')=>{
    const store=getSurveillanceStore(p,c);
    const today=localDateStr();
    const selDate=(requestedDate&&/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)&&requestedDate<=today)?requestedDate:today;
    const isToday=(selDate===today);
    const rec=getOrInitSurveillance(p,c,selDate);
    const availableDates=Object.keys(store.byDate).filter(d=>d<=today).sort((a,b)=>b.localeCompare(a));
    const nowHHMM=fmtHHMM(Date.now())||'12:00';
    const nowMin=hhmmToMin(nowHHMM);
    if(isToday&&advanceSurveillanceLife(p,c,rec))save();
    const current=isToday?getCurrentSurveillanceSlot(p,c):null;
    // The live meeting is an authoritative interval, not an extra event
    // appended alongside an incompatible generated schedule.
    const actualMeetingSlots=isToday&&current?.isMeetingLive?
      meetingSurveillanceSegments(p,c,selDate,Date.now()):[];
    // Current live scene is authoritative. Never display an old tentative itinerary
    // after the real meeting began as though that itinerary had already occurred.
    const visibleSlots=actualMeetingSlots.length?(()=>{
      const activeMid=relation(p.id,c.id)?.active_meeting_id||'';
      const first=actualMeetingSlots[0].start,cut=hhmmToMin(first);
      const before=rec.slots.filter(s=>s.meeting_id!==activeMid&&hhmmToMin(s.start)<cut)
        .map(s=>hhmmToMin(s.end)>cut?{...s,end:first}:s);
      return [...before,...actualMeetingSlots];
    })():rec.slots;
    const unlocked=[];
    let lockedCount=0;
    for(const rawSlot of visibleSlots){
      const staleCurrent=isToday&&worldMonitorStale(p,rec)&&hhmmToMin(rawSlot.start)<=nowMin&&hhmmToMin(rawSlot.end)>=nowMin&&!['meeting','chat_update','life_simulation'].includes(rawSlot.source);const s=witnessedSurveillanceSlot(p,c,staleCurrent?{...rawSlot,location:'地点待核实',status:'世界变化待同步',activity:'等待更新生活安排',scene:'',is_unconfirmed:true,source:'unverified'}:markProvisionalLocation(rawSlot));
      if(!isToday||hhmmToMin(s.start)<=nowMin){
        unlocked.push({
          ...s,
          isCurrent:Boolean(isToday&&current&&(current.isMeetingLive?s.source==='meeting'&&s.id===current.id:(s.id===current.id||(s.start===current.start&&s.location===current.location))))
        });
      }else{
        lockedCount++;
      }
    }
    const recentError=db.bgErrors?.[pairKey(p.id,c.id)]?.surveillance;
    const errorAt=Date.parse(recentError?.updated_at||'');
    const bgErr=Number.isFinite(errorAt)&&localDateStr(errorAt)===selDate?recentError:null;
    const apiErr=rec._lastApiError||null;
    delete rec._lastApiError;
    return {
      date:rec.date,
      today,
      isToday,
      availableDates,
      nowTime:nowHHMM,
      engine:rec.engine,
      characterId:c.id,
      characterName:c.name,
      current,
      unlockedSlots:unlocked.slice().reverse(),
      socialEvents:squareDailyEvents(p,c,selDate).filter(e=>Date.parse(e.at)<=Date.now()).slice(-30).reverse(),
      totalSlots:rec.slots.length,
      totalSlotsCount:rec.slots.length,
      lockedCount,
      recovery:isToday?surveillanceRecovery(p,c,rec):null,
      manualLife:isToday?manualLifeState(p,c,rec):null,
      bgError:isToday?bgErr:null,
      apiError:apiErr
    };
  };
  const computeIntimacyInfo=(p,c)=>{
    const rel=relation(p.id,c.id);
    const allMsgs=messagesOf(p.id,c.id).filter(m=>m.engine!=='recalled');
    const meetings=(db.meetings||[]).filter(x=>x.profile_id===p.id&&x.character_id===c.id);
    const boost=Number(rel?.affection_boost||0);
    const score=Math.min(100,Math.round(meetings.length*22+allMsgs.length*1.5+boost));
    if(score>=75){
      return {score,stage:'deep_love',label:'深陷偏爱 · 满心是你',desc:'角色已对你产生极深的情感依恋，日常行踪与思绪都会不自觉牵挂着你'};
    }
    if(score>=30){
      return {score,stage:'warming',label:'渐生熟稔 · 心有牵挂',desc:'角色保持着自己独立的工作与生活，但闲暇时会自然记起与你的对话'};
    }
    return {score,stage:'independent',label:'独立生活 · 自有天地',desc:'角色拥有独立完整的生活重心与日常，日记主要记录自身经历，不以你为生活核心'};
  };
  // M02 C-11: the surveillance ledger is partly a schedule, not a camera.
  // An AI-imagined itinerary (including legacy rows without an is_planned
  // marker) must never become a factual diary entry merely because it is in
  // the past. Only explicit face-to-face and chat-observed rows are evidence.
  const isDiaryObservedSlot=slot=>
    Boolean(slot)&&!slot.is_planned&&!slot.is_unconfirmed&&
    (slot.source==='meeting'||slot.source==='chat_update');
  const diarySourceEvidence=(p,c,dateStr,survRec)=>{
    const created=Date.parse(relation(p.id,c.id)?.diary_created_at||'');
    const floor=Number.isFinite(created)&&localDateStr(created)===dateStr?hhmmToMin(fmtHHMM(created)):0;
    const all=(Array.isArray(survRec?.slots)?survRec.slots:[]).filter(s=>s&&hhmmToMin(s.start)>=floor);
    const end=Date.parse(offsetDateStr(dateStr,1)+'T00:00:00')-1;
    const projection=memoryProjection(p.id,c.id,Number.isFinite(end)?end:Date.now());
    // Check a delayed generation against the current archive too. A later
    // withdrawal or edit may invalidate earlier evidence, but must not appear
    // as a correction on a day before the player actually made it.
    const current=memoryProjection(p.id,c.id);
    const usable=m=>projection.valid(m)&&current.valid(m);
    const slots=all.filter(s=>!s.memory_source_refs||(memoryRefsValid(s.memory_source_refs,projection)&&memoryRefsValid(s.memory_source_refs,current)));
    // Archived full-session prose is a summary, not a footprint witness.
    // The exact surviving meeting turns are supplied in their own section.
    const actual=slots.filter(isDiaryObservedSlot).map(s=>s.source==='meeting'&&s.meeting_id?{...s,scene:''}:s);
    const meetingRecords=(db.meetings||[]).filter(m=>m.profile_id===p.id&&m.character_id===c.id&&Array.isArray(m.entries))
      .map(m=>{
        const entries=m.entries.flatMap(e=>{
          const source=projection.primary.get(e.id),at=Date.parse(source?.created_at||'');
          return Number.isFinite(at)&&localDateStr(at)===dateStr&&(!Number.isFinite(created)||at>=created)&&
            usable(source)&&String(e.text)===String(source.text)?[{id:e.id,sender:source.sender,text:source.text,created_at:source.created_at}]:[];
        });
        const lastPlace=(m.location_history||[]).filter(x=>x.at&&localDateStr(x.at)===dateStr).at(-1)?.location;
        const closedSameDay=m.started_at&&(m.ended_at||m.finished_at)&&localDateStr(m.started_at)===dateStr&&localDateStr(m.ended_at||m.finished_at)===dateStr;
        return {entries,location:lastPlace||(closedSameDay?m.location:'')};
      }).filter(m=>m.entries.some(e=>e.sender==='user'));
    const messages=messagesOf(p.id,c.id).filter(m=>m.created_at&&localDateStr(m.created_at)===dateStr&&
      usable(m)&&(!Number.isFinite(created)||Date.parse(m.created_at)>=created))
      .map(projection.evidence);
    const ownLife=slots.filter(s=>s?.source==='life_simulation'&&s.is_simulated===true&&!s.is_planned&&!s.is_unconfirmed&&s.simulation_receipt);
    const socialEvents=squareDailyEvents(p,c,dateStr).filter(e=>!Number.isFinite(created)||Date.parse(e.at)>=created);
    const chatCorrections=projection.currentCorrections.filter(x=>current.valid(x.source)&&
      [dateStr,offsetDateStr(dateStr,-1)].includes(localDateStr(Date.parse(x.at)))&&
      (!Number.isFinite(created)||Date.parse(x.at)>=created)).slice(-4).map(x=>({id:x.source.id,at:x.at,text:x.text,priorImpression:x.priorImpression}));
    const manualCorrections=(db.episodicMemories||[]).filter(m=>m.profile_id===p.id&&m.owner_id===c.id&&
      manualMemoryCorrection(m)&&memoryItemSourceValid(m,current)&&Date.parse(m.event_at)<=end&&
      (!Number.isFinite(created)||Date.parse(m.event_at)>=created)&&[dateStr,offsetDateStr(dateStr,-1)].includes(localDateStr(Date.parse(m.event_at))))
      .map(m=>({id:m.id,at:m.event_at,text:m.manual_correction_text||m.summary,priorImpression:false}));
    const corrections=[...chatCorrections,...manualCorrections].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).slice(-4);
    return {actual,meetingRecords,messages,ownLife,socialEvents,corrections};
  };
  const diaryExcerpt=(value,limit)=>String(value||'').replace(/\s+/g,' ').trim().slice(0,limit);
  const diaryRows=slots=>slots.map(s=>String(s.start||'')+'-'+String(s.end||'')+
    ' 【'+(diaryExcerpt(s.location,40)||'地点未知')+'】'+diaryExcerpt(s.activity,72)+
    (s.scene?'（'+diaryExcerpt(s.scene,150)+'）':'')).join('\n');
  // Keep examples across the day, rather than letting a full evening erase the morning.
  function diaryLifeSamples(slots){
    const ordered=[...slots].sort((a,b)=>hhmmToMin(a.start)-hhmmToMin(b.start));
    const count=Math.min(8,ordered.length);
    return count<=1?ordered:Array.from({length:count},(_,i)=>ordered[Math.round(i*(ordered.length-1)/(count-1))]);
  }
  // Reading archives never creates an entry or paid task.
  const ensureDiariesUpToDate=(p,c)=>({diaryStore:db.diaries?.[pairKey(p.id,c.id)]||{byDate:{}},newlyGenerated:[]});
  const diaryMode=r=>r?.diary_mode==='off'?'off':'daily';
  const validDiaryDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&
    Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
  const diaryDateClosed=(d,today)=>d<today&&validDiaryDate(d);
  const diaryMessage=m=>m.mode==='chat'&&!isChatArtifact(m)&&/[^\s.!?…。！？～~，,、]/u.test(String(m.text||''));
  function diaryConnectedCalls(p,c,d,now){
    const created=Date.parse(relation(p.id,c.id)?.diary_created_at||'');
    return messagesOf(p.id,c.id).filter(m=>{
      const call=m.call_record,start=Date.parse(call?.connected_at||''),end=Date.parse(call?.ended_at||'')||now;
      return !m.recalled&&m.engine!=='recalled'&&Number.isFinite(start)&&start<=end&&localDateStr(start)<=d&&localDateStr(end)>=d&&(!Number.isFinite(created)||start>=created);
    }).slice(-3);
  }
  function diaryEligibility(p,c,d,now=Date.now(),manual=false){
    const r=relation(p.id,c.id),today=localDateStr(now);
    if(!r||r.status!=='matched'||(!manual&&diaryMode(r)==='off')||characterFrozen(p.id,c.id)||!diaryDateClosed(d,today)||
       r.diary_created_at&&d<localDateStr(r.diary_created_at))return null;
    const gap=freezeReconnect(p.id,c.id);
    if(gap?.from&&gap?.to&&d>=localDateStr(gap.from)&&d<=localDateStr(gap.to))return null;
    const rec=db.surveillance?.[pairKey(p.id,c.id)]?.byDate?.[d];
    const e=diarySourceEvidence(p,c,d,rec),calls=diaryConnectedCalls(p,c,d,now);
    const shared=e.messages.some(m=>m.sender==='user'&&diaryMessage(m)&&!/^(?:嗯+|哦+|哈+|好[的哦呀]?|收到|ok(?:ay)?|早安|晚安|在吗|你好)[\s.!?…。！？～~，,、]*$/iu.test(String(m.text||'').trim()))||calls.length||
      e.meetingRecords.some(m=>m.entries.some(row=>row.sender==='user'));
    // Imported/older interaction-only roles use the unified policy going
    // forward, without backfilling newly eligible life-only dates on rollout.
    const lifeStart=r.diary_mode==='daily'?r.diary_mode_since||today:today;
    return shared||(manual||d>=lifeStart)&&(e.ownLife.length||e.socialEvents.length)?{e,calls}:null;
  }
  const diaryDateEligible=(p,c,d)=>Boolean(diaryEligibility(p,c,d));
  function manualDiaryState(p,c,d){
    const reason=!diaryDateClosed(d,localDateStr())?'只能为已经结束的日期写日记。':
      pub().mode!=='live'?'请先在终端连接模型。':
      !archiveStoredCurrent()?'存档已变化，请刷新页面。':
      characterFrozen(p.id,c.id)?'角色当前已冻结。':
      !diaryEligibility(p,c,d,Date.now(),true)?'这一天没有可写的内容。':'';
    return {available:!reason,reason};
  }
  async function writeNaturalDiary(p,c,d,manual=false){
    const blocked=message=>({status:'blocked',message});
    if(pub().mode!=='live'||!archiveStoredCurrent())return blocked('模型未连接，或存档已在另一页面更新。');
    const r=relation(p.id,c.id),key=pairKey(p.id,c.id),input=diaryEligibility(p,c,d,Date.now(),manual);
    if(!input)return blocked('这一天没有可写的内容。');
    db.diaries||={};const store=db.diaries[key]||={byDate:{}};
    store.byDate||={};store.attempts||={};
    const previous=store.byDate[d],oldAttempt=store.attempts[d];
    if(!manual&&(previous||oldAttempt))return blocked('已经写过或尝试过，不重复生成。');
    const snapshot=JSON.stringify(input),revision=freezeEpoch(p.id,c.id);
    const attempt=manual&&previous?null:{status:'sent',at:stamp()};
    const valid=()=>archiveStoredCurrent()&&db.diaries?.[key]===store&&relation(p.id,c.id)===r&&
      freezeEpoch(p.id,c.id)===revision&&store.byDate[d]===previous&&
      JSON.stringify(diaryEligibility(p,c,d,Date.now(),manual))===snapshot;
    let written=null;
    const failure=message=>({status:'failed',message});
    try{
      if(attempt){store.attempts[d]=attempt;save();await mainFlush();}
      if(!valid()){if(attempt){attempt.status='invalidated';save();}return blocked('这一天的记录已变化，请重新打开日记。');}
      const {e,calls}=input,intimacy=computeIntimacyInfo(p,c);
      const rows=(label,content)=>content?label+'\n'+content:'';
      const meetingTxt=e.meetingRecords.slice(-3).map(m=>{
        const turns=m.entries.filter(e=>e.sender==='user'||e.sender==='ai');
        const selected=turns.length>4?[...turns.slice(0,1),...turns.slice(-3)]:turns;
        return '地点：'+String(m.location||'未知')+'；原话：'+selected.map(e=>(e.sender==='user'?p.name:c.name)+'：'+diaryExcerpt(e.text,110)).join(' / ');
      }).join('\n');
      const revisionTxt=e.corrections.map(x=>String(x.text).replace(/\s+/g,' ').slice(0,200)+(x.priorImpression?'（角色先前确实表达过旧理解）':'（不确定角色先前如何理解）')).join('\n');
      const evidence=[
        rows('【已发生的角色独立生活】',diaryRows(diaryLifeSamples(e.ownLife))),
        rows('【本人已发生的广场互动】',e.socialEvents.slice(-4).map(e=>diaryExcerpt(e.summary,180)).join('\n')),
        rows('【已确认的现场足迹】',diaryRows(e.actual.slice(-5))),
        rows('【已发生的线下见面】',meetingTxt),
        rows('【真实聊天，只代表当时说了什么】',e.messages.filter(diaryMessage).slice(-6).map(m=>(m.sender==='user'?p.name:c.name)+'：'+diaryExcerpt(m.text,120)).join('\n')),
        rows('【已接通的通话】',calls.map(m=>chatClockLabel(m.call_record.connected_at)+' 与 '+p.name+' 通话'+(m.call_record.kind==='video'?'（视频）':'')).join('\n')),
        rows('【今日可用的记忆修订】',revisionTxt)
      ].filter(Boolean).join('\n\n');
      const sys='你是 '+c.name+'，来自《'+c.source+'》'+c.version+'。人物设定：'+String(c.canon||'').slice(0,900)+
        '。以这个人的语气写 '+d+' 当天的第一人称私密日记。你在记自己今天过得怎么样，不是在记录玩家的一天，也不是写给玩家看的故事。直接写正文，不加标题或日期行。'+
        '先想想独自做的事里，有没有一件忙不过来、让人惦记、烦人或高兴的小事；挑真正想记的细节，不按时间复述行程。见面、聊天或通话只在自己想记时写，也可以完全不提；如果那天最挂心的确实是一次见面，也不用硬塞别的事。对方是你生活中的一个人，不是每篇的中心。'+
        '保留人物自己的说话习惯。忙就写忙，烦就抱怨两句，写到想停的地方就停。不凑字数、段落或互动比例，不把原话串成剧情，不用俏皮话、告白或感悟来收尾。'+
        '不编造地点、动作、对话、天气或玩家参与；短信里的约定不是已经发生，广场发言也不是线下事实。独立生活可写成自己的经历，不能暗示对方目击或参与。缺的直接不写，不在正文提监控、记录不足、证据或模型。修订用现行说法；只有明确曾持有旧理解且自然相关时才轻轻提起记错，不补写旧情节。'+
        '如果材料只有寒暄或实在没有值得写的事，只返回 {"skip":true}。否则只返回 JSON {"mood":"可留空","weather":"材料未提供则留空","content":"真正的日记正文"}。';
      const out=await llm([{role:'system',content:sys},{role:'user',content:evidence}],{json_mode:true,profile:p,character:c,mode:'diary',entry_point:'diary',worldDate:d,background:true,surveillanceOnly:true});
      const result=JSON.parse(out);
      if(!valid()){if(attempt&&db.diaries?.[key]===store&&archiveStoredCurrent()){attempt.status='invalidated';save();}return blocked('这一天的记录在生成中变了，未改原日记。');}
      if(result?.skip===true){if(attempt){attempt.status='skipped';save();await mainFlush();}return {status:manual?'failed':'skipped',message:'这次没有写出值得留下的内容。'};}
      const content=typeof result?.content==='string'?result.content.trim():'';
      if(content.length<8||content===previous?.content||
         /^今天没有完整、可核对的现场行踪记录/.test(content))throw Error('无可用日记正文');
      written={id:previous?.id||'diary_'+c.id+'_'+d,date:d,profile_id:p.id,character_id:c.id,
        created_at:previous?.created_at||stamp(),
        intimacy_stage:intimacy.stage,intimacyStage:intimacy.stage,intimacy_label:intimacy.label,intimacy_score:intimacy.score,
        footprints:[...e.actual.slice(0,4).map(s=>s.start+' '+s.location+'（'+s.activity+'）'),...e.socialEvents.slice(-4).map(x=>fmtHHMM(x.at)+' 广场 · '+x.summary.slice(0,80))],
        sourceLocations:e.actual.slice(0,4).map(s=>s.location),
        title:previous?.title||'', // Keep only already-archived title metadata.
        weather:typeof result.weather==='string'?result.weather.trim().slice(0,16):'',
        mood:typeof result.mood==='string'?result.mood.trim().slice(0,16):'',
        content:content.slice(0,1600),engine:'live',updated_at:stamp()};
      store.byDate[d]=written;
      if(attempt)attempt.status='completed';
      clearBgError(p.id,c.id,'diary');save();await mainFlush();
      return {status:'generated',entry:written,message:'日记已写好。'};
    }catch(e){
      if(written&&store.byDate[d]===written){if(previous)store.byDate[d]=previous;else delete store.byDate[d];}
      if(db.diaries?.[key]===store&&archiveStoredCurrent()){
        if(attempt)attempt.status='failed';
        if(!manual)recordBgError(p.id,c.id,'diary',e.apiError||{message:String(e.message||e)});
        try{save();await mainFlush();}catch{}
      }
      return failure(previous?'日记重新生成失败，原文已保留。':'日记生成失败，可以手动再试。');
    }
  }
  async function ensureLiveDiary(p,c,d){return (await writeNaturalDiary(p,c,d)).entry||null;}
  async function regenerateDiary(p,c,d){
    const initial=manualDiaryState(p,c,d);
    if(!initial.available)return {status:'blocked',message:initial.reason};
    const result=await withArchiveLease(async()=>{
      if(archiveChatBusy())return {status:'blocked',message:'正在处理回复，稍等再试。'};
      const state=manualDiaryState(p,c,d);
      return state.available?writeNaturalDiary(p,c,d,true):{status:'blocked',message:state.reason};
    });
    return {status:result.status==='generated'?'generated':result.status==='failed'?'failed':'blocked',
      message:result.message||'另一处正在整理日记或记忆，稍等再试。'};
  }
  const buildDiaryPayload=(p,c,requestedDate='')=>{
    const {diaryStore,newlyGenerated}=ensureDiariesUpToDate(p,c);
    const today=localDateStr();
    const yesterday=offsetDateStr(today,-1);
    const availableDates=Object.keys(diaryStore.byDate||{}).filter(d=>diaryStore.byDate[d]&&validDiaryDate(d)).sort((a,b)=>b.localeCompare(a));
    const latestDate=availableDates[0]||'';
    const attemptDates=Object.keys(diaryStore.attempts||{}).filter(d=>diaryDateClosed(d,today)).sort((a,b)=>b.localeCompare(a));
    const latestSaved=latestDate&&diaryStore.byDate[latestDate];
    // Do not land on a weeks-old fallback as if it were the latest activity.
    // Keep every saved date selectable, and make newer failed attempts visible.
    const recentStatusDate=attemptDates[0]||'';
    const firstDate=latestSaved&&!['demo','curated','fallback'].includes(latestSaved.engine)?latestDate:yesterday;
    const selectedDate=availableDates.includes(requestedDate)||diaryDateClosed(requestedDate,today)?requestedDate:
      (recentStatusDate>firstDate?recentStatusDate:firstDate);
    const diary=diaryStore.byDate?.[selectedDate];
    const intimacy=computeIntimacyInfo(p,c);
    const bgErr=db.bgErrors?.[pairKey(p.id,c.id)]?.diary||null;
    const apiErr=diary?._lastApiError||null;
    if(diary)delete diary._lastApiError;
    return {
      characterId:c.id,
      characterName:c.name,
      date:selectedDate,
      latestDate,
      selectedDate,
      availableDates,
      attemptDates,
      newlyGenerated,
      intimacy,
      diary:diary||null,
      diaryMode:diaryMode(relation(p.id,c.id)),
      attempt:diaryStore.attempts?.[selectedDate]||null,
      manualDiary:manualDiaryState(p,c,selectedDate),
      bgError:bgErr,
      apiError:apiErr
    };
  };
  // Location recognition is advisory only; the user chooses when to enter meeting mode.
