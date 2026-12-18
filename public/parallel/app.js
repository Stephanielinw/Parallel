/* Parallel — no framework, no tracking, no external UI dependencies. */
'use strict';
// Appearance is a device/browser preference, not character or story data.
const PARALLEL_THEME_KEY='parallel-ui-theme';
function getParallelTheme(){try{return localStorage.getItem(PARALLEL_THEME_KEY)==='night'?'night':'day';}catch{return 'day';}}
function applyParallelTheme(theme,persist=false){
  const value=theme==='night'?'night':'day';
  document.documentElement.dataset.parallelTheme=value;
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=value==='night'?'#121d30':'#FAF5ED';
  if(persist){try{localStorage.setItem(PARALLEL_THEME_KEY,value);}catch{}}
  document.querySelectorAll('[data-action="ui-theme"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.theme===value)));
}
function renderAppearanceSettings(){
  const night=document.documentElement.dataset.parallelTheme==='night';
  return '<div class="terminal-card"><div class="kicker">APPEARANCE</div><h3>界面配色</h3><p class="caption">仅改变当前浏览器的界面外观，不影响任何角色或聊天记录。</p><div class="theme-options"><button type="button" class="theme-option" data-action="ui-theme" data-theme="day" aria-pressed="'+String(!night)+'"><span class="theme-swatch day" aria-hidden="true"><span></span><span></span><span></span></span><b>奶油日光</b><small>原版配色</small></button><button type="button" class="theme-option" data-action="ui-theme" data-theme="night" aria-pressed="'+String(night)+'"><span class="theme-swatch night" aria-hidden="true"><span></span><span></span><span></span></span><b>深蓝夜幕</b><small>普鲁士蓝 · 深紫</small></button></div></div>';
}
/* CHAT APPEARANCE DATA BEGIN */
const CHAT_LOOK_SHAPES=Object.freeze([['','跟随主题'],['pill','圆软胶囊'],['ticket','斜角便笺'],['paper','双线信纸'],['outline','轻描外框']]);
const CHAT_LOOK_FONTS=Object.freeze([['','跟随主题'],['system','现代黑体'],['serif','书信宋体'],['rounded','亲切圆体'],['mono','终端等宽']]);
const CHAT_LOOK_SIZES=Object.freeze([['','跟随主题'],['small','小'],['regular','中'],['large','大']]);
function chatLookChoice(value,choices){return choices.some(([id])=>id===value)?value:'';}
const CHAT_LOOK_CSS_LIMIT=1800;
function safeChatBubbleCSS(raw){
  if(typeof raw!=='string'||!raw.trim())return '';
  if(raw.length>CHAT_LOOK_CSS_LIMIT)return null;
  let s=raw.trim().replace(/\/\*[\s\S]*?\*\//g,'');
  const wrapper=s.match(/^\.bubble\s*\{([^{}]*)\}\s*$/i);
  if(wrapper)s=wrapper[1];
  if(/[{}<>@\\!]/.test(s)||/\b(?:url|var|env|attr|image|image-set|cross-fade|element|expression|paint)\s*\(/i.test(s))return null;
  const style=typeof document!=='undefined'?document.createElement('span').style:null;
  if(!style)return null;
  const accepted=new Set();
  const props=new Set(['color','background-color','background-image','border-color','border-width','border-style','border-radius','box-shadow','text-shadow']);
  for(const part of s.split(';')){
    if(!part.trim())continue;
    const pos=part.indexOf(':');
    if(pos===-1)return null;
    const key=part.slice(0,pos).trim().toLowerCase(),value=part.slice(pos+1).trim();
    if(!props.has(key)||!value||/^(?:inherit|initial|unset|revert(?:-layer)?)$/i.test(value))return null;
    if(key==='background-image'&&!/^(?:linear-gradient|radial-gradient|repeating-linear-gradient|repeating-radial-gradient)\(/i.test(value)&&value!=='none')return null;
    if(key==='border-style'&&!/^(?:(?:solid|dashed|dotted|double|none)\s*){1,4}$/i.test(value))return null;
    const limits=key==='border-width'?['px',4]:key==='border-radius'?['px|%',50]:null;
    if(limits){
      const [unit,max]=limits,partRe=new RegExp('^(?:0|(?:[0-9]+(?:\\.[0-9]+)?)(?:'+unit+'))$','i');
      const parts=value.split(/[\s/]+/).filter(Boolean);
      if(!parts.length||parts.length>8||parts.some(x=>!partRe.test(x)||parseFloat(x)>max))return null;
    }
    if(/shadow$/.test(key)){
      const bare=value.replace(/\b(?:rgba?|hsla?)\([\d.,% /+-]+\)/gi,'');
      if(value.length>240||bare.split(',').length>2)return null;
      const tokens=bare.split(/[\s,]+/).filter(Boolean);
      for(const t of tokens){
        if(/^(?:inset|none|[-+]?0(?:\.0+)?)$/i.test(t))continue;
        if(/^[-+]?(?:\d*\.)?\d+px$/i.test(t)&&Math.abs(parseFloat(t))<=24)continue;
        if(/^(?:[a-z]+|#[a-f0-9]{3,8})$/i.test(t)&&CSS.supports('color',t))continue;
        return null;
      }
    }
    const single=document.createElement('span').style;
    single.setProperty(key,value);
    if(!single.getPropertyValue(key))return null;
    style.setProperty(key,single.getPropertyValue(key));accepted.add(key);
  }
  // CSSOM may coalesce approved longhands into an unapproved shorthand.
  return [...accepted].map(key=>key+': '+style.getPropertyValue(key)+';').join(' ');
}
function chatLookAttrText(raw){return raw.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

const CHAT_BUBBLE_PRESET_LIMIT=40;
const BUILTIN_CHAT_BUBBLE_PRESETS=Object.freeze([
  {id:'builtin-postcard',name:'邮差的便笺',day:'border-radius: 4px 22px 4px 22px; border-width: 1px 1px 1px 4px; border-style: solid; border-color: #bc907c; background-color: #fff1e4;',night:'border-radius: 4px 22px 4px 22px; border-width: 1px 1px 1px 4px; border-style: solid; border-color: #966e94; background-color: #38283e; color: #f7e8f5;'},
  {id:'builtin-porcelain',name:'双线瓷信',day:'border-radius: 14px 14px 14px 3px; border-width: 3px; border-style: double; border-color: #748fa7; background-color: #eaf4f6; box-shadow: none;',night:'border-radius: 14px 14px 14px 3px; border-width: 3px; border-style: double; border-color: #7e9cb7; background-color: #233747; color: #e4f2f5; box-shadow: none;'},
  {id:'builtin-orbit',name:'圆环回音',day:'border-radius: 30px; border-width: 1px; border-style: dashed; border-color: #8c7fa5; background-image: linear-gradient(130deg, #f4ebfa, #f7f3ff); box-shadow: 0 3px 7px #cdbdd9;',night:'border-radius: 30px; border-width: 1px; border-style: dashed; border-color: #9186b7; background-image: linear-gradient(130deg, #3d2b57, #322d4f); color: #f4eafb; box-shadow: 0 3px 7px #151022;'},
]);
function chatBubblePresetID(id){return typeof id==='string'&&(/^(?:builtin-[a-z]+|user-[a-f0-9]{32})$/.test(id));}
function chatBubblePresetKey(pid){return pid?'parallel-chat-bubble-presets-v1:'+JSON.stringify(pid):'';}
function readChatBubblePresets(pid){
  const all=[...BUILTIN_CHAT_BUBBLE_PRESETS];
  try{
    const key=chatBubblePresetKey(pid),raw=key&&JSON.parse(localStorage.getItem(key));
    if(!Array.isArray(raw))return all;
    const ids=new Set();
    for(const x of raw.slice(0,CHAT_BUBBLE_PRESET_LIMIT)){
      if(!x||!chatBubblePresetID(x.id)||!x.id.startsWith('user-')||ids.has(x.id)||typeof x.name!=='string'||!x.name.trim()||x.name.length>32)continue;
      const day=safeChatBubbleCSS(x.day),night=safeChatBubbleCSS(x.night);
      if(day===null||night===null||!(day||night))continue;
      ids.add(x.id);all.push({id:x.id,name:x.name,day:day||night,night:night||day});
    }
  }catch{}
  return all;
}
function addChatBubblePreset(pid,name,dayText,nightText){
  const key=chatBubblePresetKey(pid),title=name.trim();
  if(!key||!title||title.length>32)throw Error('请给预设取一个 1–32 字的名字。');
  const day=safeChatBubbleCSS(dayText),night=safeChatBubbleCSS(nightText);
  if(day===null||night===null)throw Error('日间或夜间 CSS 里有不支持的属性或值，没有保存。');
  if(!day&&!night)throw Error('先为这个预设粘贴日间或夜间的气泡 CSS。');
  const all=readChatBubblePresets(pid),custom=all.filter(x=>x.id.startsWith('user-'));
  if(custom.length>=CHAT_BUBBLE_PRESET_LIMIT)throw Error('这个身份的自定义预设库已满。');
  if(all.some(x=>x.name.toLocaleLowerCase()===title.toLocaleLowerCase()))throw Error('已经有这个名字的预设；换个名字保存，不覆盖原样式。');
  const newPreset={id:'user-'+crypto.randomUUID().replaceAll('-',''),name:title,day:day||night,night:night||day};
  localStorage.setItem(key,JSON.stringify([...custom,newPreset]));
  return newPreset;
}
function resolvedChatAppearance(look,pid,presets){
  if(!look?.presets)return look;
  const library=presets||readChatBubblePresets(pid),copy={...look,day:{...look.day},night:{...look.night}};
  for(const side of ['mine','role']){
    const selected=library.find(x=>x.id===look.presets[side]);
    if(!selected)continue;
    for(const theme of ['day','night'])copy[theme][side]={...copy[theme][side],css:safeChatBubbleCSS(selected[theme])||''};
  }
  return copy;
}

function chatFontToken(value){return typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);}
function normalizeChatAppearance(raw){
  if(!raw||typeof raw!=='object')return null;
  const local=raw.font==='local'&&chatFontToken(raw.fontId);
  const font=local?'local':chatLookChoice(raw.font,CHAT_LOOK_FONTS),size=chatLookChoice(raw.size,CHAT_LOOK_SIZES);
  const result={font,size};
  if(local){result.fontId=raw.fontId;result.fontName=typeof raw.fontName==='string'?raw.fontName.slice(0,100):'';}
  let changed=Boolean(font||size);
  const presets={mine:chatBubblePresetID(raw.presets?.mine)?raw.presets.mine:'',role:chatBubblePresetID(raw.presets?.role)?raw.presets.role:''};
  if(presets.mine||presets.role){result.presets=presets;changed=true;}
  for(const theme of ['day','night']){
    result[theme]={};
    for(const side of ['mine','role']){
      const input=raw[theme]?.[side],shape=chatLookChoice(input?.shape,CHAT_LOOK_SHAPES);
      const color=(typeof input?.color==='string'&&/^#[0-9a-f]{6}$/i.test(input.color))?input.color.toLowerCase():'';
      const css=safeChatBubbleCSS(input?.css)||'';
      result[theme][side]=css?{shape,color,css}:{shape,color};
      if(shape||color||css)changed=true;
    }
  }
  return changed?result:null;
}
function chatLookKey(pid,cid){return pid&&cid?'parallel-chat-appearance-v1:'+JSON.stringify([pid,cid]):'';}
function readChatAppearance(pid,cid){
  try{const key=chatLookKey(pid,cid);return key?normalizeChatAppearance(JSON.parse(localStorage.getItem(key))):null;}catch{return null;}
}
function saveChatAppearance(pid,cid,raw){
  const key=chatLookKey(pid,cid);
  if(!key)throw Error('当前没有可设置的聊天。');
  const normalized=normalizeChatAppearance(raw);
  if(normalized)localStorage.setItem(key,JSON.stringify(normalized));else localStorage.removeItem(key);
}
function chatAppearanceAttrs(raw,theme,side,alreadySafe=false){
  const cfg=alreadySafe?raw:normalizeChatAppearance(raw);
  if(!cfg)return '';
  const bubble=cfg[theme==='night'?'night':'day'][side==='mine'?'mine':'role'];
  return (cfg.font?' data-chat-font="'+cfg.font+'"':'')+(cfg.size?' data-chat-size="'+cfg.size+'"':'')
    +(bubble.shape?' data-bubble-shape="'+bubble.shape+'"':'')
    +(bubble.color?' data-bubble-tint':'')+((bubble.color||bubble.css)?' style="'+chatLookAttrText((bubble.color?'--chat-look-accent:'+bubble.color+';':'')+(bubble.css||''))+'"':'');
}
/* CHAT APPEARANCE DATA END */

const CHAT_LOOK_FONT_LIMIT=8*1024*1024;
let chatLookFontDB=null,activeChatLookFont=null,disposeChatLookPreview=null;
function validChatFontBytes(data){
  if(!(data instanceof ArrayBuffer)||data.byteLength<12||data.byteLength>CHAT_LOOK_FONT_LIMIT)return false;
  return [0x774f4632,0x774f4646,0x00010000,0x4f54544f].includes(new DataView(data).getUint32(0));
}
function openChatFontStorage(){
  if(!chatLookFontDB)chatLookFontDB=new Promise((resolve,reject)=>{
    try{
      const req=indexedDB.open('parallel-chat-appearance',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('fonts');
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();chatLookFontDB=null;};resolve(db);};
      req.onerror=()=>reject(req.error||Error('字体存储不可用'));
      req.onblocked=()=>reject(Error('另一个窗口正在使用字体存储'));
    }catch(error){reject(error);}
  }).catch(error=>{chatLookFontDB=null;throw error;});
  return chatLookFontDB;
}
async function chatFontStorage(mode,pid,cid,fontId,data){
  const key=chatLookKey(pid,cid);
  if(!key||!chatFontToken(fontId))throw Error('字体引用无效');
  const db=await openChatFontStorage(),id=JSON.stringify([key,fontId]);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('fonts',mode==='get'?'readonly':'readwrite');
    const store=tx.objectStore('fonts');
    const req=mode==='get'?store.get(id):mode==='put'?store.put(data,id):store.delete(id);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=tx.onerror=()=>reject(tx.error||Error('无法读写字体'));
  });
}
async function loadChatFontFace(data){
  if(!validChatFontBytes(data))throw Error('请选 8 MB 以内的 WOFF2、WOFF、TTF 或 OTF 字体');
  const label='ParallelChatFont_'+crypto.randomUUID().replaceAll('-','');
  const face=await new FontFace(label,data).load();
  return {label,face};
}
function applySavedChatFont(body,meeting=false){
  if(!body)return;
  const pid=state.activeId,cid=state.threadId,look=meeting?null:readChatAppearance(pid,cid);
  const token=look?.font==='local'?JSON.stringify([pid,cid,look.fontId]):'';
  if(activeChatLookFont?.token!==token){
    if(activeChatLookFont?.loaded)document.fonts.delete(activeChatLookFont.loaded.face);
    activeChatLookFont=token?{token,loaded:null}:null;
    if(token){
      const pending=activeChatLookFont;
      void chatFontStorage('get',pid,cid,look.fontId).then(loadChatFontFace).then(loaded=>{
        if(activeChatLookFont!==pending)return;
        pending.loaded=loaded;document.fonts.add(loaded.face);
        if(state.activeId===pid&&state.threadId===cid&&state.chatMode!=='meeting')$('chat-body')?.style.setProperty('--chat-look-local-face',loaded.label);
      }).catch(()=>{});
    }
  }
  if(activeChatLookFont?.loaded)body.style.setProperty('--chat-look-local-face',activeChatLookFont.loaded.label);
  else body.style.removeProperty('--chat-look-local-face');
}

function openChatAppearance(){
  const pid=state.activeId,cid=state.threadId;
  const thread=state.threads.find(t=>t.character.id===cid);
  if(state.tab!=='messages'||state.chatMode==='meeting'||!pid||!thread||thread.character.frozen)return;
  const stored=readChatAppearance(pid,cid);
  let presetLibrary=readChatBubblePresets(pid);
  let draft=stored?structuredClone(stored):{font:'',size:'',day:{mine:{},role:{}},night:{mine:{},role:{}}};
  if(!draft.presets)draft.presets={mine:'',role:''};
  let theme=getParallelTheme(),previewFont=null,pendingFont=null,previewLoadSeq=0;
  const dispose=()=>{previewLoadSeq++;if(previewFont)document.fonts.delete(previewFont.face);previewFont=null;};
  const opts=(values)=>values.map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('');
  const choice=(side,label)=>'<fieldset class="chat-look-side"><legend>'+label+'</legend>'+
    '<label for="chat-look-'+side+'-shape">样式</label><select id="chat-look-'+side+'-shape">'+opts(CHAT_LOOK_SHAPES)+'</select>'+
    '<label for="chat-look-'+side+'-preset">CSS 预设</label><select id="chat-look-'+side+'-preset"></select>'+
    '<div class="chat-look-color"><label><input type="checkbox" id="chat-look-'+side+'-custom"> 自选气泡色</label><input type="color" id="chat-look-'+side+'-color" aria-label="'+label+'颜色"></div></fieldset>';
  const cssBox=(side,label)=>'<label for="chat-look-'+side+'-css">'+label+'</label><textarea id="chat-look-'+side+'-css" rows="3" spellcheck="false" maxlength="'+CHAT_LOOK_CSS_LIMIT+'" placeholder="border-radius: 8px 24px;"></textarea>';
  modal('<div class="chat-look-dialog"><div class="kicker">CHAT APPEARANCE</div><h2 id="chat-look-title">聊天外观</h2><p class="caption">只改与 '+esc(displayName(thread.character))+' 聊天的显示。设置保存在这台设备，不改聊天记录。</p>'+
    '<div class="chat-look-fonts"><div><label for="chat-look-font">字体</label><select id="chat-look-font">'+opts(CHAT_LOOK_FONTS)+'<option value="local" id="chat-look-font-local" disabled>本地导入字体</option></select></div><div><label for="chat-look-size">字号</label><select id="chat-look-size">'+opts(CHAT_LOOK_SIZES)+'</select></div></div>'+
    '<div class="chat-look-font-import"><label for="chat-look-font-file">导入本地字体</label><input id="chat-look-font-file" type="file" accept=".woff2,.woff,.ttf,.otf"><span class="caption" id="chat-look-font-status">不上传文件，最大 8 MB。</span></div>'+
    '<div class="chat-look-tabs" role="group" aria-label="气泡配色方案"><button id="chat-look-day" type="button" class="btn soft">日间</button><button id="chat-look-night" type="button" class="btn soft">夜间</button></div>'+
    '<div class="chat-look-sides">'+choice('mine','我的气泡')+choice('role','角色气泡')+'</div><details class="chat-look-advanced"><summary>高级气泡 CSS</summary><p class="caption">可粘贴装饰属性或单个 .bubble 规则。不接收链接、图片或影响页面布局的属性。</p>'+cssBox('mine','我的气泡 CSS')+cssBox('role','角色气泡 CSS')+'<div class="chat-look-preset-actions"><label for="chat-look-preset-name">存为可复用的 CSS 预设</label><input id="chat-look-preset-name" type="text" maxlength="32" placeholder="例如：手账信纸"><label for="chat-look-preset-side">从哪侧取日夜样式</label><select id="chat-look-preset-side"><option value="mine">我的气泡</option><option value="role">角色气泡</option></select><button id="chat-look-preset-save" class="btn soft" type="button">保存到预设库</button><p class="caption" id="chat-look-preset-status" role="status">留空的日／夜版沿用另一版。预设可在此身份的其他聊天复用。</p></div></details><div id="chat-look-preview" class="chat-look-preview" aria-label="聊天外观预览"></div>'+
    '<p id="chat-look-error" class="caption" role="status" hidden></p></div>',
    '<button type="button" id="chat-look-reset" class="btn ghost">恢复默认</button><button type="button" class="btn ghost" data-action="close-modal">取消</button><button type="button" id="chat-look-save" class="btn primary">保存</button>');
  disposeChatLookPreview=dispose;
  const dialog=$('chat-look-title').closest('[role="dialog"]');
  dialog.setAttribute('aria-labelledby','chat-look-title');
  const controls=side=>({preset:$('chat-look-'+side+'-preset'),shape:$('chat-look-'+side+'-shape'),custom:$('chat-look-'+side+'-custom'),color:$('chat-look-'+side+'-color'),css:$('chat-look-'+side+'-css')});
  function preview(){
    const pane=$('chat-look-preview');
    pane.dataset.chatPreviewTheme=theme;
    if(draft.font==='local'&&previewFont)pane.style.setProperty('--chat-look-local-face',previewFont.label);else pane.style.removeProperty('--chat-look-local-face');
    const look=resolvedChatAppearance(normalizeChatAppearance(draft),pid,presetLibrary);
    pane.innerHTML='<div class="bubble ordinary-text-bubble"'+chatAppearanceAttrs(look,theme,'role',true)+'>终于有空了。<br>Fancy a chat?</div><div class="bubble ordinary-text-bubble chat-look-preview-mine"'+chatAppearanceAttrs(look,theme,'mine',true)+'>好呀，慢慢聊。</div>';
  }
  function syncPresetMenus(){
    for(const side of ['mine','role']){
      const menu=controls(side).preset;
      menu.replaceChildren(new Option('不使用 CSS 预设',''),...presetLibrary.map(x=>new Option(x.name,x.id)));
      menu.value=draft.presets[side];
      if(menu.selectedIndex<0)menu.selectedIndex=0;
    }
  }
  function sync(){
    $('chat-look-font-local').disabled=!draft.fontId;
    $('chat-look-font').value=draft.font;
    $('chat-look-size').value=draft.size;
    for(const tab of ['day','night'])$('chat-look-'+tab).setAttribute('aria-pressed',String(tab===theme));
    for(const side of ['mine','role']){
      const c=controls(side),raw=draft[theme][side];
      c.shape.value=raw.shape||'';c.custom.checked=Boolean(raw.color);c.color.disabled=!c.custom.checked;
      c.color.value=raw.color||(theme==='night'?'#8973af':'#bf829e');c.css.value=raw.css||'';c.css.setAttribute('aria-invalid',String(safeChatBubbleCSS(c.css.value)===null));
    }
    preview();
  }
  for(const tab of ['day','night'])$('chat-look-'+tab).addEventListener('click',()=>{theme=tab;sync();});
  for(const side of ['mine','role']){
    const c=controls(side);
    c.preset.addEventListener('change',()=>{draft.presets[side]=c.preset.value;preview();});
    const change=()=>{c.color.disabled=!c.custom.checked;draft[theme][side]={shape:c.shape.value,color:c.custom.checked?c.color.value:'',css:c.css.value};
      const invalid=safeChatBubbleCSS(c.css.value)===null;c.css.setAttribute('aria-invalid',String(invalid));
      const err=$('chat-look-error');err.hidden=!invalid;err.textContent=invalid?'这段 CSS 含不支持的属性或值，未应用到预览。':'';preview();};
    c.shape.addEventListener('change',change);c.custom.addEventListener('change',change);c.color.addEventListener('input',change);c.css.addEventListener('input',change);
  }
  $('chat-look-preset-save').addEventListener('click',()=>{
    if(!dialog.isConnected||state.activeId!==pid||state.threadId!==cid)return;
    const message=$('chat-look-preset-status'),side=$('chat-look-preset-side').value==='role'?'role':'mine';
    try{
      const entry=addChatBubblePreset(pid,$('chat-look-preset-name').value,draft.day[side].css,draft.night[side].css);
      presetLibrary=readChatBubblePresets(pid);draft.presets[side]=entry.id;
      $('chat-look-preset-name').value='';syncPresetMenus();preview();
      message.textContent='已保存到此身份的预设库。当前聊天仍需点「保存」才应用。';
    }catch(error){message.textContent=error.message||'无法保存预设，其他聊天未更改。';}
  });
  $('chat-look-font').addEventListener('change',e=>{draft.font=e.target.value;preview();});
  const fontStatus=$('chat-look-font-status');
  if(draft.fontId){
    fontStatus.textContent=draft.fontName||'已保存本地字体';
    const seq=++previewLoadSeq;
    void chatFontStorage('get',pid,cid,draft.fontId).then(loadChatFontFace).then(loaded=>{
      if(seq!==previewLoadSeq||!dialog.isConnected)return;
      previewFont=loaded;document.fonts.add(loaded.face);preview();
    }).catch(()=>{if(seq===previewLoadSeq&&dialog.isConnected)fontStatus.textContent='已保存字体无法打开，将使用系统备用字体。';});
  }
  $('chat-look-font-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    const seq=++previewLoadSeq,save=$('chat-look-save');save.disabled=true;
    try{
      if(file.size>CHAT_LOOK_FONT_LIMIT)throw Error('字体超过 8 MB。');
      const data=await file.arrayBuffer(),loaded=await loadChatFontFace(data);
      if(seq!==previewLoadSeq||!dialog.isConnected)return;
      if(previewFont)document.fonts.delete(previewFont.face);
      previewFont=loaded;document.fonts.add(loaded.face);
      pendingFont=data;draft.font='local';draft.fontId=crypto.randomUUID().replaceAll('-','');draft.fontName=file.name.slice(0,100);
      fontStatus.textContent=draft.fontName+'（预览，尚未保存）';sync();
    }catch(error){if(seq===previewLoadSeq&&dialog.isConnected)fontStatus.textContent=typeof error.message==='string'&&error.message.includes('8 MB')?error.message:'无法读取这个字体文件；未更改现有字体。';}
    finally{if(seq===previewLoadSeq&&dialog.isConnected)save.disabled=false;e.target.value='';}
  });
  $('chat-look-size').addEventListener('change',e=>{draft.size=e.target.value;preview();});
  $('chat-look-reset').addEventListener('click',()=>{
    dispose();pendingFont=null;$('chat-look-error').hidden=true;fontStatus.textContent='不上传文件，最大 8 MB。';$('chat-look-save').disabled=false;
    draft={font:'',size:'',presets:{mine:'',role:''},day:{mine:{},role:{}},night:{mine:{},role:{}}};syncPresetMenus();sync();
  });
  $('chat-look-save').addEventListener('click',async()=>{
    if(state.tab!=='messages'||state.activeId!==pid||state.threadId!==cid||state.chatMode==='meeting')return closeModal();
    for(const mode of ['day','night'])for(const side of ['mine','role']){
      if(safeChatBubbleCSS(draft[mode][side].css)!==null)continue;
      theme=mode;sync();const c=controls(side);c.css.closest('details').open=true;c.css.setAttribute('aria-invalid','true');c.css.focus();
      const error=$('chat-look-error');error.hidden=false;error.textContent='请先改好 '+(mode==='day'?'日间':'夜间')+'的'+(side==='mine'?'我的气泡':'角色气泡')+' CSS，再保存。';return;
    }
    let wroteFont='',next=normalizeChatAppearance(draft);const save=$('chat-look-save'),reset=$('chat-look-reset'),importer=$('chat-look-font-file');save.disabled=reset.disabled=importer.disabled=true;
    try{
      const unchanged=()=>JSON.stringify(readChatAppearance(pid,cid))===JSON.stringify(stored);
      if(!unchanged())throw Error('chat-look-stale');
      if(next?.font==='local'&&pendingFont){
        await chatFontStorage('put',pid,cid,next.fontId,pendingFont);wroteFont=next.fontId;
      }
      if(!dialog.isConnected||state.tab!=='messages'||state.activeId!==pid||state.threadId!==cid||state.chatMode==='meeting'){
        if(wroteFont)void chatFontStorage('delete',pid,cid,wroteFont).catch(()=>{});
        return;
      }
      if(!unchanged())throw Error('chat-look-stale');
      saveChatAppearance(pid,cid,next);
    }catch(e){
      if(wroteFont)void chatFontStorage('delete',pid,cid,wroteFont).catch(()=>{});
      if(dialog.isConnected){save.disabled=reset.disabled=importer.disabled=false;const error=$('chat-look-error');error.hidden=false;error.textContent=e.message==='chat-look-stale'?'另一个窗口已改过这段聊天的外观。关闭后重新打开，再选择要保存的样式。':'浏览器未能保存。你的当前设置没有改变，可以重试。';}return;
    }
    if(stored?.fontId&&stored.fontId!==readChatAppearance(pid,cid)?.fontId)void chatFontStorage('delete',pid,cid,stored.fontId).catch(()=>{});
    closeModal();renderMessages();
    toast('本聊天外观已保存');
  });
  syncPresetMenus();sync();$('chat-look-font').focus();
}

const ICONS={
globe:'<circle cx="24" cy="24" r="16"/><ellipse cx="24" cy="24" rx="8" ry="16"/><path d="M8 24h32M12 15h24M12 33h24"/>',
snowflake:'<path d="M24 7.8c.2 10.6.2 21.5 0 32.4M10 16.1c9.4 5.1 18.8 10.7 28 15.8M10.2 32.1c9.2-5.5 18.5-10.9 27.6-16M18.6 11.5l5.4 5.1 5.4-5.1M18.5 36.3l5.5-5.1 5.5 5.2M9.9 22.4l7.2-2.2-1.5-7.2M38 25.7l-7.2 2.1 1.7 7.2M15.5 35.1l1.6-7.3-7.2-2M32.3 13l-1.5 7.2 7.2 2.1"/>',
user:'<path d="M24 9.5c3.9-.1 6.4 2.4 6.4 6.2c0 3.7-2.5 6.2-6.3 6.2s-6.3-2.5-6.3-6.2s2.5-6.1 6.2-6.2M11.5 38.8c.2-7.3 5.5-12.4 12.5-12.4s12.3 5.1 12.5 12.4c-8.3.8-16.7.8-25 0"/>',
heart:'<path d="M24 39c-7-5.5-13.5-10.8-15.5-17.5c-1.5-5 1-9.5 5.5-10.3c4-.7 7.7 1.6 10 5.4c2.3-3.9 6-6.2 10-5.4c4.5.9 7 5.4 5.4 10.4c-2.1 6.7-8.5 12-15.4 17.4"/>',
sparkleheart:'<path d="M19.4 38.8c-4.8-3.7-9.2-7.3-10.6-11.9c-1-3.4.7-6.5 3.7-7.1c2.8-.4 5.3 1.2 6.9 3.7c1.5-2.6 4.1-4.2 6.8-3.7c3.1.7 4.8 3.7 3.7 7.1c-1.4 4.7-5.8 8.3-10.5 11.9M34.3 9.2c.5 1.4.7 2.8.9 4.3c1.5.1 2.9.5 4.3 1c-1.4.4-2.8.8-4.4.9c-.1 1.5-.3 2.9-.9 4.3q-.6-2.1-.9-4.2c-1.5-.2-3-.6-4.3-1.1q1.95-.75 4.2-.9c.3-1.5.6-2.9 1.1-4.3"/>',
hearts:'<path d="M18.2 37.7c-4.3-3.4-8.4-6.7-9.6-10.8c-.9-3.1.6-5.9 3.4-6.4c2.5-.5 4.8 1 6.2 3.3c1.4-2.4 3.7-3.8 6.2-3.3c2.8.5 4.3 3.3 3.3 6.4c-1.3 4.2-5.2 7.5-9.5 10.8m1.8-22c.1-2.2 1.5-3.8 3.6-4.2c2.5-.5 4.8 1 6.2 3.3c1.4-2.4 3.7-3.8 6.2-3.3c2.8.5 4.3 3.3 3.3 6.4c-.9 2.9-3.1 5.4-5.8 7.8"/>',
message:'<path d="M9 12c10-1.1 21-1 29.5 0c1.1 5.5.9 12 .1 17c-7.6 1-16.1.9-23.1.4c-2 2.6-4 4.8-6.3 6.8c.2-3.2.1-5.5-.2-7.2c-.8-5.5-.7-11.8 0-17m7.5 8.5h.01m7.09.1h.01m6.99-.1h.01"/>',
terminal:'<path d="m24.2 8.5l4.6 1.3l-.5 4.2l3.1 1.7l4.1-1.4l1.8 2.4l-2.6 3.5l.2 3.4l4.4 1.7l-.6 4.1l-4.5-.2l-2.1 2.4l2 4.1l-2.6 2.7l-3.6-3l-3.1.5l-1.3 4.6l-3.7-.7l.2-5.4l-3.8-1.6l-3.7 1.6l-2.5-2.1l3.4-3.6l-.7-3l-4-1.7l.2-4l4.3-.2l2.8-3l-2.8-3.6l3.2-2.8l3.5 4.1l3.4-.9Z"/><path d="M24 19.6c3.1-.1 5.1 1.9 5 5c-.1 3-2.1 4.9-5 4.8s-4.8-2-4.8-4.9s2-4.8 4.8-4.9"/>',
refresh:'<path d="M37.5 21.5C36.2 15 30.8 10.8 24.3 11c-5.4.2-9.9 3.4-12 8"/><path d="M31.5 21.8c2.1.1 4.1 0 6.2-.3q.45-3.15.3-6.3M10.5 26.5C11.8 33 17.2 37.2 23.7 37c5.4-.2 9.9-3.4 12-8"/><path d="M16.5 26.2c-2.1-.1-4.1 0-6.2.3q-.45 3.15-.3 6.3"/>',
plus:'<path d="M24 11c.2 8.6.2 17.3 0 26"/><path d="M11 24c8.6-.2 17.3-.2 26 0"/>',
arrow:'<path d="M9.5 24c9 .2 18.5.2 28 0"/><path d="M29 15.5c3 2.8 6 5.6 8.8 8.5c-2.8 2.9-5.8 5.7-8.8 8.5"/>',
back:'<path d="M30 12c-4 4-8 8-11.8 12C22 28 26 32 30 36"/>',
x:'<path d="M24 8.5c8.8 0 15.5 6.7 15.5 15.5S32.8 39.5 24 39.5S8.5 32.8 8.5 24S15.2 8.5 24 8.5"/><path d="M18 18.5q5.7 5.7 11.4 11.7"/><path d="M29.6 18.3c-3.9 3.9-7.8 7.8-11.5 11.9"/>',
check:'<path d="M24 8.5c8.8 0 15.5 6.7 15.5 15.5S32.8 39.5 24 39.5S8.5 32.8 8.5 24S15.2 8.5 24 8.5"/><path d="M16.5 24.5c2 2.2 3.9 4.4 5.7 6.7c3.1-4.7 6.4-9.2 9.8-13.6"/>',
camera:'<path d="M8.5 18c2.7-.5 5.5-.7 8.3-.7c.8-1.4 1.6-2.7 2.6-3.9c3-.2 6-.2 9 .1c.9 1.2 1.7 2.4 2.4 3.7c3 0 6 .3 8.8.8c.7 6.4.6 12.7-.1 18.8c-10.3 1.1-20.7 1.1-30.9 0c-.7-6.2-.8-12.5-.1-18.8"/><path d="M28 20.8c4-.1 6.5 2.4 6.4 6.3c-.1 3.8-2.7 6.2-6.4 6.1s-6.1-2.5-6.1-6.2s2.5-6.1 6.1-6.2m-14.2 1.7h.01"/>',
photo:'<path d="M8.5 12.5c10.3-.9 20.7-.8 31 0c.7 7.4.6 15.1-.1 22.3c-10.3.9-20.6.8-30.8 0c-.7-7.3-.7-15-.1-22.3"/><path d="M34.6 30.5c-2.6-3.8-5.2-7.5-8-11c-2.1 2.8-4 5.7-5.9 8.7c-1.3-1.6-2.6-3.2-4.1-4.6c-1.4 2.2-2.8 4.5-4 6.9m2.9-13.3h.01"/>',
info:'<path d="M24 8.5c8.8 0 15.5 6.7 15.5 15.5S32.8 39.5 24 39.5S8.5 32.8 8.5 24S15.2 8.5 24 8.5m0 8h.01"/><path d="M24 22.5c.1 3.5.1 6.9 0 10.3"/>',
search:'<path d="M21 9.6c6.6-.2 10.8 4.2 10.6 10.7c-.2 6.3-4.6 10.3-10.8 10.1c-6.1-.2-10.2-4.4-10.2-10.5c0-6 4.3-10.1 10.4-10.3"/><path d="M28.9 28.4c3 3 6 6.1 8.9 9.3"/>',
chevron:'<path d="M18 12c4 4 8 8 11.8 12C26 28 22 32 18 36"/>',
up:'<path d="M12 30c4-4 8-8 12-11.8C28 22 32 26 36 30"/>',
down:'<path d="M12 18c4 4 8 8 12 11.8C28 26 32 22 36 18"/>',
edit:'<path d="M10.5 37.8c1-3.2 2.1-6.1 3.5-8.8c6-7 12.3-13.6 19-19.6c1.8 1.5 3.6 3.2 5.2 5.1c-5.6 6.5-11.8 12.9-18.4 19.1q-4.5 2.55-9.3 4.2"/><path d="M29.2 13.2c1.8 1.5 3.5 3.1 5.1 4.9M12.2 34.2c.7.8 1.4 1.5 2.2 2.2"/>',
trash:'<path d="M19.5 12.6c.2-2.2 1.8-3.4 4.5-3.4s4.3 1.2 4.5 3.4m-17 .9c8.3-.8 16.7-.8 25 0m-22 5c-.2 6.8.3 13.5 1.3 19.9c.2 1.4 1.1 2.2 2.5 2.3q5.7.45 11.4 0c1.4-.1 2.3-.9 2.5-2.3c1-6.4 1.5-13.1 1.3-19.9"/><path d="M20.8 22c.1 4.5.1 9 0 13.4M27.2 22c-.1 4.5-.1 9 0 13.4"/>',
sliders:'<path d="M9.5 11c9.7-.9 19.4-.9 29 0c-4 5.6-8.1 11-12.2 16.3L26 37.8c-1.8-1-3.5-2.1-5.1-3.4c-.1-2.4-.1-4.7 0-7C17 22 13.2 16.5 9.5 11"/>',
spark:'<path d="M18.4 20.2c1 2.4 1.9 4.7 3 7c2.5.2 5 .5 7.5 1c-1.9 1.7-3.7 3.3-5.6 4.8c.6 2.5 1.1 5 1.4 7.5c-2-1.2-4.2-2.6-6.3-3.9c-2.2 1.3-4.3 2.7-6.4 3.9q.6-3.75 1.5-7.5c-1.9-1.5-3.8-3.1-5.6-4.8c2.5-.5 5-.8 7.4-1c1.1-2.3 2.1-4.6 3.1-7M32.7 7.5c.7 1.7 1.4 3.3 2.1 5c1.8.2 3.6.4 5.3.7c-1.3 1.2-2.6 2.3-4 3.5c.5 1.8.8 3.5 1.1 5.2q-2.25-1.2-4.5-2.7c-1.6 1-3.1 1.9-4.6 2.7c.3-1.7.6-3.4 1.1-5.2c-1.4-1.2-2.7-2.3-4-3.5c1.7-.3 3.5-.5 5.3-.7c.7-1.7 1.4-3.3 2.2-5"/>',
compass:'<path d="M30.8 8.1c1 2.3 1.9 4.5 2.9 6.7c2.4.3 4.8.6 7.2 1c-1.8 1.6-3.6 3.2-5.4 4.7c.6 2.4 1.1 4.7 1.4 7.1c-2-1.2-4.1-2.5-6.1-3.7c-2 1.2-4.1 2.5-6.1 3.7c.3-2.4.8-4.7 1.4-7.1c-1.8-1.5-3.6-3.1-5.4-4.7c2.4-.4 4.8-.7 7.2-1c1-2.2 1.9-4.4 2.9-6.7m-21.6 31c3.5-3.3 6.9-6.8 10.1-10.4M7.4 31.1c3.7-3.4 7.3-6.8 10.8-10.4m-1.6 19.5c2.6-2.4 5.1-4.8 7.4-7.4"/>',
shield:'<path d="M24 8.5q7.2 3.15 14.7 4.8c.2 9.6-2.8 17.5-9.2 22.9c-1.9 1.6-3.7 2.8-5.5 3.7c-1.8-.9-3.6-2.1-5.5-3.7c-6.4-5.4-9.4-13.3-9.2-22.9q7.5-1.65 14.7-4.8"/><path d="M17.5 22.5c1.7 1.8 3.3 3.6 4.8 5.5c2.7-3.6 5.5-7 8.5-10.3"/>',
clock:'<path d="M24 9v3m-8.5 8.5c.1-5 3.5-8.5 8.5-8.5s8.4 3.5 8.5 8.5c.1 4 1.1 7.5 3.5 10.3q-12 1.8-24 0c2.4-2.8 3.4-6.3 3.5-10.3m5.3 14c.6 1.9 1.7 2.8 3.2 2.8s2.6-.9 3.2-2.8"/>',
send:'<path d="M39.4 8.6c-10 3.9-19.8 8.3-29.3 13.3c-1.6.8-1.5 2.1.2 2.7c3.7 1.4 7.4 2.6 11.2 3.7c1.3 3.7 2.7 7.4 4.3 11c.7 1.6 2 1.6 2.7 0c4.1-10 7.8-20.2 10.9-30.7"/><path d="M21.8 28C27.6 21.6 33.4 15.2 39 8.9"/>',
more:'<path d="M11.8 24c-.1-1.1.7-1.6 1.5-1.3c.9.3 1.1 1.4.5 2.2c-.7.7-1.9.2-2-.9m11 0c-.1-1.1.7-1.6 1.5-1.3c.9.3 1.1 1.4.5 2.2c-.7.7-1.9.2-2-.9m11 0c-.1-1.1.7-1.6 1.5-1.3c.9.3 1.1 1.4.5 2.2c-.7.7-1.9.2-2-.9"/>',
link:'<path d="M20.5 27.5c-2.3-2.2-2.4-5.2-.2-7.5c2-2.1 4.2-4.3 6.5-6.4s5.4-2 7.6.1c2.1 2.2 2.1 5.2.1 7.4c-1.3 1.4-2.7 2.8-4.1 4.1"/><path d="M27.5 20.5c2.3 2.2 2.4 5.2.2 7.5c-2 2.1-4.2 4.3-6.5 6.4s-5.4 2-7.6-.1c-2.1-2.2-2.1-5.2-.1-7.4c1.3-1.4 2.7-2.8 4.1-4.1"/>',
book:'<path d="M14 9.5c6.6-.5 13.4-.5 19.9.1c.6 9.7.6 19.4.1 29.1c-6.5.6-13 .6-19.5.1c-.6-9.8-.6-19.5-.5-29.3"/><path d="M10.5 14.5c1.5-.1 2.9-.1 4.3 0M10.5 24c1.5-.1 2.9-.1 4.3 0m-4.3 9.5c1.5-.1 2.9-.1 4.3 0M20 18q4.5-.3 9 0m-9 6q4.5-.3 9 0"/>',
map:'<path d="M8 12.5c4.5-1.7 9-2.6 13.5-1.9c3 .5 6 1.8 9 2.1c3.1.3 6.3-.5 9.5-1.7c.6 7.6.5 15.4 0 23c-3.3 1.3-6.6 2.1-9.8 1.8c-3-.3-6-1.7-9-2.1c-4.3-.6-8.7.5-13 2.1c-.6-7.8-.6-15.6-.2-23.3"/><path d="M20.7 10.9c.3 7.5.3 15.1.2 22.5m9.5-20.5c.1 7.5 0 15.1-.1 22.5m3-17.6c1.2 1.4 2.3 2.7 3.3 4.1"/><path d="M36.8 17.5c-1.3 1.4-2.5 2.9-3.6 4.4M12 27.5h.01M15.5 24h.01"/>',
users:'<path d="M18 11.5c3.4-.1 5.6 2.1 5.6 5.5c0 3.3-2.2 5.5-5.5 5.5s-5.5-2.2-5.5-5.5s2.2-5.4 5.4-5.5m-10.5 27C7.7 32 12 27.8 18 27.8S28.3 32 28.5 38.5q-10.5 1.05-21 0m22-26.3c3.3.7 5.2 3.1 4.9 6.4c-.2 2.4-1.5 4.1-3.7 4.8m1.8 5c4.5 1.2 7.4 4.8 7.8 9.9c-2.5.4-5.1.6-7.7.6"/>',
lock:'<path d="M15 25.5c6-.7 13-.6 18.5 0c1.1 4.7 1 10.5.3 15c-6.8.9-13.3.7-19.2 0c-.8-4.8-.7-10.4.4-15"/><path d="M16.5 24.8c-.3-5.9.7-11.4 5.4-12.7s8.7 1.3 9.3 6.3c.2 2.1.3 4.3.2 6.5m-7.3 5.7h.01m-.01 4.2v2.6"/>',
warning:'<path d="M24 9.5c5.8 9.1 11.3 18.4 16.4 27.9c-5.4.9-10.9 1.3-16.4 1.3s-11-.4-16.4-1.3C12.7 27.9 18.2 18.6 24 9.5"/><path d="M24 20.5q.15 4.2 0 8.1m0 4.4h.01"/>',
usercheck:'<path d="M18.5 12c-2.3.1-4.6.3-6.6.7c-.6 8.8-.6 17.7.1 26.2q12 1.2 24 0c.7-8.5.7-17.4.1-26.2c-2-.4-4.3-.6-6.6-.7"/><path d="M19 13.5c0-2.9 2-4.7 5-4.7s5 1.7 5 4.6c-3.3.5-6.7.5-10 .1m-1.5 12c1.7 1.9 3.3 3.8 4.8 5.8c2.6-3.8 5.3-7.4 8.2-10.9"/>',
logoff:'<path d="M20 9.5c-2.8-.1-5.3 0-7.6.4q-.9 14.1 0 28.2c2.3.4 4.8.5 7.6.4m.5-14.5c5.3-.2 10.7-.2 16 0"/><path d="M30.5 17.5c2.2 2.1 4.3 4.3 6.3 6.5c-2 2.2-4.1 4.3-6.3 6.4"/>',
dog:'<path d="M22.6 30.8c.9-.1 1.7-.1 2.5.1c-.4.5-.9.8-1.5 1.1c-.5-.3-.8-.7-1-1.2m7.2-3.7c-.1.4 0 .7.2 1"/><path d="M11.8 23c-.2 1.6-.3 3.2-.2 4.9c.9 2.5 2 5 3.2 7.4c3 1 6 1.9 9.1 2.6c3.1-1.2 6.1-2.5 9.1-4c1.2-1.8 2.3-3.7 3.2-5.7c0-1.7-.2-3.5-.6-5.2"/><path d="M17.4 27.1c-.1.3 0 .6.1.8m.7-9.2q-.9.9-1.2 2.1c-.8.5-1.5 1.1-2 1.8c-1.3-.1-2.7-.1-4 .1c-.5-.7-1.1-1.3-1.9-1.8c.6-1.8 1.1-3.7 1.3-5.6c1.8-1.6 3.5-3.4 5.1-5.3c1.2.4 2.5.6 3.8.7q.6 1.5 1.5 2.7c2.1.2 4.2.2 6.3.1c.7-.8 1.3-1.7 1.7-2.7q1.95 0 3.9-.6c1.5 1.8 3.1 3.6 4.9 5.2c.2 1.9.7 3.8 1.3 5.6c-.6.5-1.1 1.1-1.5 1.7c-1.4-.2-2.8-.1-4.3.1c-.6-.8-1.4-1.3-2.3-1.8c-.2-.8-.5-1.5-1-2.2"/>',
paw:'<path d="M21.8 8.5c2-.1 3.5 1.1 3.6 2.6c.3 1.7-.9 3.6-2.7 3.6c-1.7 0-3.2-1.1-3.5-2.9c0-1.6 1.4-3.1 3-3.2Zm11.3 6.2c1.6 0 3.4 1.4 3.3 3.1c-.2 1.8-1.8 3-3.3 3.1c-1.8-.2-3.3-1.7-2.9-3.4c0-1.8 1.5-3.2 3.5-2.8ZM36.7 27c1.5.1 2.6 1.4 2.8 3.2c-.3 1.6-1.5 2.7-2.9 3c-1.7.1-2.9-.7-3.4-2.4c-.2-1.4.8-3.1 2.2-3.6Zm-17.3-5.9c.9 0 1.9 0 2.8.3c1 .4 1.9 1 2.7 1.7q.9 1.2 1.5 2.4c.4 1 .6 2.1.7 3.2c.2 1.7.1 3.4-.1 5.1c0 .9-.1 1.7-.4 2.5c-.3.6-.8 1.1-1.3 1.5c-.5.6-1.1 1.1-1.8 1.4c-.8.2-1.5.3-2.3.2c-.6.1-1.3 0-1.8-.2c-.7-.5-1.3-1-1.8-1.7c-.6-.5-1.1-1.2-1.4-1.9c-.5-.8-.9-1.8-1.1-2.8c-1-.3-1.9-.8-2.7-1.4c-.8-.1-1.5-.4-2.2-.8c-.6-.5-1-1.1-1.4-1.8c-.3-.7-.4-1.4-.5-2.2c0-.6.1-1.3.4-1.9c.2-.8.6-1.5 1.1-2.1c.6-.5 1.2-.9 1.9-1.2c.7-.4 1.4-.6 2.2-.7c1.8-.1 3.7.1 5.5.4"/>',
letter:'<path d="M8 14c11-1.2 22-1.1 32 0c1 6.6.9 13.6 0 19.8c-11 1.1-22 1-31.9 0c-1-6.3-1-13.4-.1-19.8"/><path d="M9.5 15.5c1.8 1.8 3.6 3.4 5.4 4.9m18.2-.2c1.8-1.5 3.6-3.1 5.3-4.8M24 28.6c-4-2.7-5.1-5.1-3.7-6.6c1.7-1.8 3.5 0 3.7 1.1c.4-1.3 2.2-2.9 3.7-1.1c1.4 1.7 0 3.9-3.7 6.6"/>',
daisy:'<path d="M34.1 24.1c0 1 3.7 1.9 4.5 3c.9 1 1 2.4.7 3.2c-.5.9-1.5 1.9-2.8 2c-1.4.1-4.6-2.1-5.3-1.4s1.1 4 1 5.4s-1 2.7-1.8 3c-.8.4-2.2.2-3.4-.7c-1-1-2.1-4.8-3-4.8c-1.1 0-1.8 3.9-2.9 4.9c-1 .8-2.5.9-3.4.6c-.9-.4-1.8-1.5-2-2.9c-.2-1.3 1.8-4.6 1.2-5.3c-.6-.8-3.8 1.3-5.2 1.1c-1.3-.1-2.6-1.1-2.9-2c-.4-.9-.2-2.2.7-3.1c.9-1.1 4.8-2.1 4.8-3.1s-3.9-1.8-4.8-2.8c-.9-1.1-.9-2.7-.5-3.5c.4-1 1.5-1.9 2.8-2c1.4-.1 4.7 2 5.3 1.4c.6-.7-1.6-3.9-1.5-5.3c.3-1.4 1.4-2.8 2.3-3.2c.9-.3 2.4 0 3.3 1c1.1.9 1.8 4.6 2.8 4.6c.9 0 1.9-4 2.9-4.9c1.1-.9 2.7-.8 3.6-.4c.8.5 1.7 1.5 1.8 2.9s-2 4.6-1.4 5.3c.8.7 4.2-1.5 5.6-1.3c1.4.1 2.3 1.1 2.6 2.1c.4.8.3 2.2-.6 3.3c-.8.9-4.4 2-4.4 2.9"/><path d="M24.1 19.7c2.5 0 4.3 1.8 4.3 4.3c0 2.4-1.8 4.3-4.3 4.3s-4.3-1.8-4.3-4.3c0-2.4 1.7-4.2 4.3-4.3"/>',
cupcake:'<path d="M12.6 25.6c-.5-1-.7-2.1-.8-3.2c.7-1.1 1.5-2 2.5-2.8c1.1-.4 2.2-.6 3.4-.6c.5-1 1.1-2 1.8-2.8c.6-.5 1.4-.8 2.1-1.1c.8-.4 1.7-.7 2.6-.8c.7.2 1.3.5 1.8 1c.8 0 1.5.2 2.2.6c.8 1 1.4 2 2 3.2c1.2.1 2.4.3 3.6.8c.9.7 1.6 1.5 2.3 2.4c-.1 1.1-.3 2.2-.7 3.2c-7.6.8-15.2.9-22.8.1"/><path d="M14.5 25.8c.4 4.6.9 9.3 1.6 13.9c5.4.1 10.7 0 16.1-.2c.6-4.6 1.1-9.2 1.4-13.8M23 8.7c1.8-.7 3.5.3 4 2.2c.5 2-1.3 3.3-3 3.4c-2 0-3.3-1.4-2.9-3.3c.3-2.1 2.3-2.9 3.8-2.3Z"/><path d="M20.3 26q0 6.6.6 13.2m6.4-13.1c-.3 4.4-.4 8.8-.4 13.2"/>',
sent:'<path d="M12.5 25.5c2.6 2.8 5.2 5.6 7.6 8.6c5.3-6.7 10.9-13.2 16.8-19.5"/>',
read:'<path d="M7.5 25.5c2.4 2.6 4.8 5.3 7 8.1c5-6.4 10.3-12.6 15.8-18.6M19.5 26.2c2.1 2.3 4.2 4.6 6.2 7.1c4.8-6.2 9.9-12.2 15.2-18"/>',
unmatch:'<path d="M24 39c-7-5.5-13.5-10.8-15.5-17.5c-1.5-5 1-9.5 5.5-10.3c4-.7 7.7 1.6 10 5.4c2.3-3.9 6-6.2 10-5.4c4.5.9 7 5.4 5.4 10.4c-2.1 6.7-8.5 12-15.4 17.4"/><path d="M26.5 15.2l-4.2 7l4.8 3.6l-4.8 8"/>',
hotchat:'<path d="M26.5 8.5c-5.4 5.8-10.4 11.8-14.2 17.6c3.4.2 6.8.3 10.2.3c-1.2 4.4-2.5 8.8-4 13.1c6.2-6.1 11.8-12.6 16.2-19.2c-3.5-.2-7-.3-10.5-.3c.9-3.8 1.7-7.7 2.3-11.5"/>',
monitor:'<path d="M8.5 24c4.4-6.4 9.8-9.7 15.5-9.7s11.1 3.3 15.5 9.7c-4.4 6.4-9.8 9.7-15.5 9.7S12.9 30.4 8.5 24"/><path d="M24 19.2c2.8-.1 4.8 1.9 4.8 4.8s-2 4.8-4.8 4.8s-4.8-1.9-4.8-4.8s2-4.7 4.8-4.8"/>',
diary:'<path d="M12.5 9.5c7.8-.6 15.6-.6 23 .1c.7 9.6.7 19.3.1 28.9c-7.5.6-15.2.6-22.8.1c-.6-9.7-.6-19.4-.3-29.1"/><path d="M18.5 9.5c.1 4.2.1 8.4 0 12.6c1.8-1.4 3.5-2.8 5.2-4.2c1.7 1.4 3.4 2.8 5.1 4.2c.1-4.2.1-8.4 0-12.6m-10.3 19h11m-11 5.5h7.5"/>',
calendar:'<path d="M9.5 14.5c9.6-.8 19.3-.8 29 0c.7 7.8.7 15.7 0 23.5c-9.7.8-19.4.8-29 0c-.7-7.8-.7-15.7 0-23.5"/><path d="M16.5 9.5v6m15-6v6m-21.5 6.5h28m-21 6.5h.01m6.99 0h.01m6.99 0h.01m-14 6h.01m6.99 0h.01"/>',
mic:'<path d="M24 9.5c3.4 0 5.6 2.3 5.6 5.8v9.2c0 3.5-2.2 5.8-5.6 5.8s-5.6-2.3-5.6-5.8v-9.2c0-3.5 2.2-5.8 5.6-5.8"/><path d="M13 22.5c0 6.5 4.6 11.2 11 11.2s11-4.7 11-11.2M24 33.8v6.2m-6 0h12"/>',
sticker:'<path d="M24 8.5c8.8 0 15.5 6.7 15.5 15.5S32.8 39.5 24 39.5S8.5 32.8 8.5 24S15.2 8.5 24 8.5"/><path d="M18.2 20.5h.01M29.8 20.5h.01M17.5 28c2.2 3.2 5.6 4.5 9.6 3.6c1.4-.3 2.6-1.1 3.4-2.1"/>',
phone:'<path d="M14.5 10.5c2-.8 4.1-.4 5.4 1.4l2.3 3.6c.9 1.4.7 3.2-.5 4.4l-2.1 2.1c2 3.7 5.1 6.8 8.8 8.8l2.1-2.1c1.2-1.2 3-1.4 4.4-.5l3.6 2.3c1.8 1.3 2.2 3.4 1.4 5.4c-1.4 3.1-4.9 4.5-8.4 3.6C20.2 36.6 11.4 27.8 8.5 16.5c-.9-3.5.5-7 3.6-8.4Z"/>',
video:'<path d="M8.5 14.5c7.8-.6 15.7-.6 23.5 0c.6 6.3.6 12.7 0 19c-7.8.6-15.7.6-23.5 0c-.6-6.3-.6-12.7 0-19"/><path d="M32 20.5l8.5-4.8c.8-.4 1.5.1 1.5 1v14.6c0 .9-.7 1.4-1.5 1L32 27.5"/>'
};
const CHAT_PLUS_ITEMS=[
  {id:'photo',label:'照片',icon:'photo'},
  {id:'voice',label:'语音',icon:'mic'},
  {id:'location',label:'定位',icon:'map'},
  {id:'sticker',label:'表情包',icon:'sticker'},
  {id:'call',label:'语音通话',icon:'phone'},
  {id:'videocall',label:'视频电话',icon:'video'}
];
const I=(name,cls='ic')=>`<svg class="${cls}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.info}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const $=id=>document.getElementById(id);
const localDateStr=ts=>{try{const d=new Date(ts||Date.now());return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}catch{return new Date().toISOString().slice(0,10)}};
const displayName=c=>String(c?.nickname||c?.display_name||c?.name||'').trim()||c?.name||'';
const cleanBodyText=(txt,sender='ai',preserveParagraphs=false)=>{
  const s=String(txt??'');
  if(sender==='user')return s;
  if(globalThis.ParallelOffline?.stripProtocolTags)return globalThis.ParallelOffline.stripProtocolTags(s,{preserveParagraphs});
  return s.replace(/^(?:[ \t]*(?:\[|【)\s*(?:短信|见面)(?:[\s:：·・\-]*(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}[\sT]*)?\d{1,2}\s*[:：]\s*\d{2}(?:\s*[:：]\s*\d{2})?)?\s*(?:\]|】)[ \t]*)+/gm,'');
};
const rawApi=async(path,data)=>{if(globalThis.ParallelOffline)return globalThis.ParallelOffline.request(path,data);const o=await fetch('/api'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});let body;try{body=await o.json()}catch{throw Error('服务端没有返回 JSON')}if(!o.ok){const err=new Error(body.error||'请求失败');err.apiError=body.apiError||null;throw err;}return body};
const api=async(path,data)=>{
  const key=generatingRequestPair(path,data);
  beginTypingRequest(key);
  try{
    renderTypingChange(key);
    const result=await rawApi(path,data);
    if(!String(path).startsWith('/square')&&typeof scheduleSquareSync==='function')scheduleSquareSync();
    return result;
  }finally{
    endTypingRequest(key);
    renderTypingChange(key);
  }
};
const TR_MINOR_TOKENS=new Set(['ok','okay','app','wifi','ai','id','ip','vip','bgm','npc','cp','ui','ux','api','vr','ar','pdf','gps','dna','mv','tv','cd','usb','gif','png','jpg','atm','diy','ktv','ceo','hr','pr','qa','pm','am','km','cm','kg','ml','mg','re','re0','re1','re2','re3','re4','re5','re6','re7','re8','mcu','tva','bsaa','stars','ubcs','lol','omg','btw','vs','kfc','bmw','ps5','pc','ios','mac']);
const computeContentVersionClient=text=>{
  if(globalThis.ParallelOffline?.computeContentVersion)return globalThis.ParallelOffline.computeContentVersion(text);
  const normalized=String(text??'').replace(/\r\n?/g,'\n').trim();
  let h1=0x811c9dc5,h2=0x01000193;
  for(let i=0;i<normalized.length;i++){
    const ch=normalized.charCodeAt(i);
    h1^=ch;h1=Math.imul(h1,0x01000193)>>>0;
    h2^=(ch+(i&0xff));h2=Math.imul(h2,0x85ebca6b)>>>0;
  }
  return `v1:${normalized.length}:${h1.toString(16).padStart(8,'0')}${h2.toString(16).padStart(8,'0')}`;
};
const needsChineseTranslationClient=(rawText,ignoreNames=[])=>{
  if(globalThis.ParallelOffline?.needsChineseTranslation)return globalThis.ParallelOffline.needsChineseTranslation(rawText,ignoreNames);
  const stripped=String(rawText??'').replace(/https?:\/\/\S+|www\.\S+/gi,' ').trim();
  if(!stripped)return false;
  if(/[\u3040-\u309f\u30a0-\u30ff\u31f0-\u31ff\uac00-\ud7af\u1100-\u11ff\u0400-\u04ff\u0370-\u03ff\u0600-\u06ff\u0e00-\u0e7f\u0590-\u05ff]/.test(stripped))return true;
  const hanCount=(stripped.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g)||[]).length;
  const latinWords=stripped.match(/[A-Za-z\u00c0-\u024f]+(?:'[A-Za-z\u00c0-\u024f]+)*/g)||[];
  const totalLatin=latinWords.reduce((s,w)=>s+w.length,0);
  if(hanCount===0&&totalLatin===0)return false;
  if(hanCount===0&&totalLatin>0){
    if(latinWords.length===1&&TR_MINOR_TOKENS.has(latinWords[0].toLowerCase()))return false;
    return totalLatin>=2||latinWords.length>1;
  }
  if(hanCount>0&&totalLatin===0)return false;
  const ignored=new Set();
  for(const nm of (ignoreNames||[])){
    for(const part of (String(nm||'').match(/[A-Za-z\u00c0-\u024f]+(?:'[A-Za-z\u00c0-\u024f]+)*/g)||[])){
      if(part.length>=2)ignored.add(part.toLowerCase());
    }
  }
  const sub=latinWords.filter(w=>{const lo=w.toLowerCase();return lo.length>1&&!TR_MINOR_TOKENS.has(lo)&&!ignored.has(lo);});
  const subChars=sub.reduce((s,w)=>s+w.length,0);
  return sub.length>=2||(sub.length===1&&subChars>=7);
};
const loadCollapsedTranslations=()=>{try{const raw=localStorage.getItem('parallel-collapsed-translations');const arr=raw?JSON.parse(raw):[];return new Set(Array.isArray(arr)?arr.map(String):[]);}catch{return new Set()}};
const saveCollapsedTranslations=()=>{try{localStorage.setItem('parallel-collapsed-translations',JSON.stringify([...state.collapsedTranslations].slice(-300)));}catch{}};
const PRESET_GROUP_COLLAPSE_KEY='parallel-collapsed-preset-groups';
const loadCollapsedPresetGroups=()=>{try{const raw=JSON.parse(localStorage.getItem(PRESET_GROUP_COLLAPSE_KEY)||'[]');return new Set(Array.isArray(raw)?raw.filter(x=>typeof x==='string').slice(-100):[]);}catch{return new Set();}};
const saveCollapsedPresetGroups=()=>{try{localStorage.setItem(PRESET_GROUP_COLLAPSE_KEY,JSON.stringify([...state.collapsedPresetGroups].slice(-100)));}catch{}};

const state={tab:'discover',profiles:[],sources:[],settings:{},activeId:(()=>{try{return localStorage.getItem('parallel-active-profile')||''}catch{return ''}})(),candidates:[],deckIndex:0,threads:[],threadId:'',messages:[],translations:{},translatingIds:new Set(),translationAutoAttempted:new Set(),collapsedTranslations:loadCollapsedTranslations(),expandedTranslations:new Set(),meetings:[],surveillanceMap:{},diaryMap:{},diarySummaryMap:{},lastKnownDate:localDateStr(),activeMeetingId:'',meetingLocation:'',hotChat:false,chatPlusOpen:false,profileMenuOpen:false,memoryCategory:'all',lastMemoriesData:null,chatMode:'chat',chatBusy:false,queue:{count:0,pendingIds:[],dueAt:0,remainingMs:0,status:'idle',blocked:false,paused:false,paceMode:'daily',hotChat:false,delayMinutes:0,targetTimeLabel:'',scheduleReason:''},taskState:null,bgErrors:null,activeErrorContext:null,retryInflight:false,flushBusy:false,revealingBubbles:false,hiddenReplyIds:new Set(),lastSendAt:0,lastUserActiveAt:Date.now(),proactiveBusy:false,idleTickCount:0,terminalTab:'api',presetMode:'chat',collapsedPresetGroups:loadCollapsedPresetGroups(),presets:[],presetDiagnostics:{},systemLogs:[],logFilterMode:'all',profileDraft:null,identResults:[],editPresetId:null,presetImportDraft:null,loading:false,draftInputs:{},renderedThreadId:'',bgTickCount:0,apiCheckPrompted:false};
const tabs=[{id:'profile',label:'我的',detail:'我的 Profile',icon:'user'},{id:'discover',label:'发现',detail:'发现心动',icon:'sparkleheart'},...(globalThis.ParallelOffline?[{id:'square',label:'广场',detail:'广场',icon:'globe'}]:[]),{id:'messages',label:'消息',detail:'你的消息',icon:'message'},{id:'terminal',label:'终端',detail:'终端设置',icon:'terminal'}];
let toastTimer;
function toast(text){const node=$('toast');node.textContent=text;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),4000)}
function activeProfile(){return state.profiles.find(p=>p.id===state.activeId)||null}
const WORLD_ENTRY_POSITION_KEY='parallel-world-entry-position';
let updateWorldEntryPlacement=null;
function bindWorldEntryPosition(el){
  let saved=null,drag=null,blockPointerClick=false,frame=0;
  try{
    const p=JSON.parse(localStorage.getItem(WORLD_ENTRY_POSITION_KEY));
    if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))saved=p;
  }catch{}
  const blockedControls=()=>[$('mobile-nav'),$('chat-form'),$('chat-plus-panel'),$('chat-sticker-picker')].filter(Boolean);
  let observed=[];
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(refresh):null;
  function refresh(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const controls=blockedControls();
      if(controls.length!==observed.length||controls.some((node,i)=>node!==observed[i])){
        observer?.disconnect();controls.forEach(node=>observer?.observe(node));observed=controls;
      }
      if(!drag?.moved)place(saved);
    });
  }
  function viewportOrigin(){
    const vv=window.visualViewport;
    return {x:vv?.offsetLeft||0,y:vv?.offsetTop||0,width:vv?.width||innerWidth,height:vv?.height||innerHeight};
  }
  function place(position){
    if(!position){
      el.classList.remove('is-positioned');el.style.removeProperty('left');el.style.removeProperty('top');
      return null;
    }
    const viewport=viewportOrigin(),style=getComputedStyle(el);
    const inset=(side)=>8+(parseFloat(style.getPropertyValue('--world-safe-'+side))||0);
    const minX=viewport.x+inset('left'),minY=viewport.y+inset('top');
    const maxX=viewport.x+viewport.width-inset('right')-el.offsetWidth;
    let bottom=viewport.y+viewport.height-inset('bottom');
    for(const control of observed){
      if(!control.isConnected)continue;
      const r=control.getBoundingClientRect();
      if(r.width&&r.height&&r.bottom>minY)bottom=Math.min(bottom,r.top-8);
    }
    const x=Math.max(minX,Math.min(maxX,viewport.x+position.x));
    const y=Math.max(minY,Math.min(bottom-el.offsetHeight,viewport.y+position.y));
    el.classList.add('is-positioned');el.style.left=x+'px';el.style.top=y+'px';
    return {x:x-viewport.x,y:y-viewport.y};
  }
  function remember(position){
    saved=position;
    try{localStorage.setItem(WORLD_ENTRY_POSITION_KEY,JSON.stringify(saved));}catch{}
  }
  el.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||drag)return;
    const r=el.getBoundingClientRect();
    blockPointerClick=false;
    drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,grabX:e.clientX-r.left,grabY:e.clientY-r.top,moved:false};
    el.setPointerCapture(e.pointerId);
  });
  function follow(e){
    if(drag?.id!==e.pointerId)return null;
    if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7)return null;
    drag.moved=blockPointerClick=true;
    el.classList.add('is-dragging');
    const view=viewportOrigin();
    return place({x:e.clientX-drag.grabX-view.x,y:e.clientY-drag.grabY-view.y});
  }
  el.addEventListener('pointermove',follow);
  el.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const end=follow(e);
    drag=null;el.classList.remove('is-dragging');
    if(end)remember(end);
    else if(e.pointerType==='touch'){
      // Some engines suppress the compatibility click after a captured touch.
      blockPointerClick=true;void openWorldAnomalies();
    }
  });
  function cancel(e){
    if(drag?.id!==e.pointerId)return;
    drag=null;blockPointerClick=true;el.classList.remove('is-dragging');place(saved);
  }
  el.addEventListener('pointercancel',cancel);
  el.addEventListener('lostpointercapture',cancel);
  el.addEventListener('click',e=>{
    // Native keyboard activation remains available after a pointer move.
    if(blockPointerClick&&(e.detail!==0||e.pointerType==='touch')){e.preventDefault();e.stopPropagation();}
  });
  el.addEventListener('keydown',e=>{
    const step={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];
    if(!step||e.ctrlKey||e.altKey||e.metaKey)return;
    e.preventDefault();e.stopPropagation();
    const r=el.getBoundingClientRect(),view=viewportOrigin();
    remember(place({x:r.left-view.x+step[0],y:r.top-view.y+step[1]}));
  });
  const viewport=window.visualViewport;
  viewport?.addEventListener('resize',refresh);
  viewport?.addEventListener('scroll',refresh);
  window.addEventListener('resize',refresh);
  updateWorldEntryPlacement=refresh;
  refresh();
  return ()=>{
    viewport?.removeEventListener('resize',refresh);
    viewport?.removeEventListener('scroll',refresh);
    window.removeEventListener('resize',refresh);
    cancelAnimationFrame(frame);observer?.disconnect();updateWorldEntryPlacement=null;
  };
}
let disposeWorldEntryPosition=null;
function renderWorldEntry(){
  let el=$('world-anomaly-entry');if(!globalThis.ParallelOffline||!activeProfile()){el?.remove();disposeWorldEntryPosition?.();disposeWorldEntryPosition=null;return;}
  if(!el){el=document.createElement('button');el.id='world-anomaly-entry';el.type='button';el.className='world-anomaly-entry';el.dataset.action='world-anomalies-open';el.setAttribute('aria-label','世界扰动');el.title='世界扰动';el.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="24" cy="24" r="14"/><ellipse cx="24" cy="24" rx="22" ry="8" transform="rotate(-32 24 24)"/><path d="M35 6v8M31 10h8"/></svg>';document.body.append(el);disposeWorldEntryPosition=bindWorldEntryPosition(el);}
  const rules=activeProfile()?.world_anomalies?.rules||[],count=rules.filter(r=>r.active).length;
  el.classList.toggle('active',count>0);el.setAttribute('aria-label',count?'世界扰动，'+count+' 项生效':'世界扰动');el.dataset.count=count?String(count):'';updateWorldEntryPlacement?.();
}
const worldToolkitTabs=active=>'<nav class="world-toolkit-tabs" aria-label="世界扰动玩法">'+
  [['rules','世界扰动'],['impression','记忆注入'],['story','平行世界']].map(([id,label])=>
    '<button type="button" class="btn '+(active===id?'primary':'ghost')+'" aria-pressed="'+String(active===id)+'" data-world-toolkit-tab="'+id+'">'+label+'</button>').join('')+'</nav>';
function bindWorldToolkitTabs(pid){
  $('modal-root').querySelectorAll('[data-world-toolkit-tab]').forEach(button=>button.onclick=()=>{
    if(state.activeId===pid&&button.getAttribute('aria-pressed')!=='true')void openWorldAnomalies(button.dataset.worldToolkitTab);
  });
}
const worldToolkitClose='<button type="button" class="btn ghost" data-action="close-modal">关闭</button>';
async function openWorldAnomalies(tab='rules'){
  if(!globalThis.ParallelOffline||!activeProfile())return toast('请先创建 Profile');
  const pid=state.activeId;
  modal(worldToolkitTabs(tab)+'<p class="caption">正在读取当前世界……</p>',worldToolkitClose);
  bindWorldToolkitTabs(pid);
  const epoch=modalRequestSeq;
  try{
    const data=tab==='rules'?await api('/world-anomalies',{profileId:pid}):tab==='story'?await parallelStoryApi(pid,'list'):await rawApi('/memory-impressions',{profileId:pid});
    if(state.activeId!==pid||epoch!==modalRequestSeq)return;
    if(tab==='impression')renderMemoryImpressions(pid,data);
    else if(tab==='story')renderParallelStoryList(pid,data);
    else renderWorldAnomalies(pid,data);
  }
  catch(e){if(epoch===modalRequestSeq){closeModal();toast(e.message);}}
}
function renderWorldAnomalies(pid,data){
  const p=state.profiles.find(x=>x.id===pid);if(!p||state.activeId!==pid)return;
  p.world_anomalies={...(p.world_anomalies||{}),rules:data.rules,revision:data.revision};renderWorldEntry();
  modal(worldToolkitTabs('rules')+'<div class="kicker">WORLD ANOMALIES</div><h2>世界扰动</h2><p class="caption">改变 '+esc(p.name)+' 所处世界的规则。开关影响所有角色与互动模式；开启和关闭都会在角色下一次自然生成时感知；已有监控会逐个刷新，保留过去记录。</p><div class="world-rule-list">'+(data.rules.length?data.rules.map(r=>'<div class="world-rule"><div class="world-rule-text"><b>'+esc(r.name)+'</b><small>'+esc(r.description)+'</small><span class="world-rule-status">'+(r.active?'正在影响世界':'未激活')+'</span></div><button type="button" role="switch" aria-checked="'+String(r.active)+'" class="world-switch" data-world-id="'+esc(r.id)+'" aria-label="'+esc(r.name)+'"><span></span></button></div>').join(''):'<div class="world-empty">目前没有世界扰动。创建一个设定，等你想玩的时候再开启。</div>')+'</div><div class="world-create"><h3>新建世界扰动</h3><div class="field"><label for="world-name">名称</label><input id="world-name" maxlength="60" placeholder="例如：兽化"></div><div class="field"><label for="world-description">世界观设定</label><textarea id="world-description" rows="4" maxlength="1600" placeholder="例如：所有角色长出符合自己气质的兽耳和兽尾。"></textarea></div><p class="caption">新设定默认关闭，不需要填写开启或关闭时的反应。</p></div>','<button type="button" class="btn ghost" data-action="close-modal">关闭</button><button type="button" class="btn primary" id="world-create-btn">创建</button>');
  bindWorldToolkitTabs(pid);
  const epoch=modalRequestSeq;let busy=false;
  const mutate=async(action)=>{
    if(busy||pid!==state.activeId||epoch!==modalRequestSeq)return;busy=true;
    const buttons=[...$('modal-root').querySelectorAll('.world-switch,#world-create-btn')];buttons.forEach(x=>x.disabled=true);
    try{const next=await api('/world-anomaly',{profileId:pid,expectedRevision:data.revision,...action});if(pid===state.activeId&&epoch===modalRequestSeq)renderWorldAnomalies(pid,next);}
    catch(e){toast(e.message);if(pid===state.activeId&&epoch===modalRequestSeq)buttons.forEach(x=>x.disabled=false);}
    finally{busy=false;}
  };
  $('world-create-btn').onclick=()=>{const name=$('world-name').value.trim(),description=$('world-description').value.trim();if(!name||!description)return toast('请填写名称和世界观设定');void mutate({action:'create',name,description});};
  $('modal-root').querySelectorAll('[data-world-id]').forEach(el=>el.onclick=()=>void mutate({action:'toggle',id:el.dataset.worldId,active:el.getAttribute('aria-checked')!=='true'}));
}

function renderMemoryImpressions(pid,data,selectedId='',notice='',previousPicks=[]){
  if(pid!==state.activeId)return;
  const current=data.templates.find(t=>t.id===selectedId)||null;
  const fields=(v)=>'<div class="field"><label for="impression-name">名称</label><input id="impression-name" maxlength="60" value="'+esc(v?.name||'')+'" placeholder="例如：如果结婚"></div>'+
    '<div class="field"><label for="impression-text">突然出现的念头或记忆</label><textarea id="impression-text" rows="4" maxlength="1600" placeholder="写下角色脑海里突然浮现的画面或念头">'+esc(v?.text||'')+'</textarea></div>';
  const statusLine='<p class="caption impression-status" id="impression-status" role="status">'+esc(notice)+'</p>';
  if(!current){
    const list=data.templates.map(t=>'<button type="button" class="world-rule impression-list-row" data-impression-open="'+esc(t.id)+'"><b>'+esc(t.name)+'</b><small>'+ (t.recipients.length?'已注入 '+t.recipients.length+' 位':'草稿')+'</small><span aria-hidden="true">›</span></button>').join('');
    modal(worldToolkitTabs('impression')+'<div class="kicker">MEMORY IMPRESSIONS</div><h2>记忆注入</h2><p class="caption">先保存一段记忆，再打开条目选角色。只会给你选中的人。</p>'+
      (list?'<div class="world-rule-list" aria-label="已有记忆">'+list+'</div>':'')+
      '<section class="'+(list?'world-create':'')+'"><h3>新建记忆</h3>'+fields(null)+'</section>'+statusLine,
      worldToolkitClose+'<button type="button" class="btn primary" id="impression-save">保存草稿</button>');
  }else{
    const received=new Map((current.receiptStates||[]).map(row=>[row.characterId,row.received]));
    const picked=new Set(previousPicks);
    const picks=data.characters.map(c=>{
      const done=current.recipients.includes(c.id);
      return '<label class="world-recipient'+(done?' is-delivered':'')+'"><input type="checkbox" value="'+esc(c.id)+'" data-impression-recipient'+(done?' disabled':picked.has(c.id)?' checked':'')+'><span>'+esc(c.name)+' <small>'+esc(c.source)+'</small></span>'+(done?'<small class="impression-receipt">'+(received.get(c.id)?'已消化':'待消化')+'</small>':'')+'</label>';
    }).join('');
    modal('<button type="button" class="btn ghost impression-back" id="impression-back">‹ 返回记忆列表</button><div class="kicker">MEMORY IMPRESSIONS</div><h2>记忆详情</h2>'+
      '<p class="caption">修改只影响以后注入的版本。已经给出去的不会改变。</p>'+fields(current)+
      '<details class="impression-dropdown"'+(picked.size?' open':'')+'><summary id="impression-summary">选择注入角色</summary>'+
      '<fieldset class="world-recipient-field"><legend class="sr-only">角色名单</legend>'+(picks||'<p class="caption">还没有匹配的角色。</p>')+'</fieldset></details>'+statusLine,
      '<button type="button" class="btn ghost" id="impression-delete">删除条目</button><button type="button" class="btn ghost" id="impression-save">保存修改</button><button type="button" class="btn primary" id="impression-inject" disabled>注入</button>');
  }
  bindWorldToolkitTabs(pid);
  const epoch=modalRequestSeq,isCurrent=()=>state.activeId===pid&&epoch===modalRequestSeq;
  const status=$('impression-status'),inject=$('impression-inject'),summary=$('impression-summary');
  let busy=false,confirmation='';
  const chosen=()=>[...$('modal-root').querySelectorAll('[data-impression-recipient]:checked:not([disabled])')].map(el=>el.value);
  const refreshPick=()=>{if(!inject)return;const n=chosen().length;inject.disabled=busy||!n;summary.textContent=n?'选择注入角色（已选 '+n+' 位）':'选择注入角色';};
  refreshPick();
  const navigate=async(id)=>{
    if(busy||!isCurrent())return;
    busy=true;
    try{const latest=await rawApi('/memory-impressions',{profileId:pid});if(isCurrent())renderMemoryImpressions(pid,latest,id);}
    catch(e){if(isCurrent())status.textContent=e.message;}
    finally{busy=false;}
  };
  $('modal-root').querySelectorAll('[data-impression-open]').forEach(el=>el.onclick=()=>void navigate(el.dataset.impressionOpen));
  if($('impression-back'))$('impression-back').onclick=()=>void navigate('');
  $('modal-root').querySelectorAll('[data-impression-recipient],#impression-name,#impression-text').forEach(el=>el.addEventListener('input',()=>{
    if(confirmation){confirmation='';status.textContent='';if(inject)inject.textContent='注入';}
    refreshPick();
  }));
  const update=async(action,values={})=>{
    if(busy||!isCurrent())return;
    const selected=chosen();busy=true;
    const root=$('modal-root'),controls=[...root.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled])')];
    controls.forEach(el=>el.disabled=true);
    try{
      const next=await api('/memory-impression',{profileId:pid,expectedRevision:data.revision,action,id:current?.id,...values});
      if(!isCurrent())return;
      const message={create:'草稿已保存。点上面的条目选角色注入。',edit:'已保存。修改只用于以后的注入。',delete:'条目已删除，之前的注入仍然保留。',inject:'已注入。角色会在后续正常互动中自行消化，未处理前保持待消化。'};
      renderMemoryImpressions(pid,next,action==='create'||action==='delete'?'':current?.id,message[action],action==='edit'?selected:[]);
      if(action==='inject')$('impression-summary')?.parentElement?.setAttribute('open','');
    }catch(e){if(isCurrent()){status.textContent=e.message;controls.forEach(el=>el.disabled=false);}}
    finally{busy=false;if(isCurrent())refreshPick();}
  };
  $('impression-save').onclick=()=>{
    const name=$('impression-name').value.trim(),text=$('impression-text').value.trim();
    if(!name||!text){status.textContent='请填写名称和记忆内容。';return;}
    void update(current?'edit':'create',{name,text});
  };
  if($('impression-delete'))$('impression-delete').onclick=()=>{
    if(confirmation!=='delete'){confirmation='delete';if(inject)inject.textContent='注入';status.textContent='只从列表移除，已经注入的不会消失。再次点「删除条目」确认。';return;}
    void update('delete');
  };
  if(inject)inject.onclick=()=>{
    if(busy)return;
    const characterIds=chosen();
    if(!characterIds.length)return;
    if($('impression-name').value.trim()!==current.name||$('impression-text').value.trim()!==current.text){
      status.textContent='有未保存的修改，请先点「保存修改」。';return;
    }
    const key=JSON.stringify(characterIds);
    if(confirmation!==key){
      confirmation=key;
      status.textContent='将注入给 '+data.characters.filter(c=>characterIds.includes(c.id)).map(c=>c.name).join('、')+'。注入后不能撤回。';
      inject.textContent='确认注入';return;
    }
    void update('inject',{characterIds});
  };
}

const parallelStoryApi=(pid,action,data={})=>rawApi('/parallel-story',{profileId:pid,action,...data});
function renderParallelStoryList(pid,data){
  if(pid!==state.activeId)return;
  modal(worldToolkitTabs('story')+'<h2>平行世界</h2><p class="caption">另一种可能，只留在这篇故事里。</p>'+
    '<div class="world-rule-list parallel-story-list" role="region" aria-label="已保存的平行世界">'+(data.stories.length?data.stories.map(s=>
      '<button type="button" class="world-rule parallel-story-link" data-parallel-story-open="'+esc(s.id)+'"><span class="world-rule-text"><b>'+esc(s.name)+'</b><small>'+esc(s.characterName)+(s.turnCount?'':' · 尚未开篇')+'</small></span>'+I('arrow')+'</button>'
    ).join(''):'<div class="world-empty">还没有平行世界。写个开头，看看故事会走到哪里。</div>')+'</div>'+
    '<p class="caption" role="status" id="parallel-story-status"></p>',
    '<button type="button" class="btn primary" id="parallel-story-new">新建平行世界</button>');
  bindWorldToolkitTabs(pid);
  const epoch=modalRequestSeq;
  $('parallel-story-new').onclick=()=>renderParallelStoryCreate(pid,data);
  $('modal-root').querySelectorAll('[data-parallel-story-open]').forEach(button=>button.onclick=async()=>{
    if(button.disabled)return;
    button.disabled=true;
    try{
      const result=await parallelStoryApi(pid,'open',{id:button.dataset.parallelStoryOpen});
      if(pid===state.activeId&&epoch===modalRequestSeq)renderParallelStoryThread(pid,result.story,result.running);
    }catch(e){if(pid===state.activeId&&epoch===modalRequestSeq)$('parallel-story-status').textContent=e.message;}
    finally{button.disabled=false;}
  });
}
function parallelStoryCharacterOptions(characters){
  const groups=new Map(),nameKey=c=>String(c.name??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  for(const c of characters){
    const key=nameKey(c);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(c);
  }
  return characters.map(c=>{
    const group=groups.get(nameKey(c)),version=String(c.version??'').trim();
    const label=group.length===1?[c.name,c.source]:[
      c.name,version||'版本未填写',
      group.some(other=>other.source!==c.source)?c.source:''
    ];
    return '<option value="'+esc(c.id)+'">'+esc(label.filter(Boolean).join(' · '))+'</option>';
  }).join('');
}
function renderParallelStoryCreate(pid,data){
  if(pid!==state.activeId)return;
  modal('<h2>新建平行世界</h2><div class="field"><label for="parallel-story-name">名称</label><input id="parallel-story-name" maxlength="60" placeholder="例如：雨夜的便利店"></div>'+
    '<div class="field"><label for="parallel-story-character">角色</label><select id="parallel-story-character"><option value="">请选择角色</option>'+parallelStoryCharacterOptions(data.characters)+'</select></div>'+
    '<div class="field"><label for="parallel-story-premise">开头</label><textarea id="parallel-story-premise" maxlength="3200" rows="4" placeholder="这一次，故事从哪里开始？"></textarea></div>'+
    '<p class="caption" role="status" id="parallel-story-status">'+(data.characters.length?'':'先在主线匹配一位角色，就可以为他开一个平行世界。')+'</p>',
    '<button type="button" class="btn ghost" id="parallel-story-back">返回列表</button><button type="button" class="btn primary" id="parallel-story-save"'+(data.characters.length?'':' disabled')+'>保存开头</button>');
  const epoch=modalRequestSeq,isCurrent=()=>state.activeId===pid&&epoch===modalRequestSeq;
  $('parallel-story-back').onclick=()=>void openWorldAnomalies('story');
  const go=$('parallel-story-save'),status=$('parallel-story-status');
  go.onclick=async()=>{
    if(go.disabled||!isCurrent())return;
    const name=$('parallel-story-name').value.trim(),characterId=$('parallel-story-character').value,premise=$('parallel-story-premise').value.trim();
    if(!name||!characterId||!premise){status.textContent='请填好名称、角色和开头。';return;}
    go.disabled=true;
    try{await parallelStoryApi(pid,'create',{name,characterId,premise});if(isCurrent())void openWorldAnomalies('story');}
    catch(e){if(isCurrent())status.textContent=e.message;}
    finally{if(isCurrent())go.disabled=false;}
  };
}
function renderParallelStoryThread(pid,story,running=false){
  if(pid!==state.activeId)return;
  const bubble=(label,body,mine=false)=>'<div class="parallel-story-turn"><span class="parallel-story-speaker">'+esc(label)+'</span><div class="bubble-row'+(mine?' mine':'')+'"><div class="bubble">'+esc(body)+'</div></div></div>';
  const first=!story.turns.length,mine=activeProfile()?.name||'你';
  modal('<div class="parallel-story-head"><button type="button" class="btn ghost" id="parallel-story-back">'+I('back')+' 返回列表</button><h2>'+esc(story.name)+'</h2>'+
    '<p class="caption">'+esc(story.characterName)+' · 平行世界</p></div>'+
    '<div class="chat-view meeting-mode parallel-story-thread" id="parallel-story-thread" tabindex="0" aria-label="故事正文">'+
    bubble('故事开头',story.premise)+story.turns.map(t=>bubble(t.role==='user'?mine:story.characterName,t.text,t.role==='user')).join('')+'</div>'+
    '<p class="caption" role="status" id="parallel-story-status">'+(running?'正在续写……':!story.canContinue?'角色已不在匹配列表，这篇仍可阅读。':'')+'</p>'+
    (story.canContinue&&!first?'<div class="field parallel-story-composer"><label class="parallel-story-sr" for="parallel-story-input">接着写</label><textarea id="parallel-story-input" rows="2" maxlength="4000" placeholder="接着写……"'+(running?' disabled':'')+'></textarea></div>':''),
    '<button type="button" class="btn ghost" id="parallel-story-delete"'+(running?' disabled':'')+'>删除故事</button>'+
    (story.canContinue?'<button type="button" class="btn primary" id="parallel-story-send"'+(running?' disabled':'')+'>'+(first?'开始故事':'发送续写')+'</button>':''));
  const modalEl=$('modal-root').querySelector('.modal');
  modalEl.classList.add('parallel-story-dialog');
  modalEl.setAttribute('aria-label',story.name+' · 平行世界');
  const epoch=modalRequestSeq,isCurrent=()=>state.activeId===pid&&epoch===modalRequestSeq;
  const status=$('parallel-story-status'),thread=$('parallel-story-thread'),go=$('parallel-story-send'),input=$('parallel-story-input'),remove=$('parallel-story-delete');
  thread.scrollTop=thread.scrollHeight;
  $('parallel-story-back').onclick=()=>void openWorldAnomalies('story');
  let busy=running,armed=false;
  const toggle=value=>{if(go)go.disabled=value;if(input)input.disabled=value;remove.disabled=value;};
  if(running){
    const refresh=async()=>{
      if(!isCurrent())return;
      try{
        const r=await parallelStoryApi(pid,'open',{id:story.id});
        if(isCurrent()){if(r.running)setTimeout(refresh,1100);else renderParallelStoryThread(pid,r.story);}
      }catch(e){if(isCurrent())status.textContent=e.message;}
    };
    setTimeout(refresh,1100);
  }
  if(input)input.oninput=()=>{
    if(armed){armed=false;remove.textContent='删除故事';status.textContent='';}
    if(go.textContent==='一键重试')go.textContent='发送续写';
  };
  if(go)go.onclick=async()=>{
    if(busy||!isCurrent())return;
    const text=input?.value.trim()||'';
    if(!first&&!text){status.textContent='先写一点你想接续的内容。';return;}
    armed=false;remove.textContent='删除故事';
    busy=true;toggle(true);status.textContent=first?'正在写第一段……':'正在续写……';
    try{
      const next=await parallelStoryApi(pid,'continue',{id:story.id,text,expectedTurnCount:story.turnCount});
      if(isCurrent())renderParallelStoryThread(pid,next.story);
    }catch(e){if(isCurrent()){status.textContent='续写失败：'+e.message;go.textContent='一键重试';}}
    finally{busy=false;if(isCurrent())toggle(false);}
  };
  remove.onclick=async()=>{
    if(busy||!isCurrent())return;
    if(!armed){armed=true;status.textContent='只会删除这篇故事，无法撤回。';remove.textContent='确认删除';return;}
    busy=true;toggle(true);
    try{await parallelStoryApi(pid,'delete',{id:story.id});if(isCurrent())void openWorldAnomalies('story');}
    catch(e){if(isCurrent())status.textContent=e.message;}
    finally{busy=false;if(isCurrent())toggle(false);}
  };
}

const parallelAvatarCrop=(()=>{
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function normalizeAvatarCrop(value) {
  if (!value || typeof value !== "object") return;
  const { aspect, zoom, x, y } = value;
  if (![aspect, zoom, x, y].every((v) => typeof v === "number" && Number.isFinite(v)) || aspect < 0.01 || aspect > 100 || zoom < 1 || zoom > 4) return;
  const w = Math.max(1, aspect) * zoom, h = Math.max(1, 1 / aspect) * zoom;
  return { aspect, zoom, x: clamp(x, (1 - w) / 2, (w - 1) / 2), y: clamp(y, (1 - h) / 2, (h - 1) / 2) };
}
function avatarCropLayout(value) {
  const c = normalizeAvatarCrop(value);
  return c ? { width: 100 * Math.max(1, c.aspect) * c.zoom, height: 100 * Math.max(1, 1 / c.aspect) * c.zoom, left: 100 * (0.5 + c.x), top: 100 * (0.5 + c.y) } : void 0;
}
function avatarCropStyle(value) {
  const b = avatarCropLayout(value);
  return b ? `width:${b.width}%;height:${b.height}%;left:${b.left}%;top:${b.top}%` : "";
}
async function openAvatarCrop(url) {
  const img = new Image();
  img.alt = "\u5934\u50CF\u88C1\u5207\u9884\u89C8";
  img.src = url;
  await img.decode();
  const aspect = img.naturalWidth / img.naturalHeight;
  let crop = normalizeAvatarCrop({ aspect, zoom: 1, x: 0, y: 0 });
  if (!crop) throw Error("\u5934\u50CF\u6BD4\u4F8B\u8FC7\u5927\uFF0C\u65E0\u6CD5\u9884\u89C8");
  document.querySelector("dialog.avatar-crop-dialog")?.close();
  const dialog = document.createElement("dialog");
  dialog.className = "avatar-crop-dialog";
  dialog.setAttribute("aria-label", "\u8C03\u6574\u5934\u50CF");
  dialog.innerHTML = '<h2>\u8C03\u6574\u5934\u50CF</h2><p>\u62D6\u52A8\u56FE\u7247\uFF0C\u9009\u51FA\u4F60\u60F3\u4FDD\u7559\u7684\u90E8\u5206\u3002</p><div class="avatar-crop-stage" role="group" aria-label="\u5934\u50CF\u4F4D\u7F6E\uFF0C\u53EF\u7528\u65B9\u5411\u952E\u79FB\u52A8" tabindex="0"></div><label>\u7F29\u653E <input type="range" data-avatar-zoom min="1" max="4" step=".01" value="1"></label><div class="avatar-crop-actions"><button type="button" data-avatar-reset>\u91CD\u7F6E</button><button type="button" data-avatar-cancel>\u53D6\u6D88</button><button type="button" data-avatar-confirm>\u4F7F\u7528\u8FD9\u90E8\u5206</button></div>';
  const stage = dialog.querySelector(".avatar-crop-stage"), zoom = dialog.querySelector("[data-avatar-zoom]");
  stage.append(img);
  img.draggable = false;
  function update(next) {
    crop = normalizeAvatarCrop(next);
    img.style.cssText = avatarCropStyle(crop);
  }
  update(crop);
  let drag;
  stage.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || !crop) return;
    stage.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, crop };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || !stage.clientWidth) return;
    update({ ...drag.crop, x: drag.crop.x + (e.clientX - drag.x) / stage.clientWidth, y: drag.crop.y + (e.clientY - drag.y) / stage.clientHeight });
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(type, () => {
    drag = void 0;
  });
  stage.addEventListener("keydown", (e) => {
    const delta = { ArrowLeft: [-0.025, 0], ArrowRight: [0.025, 0], ArrowUp: [0, -0.025], ArrowDown: [0, 0.025] };
    const d = delta[e.key];
    if (!d || !crop) return;
    e.preventDefault();
    update({ ...crop, x: crop.x + d[0], y: crop.y + d[1] });
  });
  zoom.oninput = () => {
    if (crop) update({ ...crop, zoom: Number(zoom.value) });
  };
  dialog.querySelector("[data-avatar-reset]").onclick = () => {
    zoom.value = "1";
    update({ aspect, zoom: 1, x: 0, y: 0 });
  };
  dialog.querySelector("[data-avatar-cancel]").onclick = () => dialog.close();
  return await new Promise((resolve, reject) => {
    const finish = () => {
      dialog.remove();
      resolve(dialog.returnValue === "apply" ? crop : null);
    };
    dialog.addEventListener("close", finish, { once: true });
    dialog.querySelector("[data-avatar-confirm]").onclick = () => dialog.close("apply");
    document.body.append(dialog);
    try {
      dialog.showModal();
    } catch (error) {
      dialog.remove();
      reject(error);
    }
  });
}

return {openAvatarCrop,avatarCropLayout};
})();
async function cropParallelAvatar(file){
 if(!file||!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)||file.size>8*1024*1024)throw Error('请选择 8MB 以内的 PNG、JPEG、WebP 或 GIF 图片');
 const url=URL.createObjectURL(file);
 try{
  const crop=await parallelAvatarCrop.openAvatarCrop(url);if(!crop)return null;
  const source=new Image();source.src=url;await source.decode();
  const b=parallelAvatarCrop.avatarCropLayout(crop),canvas=document.createElement('canvas');canvas.width=canvas.height=384;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('浏览器无法裁切头像');
  ctx.fillStyle='#f7f5f0';ctx.fillRect(0,0,384,384);
  const w=b.width*3.84,h=b.height*3.84;
  ctx.drawImage(source,b.left*3.84-w/2,b.top*3.84-h/2,w,h);
  return canvas.toDataURL('image/jpeg',.82);
 }finally{URL.revokeObjectURL(url);}
}
async function updateParallelRoleLook(pair,patch){
 if(!globalThis.ParallelOffline||!isCurrentPair(pair.pid,pair.cid))return;
 try{
  const result=await api('/role-avatar-look',{profileId:pair.pid,characterId:pair.cid,...patch});
  if(!isCurrentPair(pair.pid,pair.cid))return;
  const thread=state.threads.find(t=>t.character.id===pair.cid);
  if(thread)thread.character=result.character;
  renderMessages();
  const header=document.querySelector('.chat-avatar-trigger > .mini-avatar');
  if(header)header.outerHTML=avatar(result.character);
  openCharacterHubModal(false);toast('角色头像外观已保存');
 }catch(error){toast(error.message);}
}
function openParallelRoleAvatar(){
 const pair={pid:state.activeId,cid:state.threadId},thread=state.threads.find(t=>t.character.id===pair.cid);if(!thread)return;
 const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';
 file.onchange=async()=>{try{if(!file.files?.[0]||!isCurrentPair(pair.pid,pair.cid))return;const avatar=await cropParallelAvatar(file.files[0]);if(avatar)await updateParallelRoleLook(pair,{avatar});}catch(error){toast(error.message);}};
 file.click();
}

function avatar(p,cls='mini-avatar'){
 const src=p?.custom_avatar||p?.avatar||p?.portrait;
 return `<span class="${cls}" style="background:${p?.accent||'linear-gradient(135deg,#F9E0AE,#F7C5CC)'}">${src?`<img src="${esc(src)}" alt="">`:esc((p?.name||'?')[0].toUpperCase())}</span>`
}
function renderProfileDropdownHtml(){
  const cur=activeProfile();
  if(!cur)return '';
  const isOpen=Boolean(state.profileMenuOpen);
  return `<div class="profile-dropdown-wrap ${isOpen?'is-open':''}" id="topbar-profile-dropdown">
    <button type="button" class="btn soft profile-dropdown-btn" data-action="toggle-profile-menu" aria-haspopup="listbox" aria-expanded="${isOpen?'true':'false'}" title="点击下拉切换账户">
      ${I('user')}
      <span class="profile-dropdown-name">${esc(cur.name)}</span>
      <span class="profile-dropdown-caret">${I('down')}</span>
    </button>
    <div class="profile-dropdown-menu ${isOpen?'open':''}" role="listbox" aria-label="切换账户">
      <div class="profile-dropdown-head">切换扮演身份 (${state.profiles.length})</div>
      <div class="profile-dropdown-list">
        ${state.profiles.map(p=>{
          const isCur=p.id===state.activeId;
          const tagLine=(p.sources||[]).slice(0,2).join(' · ')||'未设作品 Tag';
          return `<button type="button" role="option" aria-selected="${isCur?'true':'false'}" class="profile-dropdown-item ${isCur?'active':''}" data-action="quick-switch-profile" data-id="${esc(p.id)}">
            ${avatar(p,'mini-avatar')}
            <span class="profile-dropdown-info">
              <b>${esc(p.name)}${p.age?`, ${p.age}`:''}</b>
              <small>${esc(tagLine)}</small>
            </span>
            ${isCur?`<span class="profile-dropdown-check">${I('check')}</span>`:''}
          </button>`;
        }).join('')}
      </div>
    </div>
  </div>`;
}
const fmtTime=s=>{try{return new Date(s).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}catch{return ''}};
// Complete local date for message and archive timestamps; schedules retain time-only labels.
const fmtMessageTime=s=>{
  if(s===undefined||s===null||s==='')return '时间未知';
  const d=new Date(s);if(!Number.isFinite(d.getTime()))return '时间未知';
  const pad=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());
};
const fmtPhoneTime=(s,reference=Date.now(),list=false)=>{
  if(s===undefined||s===null||s==='')return '时间未知';
  const d=new Date(s),n=new Date(reference);
  if(!Number.isFinite(d.getTime())||!Number.isFinite(n.getTime()))return '时间未知';
  const ordinal=v=>Date.UTC(v.getFullYear(),v.getMonth(),v.getDate())/86400000;
  const delta=ordinal(n)-ordinal(d),pad=v=>String(v).padStart(2,'0');
  const clock=pad(d.getHours())+':'+pad(d.getMinutes());
  if(delta===0)return clock;
  if(delta===1||delta===2||delta>=3&&delta<=6){
    const label=delta===1?'昨天':delta===2?'前天':['星期日','星期一','星期二','星期三','星期四','星期五','星期六'][d.getDay()];
    return label+(list?'':' '+clock);
  }
  return list?d.getFullYear()+'/'+pad(d.getMonth()+1)+'/'+pad(d.getDate()):d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日 '+clock;
};
function phoneTimeHtml(s,list=false){
  return '<span data-phone-time="'+esc(s??'')+'"'+(list?' data-phone-time-list="1"':'')+'>'+esc(fmtPhoneTime(s,Date.now(),list))+'</span>';
}
function refreshPhoneTimeLabels(){
  if(document.hidden)return;
  const at=Date.now();
  document.querySelectorAll('[data-phone-time]').forEach(el=>{
    const label=fmtPhoneTime(el.dataset.phoneTime,at,el.dataset.phoneTimeList==='1');
    if(el.textContent!==label)el.textContent=label;
  });
}
const genderText={male:'男性',female:'女性',nonbinary:'非二元',other:'其他',all:'不限'};
function getModeLabel(s){
  if(globalThis.ParallelOffline&&!globalThis.ParallelOffline.storageAvailable)return '临时会话 · 未持久化';
  if(s?.mode==='live')return 'API 已配置';
  if(s?.mode==='normal')return '正常模式 · 未连接 API';
  return '演示模式';
}
const LAST_VISIBLE_KEY='parallel-last-visible-at';
let lastVisibleAt=0;
try{lastVisibleAt=Number(localStorage.getItem(LAST_VISIBLE_KEY)||0);}catch{}
let recoveryBusy=false,bootReady=false,hiddenSince=0;
const noteVisible=()=>{if(document.hidden)return;lastVisibleAt=Date.now();try{localStorage.setItem(LAST_VISIBLE_KEY,String(lastVisibleAt));}catch{}};
async function recoverOnOpen(offlineSince=0,manual=false){
  if(recoveryBusy||state.settings?.mode==='normal'||!state.activeId)return;
  if(state.flushBusy||state.chatBusy||state.revealingBubbles){
    setTimeout(()=>{if(!document.hidden)void recoverOnOpen(offlineSince,manual);},1000);
    return;
  }
  recoveryBusy=true;
  const pid=state.activeId,openedAt=Date.now();
  const session=String(openedAt)+'-'+Math.random().toString(36).slice(2);
  try{
    const r=await api('/chat-recover',{profileId:pid,activeCharacterId:state.tab==='messages'?state.threadId:'',openedAt,offlineSince,session,manual});
    const failed=(r?.flushed||[]).filter(x=>x.apiError||x.warning);
    if(failed.length)toast('有 '+failed.length+' 个积压回复未成功，可在消息列表重试。');
    if(state.tab==='messages')await loadThreads(state.threadId);else await refreshInboxSnapshot(state.activeId);
  }catch(e){toast('积压消息同步未完成：'+e.message);}
  finally{recoveryBusy=false;noteVisible();}
}
async function bootstrap(){
  const offlineSince=lastVisibleAt;
  try{
    const data=await api('/bootstrap');
    state.profiles=data.profiles;
    state.sources=data.sources;
    state.settings=data.settings;
    const hasApiConfig=Boolean(state.settings?.base_url&&state.settings?.model&&state.settings?.has_key);
    if(!hasApiConfig&&!state.apiCheckPrompted&&(!globalThis.ParallelOffline||globalThis.ParallelOffline.storageAvailable)){
      state.apiCheckPrompted=true;
      const r=await api('/settings',{demo_enabled:false});
      state.settings=r.settings;
      setTimeout(()=>{
        modal(
          `<div class="kicker">API CHECK · 启动检测</div><h2>未监测到 API，是否进入演示模式？</h2><p>未检测到已填写的 API 链接、密钥与模型。是否进入演示模式体验？</p><p class="caption">选择<b>「是」</b>将进入演示模式；选择<b>「否」</b>将保持正常模式（仅未连接 API，随时可在「终端」填写）。</p>`,
          `<button type="button" class="btn soft" data-action="choose-api-mode" data-demo="no">否（保持正常模式）</button><button type="button" class="btn primary" data-action="choose-api-mode" data-demo="yes">是（进入演示模式）</button>`
        );
      },80);
    }
    if(!activeProfile())state.activeId=state.profiles[0]?.id||'';
    if(!activeProfile())state.tab='profile';
    renderChrome();
    if(state.activeId)await refreshInboxSnapshot().catch(()=>null);
    await navigate(state.tab);
    await recoverOnOpen(offlineSince);
    bootReady=true;noteVisible();void tickDiarySettlement();
    void runArchiveTick();
    if(state.activeId&&state.settings.mode!=='normal'&&state.settings.proactive_mode!=='off'){
      setTimeout(()=>checkProactiveMessages('startup'),1100);
    }
  }catch(e){
    $('view').innerHTML=`<div class="empty-state"><h2>无法连接本地服务</h2><p>${esc(e.message)}</p><p>${globalThis.ParallelOffline?'当前浏览器限制了数据存储，请使用 Chrome / Safari 普通窗口打开 HTML。':'请先运行 <code>python3 server.py</code>'}</p></div>${globalThis.ParallelOffline?renderPortableBackup():''}`;
  }
}
function renderChrome(){const nav=x=>`<button type="button" class="${x.id===state.tab?'active ':''}nav-link" data-action="nav" data-tab="${x.id}">${I(x.icon)}<span>${x.detail}</span></button>`;$('side-nav').innerHTML=tabs.map(nav).join('');$('mobile-nav').innerHTML=tabs.map(x=>`<button type="button" class="${x.id===state.tab?'active':''}" data-action="nav" data-tab="${x.id}">${I(x.icon)}<span>${x.label}</span></button>`).join('');const p=activeProfile();$('sidebar-current').innerHTML=p?`${globalThis.ParallelOffline?`<button class="sq-avatar-btn" data-action="open-square-home" data-id="@player" title="我的主页">${avatar(p)}</button>`:avatar(p)}<span><span class="subtle" style="font-size:9px">正在扮演</span><br>${esc(p.name)}</span>`:`<span class="mini-avatar empty-dog">${I('paw')}</span><span class="subtle">尚未创建角色</span>`;const mode=$('mode-pill');mode.textContent=getModeLabel(state.settings);mode.classList.toggle('live',state.settings.mode==='live');$('section-title').textContent=tabs.find(x=>x.id===state.tab)?.detail||'Parallel';$('section-eyebrow').textContent=({profile:'YOUR IDENTITY',discover:'DISCOVER ANOTHER WORLD',messages:'CONNECTIONS THAT REMEMBER',square:'EVERYONE HAS A STORY',terminal:'YOUR CREATIVE CONTROL'})[state.tab];const ctx=({profile:[['dog','不同 Profile 可以扮演完全不同的人。'],['shield','原作人物身份与其世界观背景将保持独立。']],discover:[['sparkleheart','每次刷新尝试展示 10 位已有作品角色。'],['clock','重复相遇，记忆不会重置。']],square:[['message','公开动态与互动进入角色正式记忆。'],['heart','没有匹配的角色也可以在广场活动。']],messages:[['letter','消息气泡与面对面小说使用不同预设。'],['book','解除匹配后再次相遇，旧消息仍然存在。']],terminal:[['lock','API Key 仅存放在本机服务的数据目录。'],['sliders','文字 Prompt 可以按模式分开编辑。']]})[state.tab];$('side-info').innerHTML=`<h3>一点关于这里的事</h3>${ctx.map(v=>`<div class="side-fact">${I(v[0])}<span>${v[1]}</span></div>`).join('')}`;updateNavUnread();renderWorldEntry()}
async function navigate(tab){
  if(liveCallUI)return toast('请先结束当前语音通话');
  rememberLeavingChat();
  const existingInput=$('chat-input');
  if(existingInput&&state.renderedThreadId)state.draftInputs[state.renderedThreadId]=existingInput.value;
  state.profileMenuOpen=false;
  ++modalRequestSeq;
  if($('modal-root'))$('modal-root').innerHTML='';
  state.activeErrorContext=null;
  state.tab=tab;
  const navigationProfile=state.activeId;
  ++threadRequestSeq;
  const vEl=$('view');
  if(vEl)vEl.classList.toggle('is-discover-view',tab==='discover');
  renderChrome();$('view').scrollTop=0;$('view').innerHTML='<div class="empty-state"><div class="empty-illustration">'+I('spark')+'</div><p>正在读取...</p></div>';try{if(tab==='profile')renderProfile();if(tab==='discover')await loadCandidates(false);if(tab==='messages')await loadThreads();if(tab==='square')await loadSquare();if(tab==='terminal')await loadTerminal()}catch(e){if(state.tab!==tab||state.activeId!==navigationProfile)return;toast(e.message);$('view').innerHTML=`<div class="empty-state"><h2>没有读取成功</h2><p>${esc(e.message)}</p><button class="btn soft" data-action="retry">重试</button></div>${globalThis.ParallelOffline&&!globalThis.ParallelOffline.storageAvailable?renderPortableBackup():''}`}}

const squareUI={pid:'',owner:'',data:null,loading:0,homeSeq:0,unreadPid:'',unread:0,syncTimer:null};
function updateSquareUnread(data,pid=state.activeId){if(data){squareUI.unreadPid=pid;squareUI.unread=Number(data.unread)||0;}const count=squareUI.unreadPid===state.activeId?squareUI.unread:0;for(const b of document.querySelectorAll('#side-nav [data-tab="square"],#mobile-nav [data-tab="square"]')){let dot=b.querySelector('.nav-unread-dot');if(count&&!dot){dot=document.createElement('span');dot.className='nav-unread-dot';dot.setAttribute('aria-hidden','true');b.append(dot);}if(!count&&dot)dot.remove();b.setAttribute('aria-label',count?'广场，'+count+' 条未读互动':'广场');}}
function scheduleSquareSync(){if(!globalThis.ParallelOffline||!state.activeId||squareUI.syncTimer)return;const pid=state.activeId;squareUI.syncTimer=setTimeout(async()=>{squareUI.syncTimer=null;if(state.activeId!==pid)return;try{const data=await rawApi('/square',{profileId:pid});if(state.activeId!==pid)return;updateSquareUnread(data,pid);if(state.tab==='square'&&squareUI.pid===pid&&squareUI.data&&data.revision!==squareUI.data.revision&&!document.querySelector('.modal-overlay')&&document.activeElement!==$('sq-post-text')){const scroll=$('view').scrollTop,existing=squareUI.data.posts||[],ids=new Set(data.posts.map(x=>x.id));if(existing.length>50)data.posts.push(...existing.filter(x=>!ids.has(x.id)));renderSquare(data,$('sq-post-text')?.value||'');$('view').scrollTop=scroll;}}catch{}},150);}
const sqTime=t=>{const d=new Date(t);return Number.isNaN(d.getTime())?'':d.toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});};
function sqAvatar(a){if(!a)return '<span class="mini-avatar">?</span>';return '<button type="button" class="sq-avatar-btn" data-action="open-square-home" data-id="'+esc(a.id)+'" title="'+esc(a.name)+' 的主页">'+avatar(a)+'</button>';}

const squarePhotoDrafts=new Map(),squarePhotoCache=new Map(),squareTextDrafts=new Map();
const sqDraftPhotos=()=>squarePhotoDrafts.get(state.activeId)||[];
const sqPhotoKey=(pid,post,index)=>JSON.stringify([pid,post,index]);
function sqPhotoGrid(p){
  const photos=Array.isArray(p.photos)?p.photos:[],sender=p.author_id==='@player'?'user':'ai';
  if(!photos.length)return '';
  return '<div class="sq-photo-grid '+(photos.length===1?'single':'')+'">'+photos.map((x,i)=>{
    const gallery=x.kind==='gallery',src=gallery?squarePhotoCache.get(sqPhotoKey(state.activeId,p.id,i)):chatPhotoAsset(sender);
    return '<button type="button" class="sq-photo" data-action="square-open-photo" data-id="'+esc(p.id)+'" data-index="'+i+'" data-kind="'+esc(x.kind)+'" data-description="'+esc(x.description||'')+'" aria-label="查看广场照片"><img '+(src?'src="'+esc(src)+'"':'')+' '+(gallery&&!src?'data-sq-photo-load="'+esc(p.id)+'" data-sq-index="'+i+'"':'')+' loading="lazy" alt="'+(gallery?'真实照片':'点击查看照片内容')+'"></button>';
  }).join('')+'</div>';
}
async function hydrateSquarePhotos(){
  const pid=state.activeId;
  for(const img of document.querySelectorAll('[data-sq-photo-load]')){
    const post=img.dataset.sqPhotoLoad,index=Number(img.dataset.sqIndex),key=sqPhotoKey(pid,post,index);delete img.dataset.sqPhotoLoad;
    try{const data=squarePhotoCache.get(key)||(await rawApi('/square-photo-read',{profileId:pid,postId:post,index})).data;if(state.activeId!==pid)continue;
      if(squarePhotoCache.size>=32)squarePhotoCache.delete(squarePhotoCache.keys().next().value);
      squarePhotoCache.set(key,data);if(img.isConnected)img.src=data;
    }catch{if(img.isConnected)img.alt='本地照片不可用';}
  }
}
function sqDraftPhotoHtml(){
  return sqDraftPhotos().map((x,i)=>'<div class="sq-draft-photo"><img src="'+esc(x.kind==='gallery'?x.data:chatPhotoAsset('user'))+'" alt="待发布照片"><span>'+esc(x.description||'真实照片')+'</span><button type="button" class="icon-btn" data-action="square-remove-photo" data-index="'+i+'" aria-label="移除照片">'+I('x')+'</button></div>').join('');
}
function renderSqPhotoDraft(){const el=$('sq-photo-draft');if(el)el.innerHTML=sqDraftPhotoHtml();}
function addSquareDraftPhoto(pid,item){
  if(state.activeId!==pid||state.tab!=='square')return false;
  const items=sqDraftPhotos();if(items.length>=4){toast('每条动态最多四张照片');return false;}
  squarePhotoDrafts.set(pid,[...items,item]);renderSqPhotoDraft();return true;
}
function sqPhotoModal(html,buttons){modal(html,buttons);const x=document.querySelector('#modal-overlay .modal-close');if(x)x.dataset.action='square-compose-open';}
function openSquarePhotoChooser(){
  const pid=state.activeId;if(sqDraftPhotos().length>=4)return toast('每条动态最多四张照片');
  sqPhotoModal('<div class="kicker">SQUARE PHOTOS</div><h2>添加照片</h2><p class="caption">真实照片存放在本地；虚拟照片使用坏狗占位图，点击可查看描写。</p><div class="inline-row"><button type="button" class="btn soft" id="sq-gallery-pick">'+I('photo')+' 图库</button><button type="button" class="btn soft" id="sq-virtual-pick">'+I('camera')+' 虚拟拍照</button></div><input id="sq-gallery-input" type="file" accept="image/*" hidden>','<button class="btn ghost" data-action="square-compose-open">返回发帖</button>');
  $('sq-virtual-pick').onclick=()=>{
    sqPhotoModal('<div class="kicker">A PHOTO, IN WORDS</div><h2>虚拟拍照</h2><div class="sq-photo-grid single"><img src="'+esc(chatPhotoAsset('user'))+'" alt="坏狗照片占位图"></div><textarea id="sq-photo-description" rows="4" maxlength="2000" placeholder="你的镜头拍到了什么？"></textarea>','<button class="btn ghost" data-action="square-compose-open">返回发帖</button><button class="btn primary" id="sq-add-virtual">添加</button>');
    $('sq-add-virtual').onclick=()=>{const description=$('sq-photo-description')?.value.trim();if(!description)return toast('请填写照片内容');if(addSquareDraftPhoto(pid,{kind:'virtual',description}))openSquareComposer();};
  };
  $('sq-gallery-pick').onclick=()=>$('sq-gallery-input')?.click();
  $('sq-gallery-input').onchange=async e=>{
    const file=e.target.files?.[0];if(!file)return;const seq=modalRequestSeq;
    try{const item=await compressGalleryFile(file);if(state.activeId!==pid||seq!==modalRequestSeq)return;
      sqPhotoModal('<div class="kicker">GALLERY PHOTO</div><h2>真实照片</h2><div class="sq-photo-grid single"><img src="'+esc(item.data)+'" alt="真实照片预览"></div><p class="caption">可补充照片内容，让文字模型知道照片里有什么（不会额外调用视觉 API）。</p><textarea id="sq-photo-description" rows="3" maxlength="2000" placeholder="照片内容说明（选填）"></textarea>','<button class="btn ghost" data-action="square-compose-open">返回发帖</button><button class="btn primary" id="sq-add-gallery">添加</button>');
      $('sq-add-gallery').onclick=()=>{if(addSquareDraftPhoto(pid,{...item,description:$('sq-photo-description')?.value.trim()||''}))openSquareComposer();};
    }catch(e){toast(e.message);}
  };
}
async function openSquarePhoto(el){
  const pid=state.activeId,owner=document.querySelector('.sq-home')?squareUI.owner:'',seq=modalRequestSeq,kind=el.dataset.kind,description=el.dataset.description||'';
  const back='<button class="btn soft" data-action="square-photo-back" data-owner="'+esc(owner)+'">关闭照片</button>';
  if(kind==='virtual')return modal('<div class="kicker">A PHOTO, IN WORDS</div><h2>照片内容</h2><div class="photo-description-paper"><p style="white-space:pre-wrap">'+esc(description)+'</p></div>',back);
  try{const index=Number(el.dataset.index),key=sqPhotoKey(pid,el.dataset.id,index),data=squarePhotoCache.get(key)||(await rawApi('/square-photo-read',{profileId:pid,postId:el.dataset.id,index})).data;
    if(state.activeId!==pid||seq!==modalRequestSeq)return;
    modal('<div class="kicker">GALLERY PHOTO</div><h2>照片</h2><img class="sq-photo-full" src="'+esc(data)+'" alt="真实照片">'+(description?'<div class="photo-description-paper"><p>'+esc(description)+'</p></div>':''),back);
  }catch(e){toast(e.message);}
}

function sqPostHtml(p){
  const a=p.author||{id:p.author_id,name:'未知角色'},comments=p.comments||[],likes=p.likes||[];
  const person=(id,name)=>'<button type="button" class="sq-name" data-action="open-square-home" data-id="'+esc(id)+'">'+esc(name||'未知角色')+'</button>';
  const rows=comments.map(c=>{
    const parent=comments.find(v=>v.id===c.reply_to);
    return '<div class="sq-comment">'+person(c.author_id,c.author?.name)+(c.reply_author_id?' <span class="sq-comment-relation">回复</span> '+person(c.reply_author_id,parent?.author?.name||'未知角色'):'')+'<span>：</span><span class="sq-comment-text">'+esc(c.text)+'</span> <button type="button" class="sq-reply" data-action="square-comment" data-id="'+esc(p.id)+'" data-comment="'+esc(c.id)+'" aria-label="回复 '+esc(c.author?.name||'评论')+'">回复</button></div>';
  }).join('');
  return '<article class="sq-post" id="sq-'+esc(p.id)+'">'+sqAvatar(a)+'<div class="sq-post-main"><div class="sq-post-author">'+person(a.id,a.name)+'<small>'+esc([a.source,a.matched?'已匹配':''].filter(Boolean).join(' · '))+'</small></div><div class="sq-body">'+esc(p.text)+'</div>'+sqPhotoGrid(p)+'<div class="sq-meta"><small>'+esc(sqTime(p.at))+'</small><div class="sq-actions"><button type="button" class="btn ghost sq-like '+(p.liked?'is-liked':'')+'" data-action="square-like" data-id="'+esc(p.id)+'" aria-label="点赞" '+(p.liked||a.user?'disabled':'')+'>'+I('heart')+' '+likes.length+'</button><button type="button" class="btn ghost" data-action="square-comment" data-id="'+esc(p.id)+'" aria-label="评论">'+I('message')+' '+comments.length+'</button></div></div>'+
    (likes.length||comments.length?'<div class="sq-interactions">'+(likes.length?'<div class="sq-likers">'+I('heart')+' '+likes.slice(0,8).map(x=>person(x.id,x.name)).join('、')+(likes.length>8?' 等 '+likes.length+' 人':'')+'</div>':'')+(comments.length?'<div class="sq-comments">'+rows+'</div>':'')+'</div>':'')+'</div></article>';
}
function openSquareComposer(){
  if(state.tab!=='square'||!activeProfile())return;
  const pid=state.activeId;
  modal('<div class="sq-compose-dialog"><h2>发布动态</h2><p class="caption">所有当前世界的角色都能看到公开动态。</p><textarea id="sq-post-text" maxlength="800" rows="5" placeholder="想说点什么？"></textarea><div id="sq-photo-draft" class="sq-photo-draft">'+sqDraftPhotoHtml()+'</div><div class="sq-compose-footer"><button type="button" class="btn soft" data-action="square-add-photo">'+I('photo')+' 添加照片</button></div></div>','<button type="button" class="btn soft" data-action="close-modal">取消</button><button type="button" class="btn primary" data-action="square-post">发布</button>');
  const input=$('sq-post-text');input.value=squareTextDrafts.get(pid)||'';input.addEventListener('input',()=>{if(state.activeId===pid)squareTextDrafts.set(pid,input.value);});
}
function renderSquare(data,draft=''){
  if(state.tab!=='square'||squareUI.pid!==state.activeId)return;
  $('topbar-actions').innerHTML='<button type="button" class="icon-btn sq-compose-open" title="发布动态" aria-label="发布动态" data-action="square-compose-open">'+I('plus')+'</button>'+renderProfileDropdownHtml();
  const n=Number(data.unread)||0;
  $('view').innerHTML='<div class="sq-screen"><div class="sq-heading"><button type="button" class="sq-notice-entry'+(n?' has-unread':'')+'" data-action="square-notices">'+I('message')+' <span>'+(n?n+' 条新消息':'互动消息')+'</span></button><button type="button" class="icon-btn sq-refresh" title="刷新" aria-label="刷新广场" data-action="square-refresh">'+I('refresh')+'</button></div><div class="sq-feed">'+(data.posts?.length?data.posts.map(sqPostHtml).join(''):'<div class="sq-empty"><h3>广场刚刚开张</h3><p>点击右上角 + 分享你的第一条动态。</p></div>')+'</div>'+(data.has_more?'<button class="btn soft" data-action="square-more">加载更早动态</button>':'')+'</div>';
  squareUI.data=data;updateSquareUnread(data,squareUI.pid);void hydrateSquarePhotos();
}
async function loadSquare(more=false){
  const p=activeProfile();if(!p)return $('view').innerHTML=empty('user','先创建你的 Profile','广场按当前身份独立存档。','创建 Profile','profile');
  if(!globalThis.ParallelOffline){$('view').innerHTML='<div class="sq-empty">广场目前在网页版和单 HTML 版可用。</div>';return;}
  const pid=p.id,seq=++squareUI.loading,draft=$('sq-post-text')?.value||'';
  if(!more||squareUI.pid!==pid)squareUI.data=null;
  squareUI.pid=pid;
  const before=more?squareUI.data?.posts?.at(-1)?.id:'';
  const data=await api('/square',{profileId:pid,before:before||''});
  if(state.activeId!==pid||state.tab!=='square'||seq!==squareUI.loading)return;
  if(more&&squareUI.data){data.posts=[...squareUI.data.posts,...data.posts];}
  renderSquare(data,draft);
}
async function openSquareHome(id='@player'){
  if(!activeProfile())return toast('请先创建 Profile');
  if(!globalThis.ParallelOffline)return toast('广场主页目前在网页版和单 HTML 版可用');
  const pid=state.activeId,seq=++squareUI.homeSeq,modalSeq=modalRequestSeq;
  const data=await api('/square-home',{profileId:pid,ownerId:id});
  if(seq!==squareUI.homeSeq||state.activeId!==pid||modalSeq!==modalRequestSeq)return;
  squareUI.owner=id;
  const a=data.owner,own=a.user;
  const button=own?'<button class="btn primary" data-action="square-go-compose">'+I('plus')+' 发布动态</button><button class="btn soft" data-action="square-edit-profile">编辑档案</button>':data.self?'':data.relation==='matched'?'<button class="btn primary" data-action="square-chat" data-id="'+esc(a.id)+'">'+I('message')+' 去聊天</button>':'<button class="btn primary" data-action="square-match" data-id="'+esc(a.id)+'">'+I('heart')+' '+(data.relation?'再次请求匹配':'请求匹配')+'</button>';
  modal('<div class="sq-home"><div class="sq-cover"></div><div class="sq-home-head">'+avatar(a,'sq-home-avatar')+'<h2>'+esc(a.name)+'</h2><p class="caption">'+esc([a.source,a.version,a.age?a.age+' 岁':''].filter(Boolean).join(' · '))+'</p><p class="sq-signature">'+esc(a.bio||'暂未填写签名')+'</p><div class="sq-stats"><div><b>'+data.post_count+'</b><small>动态</small></div><div><b>'+data.like_count+'</b><small>获赞</small></div><div><b>'+data.interaction_count+'</b><small>互动</small></div></div><div class="inline-row">'+button+'</div></div><h3>'+(own?'我的动态':'TA 的动态')+'</h3>'+(data.posts.length?data.posts.map(sqPostHtml).join(''):'<p class="caption">还没有发布动态。</p>')+'</div>','<button class="btn soft" data-action="close-modal">关闭主页</button>');
  void hydrateSquarePhotos();
}
async function sqPerform(raw,button){
  if(!activeProfile()||button?.disabled)return;
  const pid=state.activeId,home=squareUI.owner,modalOpen=!!document.querySelector('.sq-home'),draft=$('sq-post-text')?.value||'';
  const composeSeq=modalRequestSeq;
  if(button)button.disabled=true;
  try{
    const r=await api('/square-action',{...raw,profileId:pid});
    if(raw.type==='post'){
      if((squareTextDrafts.get(pid)||'').trim()===raw.text)squareTextDrafts.delete(pid);
      if(squarePhotoDrafts.get(pid)===raw.photos)squarePhotoDrafts.delete(pid);
      if(state.activeId===pid&&composeSeq===modalRequestSeq&&document.querySelector('.sq-compose-dialog'))closeModal();
    }
    if(state.activeId!==pid)return;
    if(state.tab==='square'){squareUI.pid=pid;renderSquare(r,raw.type==='post'?'':draft);}
    if(modalOpen&&home)await openSquareHome(home);
    toast(raw.type==='post'?'动态已发布':raw.type==='like'?'已点赞':'已发送');
  }catch(e){toast(e.message);}finally{if(button?.isConnected)button.disabled=false;}
}
function openSquareComment(post,comment=''){
  const onHome=!!document.querySelector('.sq-home'),owner=onHome?squareUI.owner:'';
  modal('<div class="kicker">PUBLIC REPLY</div><h2>'+(comment?'回复评论':'发表评论')+'</h2><textarea id="sq-comment-text" rows="4" maxlength="400" placeholder="说点什么…"></textarea>','<button class="btn soft" data-action="square-comment-cancel" data-owner="'+esc(owner)+'">取消</button><button class="btn primary" data-action="square-comment-send" data-id="'+esc(post)+'" data-comment="'+esc(comment)+'" data-owner="'+esc(owner)+'">发送</button>');
}
async function openSquareNotices(){
  const pid=state.activeId;const data=await api('/square-read',{profileId:pid});if(state.activeId!==pid)return;
  if(state.tab==='square')renderSquare(data,$('sq-post-text')?.value||'');
  modal('<div class="kicker">SQUARE NOTIFICATIONS</div><h2>广场消息</h2>'+(data.notifications.length?data.notifications.map(a=>'<div class="sq-notice">'+sqAvatar(a.actor)+'<div><b>'+esc(a.actor?.name||'角色')+'</b> '+(a.type==='like'?'赞了你的动态':a.type==='reply'?(a.target_id==='@player'?'回复了你的评论':'在你的动态下回复了评论'):'评论了你的动态')+'<p>'+esc(a.text||a.post_text)+'</p><small>'+esc(sqTime(a.at))+'</small> <button class="sq-reply" data-action="square-jump" data-id="'+esc(a.post_id)+'">查看</button></div></div>').join(''):'<p class="caption">暂时没有广场消息。</p>'),'<button class="btn soft" data-action="close-modal">关闭</button>');
}
async function squareMatch(id,button){
  const pid=state.activeId;if(button.disabled)return;button.disabled=true;
  try{const r=await api('/swipe',{profileId:pid,characterId:id,direction:'right'});if(state.activeId!==pid)return;
    refreshInboxQuietly();toast(r.matched?'匹配成功！':'对方暂时没有接受匹配');await openSquareHome(id);
  }catch(e){toast(e.message);}finally{if(button.isConnected)button.disabled=false;}
}

// Profile controls
function newDraft(){return {id:'',name:'',age:'',gender:'female',interested_in:['all'],min_age:18,max_age:60,intent:'认识新朋友',bio:'',interests:[],sources:[],avatar:'',role_character_id:'',canon_identity:null,role_source:'',role_hint:''}}
function renderProfile(draft){const p=activeProfile();const d=draft||state.profileDraft||p||newDraft();state.profileDraft=structuredClone(d);const creating=!d.id;
    $('topbar-actions').innerHTML=`<button class="btn soft" data-action="new-profile">${I('plus')} 新建身份</button>`;
    $('view').innerHTML=`<div class="profile-screen"><section class="profile-left"><div class="profile-card-preview"><div class="dots"></div><div class="profile-pic" id="profile-pic" ${d.id&&globalThis.ParallelOffline?'data-action="open-square-home" data-id="@player" role="button" tabindex="0" title="我的主页"':''}>${d.avatar?`<img src="${esc(d.avatar)}" alt="Profile 头像">`:I('dog')}</div><div class="profile-identity"><b>${esc(d.name||'你的名字')}${d.age?', '+d.age:''}</b><span>${esc(d.role_character_id?'已识别原作身份':'YOUR STORY, YOUR RULES')}</span></div></div><div class="profile-switches"><h4>切换扮演身份</h4>${state.profiles.map(x=>`<button class="profile-switch ${x.id===d.id?'active':''}" data-action="switch-profile" data-id="${esc(x.id)}">${avatar(x)}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)}</span></button>`).join('')||'<p class="caption">创建你的第一个 Profile</p>'}</div></section><form id="profile-form" class="profile-form"><div><div class="kicker">IDENTITY</div><h2 class="section-title">${creating?'创建新的身份':'编辑 '+esc(d.name)}</h2><p class="section-lead">可以扮演自己、原创设定，或原作人物。不同身份独立行动。</p></div><div class="field"><label>头像</label><input id="upload-avatar" type="file" accept="image/*" style="display:none"><div class="inline-row"><button class="btn soft" type="button" data-action="upload-avatar">${I('camera')} 上传照片</button>${d.avatar?`<button class="btn ghost" type="button" data-action="clear-avatar">移除</button>`:''}<span class="caption">照片只保存在本机；建议小于 1.5MB。</span></div></div><div class="fields-2"><div class="field"><label for="pf-name">姓名</label><input id="pf-name" name="name" maxlength="80" required placeholder="如 Leon / Stephanie" value="${esc(d.name)}"></div><div class="field"><label for="pf-age">年龄（18+）</label><input id="pf-age" name="age" type="number" min="18" max="120" placeholder="如 22" value="${esc(d.age??'')}"></div></div><div class="fields-2"><div class="field"><label for="pf-gender">性别</label><select id="pf-gender" name="gender">${Object.entries(genderText).filter(x=>x[0]!=='all').map(([v,t])=>`<option value="${v}" ${d.gender===v?'selected':''}>${t}</option>`).join('')}</select></div><div class="field"><label for="pf-intent">交友目的</label><select id="pf-intent" name="intent">${['认识新朋友','认真寻找恋人','短期约会','暂时不确定'].map(t=>`<option ${d.intent===t?'selected':''}>${t}</option>`).join('')}</select></div></div><div class="field"><label>个人简介（公开给匹配对象）</label><textarea id="pf-bio" name="bio" maxlength="500" placeholder="说点关于自己的事……">${esc(d.bio)}</textarea></div><div class="field"><label>兴趣爱好（逗号分隔）</label><input id="pf-interests" value="${esc((d.interests||[]).join('，'))}" placeholder="旅行，摄影，咖啡"></div><div class="form-divider">DATING PREFERENCES</div><div class="field"><label>希望遇见的性别</label><div id="gender-chips" class="chip-row">${[['all','不限'],['male','男性'],['female','女性'],['nonbinary','非二元']].map(([v,t])=>`<button type="button" class="chip ${(d.interested_in||[]).includes(v)?'active':''}" data-action="gender-chip" data-value="${v}">${t}</button>`).join('')}</div></div><div class="fields-2"><div class="field"><label>最低年龄</label><input id="pf-minage" type="number" min="18" max="120" value="${d.min_age}"></div><div class="field"><label>最高年龄</label><input id="pf-maxage" type="number" min="18" max="120" value="${d.min_age>d.max_age?d.min_age:d.max_age}"></div></div><div class="field"><label for="pf-source-input">希望匹配的作品（自行添加 Tag）</label><div class="source-composer"><input id="pf-source-input" type="text" maxlength="80" placeholder="输入作品名称，如 生化危机2 / 巫师3 / 漫威电影" autocomplete="off"><button type="button" class="btn soft" data-action="add-source-tag">${I('plus')} 添加</button></div><div id="source-chips" class="chip-row source-selected" aria-label="已添加的作品">${(d.sources||[]).map(s=>`<button type="button" class="chip active source-tag" data-action="remove-source-tag" data-value="${esc(s)}" title="移除 ${esc(s)}">${esc(s)} ${I('x')}</button>`).join('')}</div><span class="field-hint">输入作品名后按回车或点「添加」，支持中英文简称或代数（如 生化危机2、RE4、巫师3、漫威电影）。点 Tag 上的 × 删除。</span></div><div class="form-divider">CANON IDENTITY · 可选</div><div class="field"><label for="pf-role-source">原作作品 / 版本（可选，用于区分同名角色）</label><input id="pf-role-source" maxlength="160" placeholder="如 EPIC: The Musical" value="${esc(d.role_source||d.canon_identity?.source||'')}"></div><div class="field"><label>我扮演的是原作人物吗？</label><div class="inline-row"><button type="button" class="btn soft" data-action="identify">${I('search')} 通过 API 搜索原作人物</button><span class="caption" id="identity-label">${d.role_character_id?esc(d.canon_identity?d.canon_identity.name+' · '+d.canon_identity.version:d.role_character_id):'不选择即可使用普通自定义 Profile'}</span></div><div id="identify-results">${d.role_character_id?'<button type="button" class="btn ghost" data-action="clear-role">移除原作身份</button>':''}</div><div id="canon-profile-preview">${renderCanonProfilePreview(d.canon_identity)}</div><input type="hidden" id="pf-role-id" value="${esc(d.role_character_id||'')}"><input type="hidden" id="pf-canon-identity" value="${esc(JSON.stringify(d.canon_identity||null))}"></div><div class="field"><label>补充平行世界 / AU 设定（选填）</label><input id="pf-hint" maxlength="300" placeholder="例如：与原作不同的家庭背景、身份设定" value="${esc(d.role_hint||'')}"></div><div class="form-footer">${d.id&&globalThis.ParallelOffline?'<button type="button" class="btn soft" data-action="open-square-home" data-id="@player">我的主页</button>':''}${creating?'':`<button type="button" class="btn ghost" data-action="new-profile">另建身份</button>`}<button type="submit" class="btn primary">${I('check')} 保存身份</button></div></form></div>`;
    $('profile-form').addEventListener('submit',saveProfile);$('upload-avatar').addEventListener('change',uploadAvatar);
}
function readProfileDraft(){const old=state.profileDraft||newDraft();const chipSources=[...document.querySelectorAll('#source-chips .source-tag')].map(x=>x.dataset.value);const pendingInput=($('pf-source-input')?.value||'').split(/[，,]/).map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean);for(const item of pendingInput){if(!chipSources.some(s=>s.toLocaleLowerCase()===item.toLocaleLowerCase())&&chipSources.length<20)chipSources.push(item)}const rawAge=$('pf-age')?.value?.trim();return {...old,name:$('pf-name')?.value||'',age:rawAge?Number(rawAge):18,gender:$('pf-gender')?.value,intent:$('pf-intent')?.value,bio:$('pf-bio')?.value||'',interests:($('pf-interests')?.value||'').split(/[，,]/).map(s=>s.trim()).filter(Boolean),min_age:Number($('pf-minage')?.value)||18,max_age:Number($('pf-maxage')?.value)||60,interested_in:[...document.querySelectorAll('#gender-chips .active')].map(x=>x.dataset.value),sources:chipSources,role_character_id:$('pf-role-id')?.value||'',canon_identity:readCanonProfileInput(),role_source:$('pf-role-source')?.value||'',role_hint:$('pf-hint')?.value||''}}
async function saveProfile(e){e.preventDefault();try{const result=await api('/profile',readProfileDraft());state.profiles=state.profiles.filter(x=>x.id!==result.profile.id).concat(result.profile);state.activeId=result.profile.id;try{localStorage.setItem('parallel-active-profile',state.activeId)}catch{};state.profileDraft=null;toast('身份已保存');renderChrome();refreshInboxQuietly();renderProfile(result.profile)}catch(e){toast(e.message)}}
function editChips(element){const wrap=element.closest('.chip-row');if(!wrap||wrap.id!=='gender-chips')return;const v=element.dataset.value;if(v==='all'){wrap.querySelectorAll('.chip').forEach(x=>x.classList.toggle('active',x.dataset.value==='all'));return}wrap.querySelector('[data-value="all"]')?.classList.remove('active');element.classList.toggle('active');if(!wrap.querySelector('.active'))wrap.querySelector('[data-value="all"]').classList.add('active')}
function addSourceTag(){const input=$('pf-source-input'),wrap=$('source-chips');if(!input||!wrap)return;const value=input.value.trim().replace(/\s+/g,' ');if(!value){input.focus();return}const existing=[...wrap.querySelectorAll('.source-tag')].map(x=>x.dataset.value);if(existing.some(s=>s.toLocaleLowerCase()===value.toLocaleLowerCase())){toast('这个作品已经添加了');input.select();return}if(existing.length>=20){toast('每个 Profile 最多添加 20 个作品 Tag');return}const tag=document.createElement('button');tag.type='button';tag.className='chip active source-tag';tag.dataset.action='remove-source-tag';tag.dataset.value=value;tag.title='移除 '+value;tag.innerHTML=esc(value)+' '+I('x');wrap.appendChild(tag);input.value='';input.focus()}
function removeSourceTag(btn){btn.remove();$('pf-source-input')?.focus()}

function readCanonProfileInput(){try{return JSON.parse($('pf-canon-identity')?.value||'null')}catch{return null}}
function renderCanonProfilePreview(x){
  if(!x)return '';
  const labels={canon:'原作背景',identity:'身份与地位',appearance:'外貌',personality:'性格',history:'经历',relationships:'人物关系',world:'世界观与时期',uncertainties:'待确认信息'};
  return `<div class="identify-box"><b>${esc(x.name)} · ${esc(x.source)} / ${esc(x.version)}</b><p class="caption">${x.origin==='catalog'?'本地原作目录':'AI 原作资料 · 基于模型知识，未独立联网核验'}</p>${Object.entries(labels).filter(([k])=>x[k]).map(([k,label])=>`<p><b>${esc(label)}：</b>${esc(x[k])}</p>`).join('')}<p class="caption">保存身份后将挂载到当前 Profile，供角色生成时读取。</p></div>`;
}
async function identifyAction(){
  const form=$('profile-form'),holder=$('identify-results'),button=form?.querySelector('[data-action="identify"]');
  const name=$('pf-name')?.value.trim(),source=$('pf-role-source')?.value.trim()||'',hint=$('pf-hint')?.value.trim()||'';
  if(!name){toast('先填写姓名');return}if(!form||!holder||button?.disabled)return;
  if(button)button.disabled=true;
  holder.innerHTML='<div class="notice">正在通过 API 识别原作人物并补全背景…</div>';
  try{
    const data=await api('/identify',{name,source,hint,profileId:state.profileDraft?.id||''});
    if($('profile-form')!==form||$('pf-name')?.value.trim()!==name||($('pf-role-source')?.value.trim()||'')!==source||($('pf-hint')?.value.trim()||'')!==hint)return;
    const matches=Array.isArray(data.matches)?data.matches:[],selected=$('pf-role-id').value;
    holder.innerHTML=(data.warning?`<div class="notice">${esc(data.warning)}</div>`:'')+(matches.length?`<div class="identify-box"><div class="caption">找到 ${matches.length} 个候选版本，请确认你要扮演的身份：</div>${matches.map(x=>`<button type="button" class="ident-option ${selected===x.id?'active':''}" data-action="choose-identity" data-id="${esc(x.id)}" data-canon="${esc(JSON.stringify(x))}">${I('usercheck')}<span><b>${esc(x.name)}</b> · ${esc(x.version)}<br><span class="subtle">${esc(x.source)} · ${x.origin==='catalog'?'本地目录':'AI 识别'}</span><br><span class="caption">${esc(x.canon.slice(0,220))}</span></span></button>`).join('')}</div>`:'<div class="notice">没有找到可靠的原作人物。请补充作品、时期或全名后重试；也可以继续使用普通 Profile。</div>')+(selected||matches.length?'<button type="button" class="btn ghost" data-action="clear-role">不使用原作身份</button>':'');
  }catch(e){if($('profile-form')===form)holder.innerHTML=`<div class="notice">原作识别失败：${esc(e.message)}</div>`;}
  finally{if(button)button.disabled=false;}
}
async function uploadAvatar(e){
 const input=e.target,file=input.files?.[0],form=$('profile-form');if(!file||!form)return;
 try{
  const result=await cropParallelAvatar(file);
  if(!result||$('profile-form')!==form)return;
  state.profileDraft=readProfileDraft();state.profileDraft.avatar=result;
  renderProfile(state.profileDraft);toast('已裁好头像，保存身份后生效');
 }catch(error){toast(error.message);}finally{input.value='';}
}
// Discover and swipe
// One discovery batch per Profile; tab navigation must not regenerate it.
const discoverDecks=new Map(),discoverRequests=new Map(),discoverAllSources=new Set(),pendingDiscoverSwipes=new Map();
let discoverSwipeChain=Promise.resolve();
function discoverFilterKey(p){return JSON.stringify([p.id,p.sources||[],p.interested_in||[],p.min_age,p.max_age,p.role_character_id||''])}
function isCurrentDiscover(pid,key){const p=activeProfile();return state.tab==='discover'&&state.activeId===pid&&p&&discoverFilterKey(p)===key}
function showDiscoverDeck(pid,deck){if(!isCurrentDiscover(pid,deck.key)||discoverDecks.get(pid)!==deck)return;state.candidates=deck.candidates;state.deckIndex=deck.index;renderDiscover(deck.total)}
async function loadCandidates(showToast=false){$('topbar-actions').innerHTML=`${activeProfile()?`<button class="icon-btn" title="刷新 10 位候选" data-action="refresh">${I('refresh')}</button>${renderProfileDropdownHtml()}`:''}`;if(!activeProfile()){return $('view').innerHTML=empty('dog','先创建你的 Profile','填写身份与作品来源后，就可以开始滑卡。','创建 Profile','profile')}
    const profile=activeProfile(),pid=profile.id,key=discoverFilterKey(profile);
    if(state.allowAllSources)discoverAllSources.add(pid);
    const cached=discoverDecks.get(pid),existing=discoverRequests.get(pid);
    if(existing&&existing.key===key){await existing.promise;return;}
    if(cached&&cached.key===key&&(!showToast||state.loading)){showDiscoverDeck(pid,cached);return;}
    if(showToast&&state.loading)return;
    if(!(activeProfile().sources||[]).length&&!discoverAllSources.has(pid)){
      const stored=globalThis.ParallelOffline?await api('/discover-session',{profileId:pid}).catch(()=>({exists:false})):{exists:false};
      if(stored.exists)discoverAllSources.add(pid);
      else return $('view').innerHTML=`<div class="empty-state"><div class="empty-illustration">${I('compass')}</div><h2>还没有填写希望匹配的作品</h2><p>请先在你的 Profile 中添加「希望匹配的作品」Tag（如：生化危机、巫师3、漫威电影、赛博朋克2077），平行世界将只为你匹配对应作品中的角色。</p><div class="inline-row" style="justify-content:center"><button class="btn primary" data-action="nav" data-tab="profile">去添加作品 Tag ${I('arrow')}</button><button class="btn soft" data-action="allow-all-sources">不限作品 · 随机探索全部</button></div></div>`}
    const request={key,promise:null};discoverRequests.set(pid,request);
    request.promise=(async()=>{
      try{
        const d=await api('/discover',{profileId:pid,refresh:Boolean(showToast),excludeIds:[...pendingDiscoverSwipes.values()].filter(x=>x.pid===pid).map(x=>x.cid)});
        if(discoverRequests.get(pid)!==request)return;
        if(d.apiError){
          if(isCurrentDiscover(pid,key)){
            if(cached&&cached.key===key)showDiscoverDeck(pid,cached);
            else {$('view').innerHTML=empty('compass','候选加载失败','请重试或检查终端设置。','重试','discover');}
            showApiErrorModal(d.apiError,null,{type:'discover_refresh',profileId:pid});
          }
          return;
        }
        const deck={key,candidates:d.candidates,index:Math.min(d.candidates.length,Math.max(0,Number(d.index)||0)),batchId:d.batch_id||'',total:d.total_available};discoverDecks.set(pid,deck);
        if(isCurrentDiscover(pid,key)){
          showDiscoverDeck(pid,deck);
          if(showToast)toast(d.refresh_not_applied?'本轮没有生成新卡，已保留原来刷到的位置':`已刷新：${d.candidates.length} 位候选 · ${d.new_count||0} 位新收录${d.batch_failures?' · '+d.batch_failures+' 个分批失败（其他档案已保留）':''}${d.candidates.length<10?' · 本轮不足 10 位':''}`);
        }
      }catch(e){
        if(discoverRequests.get(pid)!==request||!isCurrentDiscover(pid,key))return;
        if(cached&&cached.key===key)showDiscoverDeck(pid,cached);
        else $('view').innerHTML=empty('compass','候选加载失败','请重试或检查终端设置。','重试','discover');
        if(e.apiError)showApiErrorModal(e.apiError,null,{type:'discover_refresh',profileId:pid});else toast(e.message);
      }finally{if(discoverRequests.get(pid)===request)discoverRequests.delete(pid);}
    })();
    return request.promise;
}
function empty(icon,title,description,button,target){return `<div class="empty-state"><div class="empty-illustration">${I(icon)}</div><h2>${esc(title)}</h2><p>${esc(description)}</p>${button?`<button class="btn primary" data-action="nav" data-tab="${target}">${esc(button)} ${I('arrow')}</button>`:''}</div>`}
function renderDiscover(total=discoverDecks.get(state.activeId)?.total??state.candidates.length){if(state.tab!=='discover')return;const c=state.candidates[state.deckIndex];$('view').classList.add('is-discover-view');$('view').innerHTML=`<div class="discover-screen"><div class="discover-intro"><p class="discover-greeting">${esc(activeProfile()?.name||'')}，今天会遇见谁？</p><span class="counter">${c?`${state.deckIndex+1} / ${state.candidates.length}`:'0 / 0'} · ${total} 可选</span></div><div class="deck-container"><div class="deck-shadow"></div>${c?renderCard(c):`<div class="deck-empty">${I('sparkleheart')}<h3>${total===0?'暂时没有符合条件的角色':'这轮已经刷完啦'}</h3><p>${total===0?'你添加的作品 Tag 已经保存，但当前本地目录里没有符合这些条件的角色。可以先调整 Tag；后续再接入新作品识别。':'刷新再遇见新的候选，也可能再次刷到熟悉的人。'}</p>${total===0?`<button class="btn primary" data-action="nav" data-tab="profile">${I('user')} 编辑作品 Tag</button>`:`<button class="btn primary" data-action="refresh">${I('refresh')} 刷新候选</button>`}</div>`}</div>${c?`<div class="swipe-actions"><button class="pass" data-action="swipe-left" title="不感兴趣">${I('x')}</button><button class="details" data-action="card-details" title="查看背景">${I('info')}</button><button class="like" data-action="swipe-right" title="感兴趣">${I('heart')}</button></div>`:''}</div>`;if(c){attachSwipe();if(state.settings.image_mode==='live'&&!c.portrait&&state.portraitBusyId!==c.id&&!(state.portraitFailed&&state.portraitFailed[c.id]))generateCardPortrait(false,true)}}
function renderCard(c){
  const useImg=state.settings.image_mode==='live'||!!c.portrait;
  if(c.portrait){
    return `<div id="swipe-card" class="deck-card has-portrait-card" data-id="${esc(c.id)}" style="--card-color:${esc(c.accent)}"><div class="card-bg"></div><div class="card-portrait"><img src="${esc(c.portrait)}" alt="${esc(c.name)} 的照片"><button type="button" class="portrait-zoom-btn" data-action="photo-description" title="查看或重绘照片">${I('camera')} 照片详情</button></div><div class="swipe-stamp like" id="stamp-like">LIKE</div><div class="swipe-stamp nope" id="stamp-nope">NOPE</div><div class="card-top"><span class="series-badge">${esc(c.source)}</span></div><div class="card-info"><h2 class="card-name">${esc(c.name)} ${c.age?`<span class="age">${c.age}</span>`:''}</h2><div class="card-era">${esc(c.version)} ${c.previous_swipe?' · 曾经刷到过':''}</div><p class="card-bio">${esc(c.bio)}</p><div class="card-tags">${c.tags.map(x=>`<span>${esc(x)}</span>`).join('')}</div></div></div>`;
  }
  const busy=state.portraitBusyId===c.id;
  const label=useImg?(busy?'正在调用图片 AI 生成照片…':'点击生成 AI 角色照片'):'点击阅读照片描述';
  const iconName=useImg?'camera':'photo';
  const actionName=useImg?'generate-portrait':'photo-description';
  return `<div id="swipe-card" class="deck-card text-photo-card" data-id="${esc(c.id)}" style="--card-color:${esc(c.accent)}"><div class="card-bg"></div><button type="button" class="card-portrait photo-blank" data-action="${actionName}" aria-label="${esc(label)}" title="${esc(label)}" ${busy?'disabled':''}><span class="photo-blank-icon">${I(iconName)}</span><span class="photo-blank-caption">${esc(label)}</span></button><div class="swipe-stamp like" id="stamp-like">LIKE</div><div class="swipe-stamp nope" id="stamp-nope">NOPE</div><div class="card-top"><span class="series-badge">${esc(c.source)}</span></div><div class="card-info"><h2 class="card-name">${esc(c.name)} ${c.age?`<span class="age">${c.age}</span>`:''}</h2><div class="card-era">${esc(c.version)} ${c.previous_swipe?' · 曾经刷到过':''}</div><p class="card-bio">${esc(c.bio)}</p><div class="card-tags">${c.tags.map(x=>`<span>${esc(x)}</span>`).join('')}</div></div></div>`;
}
async function generateCardPortrait(regenerate=false,silent=false){
  const c=state.candidates[state.deckIndex];if(!c||state.portraitBusyId===c.id)return;
  state.portraitBusyId=c.id;state.portraitFailed=state.portraitFailed||{};
  if(state.tab==='discover')renderDiscover();
  try{
    const r=await api('/portrait',{characterId:c.id,regenerate});
    c.portrait=r.portrait;delete state.portraitFailed[c.id];
    if(regenerate)closeModal();
    if(!silent)toast('角色照片已生成');
  }catch(e){
    state.portraitFailed[c.id]=true;
    if(!silent){
      if(e.apiError){
        showApiErrorModal(e.apiError,null,{type:'portrait',characterId:c.id,regenerate});
      }else{
        toast('图片生成失败（已回退为文字描写）：'+e.message);
        await photoDescriptionModal(false,true);
      }
    }
  }finally{
    state.portraitBusyId='';
    if(state.tab==='discover')renderDiscover();
  }
}
let activeSwipeGesture=false;
function attachSwipe(){
  const el=$('swipe-card');if(!el)return;
  let startX=0,startY=0,dx=0,dragging=false,pointer=null,touchId=null,raf=0,captured=false,suppressClick=false;
  const canSwipe=()=>!state.loading&&!discoverRequests.has(state.activeId)&&el.isConnected;
  const paint=()=>{raf=0;if(!el.isConnected)return;el.style.transform='translate3d('+dx+'px,0,0) rotate('+dx/24+'deg)';const like=el.querySelector('#stamp-like'),nope=el.querySelector('#stamp-nope');if(like)like.style.opacity=Math.min(1,Math.max(0,dx/100));if(nope)nope.style.opacity=Math.min(1,Math.max(0,-dx/100));};
  const finish=(commit=false)=>{
    const wasDragging=dragging;
    dragging=false;activeSwipeGesture=false;el.classList.remove('dragging');
    if(raf){cancelAnimationFrame(raf);raf=0;}
    if(wasDragging)suppressClick=true;
    if(wasDragging&&commit&&Math.abs(dx)>75&&canSwipe())void doSwipe(dx>0?'right':'left');
    else{dx=0;paint();el.style.transform='';}
  };
  const releasePointer=(commit=false)=>{
    if(pointer===null)return;
    const old=pointer;pointer=null;
    if(captured){captured=false;try{if(el.hasPointerCapture(old))el.releasePointerCapture(old);}catch{}}
    finish(commit);
  };
  // Mouse/pen use pointer capture; iOS Safari touch can cancel pointer capture
  // when a finger starts over the full-size photo button, snapping the card back.
  // Touch events own finger gestures so the two event paths never compete.
  el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||!e.isPrimary||e.button!==0||!canSwipe())return;pointer=e.pointerId;startX=e.clientX;startY=e.clientY;dx=0;suppressClick=false;});
  el.addEventListener('pointermove',e=>{
    if(pointer===null||e.pointerId!==pointer)return;
    dx=e.clientX-startX;const dy=e.clientY-startY;
    if(!dragging){
      if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)){releasePointer(false);return;}
      if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy))return;
      dragging=true;activeSwipeGesture=true;el.classList.add('dragging');
      try{el.setPointerCapture(pointer);captured=true;}catch{}
    }
    if(!raf)raf=requestAnimationFrame(paint);
  });
  el.addEventListener('pointerup',e=>{if(e.pointerId===pointer){dx=e.clientX-startX;releasePointer(true);}});
  el.addEventListener('pointercancel',e=>{if(e.pointerId===pointer)releasePointer(false);});
  el.addEventListener('lostpointercapture',e=>{if(e.pointerId===pointer)releasePointer(false);});
  el.addEventListener('pointerleave',()=>{if(pointer!==null&&!captured)releasePointer(false);});
  const findTouch=touches=>{for(let i=0;i<(touches?.length||0);i++)if(touches[i].identifier===touchId)return touches[i];return null;};
  el.addEventListener('touchstart',e=>{
    if(touchId!==null||pointer!==null||!canSwipe()||e.touches.length!==1)return;
    const t=e.changedTouches[0];if(!t)return;
    touchId=t.identifier;startX=t.clientX;startY=t.clientY;dx=0;dragging=false;suppressClick=false;
  },{passive:true});
  el.addEventListener('touchmove',e=>{
    if(touchId===null)return;
    const t=findTouch(e.touches);if(!t)return;
    const mx=t.clientX-startX,dy=t.clientY-startY;
    if(!dragging){
      if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(mx)){touchId=null;return;}
      if(Math.abs(mx)<9||Math.abs(mx)<Math.abs(dy))return;
      dragging=true;activeSwipeGesture=true;el.classList.add('dragging');
    }
    dx=mx;
    // Prevent native horizontal gestures without blocking deliberate page scroll.
    if(e.cancelable)e.preventDefault();
    if(!raf)raf=requestAnimationFrame(paint);
  },{passive:false});
  el.addEventListener('touchend',e=>{
    if(touchId===null)return;
    const t=findTouch(e.changedTouches);if(!t)return;
    dx=t.clientX-startX;touchId=null;finish(true);
  },{passive:true});
  el.addEventListener('touchcancel',()=>{if(touchId!==null){touchId=null;finish(false);}},{passive:true});
  el.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
  activeSwipeGesture=false;
}
async function doSwipe(direction){
  const pid=state.activeId,deck=discoverDecks.get(pid);
  if(state.loading||discoverRequests.has(pid)||!deck||!isCurrentDiscover(pid,deck.key))return;
  const index=deck.index,c=deck.candidates[index];if(!c)return;
  const key=pid+'|'+c.id;
  if(pendingDiscoverSwipes.has(key)){const card=$('swipe-card');if(card){card.style.transform='';card.style.opacity='1';}return;}
  pendingDiscoverSwipes.set(key,{pid,cid:c.id});
  state.loading=true;const card=$('swipe-card');
  if(card){card.style.transform='translate3d('+(direction==='right'?600:-600)+'px,0,0) rotate('+(direction==='right'?25:-25)+'deg)';card.style.opacity='0';}
  // Save position right away, independently from slower match/first message.
  const progress=globalThis.ParallelOffline&&deck.batchId
    ?api('/discover-progress',{profileId:pid,batchId:deck.batchId,index,characterId:c.id})
    :Promise.resolve({ok:true,index:index+1});
  await new Promise(resolve=>setTimeout(resolve,150));
  let progressed=false;
  try{const result=await progress;progressed=Boolean(result?.ok);}catch{}
  if(!progressed){
    pendingDiscoverSwipes.delete(key);state.loading=false;
    if(discoverDecks.get(pid)===deck&&isCurrentDiscover(pid,deck.key))showDiscoverDeck(pid,deck);
    toast('滑卡进度没有保存，已保留当前卡片，请重试');return;
  }
  if(discoverDecks.get(pid)===deck){deck.index=index+1;if(isCurrentDiscover(pid,deck.key))showDiscoverDeck(pid,deck);}
  state.loading=false;
  const run=async()=>{
    try{
      const res=await api('/swipe',{profileId:pid,characterId:c.id,direction});
      if(res.matched&&!res.already_matched){
        refreshInboxQuietly(pid);
        if(isCurrentDiscover(pid,deck.key)&&discoverDecks.get(pid)===deck){
          if(res.apiError){toast('已匹配 '+c.name+'，开场消息可在聊天中重试');}
          else if(deck.index===index+1&&!state.loading&&!activeSwipeGesture)matchModal(c,res);
          else toast('你与 '+c.name+' 互相喜欢了！');
        }
      }else if(isCurrentDiscover(pid,deck.key)&&direction==='right'){
        toast(res.already_matched?'你们已经在匹配列表中了':res.engine==='demo'?'对方这次没有选择匹配（演示判定）':'对方这次没有选择匹配');
      }
    }catch(e){
      // Never discard a failed swipe: append the original card for retry.
      const latest=discoverDecks.get(pid);
      if(latest&&latest.key===deck.key&&!latest.candidates.slice(latest.index).some(x=>x.id===c.id)){
        latest.candidates.push(c);if(isCurrentDiscover(pid,latest.key)&&!state.loading)showDiscoverDeck(pid,latest);
      }
      if(isCurrentDiscover(pid,deck.key))toast('滑卡请求未完成：'+c.name+' 已放回候选，可再次尝试');
    }finally{pendingDiscoverSwipes.delete(key);}
  };
  discoverSwipeChain=discoverSwipeChain.then(run,run);
  return discoverSwipeChain;
}
function matchModal(c,r){const isNormal=state.settings.mode==='normal';const html=`<div class="match-spotlight">${I('hearts')}<div class="match-text">IT'S A MATCH</div></div><h2>${r.again?'又遇见了，'+esc(c.name):'你们互相喜欢！'}</h2><p>${r.again?'你们之前的聊天和经历都还在。':(isNormal?'你们已经建立匹配，连接 API 后角色会用真实模型向你打招呼，你也可以现在先发消息。':'你可以现在开始聊天，角色也给你发来了第一条消息。')}${r.engine==='demo'?' 当前匹配判定为演示模式。':''}</p>`;modal(html,`<button class="btn ghost" data-action="close-modal">继续发现</button><button class="btn primary" data-action="open-match" data-id="${esc(c.id)}">${I('letter')} 去聊天</button>`)}
function cardModal(){const c=state.candidates[state.deckIndex];if(!c)return;modal(`<div class="kicker">CANON PROFILE</div><h2>${esc(c.name)} · ${c.age||'年龄未公开'}</h2><p>${esc(c.source)} / ${esc(c.version)}</p><div class="glass-info"><b>已收录原作背景</b><p>${esc(c.canon)}</p></div><p>简介是约会软件中的公开资料，不等于这个角色拥有的全部秘密。</p>${c.identity_origin==='ai-discovered'?'<p class="caption">这个角色版本由 AI 扩展收录，原作资料尚未独立核验。</p>':''}`,`${globalThis.ParallelOffline?`<button class="btn soft" data-action="open-square-home" data-id="${esc(c.id)}">个人主页</button>`:''}<button class="btn soft" data-action="close-modal">返回卡片</button>`)}
async function photoDescriptionModal(regenerate=false,forceText=false){const c=state.candidates[state.deckIndex];if(!c)return;
  if(!forceText&&c.portrait){
    const content=`<div class="kicker">AI GENERATED PHOTO</div><h2>${esc(c.name)} 的照片</h2><p class="caption">${esc(c.source)} · ${esc(c.version)}</p><div class="portrait-modal-preview"><img src="${esc(c.portrait)}" alt="${esc(c.name)}"></div><p class="caption">由你配置的图片生成 API 生成并保存在本地。</p>`;
    const buttons=`<button class="btn ghost" data-action="close-modal">关闭</button><button class="btn soft" data-action="photo-text-fallback">${I('book')} 查看文字描写</button>${state.settings.image_mode==='live'?`<button class="btn primary" data-action="regenerate-portrait">${I('refresh')} 重新生成图片</button>`:''}`;
    return modal(content,buttons);
  }
  try{const r=!regenerate&&c.photo_description&&(state.settings.mode!=='live'||c.photo_engine==='live-text')?{description:c.photo_description,engine:c.photo_engine}:await api('/photo-description',{characterId:c.id,regenerate});
    if(state.candidates[state.deckIndex]!==c||state.tab!=='discover')return;
    c.photo_description=r.description;c.photo_engine=r.engine;
    const content=`<div class="kicker">A PHOTO, IN WORDS</div><h2>${esc(c.name)} 的照片</h2><p class="caption">${esc(c.source)} · ${esc(c.version)}</p><div class="photo-description-paper"><p>${esc(r.description)}</p></div><p class="caption">${state.settings.image_mode==='live'?'你也可以点击下方按钮使用图片 API 生成实际图片。':`当前未填写图片生成 API，使用文字呈现照片。${r.engine==='live-text'?'这段描写由你配置的文字模型生成。':'这是固定的文字示意；连接文字模型后可生成更细致的描写，或在终端填写图片 API 生成图片。'}`}</p>`;
    const buttons=`<button class="btn ghost" data-action="close-modal">关闭</button>${state.settings.mode==='live'?`<button class="btn soft" data-action="photo-description-refresh">${I('refresh')} 重新描写（文字 API）</button>`:''}${state.settings.image_mode==='live'?`<button class="btn primary" data-action="regenerate-portrait">${I('camera')} 用图片 API 生成照片</button>`:''}`;
    modal(content,buttons);
  }catch(e){
    if(e.apiError)showApiErrorModal(e.apiError,null,{type:'photo_description',characterId:c.id});
    else toast('照片文字描述失败：'+e.message);
  }
}
// Messages

// Read cursors are per device, Profile and character; never count outgoing queue entries.
const READ_CURSOR_KEY='parallel-incoming-read-v1';
let readCursors=(()=>{try{const x=JSON.parse(localStorage.getItem(READ_CURSOR_KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}})();
let inboxSnapshot={profileId:'',threads:[]};
let inboxRequestSeq=0,threadRequestSeq=0;
// UI epoch isolates asynchronously opened character drawers from navigation,
// profile changes and other modal requests. It never touches persistent saves.
let modalRequestSeq=0;
const beginPairModalRequest=(pid,cid)=>({pid,cid,seq:++modalRequestSeq});
const ownsPairModalRequest=scope=>Boolean(scope&&scope.seq===modalRequestSeq&&
  state.tab==='messages'&&state.activeId===scope.pid&&state.threadId===scope.cid);

const isIncoming=m=>Boolean(m&&m.id&&!['typing','pending'].includes(m.id)&&m.sender==='ai'&&m.engine!=='error'&&m.engine!=='recalled'&&!m.recalled&&!(m.mode!=='meeting'&&/^[\s|｜]*[|｜]{2,}[\s|｜]*$/.test(String(m.text||''))));
const saveReadCursors=()=>{try{localStorage.setItem(READ_CURSOR_KEY,JSON.stringify(readCursors));}catch{}};
function applyInboxSnapshot(pid,threads){
  if(pid!==state.activeId)return false;
  if(!Object.prototype.hasOwnProperty.call(readCursors,pid)){
    // Old versions had no read cursor; existing conversations are read once on migration.
    readCursors[pid]={};
    for(const t of threads){const m=t.last_incoming;if(isIncoming(m))readCursors[pid][t.character.id]=m.id;}
    saveReadCursors();
  }
  inboxSnapshot={profileId:pid,threads};
  updateNavUnread();
  return true;
}
function threadHasUnread(thread,pid=state.activeId){
  const m=thread?.last_incoming;
  return isIncoming(m)&&readCursors[pid]?.[thread.character.id]!==m.id;
}
function updateNavUnread(){
  const count=inboxSnapshot.profileId===state.activeId?inboxSnapshot.threads.filter(t=>threadHasUnread(t)).length:0;
  for(const button of document.querySelectorAll('#side-nav [data-tab="messages"],#mobile-nav [data-tab="messages"]')){
    let dot=button.querySelector('.nav-unread-dot');
    if(count&&!dot){dot=document.createElement('span');dot.className='nav-unread-dot';dot.setAttribute('aria-hidden','true');button.append(dot);}
    if(!count&&dot)dot.remove();
    button.setAttribute('aria-label',count?'消息，'+count+' 个未读会话':'消息');
  }
  if(typeof updateSquareUnread==='function')updateSquareUnread();
}
function markDisplayedIncomingRead(){
  if(state.tab!=='messages'||!state.threadId||document.hidden||!hasCurrentThreadSnapshot())return;
  const m=state.messages.filter(x=>isIncoming(x)&&!state.hiddenReplyIds.has(x.id)&&(state.chatMode!=='meeting'||(x.mode==='meeting'&&(!state.activeMeetingId||x.meeting_id===state.activeMeetingId)))).at(-1);
  if(!m)return;
  const pid=state.activeId,cid=state.threadId;
  if((m.profile_id&&m.profile_id!==pid)||(m.character_id&&m.character_id!==cid))return;
  // Never rewind the cursor when reopening an older meeting; the inbox tracks the latest actual incoming turn.
  const latest=state.messages.filter(isIncoming).at(-1);
  if(latest?.id!==m.id)return;
  const map=readCursors[pid]||(readCursors[pid]={});
  if(map[cid]!==m.id){map[cid]=m.id;saveReadCursors();}
  updateNavUnread();
}
async function refreshInboxSnapshot(pid=state.activeId){
  if(!pid)return null;
  const seq=++inboxRequestSeq;
  const r=await api('/threads?profileId='+encodeURIComponent(pid));
  if(seq!==inboxRequestSeq||pid!==state.activeId)return null;
  const threads=r.threads||[];
  applyInboxSnapshot(pid,threads);
  return threads;
}
function refreshInboxQuietly(pid=state.activeId){if(pid===state.activeId)void refreshInboxSnapshot(pid).then(threads=>{
  if(!threads||state.activeId!==pid||state.tab!=='messages')return;
  state.threads=threads;
  const list=document.querySelector('#view .messages-layout .threads');
  if(list)list.innerHTML=renderMessagesListItems();
}).catch(()=>{});}

async function loadThreads(preselect){$('topbar-actions').innerHTML=`<button class="btn soft" data-action="go-discover">${I('sparkleheart')} 继续发现</button>${renderProfileDropdownHtml()}`;if(!activeProfile())return $('view').innerHTML=empty('dog','先创建 Profile','消息会按你当前扮演的身份分别展示。','创建 Profile','profile');const pid=state.activeId;const threads=await refreshInboxSnapshot(pid);if(!threads||state.tab!=='messages'||pid!==state.activeId)return;state.threads=threads;if(preselect)state.threadId=preselect;if(!state.threads.find(x=>x.character.id===state.threadId))state.threadId=window.innerWidth>580?(state.threads[0]?.character.id||''):'';if(state.threadId)await loadThread(state.threadId,false);else renderMessages()}
// Generation indicators belong to a Profile + Character pair, never the global scheduler.
const typingRequests=new Map();
const typingPair=(pid,cid)=>pid&&cid?JSON.stringify([pid,cid]):'';
const currentTypingPair=()=>typingPair(state.activeId,state.threadId);
let loadedThreadPair='',bubbleRevealPair='';
function isCurrentPair(pid,cid){return state.activeId===pid&&state.threadId===cid;}
// One profile transition owns all ephemeral UI invalidation. Previously the
// two switch buttons reset different subsets and caches were keyed by cid.
function activateProfile(nextId){
  if(liveCallUI){toast('请先结束当前语音通话');return false;}
  if(!nextId||!state.profiles.some(p=>p.id===nextId)||nextId===state.activeId)return false;
  const oldInput=$('chat-input');
  if(oldInput&&state.renderedThreadId)state.draftInputs[state.renderedThreadId]=oldInput.value;
  closeModal();
  state.activeId=nextId;
  try{localStorage.setItem('parallel-active-profile',nextId);}catch{}
  ++threadRequestSeq;
  ++inboxRequestSeq;
  ++modalRequestSeq;
  state.profileMenuOpen=false;
  state.profileDraft=null;
  state.allowAllSources=false;
  state.threadId='';
  state.renderedThreadId='';
  state.threads=[];
  state.messages=[];
  state.translations={};
  state.meetings=[];
  state.lastMemoriesData=null;
  state.memoryCategory='all';
  state.chatMode='chat';
  state.activeMeetingId='';
  state.meetingLocation='';
  state.queue={count:0,pendingIds:[],status:'idle',blocked:false,paused:false};
  state.taskState=null;
  state.bgErrors=null;
  state.candidates=[];
  state.surveillanceMap={};
  state.diaryMap={};
  state.diarySummaryMap={};
  loadedThreadPair='';
  bubbleRevealPair='';
  activeChatQuote=null;
  return true;
}
function hasCurrentThreadSnapshot(){return Boolean(loadedThreadPair&&loadedThreadPair===currentTypingPair());}
function generatingRequestPair(path,data){
  if(!data?.profileId||!data?.characterId)return '';
  const key=typingPair(data.profileId,data.characterId);
  const current=key===currentTypingPair()&&hasCurrentThreadSnapshot();
  if(path==='/chat-flush'||path==='/reply'||path==='/message-regenerate')return key;
  if(path==='/message'&&current&&state.chatMode==='meeting'&&!isCurrentThreadPaused())return key;
  if(path==='/mode'&&data.mode==='meeting'&&data.triggerOpening===true)return key;
  if(path==='/task-action'&&data.action==='retry'&&['chat','meeting'].includes(data.mode))return key;
  // A background scan or proactive check may do no work at all, so it is not a typing event.
  return '';
}
function beginTypingRequest(key){
  if(!key)return;
  typingRequests.set(key,(typingRequests.get(key)||0)+1);
}
function endTypingRequest(key){
  if(!key)return;
  const count=(typingRequests.get(key)||0)-1;
  if(count>0)typingRequests.set(key,count);else typingRequests.delete(key);
}
function isCharacterTyping(){
  const key=currentTypingPair();
  if(!key)return false;
  return Boolean(typingRequests.has(key)||(state.revealingBubbles&&bubbleRevealPair===key)||(hasCurrentThreadSnapshot()&&(state.queue?.status==='inflight'||state.taskState?.status==='inflight')));
}
function renderTypingChange(key){
  if(key&&key===currentTypingPair()&&hasCurrentThreadSnapshot()&&state.tab==='messages')renderMessages();
}
function isCurrentThreadPaused(){
  return hasCurrentThreadSnapshot()&&Boolean(state.queue?.paused||state.queue?.status==='paused'||state.taskState?.status==='paused');
}
async function loadThread(cid,render=true){
  const existingInput=$('chat-input');
  if(existingInput&&state.renderedThreadId)state.draftInputs[state.renderedThreadId]=existingInput.value;
  const pid=state.activeId,seq=++threadRequestSeq;
  // Invalidate old character dialogs *before* awaiting a new thread.
  if(loadedThreadPair!==typingPair(pid,cid))++modalRequestSeq;
  const r=await api('/thread?profileId='+encodeURIComponent(pid)+'&characterId='+encodeURIComponent(cid));
  if(seq!==threadRequestSeq||state.tab!=='messages'||state.activeId!==pid)return;
  const nextPair=typingPair(pid,cid);
  if(loadedThreadPair!==nextPair){
    ++modalRequestSeq;
    state.lastMemoriesData=null;
    state.memoryCategory='all';
  }
  state.threadId=cid;
  loadedThreadPair=nextPair;
  state.messages=r.messages||[];
  state.translations=r.translations||{};
  state.meetings=r.meetings||[];
  if(r.surveillance)state.surveillanceMap[typingPair(pid,cid)]=r.surveillance;
  if(r.diarySummary)state.diarySummaryMap[typingPair(pid,cid)]=r.diarySummary;
  const tItem=state.threads.find(x=>x.character.id===cid);
  if(tItem){
    if(r.character)tItem.character=r.character;
    if(r.relation)tItem.relation=r.relation;
    tItem.last_incoming=state.messages.filter(isIncoming).at(-1)||null;
    tItem.queue=r.queue||tItem.queue;
    tItem.taskState=r.taskState||null;
    tItem.bgErrors=r.bgErrors||null;
  }
  state.chatMode=r.relation.mode;
  state.hotChat=Boolean(r.relation.hot_chat||r.queue?.hotChat);
  state.activeMeetingId=r.relation.active_meeting_id||'';
  state.meetingStartedAt=r.relation.meeting_started_at||'';
  state.meetingLocation=r.relation.meeting_location||'';
  state.queue=r.queue||{count:0,pendingIds:[],dueAt:0,status:'idle',blocked:false,paused:false,paceMode:state.hotChat?'hot':'daily',hotChat:state.hotChat};
  state.taskState=r.taskState||r.queue?.taskState||null;
  state.bgErrors=r.bgErrors||null;
  // The browser engine initializes a day on first open of the monitor,
  // not as a hidden paid request while the user is just reading chat.
  if(!globalThis.ParallelOffline&&!r.character?.frozen&&state.settings?.mode==='live'&&r.surveillance?.engine!=='live'){
    const pid=state.activeId;
    api('/surveillance',{profileId:pid,characterId:cid}).then(surv=>{
      if(surv&&state.activeId===pid)state.surveillanceMap[typingPair(pid,cid)]=surv;
    }).catch(()=>{});
  }
  if(render)renderMessages();else renderMessages();
  // Translations arrive with the original reply. Never auto-call a second model on thread load.
}
async function scheduleAutoTranslation(profileId,characterId,specificIds=null,force=false){
  if(!profileId||!characterId)return;
  if(!force||!Array.isArray(specificIds)||!specificIds.length)return; // Explicit manual recovery only.
  if(state.settings?.mode==='normal')return;
  if(state.activeId!==profileId||state.threadId!==characterId)return;
  const thread=state.threads.find(x=>x.character.id===characterId);
  const c=thread?.character;
  if(c?.frozen)return;
  const p=activeProfile();
  const ignoreNames=[c?.name||'',p?.name||'',...(c?.aliases||[])];
  const reqSet=Array.isArray(specificIds)&&specificIds.length?new Set(specificIds):null;
  const toFetch=[];
  for(const m of (state.messages||[])){
    if(!m||m.sender!=='ai'||(m.mode||'chat')!=='chat'||m.photo_kind||m.recalled||m.engine==='recalled'||m.engine==='error'||m.isolated_error)continue;
    if(m.id==='pending'||m.id==='typing')continue;
    if(reqSet&&!reqSet.has(m.id))continue;
    if(state.translatingIds.has(m.id))continue;
    const orig=cleanBodyText(m.text,'ai');
    if(!needsChineseTranslationClient(voiceTranscript(orig)||locationName(orig)||orig,ignoreNames))continue;
    const ver=computeContentVersionClient(orig);
    const existing=state.translations[m.id];
    const attemptKey=`${m.id}:${ver}`;
    if(existing&&existing.content_version===ver&&existing.status==='ready')continue;
    toFetch.push({id:m.id,attemptKey});
  }
  if(!toFetch.length)return;
  const batch=toFetch.slice(0,12);
  const batchIds=batch.map(x=>x.id);
  for(const item of batch){
    state.translatingIds.add(item.id);
    state.translationAutoAttempted.add(item.attemptKey);
  }
  if(state.tab==='messages'&&state.activeId===profileId&&state.threadId===characterId)renderMessages();
  try{
    const res=await api('/translate-messages',{profileId,characterId,messageIds:batchIds,force});
    for(const id of batchIds)state.translatingIds.delete(id);
    if(state.activeId===profileId&&state.threadId===characterId){
      if(res&&res.translations&&typeof res.translations==='object'){
        state.translations={...state.translations,...res.translations};
      }
      if(state.tab==='messages')renderMessages();
      if(force&&res&&res.ok===false){
        toast('译文获取失败，原消息已保留，可稍后再次重试');
      }
    }
  }catch(e){
    for(const id of batchIds)state.translatingIds.delete(id);
    if(state.activeId===profileId&&state.threadId===characterId){
      if(state.tab==='messages')renderMessages();
      if(force)toast('译文获取失败：'+(e?.message||'请稍后重试'));
    }
  }
}
function toggleMessageTranslation(mid){
  if(!mid)return;
  const autoOn=state.settings?.auto_translate!==false;
  const currentlyShown=!state.collapsedTranslations.has(mid)&&(autoOn||state.expandedTranslations.has(mid));
  if(currentlyShown){
    state.collapsedTranslations.add(mid);
    state.expandedTranslations.delete(mid);
  }else{
    state.collapsedTranslations.delete(mid);
    state.expandedTranslations.add(mid);
    // Expanding a cached translation is a display action, not an API request.
  }
  saveCollapsedTranslations();
  renderMessages();
}
async function retryMessageTranslation(mid){
  if(!mid||!state.activeId||!state.threadId)return;
  state.collapsedTranslations.delete(mid);
  state.expandedTranslations.add(mid);
  saveCollapsedTranslations();
  await scheduleAutoTranslation(state.activeId,state.threadId,[mid],true);
}
function renderMessagesListItems(){
  const count=state.threads.filter(x=>x.queue?.paused&&x.queue?.count>0&&(x.taskState?.last_error||['error','interrupted'].includes(x.queue?.recoveryKind))&&!x.taskState?.userPaused).length;
  const retry=count>1?`<div style="padding:8px"><button class="btn soft" data-action="retry-backlog">重试 ${count} 个积压回复</button></div>`:'';
  return retry+`<div class="threads-header">CONNECTIONS · ${state.threads.length}</div>${state.threads.map(x=>{
    const rawLast=(x.last?.engine==='recalled'||x.last?.recalled)?'撤回了一条消息':(x.last?.call_record?callRecordLabel(x.last.call_record):(x.last?.text||'刚刚匹配'));
    const lastTxt=cleanBodyText(rawLast,x.last?.sender||'ai');
    const dName=displayName(x.character);
    const snow=Boolean(x.character.frozen||x.character.freeze_schedule),unread=threadHasUnread(x);
    const isPaused=Boolean(x.queue?.paused||x.queue?.status==='paused'||x.taskState?.status==='paused');
    return `<button class="thread-card ${x.character.id===state.threadId?'active':''} ${isPaused?'is-paused-thread':''}" data-action="select-thread" data-id="${esc(x.character.id)}">${avatar({...x.character,avatar:x.character.portrait})}<span class="thread-text"><b>${esc(dName)}${isPaused?'<span class="thread-paused-pill" title="该对话回复已暂停">已暂停</span>':''}</b><p>${esc(lastTxt)}</p></span>${x.last?.created_at?`<small class="thread-date" style="font-size:10px;white-space:nowrap;opacity:.7">${phoneTimeHtml(x.last.created_at,true)}</small>`:''}<span class="thread-status-slot">${snow?`<span class="thread-freeze-icon ${unread?'has-unread':''}" title="${x.character.frozen?'角色已冻结':'已预约冻结'}${unread?' · 有未读消息':''}" aria-label="${x.character.frozen?'角色已冻结':'已预约冻结'}${unread?'，有未读消息':''}">${I('snowflake')}</span>`:unread?'<span class="thread-unread-badge" title="有新消息" aria-label="有未读消息"></span>':''}</span></button>`;
  }).join('')}`;
}
function formatNovelParagraphs(text,sender='ai'){
  const cleaned=cleanBodyText(text||'',sender,true);
  const parts=String(cleaned||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);
  if(!parts.length)return `<p>${esc(cleaned||'')}</p>`;
  return parts.map(p=>`<p>${esc(p)}</p>`).join('');
}
function meetingTimeDetails(rec,active=false){
  const format=v=>{if(!v||!Number.isFinite(Date.parse(v)))return '';const d=new Date(v),pad=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());};
  const start=rec.started_at||rec.entries?.[0]?.created_at||'';
  const finish=active?'':(rec.finished_at||'');
  const last=rec.entries?.at(-1)?.created_at||rec.ended_at||'';
  const elapsed=Date.parse(finish)-Date.parse(start);
  const minutes=Number.isFinite(elapsed)&&elapsed>=0?Math.floor(elapsed/60000):null;
  const duration=minutes===null?'':(Math.floor(minutes/1440)?Math.floor(minutes/1440)+'天 ':'')+(Math.floor(minutes%1440/60)?Math.floor(minutes%1440/60)+'小时 ':'')+(minutes%60)+'分钟';
  return {start:format(start)||rec.time||'未记录',finish:active?'进行中':format(finish)||'未记录',last:!active&&!finish?format(last):'',duration};
}
function meetingLocationTrail(rec){
  const rows=(Array.isArray(rec?.location_history)?rec.location_history:[])
    .filter(e=>e?.location&&!/^(?:约定的见面地点|见面地点待确认|地点待确认|未知地点|不确定地点|当前地点未确认|待确认|未知|不确定|unknown|tbd)$/i.test(String(e.location).trim()))
    .slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  const stops=[];
  for(const row of rows)if(stops.at(-1)?.location!==row.location)stops.push(row);
  return stops.length?stops.map(e=>(e.at?fmtTime(e.at)+' · ':'')+e.location).join(' → '):(rec?.location||'见面地点待确认');
}
function findOrBuildMeetingRecord(block,c){
  const pName=activeProfile()?.name||'你';
  const blockIds=new Set(block.map(m=>m.id));
  const firstId=block[0]?.id||'';
  const explicitMid=block.find(m=>m.meeting_id)?.meeting_id||('meet_'+firstId);
  const matched=(state.meetings||[]).find(r=>r.id===explicitMid||(r.message_ids||[]).some(id=>blockIds.has(id)));
  if(matched)return matched;
  const loc=state.meetingLocation||'约定的街角咖啡馆';
  const startedAt=block[0]?.created_at||'';
  const timeStr=startedAt?startedAt.slice(0,16).replace('T',' '):fmtTime(startedAt);
  const uTurns=block.filter(m=>m.sender==='user');
  const aTurns=block.filter(m=>m.sender==='ai');
  let summary=`和 ${pName} 在${loc}见了一面。`;
  if(uTurns.length){
    summary=`和 ${pName} 在${loc}见面，${pName}「${uTurns[0].text.slice(0,36)}」，与 ${c.name} 面对面互动了 ${block.length} 段。`;
  }else if(aTurns.length){
    summary=`和 ${pName} 在${loc}碰面：${cleanBodyText(aTurns[0].text,'ai').slice(0,46)}…`;
  }
  return {
    id:explicitMid,
    location:loc,
    location_history:block.filter(m=>m.sender==='ai'&&m.scene_location&&!m.recalled&&m.engine!=='recalled').map(m=>({at:m.created_at,location:m.scene_location})),
    time:timeStr,
    started_at:startedAt,
    finished_at:'',
    ended_at:block.at(-1)?.created_at||'',
    summary,
    entries:block.map(m=>({id:m.id,sender:m.sender,speaker:m.sender==='user'?pName:c.name,text:cleanBodyText(m.text,m.sender,true),created_at:m.created_at}))
  };
}
// Simulated voice is stored as an explicit typed transcript, not an audio file.
const voiceProvider=Object.freeze({
  mode:'simulated',
  parse(raw){
    const m=String(raw??'').trim().match(/^\[\[VOICE:\s*([^\r\n]+?)\]\]$/);
    const t=m?.[1]?.trim();
    return t&&t.length<=2000&&!t.includes('[[')&&!t.includes(']]')&&!/[|｜]{2,}/.test(t)?t:'';
  },
  format(raw){
    const t=String(raw??'').trim().replace(/\r?\n/g,' ').trim();
    if(!t||t.length>2000||t.includes('[[')||t.includes(']]')||/[|｜]{2,}/.test(t))return '';
    return '[[VOICE: '+t+']]';
  }
});
const voiceTranscript=raw=>voiceProvider.parse(raw);
const voiceMessageText=raw=>voiceProvider.format(raw);
let voiceComposePair='';
function renderVoiceMode(){
  const f=$('chat-form');if(!f)return;
  const pair=typingPair(state.activeId,state.threadId);
  if(state.chatMode!=='chat'||voiceComposePair!==pair)voiceComposePair='';
  f.classList.toggle('voice-compose-mode',Boolean(voiceComposePair));
  const mic=$('chat-voice-mic');if(mic)mic.disabled=Boolean(state.chatBusy||state.flushBusy||state.queue?.status==='inflight');
}
function toggleVoiceMode(enabled){
  if(state.chatMode!=='chat'||!state.threadId)return toast('请在手机聊天模式发送语音');
  if(!globalThis.ParallelOffline)return toast('此版本暂不支持模拟语音，请使用网页版');
  voiceComposePair=enabled?typingPair(state.activeId,state.threadId):'';
  state.chatPlusOpen=false;
  $('chat-plus-panel')?.classList.remove('open','is-open');
  const plus=document.querySelector('#chat-form .chat-plus-btn');
  if(plus){plus.classList.remove('active','is-open');plus.setAttribute('aria-expanded','false');}
  renderVoiceMode();
}
// Simulated live call: no real microphone or audio permissions are requested.
let liveCallUI=null;
const callDurationLabel=ms=>{const n=Math.max(0,Math.floor((Number(ms)||0)/1000)),h=Math.floor(n/3600),m=Math.floor(n/60)%60;return (h?String(h).padStart(2,'0')+':':'')+String(m).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
const callUIKind=rec=>rec?.kind==='video'?'视频通话':'语音通话';
const callRecordLabel=rec=>{const label=callUIKind(rec);return rec?.status==='ended'?label+' '+callDurationLabel(rec.duration_ms):({declined:label+' · 对方未接听',cancelled:label+' · 已取消',error:label+' · 连接失败',interrupted:label+' · 连接中断',dialing:'正在拨打'+label,connected:label+'中'}[rec?.status]||label);};
function videoCallAsset(){
  if(globalThis.ParallelVideoCallPreview)return globalThis.ParallelVideoCallPreview;
  const script=Array.from(document.scripts||[]).find(x=>/\/app\.js(?:[?#]|$)/.test(x.src||''));
  const url=new URL('chat-video-call.jpg',script?.src||new URL('./parallel/',location.href));
  if(script?.src)url.search=new URL(script.src).search;
  return url.href;
}
function videoCallStage(ui,connected,dialing){
  return '<div class="video-call-stage"><div class="video-call-frame"><img src="'+esc(videoCallAsset())+'" width="1254" height="1254" alt="坏狗正在努力寻找信号中"><span class="video-call-frame-tag">'+(dialing?'正在连接':connected?'模拟视频画面':'视频已结束')+'</span></div><span class="video-call-frame-note">预制画面 · 实际镜头描述见下方</span></div>';
}
function callTranscriptHtml(rec,name){
  return (rec?.entries||[]).map(e=>'<div class="voice-call-turn '+(e.sender==='user'?'mine':'theirs')+'"><div class="voice-call-turn-meta">'+esc(e.sender==='user'?'我':name)+' · '+phoneTimeHtml(e.at)+'</div>'+((rec.kind==='video'?e.visual:e.audio)?'<div class="video-call-visual">'+(e.sender==='user'?'<span>镜头内</span>':'')+esc(rec.kind==='video'?e.visual:e.audio)+'</div>':'')+(e.original?'<div class="voice-call-original">'+esc(e.original)+'</div>':'')+(e.zh&&state.settings.auto_translate!==false?'<div class="voice-call-translation">'+esc(e.zh)+'</div>':'')+'</div>').join('');
}
function openCallRecord(mid){
  const m=state.messages.find(x=>x.id===mid),c=state.threads.find(x=>x.character.id===state.threadId)?.character;
  if(!m?.call_record||m.recalled||!c)return;
  const rec=m.call_record;
  modal('<div class="kicker">'+(rec.kind==='video'?'VIDEO CALL':'VOICE CALL')+' · 通话记录</div><h2>'+esc(callRecordLabel(rec))+'</h2><p class="caption">'+esc(displayName(c))+' · '+phoneTimeHtml(rec.started_at)+'</p><div class="voice-call-archive">'+(callTranscriptHtml(rec,displayName(c))||'<p class="caption">没有实际通话内容</p>')+'</div>','<button class="btn primary" data-action="close-modal">关闭</button>');
}
function renderLiveCall(ui){
  if(liveCallUI!==ui)return;
  let root=$('voice-call-screen');
  if(!root){root=document.createElement('section');root.id='voice-call-screen';root.className='voice-call-screen';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.appendChild(root);}
  const rec=ui.record||{},status=rec.status||'dialing',connected=status==='connected',dialing=status==='dialing',ended=!connected&&!dialing,video=ui.kind==='video';
  root.className='voice-call-screen'+(video?' video-call-screen':'')+(video&&ui.composing?' video-call-composing':'');
  root.innerHTML='<header class="voice-call-header"><div class="kicker">'+(video?'VIDEO CALL':'VOICE CALL')+'</div><h2>'+esc(dialing?'正在拨打 '+ui.name+(video?' 的视频电话':' 的电话'):connected?'正在和 '+ui.name+(video?' 视频通话':' 通话'):callRecordLabel(rec))+'</h2></header>'+(video?videoCallStage(ui,connected,dialing):'')+'<div class="voice-call-person">'+(video?'':avatar({...ui.character,avatar:ui.character.portrait})+'<b>'+esc(ui.name)+'</b>')+'<span id="voice-call-clock">'+esc(connected?callDurationLabel(Date.now()-Date.parse(rec.connected_at)):dialing?'正在等待对方接听…':callRecordLabel(rec))+'</span></div><div class="voice-call-transcript" id="voice-call-transcript" role="log" aria-live="polite">'+(dialing?'<div class="voice-call-wait">'+I('phone')+'<p>正在呼叫对方…</p></div>':callTranscriptHtml(rec,ui.name)||'<div class="voice-call-wait">没有实际通话内容</div>')+(ui.busy&&connected?'<div class="voice-call-wait">对方正在回应…</div>':'')+(ui.warning?'<p class="voice-call-warning">'+esc(ui.warning)+'</p>':'')+'</div>'+(ui.composing&&connected&&!ui.busy?'<div class="voice-call-compose">'+(video?'<label for="video-call-visual-input">你这边的镜头（可选）</label><textarea id="video-call-visual-input" rows="2" maxlength="2000" placeholder="镜头里能看见的表情、动作、环境…">'+esc(ui.visualDraft||'')+'</textarea>':'')+'<label for="voice-call-input">说话内容'+(video?'（可选）':'')+'</label><textarea id="voice-call-input" rows="'+(video?2:3)+'" maxlength="4000" placeholder="（语气、嗓音或背景音）你想说的话…">'+esc(ui.draft||'')+'</textarea><div><button type="button" data-call-action="cancel-input" class="btn ghost">取消</button><button type="button" data-call-action="send" class="btn primary">说完了</button></div></div>':'')+'<footer class="voice-call-controls"><button type="button" class="voice-call-control" data-call-action="hangup"><span class="voice-call-round hangup">'+I('phone')+'</span><span>'+esc(ended?'返回聊天':'挂断')+'</span></button><button type="button" class="voice-call-control" data-call-action="mic" '+(!connected||ui.busy||ui.retry?'disabled':'')+'><span class="voice-call-round mic">'+I('mic')+'</span><span>'+esc(ui.composing?'关闭麦克风':'麦克风')+'</span></button></footer>'+(ui.retry&&connected&&!ui.busy?'<button class="btn soft voice-call-retry" data-call-action="retry">重试对方回应</button>':'');
  const log=$('voice-call-transcript');if(log)log.scrollTop=log.scrollHeight;
  root.onclick=e=>{const btn=e.target.closest('[data-call-action]');if(!btn||btn.disabled)return;e.preventDefault();e.stopPropagation();const a=btn.dataset.callAction;if(a==='hangup')void hangupLiveCall(ui);else if(a==='mic'){ui.composing=!ui.composing;renderLiveCall(ui);$('voice-call-input')?.focus();}else if(a==='cancel-input'){ui.composing=false;ui.draft='';ui.visualDraft='';renderLiveCall(ui);}else if(a==='send')void speakLiveCall(ui,false);else if(a==='retry')void speakLiveCall(ui,true);};
  const input=$('voice-call-input');if(input)input.oninput=()=>{ui.draft=input.value;};
  const visualInput=$('video-call-visual-input');if(visualInput)visualInput.oninput=()=>{ui.visualDraft=visualInput.value;};
}
async function refreshAfterCall(ui){
  if(state.activeId===ui.pid&&state.threadId===ui.cid&&state.tab==='messages'){try{await loadThreads(ui.cid);}catch(e){toast(e.message);}}
  else refreshInboxQuietly(ui.pid);
}
async function startLiveCall(kind='voice'){
  if(!globalThis.ParallelOffline)return toast('当前版本暂不支持模拟电话，请使用网页版');
  if(liveCallUI||state.chatMode!=='chat'||state.chatBusy||state.flushBusy||state.queue?.status==='inflight'||state.revealingBubbles)return toast('当前正在互动，请稍后拨打');
  const thread=state.threads.find(t=>t.character.id===state.threadId);
  if(!thread||thread.character.frozen)return;
  const c=thread.character,id='call_'+(globalThis.crypto?.randomUUID?.()||Date.now()+'_'+Math.random().toString(36).slice(2));
  const ui={pid:state.activeId,cid:c.id,id,kind,name:displayName(c),character:c,record:{kind,status:'dialing',entries:[]},busy:true,composing:false,draft:'',visualDraft:'',warning:'',retry:false};
  liveCallUI=ui;state.chatPlusOpen=false;renderMessages();renderLiveCall(ui);
  try{
    const res=await api('/voice-call-start',{profileId:ui.pid,characterId:ui.cid,callId:id,kind});
    if(liveCallUI!==ui)return;
    ui.record=res.call||{kind,status:'interrupted',entries:[]};ui.warning=res.warning||'';ui.busy=false;renderLiveCall(ui);
  }catch(e){if(liveCallUI!==ui)return;ui.record={kind,status:'error',entries:[]};ui.warning=e.message;ui.busy=false;renderLiveCall(ui);}
}
async function speakLiveCall(ui,retry){
  if(liveCallUI!==ui||ui.busy||ui.record?.status!=='connected')return;
  const text=String(ui.draft||'').trim(),visual=ui.kind==='video'?String(ui.visualDraft||'').trim():'';if(!retry&&!text&&!visual)return toast('请输入台词或镜头画面');
  ui.busy=true;ui.composing=false;ui.warning='';ui.retry=false;
  if(!retry){ui.record={...ui.record,entries:[...(ui.record.entries||[]),{sender:'user',original:text,zh:'',...(ui.kind==='video'?{visual}:{}),at:new Date().toISOString()}]};ui.draft='';ui.visualDraft='';}
  renderLiveCall(ui);
  try{
    const res=await api('/voice-call-speak',{profileId:ui.pid,characterId:ui.cid,callId:ui.id,original:text,visual,retry});
    if(liveCallUI!==ui)return;
    ui.record=res.call||{...ui.record,status:'interrupted'};ui.warning=res.warning||'';ui.retry=Boolean(res.warning&&ui.record.status==='connected');
  }catch(e){if(liveCallUI!==ui)return;ui.warning=e.message;ui.retry=true;}
  if(liveCallUI===ui){ui.busy=false;renderLiveCall(ui);}
}
async function hangupLiveCall(ui){
  if(liveCallUI!==ui||ui.ending)return;
  ui.ending=true;
  try{
    if(['dialing','connected'].includes(ui.record?.status))await api('/voice-call-end',{profileId:ui.pid,characterId:ui.cid,callId:ui.id});
    liveCallUI=null;$('voice-call-screen')?.remove();await refreshAfterCall(ui);
  }catch(e){ui.ending=false;ui.warning=e.message;renderLiveCall(ui);}
}
setInterval(()=>{const ui=liveCallUI,clock=$('voice-call-clock');if(clock&&ui?.record?.status==='connected')clock.textContent=callDurationLabel(Date.now()-Date.parse(ui.record.connected_at));},1000);
function renderChatVoice(m,transcript){
  const spoken=transcript.replace(/[（(][^）)]*[）)]/g,'').trim();
  const sec=Math.max(1,Math.min(60,Math.ceil(Array.from(spoken||transcript).length/4)));
  return '<button type="button" class="chat-voice-bubble" data-action="open-chat-voice" data-id="'+esc(m.id)+'" aria-label="查看模拟语音内容" style="--voice-width:'+Math.min(200,76+sec*2)+'px">'+I('mic')+'<span class="voice-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span>'+sec+'″</span></button>';
}
function visibleChatTranslation(m){
  if(!m||m.sender!=='ai'||state.collapsedTranslations.has(m.id)||!(state.settings?.auto_translate!==false||state.expandedTranslations.has(m.id)))return '';
  const tr=state.translations?.[m.id];
  return tr?.status==='ready'&&tr.content_version===computeContentVersionClient(cleanBodyText(m.text,m.sender))?tr.translated_text:'';
}
function openChatVoice(mid){
  const m=state.messages.find(x=>x.id===mid),t=m&&m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'?voiceTranscript(m.text):'';
  if(!t)return;
  const translation=visibleChatTranslation(m);
  modal('<div class="kicker">VOICE MESSAGE</div><h2>'+(m.sender==='user'?'你发送的语音':'对方发送的语音')+'</h2><div class="voice-transcript"><p>'+esc(t)+'</p>'+(translation?'<div class="caption">中文译文</div><p>'+esc(voiceTranscript(translation)||translation)+'</p>':'')+'</div><p class="caption content-note">模拟语音 · 括号内为语气或嗓音描述</p>','<button type="button" class="btn soft" data-action="open-chat-bubble-actions" data-id="'+esc(mid)+'">消息操作</button><button type="button" class="btn primary" data-action="close-modal">关闭</button>');
}
const locationName=raw=>{
  const m=String(raw??'').trim().match(/^\[\[LOCATION:\s*([^\r\n]+?)\]\]$/);
  const t=m?.[1]?.trim();
  return t&&t.length<=200&&!t.includes('[[')&&!t.includes(']]')&&!/[|｜]{2,}/.test(t)?t:'';
};
const locationMessageText=raw=>{
  const t=String(raw??'').trim();
  if(!t||t.length>200||/[\r\n]/.test(t)||t.includes('[[')||t.includes(']]')||/[|｜]{2,}/.test(t))return '';
  return '[[LOCATION: '+t+']]';
};
function chatLocationAsset(){
  const script=Array.from(document.scripts||[]).find(x=>/\/app\.js(?:[?#]|$)/.test(x.src||''));
  if(!script&&globalThis.ParallelLocationPreview)return globalThis.ParallelLocationPreview;
  const url=new URL('chat-location.jpg',script?.src||new URL('./parallel/',location.href));
  if(script?.src)url.search=new URL(script.src).search;
  return url.href;
}
function renderChatLocation(m,name){
  const translation=visibleChatTranslation(m);
  return '<button type="button" class="chat-location-card" data-action="open-chat-location" data-id="'+esc(m.id)+'" aria-label="查看定位：'+esc(name)+'"><span class="chat-location-label"><span class="chat-location-title">'+esc(name)+'</span>'+(translation?'<span class="chat-location-translation">'+esc(translation)+'</span>':'')+'</span><img src="'+esc(chatLocationAsset())+'" alt="模拟定位地图预览" width="1672" height="941" loading="lazy"></button>';
}
function openChatLocation(mid){
  const m=state.messages.find(x=>x.id===mid),name=m&&m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'?locationName(m.text):'';
  if(!name)return;
  modal('<h2 class="chat-location-detail">'+esc(name)+'</h2>'+(visibleChatTranslation(m)?'<p class="chat-location-detail">'+esc(visibleChatTranslation(m))+'</p>':'')+'<img class="chat-location-preview" src="'+esc(chatLocationAsset())+'" width="1672" height="941" alt="模拟定位地图预览"><p class="caption">模拟定位 · 不是实时 GPS 或导航地址</p>','<button type="button" class="btn soft" data-action="open-chat-bubble-actions" data-id="'+esc(mid)+'">消息操作</button><button type="button" class="btn primary" data-action="close-modal">关闭</button>');
}
function openLocationComposer(){
  if(state.chatMode!=='chat'||!state.threadId)return toast('请在手机聊天模式发送定位');
  if(state.chatBusy||state.flushBusy)return;
  if(!globalThis.ParallelOffline)return toast('此版本暂不支持模拟定位，请使用网页版');
  const pid=state.activeId,cid=state.threadId;
  modal('<h2>发送定位</h2><div class="field"><label for="chat-location-name">地点名称</label><input type="text" id="chat-location-name" maxlength="200" placeholder="例如：学校图书馆"></div><img class="chat-location-preview" src="'+esc(chatLocationAsset())+'" width="1672" height="941" alt="模拟定位地图预览">','<button type="button" class="btn ghost" data-action="close-modal">取消</button><button type="button" class="btn primary" id="send-chat-location">发送定位</button>');
  $('send-chat-location').onclick=async()=>{
    const text=locationMessageText($('chat-location-name')?.value);
    if(!text)return toast('请输入有效的地点名称');
    await sendTypedChatMedia(text,pid,cid);
  };
}
async function sendTypedChatMedia(text,pid,cid){
  if(state.chatBusy||state.flushBusy||!isCurrentPair(pid,cid)||state.chatMode!=='chat')return toast('当前会话已改变或正在发送');
  const seq=modalRequestSeq,quote=activeQuote();state.chatBusy=true;
  const buttons=Array.from($('modal-root').querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);
  try{
    const r=await api('/message',{profileId:pid,characterId:cid,text,...(quote?{quoteMessageId:quote.id}:{})});
    if(quote&&activeChatQuote===quote)activeChatQuote=null;
    if(isCurrentPair(pid,cid)&&seq===modalRequestSeq)closeModal();
    if(isCurrentPair(pid,cid)){if(r.queue)state.queue=r.queue;if(r.taskState)state.taskState=r.taskState;pinCurrentChat();await loadThreads(cid);}
    else refreshInboxQuietly(pid);
    if(r.warning)toast(r.warning);
  }catch(e){toast(e.message);}
  finally{state.chatBusy=false;buttons.forEach(b=>b.disabled=false);if(isCurrentPair(pid,cid))renderMessages();}
}
function openVoiceComposer(){
  if(state.chatMode!=='chat'||state.chatBusy||!state.threadId||!globalThis.ParallelOffline)return;
  const pid=state.activeId,cid=state.threadId;
  modal('<div class="kicker">VOICE MESSAGE</div><h2>发送语音</h2><p class="caption">输入你要说的话。可以用括号描述语气、嗓音或停顿。</p><div class="field"><textarea id="chat-voice-text" rows="5" maxlength="2000" placeholder="（嗓音沙哑）刚醒，怎么了？"></textarea></div>','<button type="button" class="btn ghost" data-action="close-modal">取消</button><button type="button" class="btn primary" id="send-chat-voice">发送语音</button>');
  $('send-chat-voice').onclick=async()=>{
    const text=voiceMessageText($('chat-voice-text')?.value);
    if(!text)return toast('请输入有效语音内容（最多 2000 字，不含消息分隔标记）');
    if(state.chatBusy||!isCurrentPair(pid,cid)||state.chatMode!=='chat')return toast('当前会话已改变或正在发送');
    const seq=modalRequestSeq,quote=activeQuote();state.chatBusy=true;
    const buttons=Array.from($('modal-root').querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);
    try{
      const r=await api('/message',{profileId:pid,characterId:cid,text,...(quote?{quoteMessageId:quote.id}:{})});
      if(quote&&activeChatQuote===quote)activeChatQuote=null;
      if(isCurrentPair(pid,cid)&&seq===modalRequestSeq)closeModal();
      if(isCurrentPair(pid,cid)){if(r.queue)state.queue=r.queue;if(r.taskState)state.taskState=r.taskState;pinCurrentChat();await loadThreads(cid);}
      else refreshInboxQuietly(pid);
      if(r.warning)toast(r.warning);
    }catch(e){toast(e.message);}
    finally{state.chatBusy=false;buttons.forEach(b=>b.disabled=false);if(isCurrentPair(pid,cid))renderMessages();}
  };
}
const chatPhotoAsset=sender=>{
  const script=Array.from(document.scripts||[]).find(x=>/\/app\.js(?:[?#]|$)/.test(x.src||''));
  if(!script&&globalThis.ParallelPhotoPreviews?.[sender])return globalThis.ParallelPhotoPreviews[sender];
  const url=new URL(sender==='user'?'chat-photo-user.webp':'chat-photo-ai.webp',script?.src||new URL('./parallel/',location.href));
  if(script?.src)url.search=new URL(script.src).search;
  return url.href;
};
const BUILTIN_STICKER_IDS=new Set(["dog-shock","dog-happy","dog-sleep","dog-confused","dog-stars","dog-smug","dog-angry"]);
function stickerAsset(id){
  if(globalThis.ParallelStickerAssets?.[id])return globalThis.ParallelStickerAssets[id];
  if(id!=='dog-cover'&&!BUILTIN_STICKER_IDS.has(id))return '';
  const script=Array.from(document.scripts||[]).find(x=>/\/app\.js(?:[?#]|$)/.test(x.src||''));
  const url=new URL('sticker-'+id+'.png',script?.src||new URL('./parallel/',location.href));
  if(script?.src)url.search=new URL(script.src).search;
  return url.href;
}
function stickerSrc(id){
  if(BUILTIN_STICKER_IDS.has(id))return stickerAsset(id);
  const packs=activeProfile()?.sticker_packs;
  const s=Array.isArray(packs)?packs.flatMap(p=>Array.isArray(p?.items)?p.items:[]).find(s=>s?.id===id):null;
  return typeof s?.src==='string'&&/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(s.src)?s.src:'';
}
function renderChatSticker(m){
  const src=stickerSrc(m.sticker_id);
  return src?'<img class="chat-sticker-image" src="'+esc(src)+'" alt="'+esc(m.sticker_label||'表情包')+'" loading="lazy">':'<span class="caption">'+esc(m.sticker_label||'表情包')+'（图片不可用）</span>';
}
function closeStickerPicker(){
  const root=$('chat-sticker-picker');if(!root)return;
  const panel=root.parentElement;root.remove();const grid=panel?.querySelector('.chat-plus-grid');if(grid)grid.hidden=false;
}
async function stickerImageFile(file){
  if(!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)||file.size>8*1024*1024)throw Error('请选择小于 8 MB 的 PNG、JPEG、WebP 或 GIF 图片');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('图片无法读取'));img.src=url;});
    for(const max of [180,144,112,88]){
      const cv=document.createElement('canvas'),scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));cv.width=Math.max(1,Math.round(img.naturalWidth*scale));cv.height=Math.max(1,Math.round(img.naturalHeight*scale));cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
      for(const quality of [.85,.65,.45]){
        const src=cv.toDataURL('image/webp',quality);
        if(src.length<=32000&&/^data:image\/(?:webp|png|jpeg);base64,/.test(src))return {src,label:file.name.replace(/\.[^.]+$/,'').slice(0,30)||'表情包'};
      }
    }
    throw Error('图片太复杂，无法压缩到表情包大小');
  }finally{URL.revokeObjectURL(url);}
}
async function openStickerPicker(){
  if(!globalThis.ParallelOffline||state.chatMode!=='chat'||!state.threadId)return toast('请在网页版手机聊天模式发送表情包');
  const pid=state.activeId,cid=state.threadId,panel=$('chat-plus-panel');
  if(!panel)return;
  closeStickerPicker();const grid=panel.querySelector('.chat-plus-grid');if(grid)grid.hidden=true;
  const root=document.createElement('section');root.id='chat-sticker-picker';root.className='chat-sticker-picker';panel.append(root);root.innerHTML='<div class="caption">正在读取表情包…</div>';
  const current=()=>root.isConnected&&isCurrentPair(pid,cid)&&state.chatMode==='chat';
  let data,selected='builtin',pending=[],draftName='';
  try{data=await api('/stickers',{profileId:pid});}catch(e){if(current())closeStickerPicker();return toast(e.message);}
  if(!current())return;
  const builtin={id:'builtin',items:data.builtin};
  function render(){
    if(!current())return;
    const packs=[builtin,...data.packs],pack=packs.find(p=>p.id===selected);
    const tab=(id,src,label)=>'<button type="button" class="sticker-tab '+(selected===id?'active':'')+'" data-sticker-tab="'+esc(id)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+(src?'<img src="'+esc(src)+'" alt="">':'♡')+'</button>';
    root.innerHTML='<div class="sticker-picker-head"><b>表情包</b><button type="button" data-sticker-close aria-label="关闭表情包">×</button></div><div class="sticker-tabs">'+tab('add','','新增表情包系列')+tab('builtin',stickerAsset('dog-cover'),'内置表情包')+data.packs.map(p=>tab(p.id,p.items[0]?.src,p.name)).join('')+'</div><div class="sticker-picker-content">'+(selected==='add'?'<div class="sticker-custom"><label>系列名称<input id="sticker-pack-name" maxlength="25" placeholder="我的表情包" value="'+esc(draftName)+'"></label><input id="sticker-files" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" hidden><button type="button" class="sticker-upload" data-sticker-upload>＋ 选择图片（支持多选）</button><div class="caption">为每张图片填写情绪名称，角色也会使用这些标签。GIF 将保存为静态贴纸。</div>'+pending.map((s,i)=>'<label class="sticker-custom-row"><img src="'+esc(s.src)+'" alt=""><input data-sticker-label="'+i+'" maxlength="30" value="'+esc(s.label)+'" placeholder="情绪名称"></label>').join('')+'<button type="button" class="btn primary" data-sticker-save '+(!pending.length?'disabled':'')+'>添加系列</button></div>':(pack&&pack.id!=='builtin'?'<div class="caption">'+esc(pack.name)+'</div>':'')+'<div class="sticker-grid">'+(pack?.items||[]).map(s=>'<button type="button" class="sticker-tile" data-sticker-send="'+esc(s.id)+'" title="'+esc(s.label)+'"><img src="'+esc(pack.id==='builtin'?stickerAsset(s.id):s.src)+'" alt=""><span>'+esc(s.label)+'</span></button>').join('')+'</div>')+'</div>';
    const name=$('sticker-pack-name');if(name)name.oninput=()=>draftName=name.value;
    root.querySelectorAll('[data-sticker-label]').forEach(el=>el.oninput=()=>{pending[Number(el.dataset.stickerLabel)].label=el.value;});
    const files=$('sticker-files');if(files)files.onchange=async()=>{
      const chosen=Array.from(files.files||[]);if(!chosen.length)return;
      if(chosen.length>24)return toast('每个系列最多 24 张图片');
      try{const prepared=await Promise.all(chosen.map(stickerImageFile));if(current()&&selected==='add'){pending=prepared;render();}}catch(e){toast(e.message);}
    };
  }
  root.onclick=async e=>{
    const el=e.target.closest('button');if(!el||!current()||el.disabled)return;
    if(el.hasAttribute('data-sticker-close')){closeStickerPicker();return;}
    if(el.dataset.stickerTab){selected=el.dataset.stickerTab;render();return;}
    if(el.hasAttribute('data-sticker-upload')){$('sticker-files')?.click();return;}
    if(el.hasAttribute('data-sticker-save')){
      if(!draftName.trim()||pending.some(s=>!s.label.trim()))return toast('请填写系列名称与每张表情的名称');
      el.disabled=true;
      try{const r=await api('/sticker-pack',{profileId:pid,name:draftName,items:pending});const p=state.profiles.find(x=>x.id===pid);if(p)p.sticker_packs=r.packs;if(current()){data.packs=r.packs;selected=r.pack.id;draftName='';pending=[];render();}}catch(err){toast(err.message);el.disabled=false;}return;
    }
    if(el.dataset.stickerSend){
      if(state.chatBusy||state.flushBusy)return;
      state.chatBusy=true;el.disabled=true;const quote=activeQuote();
      try{const r=await api('/message',{profileId:pid,characterId:cid,text:'[[STICKER: '+el.dataset.stickerSend+']]',...(quote?{quoteMessageId:quote.id}:{})});if(quote&&activeChatQuote===quote)activeChatQuote=null;if(isCurrentPair(pid,cid)){if(r.queue)state.queue=r.queue;if(r.taskState)state.taskState=r.taskState;pinCurrentChat();await loadThreads(cid);}else refreshInboxQuietly(pid);if(r.warning)toast(r.warning);}
      catch(err){toast(err.message);}
      finally{state.chatBusy=false;el.disabled=false;if(isCurrentPair(pid,cid))renderMessages();}
    }
  };
  render();const body=$('chat-body');if(body)scheduleChatScroll(body,bindChatScroll(body));
}
const chatPhotoCache=new Map();
const chatPhotoKey=(pid,cid,ref)=>JSON.stringify([pid,cid,ref]);
function renderChatPhoto(m){
  const gallery=m.photo_kind==='gallery';
  const src=gallery?chatPhotoCache.get(chatPhotoKey(state.activeId,state.threadId,m.photo_ref)):chatPhotoAsset(m.sender);
  return '<button type="button" class="chat-photo-bubble" data-action="open-chat-photo" data-id="'+esc(m.id)+'" aria-label="查看照片" style="display:block;padding:0;border:0;background:transparent;cursor:pointer;">'
    +'<img '+(src?'src="'+esc(src)+'"':'')+' '+(gallery&&!src?'data-chat-photo-load="'+esc(m.id)+'"':'')+' alt="'+(gallery?'真实照片':'点击查看照片描写')+'" loading="lazy" style="display:block;width:min(170px,48vw);aspect-ratio:1;object-fit:cover;border-radius:12px;background:#eae4dd;">'
    +'</button>';
}
async function hydrateChatPhotos(){
  if(!globalThis.ParallelOffline)return;
  const pid=state.activeId,cid=state.threadId;
  for(const img of document.querySelectorAll('[data-chat-photo-load]')){
    const mid=img.dataset.chatPhotoLoad,m=state.messages.find(x=>x.id===mid);
    if(!m||m.photo_kind!=='gallery')continue;
    delete img.dataset.chatPhotoLoad;
    try{
      const r=await api('/chat-photo-read',{profileId:pid,characterId:cid,messageId:mid});
      if(!isCurrentPair(pid,cid))continue;
      if(chatPhotoCache.size>=24)chatPhotoCache.delete(chatPhotoCache.keys().next().value);
      chatPhotoCache.set(chatPhotoKey(pid,cid,m.photo_ref),r.data);
      if(img.isConnected)img.src=r.data;
    }catch{if(img.isConnected)img.alt='本地照片不可用';}
  }
}
function openPhotoChooser(){
  if(!globalThis.ParallelOffline)return toast('此版本暂不支持聊天照片，请使用网页版');
  if(state.chatMode!=='chat')return toast('请在手机聊天模式发送照片');
  if(state.chatBusy||!state.threadId)return;
  const pid=state.activeId,cid=state.threadId;
  modal('<div class="kicker">CHAT PHOTOS</div><h2>发送照片</h2><p class="caption">图库可一次选择多张真实照片；虚拟拍照只会发送你填写的描写。</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><button class="btn soft" id="choose-chat-gallery" type="button">'+I('photo')+' 图库</button><button class="btn soft" id="choose-chat-camera" type="button">'+I('camera')+' 拍照</button></div><input type="file" accept="image/*" multiple id="chat-gallery-input" hidden>','<button class="btn ghost" data-action="close-modal">取消</button>');
  $('choose-chat-camera').onclick=()=>openVirtualPhotoComposer(pid,cid);
  $('choose-chat-gallery').onclick=()=>$('chat-gallery-input').click();
  $('chat-gallery-input').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.length)void prepareGalleryPhotos(files,pid,cid);};
}
function openVirtualPhotoComposer(pid,cid){
  modal('<div class="kicker">A PHOTO, IN WORDS</div><h2>拍照</h2><p class="caption">你的镜头拍到了什么？角色只会收到描写，不会收到坏狗的占位图。</p><div class="field"><textarea id="virtual-photo-description" rows="5" maxlength="2000" placeholder="例如：一张刚拍的自拍，阳光从窗帘缝隙里照进来……"></textarea></div>','<button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" id="send-virtual-photo">发送照片</button>');
  $('send-virtual-photo').onclick=()=>{const description=$('virtual-photo-description')?.value.trim();if(!description)return toast('请填写照片描写');void sendChatPhotoItems([{kind:'virtual',description}],pid,cid);};
}
async function compressGalleryFile(file){
  if(!String(file.type).startsWith('image/')||file.type==='image/svg+xml')throw Error('请选择手机可以预览的照片');
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(Error('无法读取这张照片，请先转换为 JPEG 或 PNG'));el.src=url;});
    const scale=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/jpeg',0.82);
    if(data.length>1500000)data=canvas.toDataURL('image/jpeg',0.58);
    if(data.length>1500000)throw Error('这张照片太大，请缩小后重试');
    return {kind:'gallery',data};
  }finally{URL.revokeObjectURL(url);}
}
async function prepareGalleryPhotos(files,pid,cid){
  if(files.length>12)return toast('一次最多选择 12 张照片');
  if(state.settings.mode!=='live')return toast('请先连接支持图片输入的聊天模型');
  const original=$('chat-gallery-input');
  const button=$('choose-chat-gallery');if(button)button.disabled=true;
  try{
    const items=[];
    for(const file of files)items.push(await compressGalleryFile(file));
    if(!original?.isConnected||!isCurrentPair(pid,cid))return;
    const render=()=>{
      modal('<div class="kicker">PHOTO PREVIEW</div><h2>发送 '+items.length+' 张照片</h2><p class="caption">照片保存在本浏览器，不上传公共图床；发送后聊天 API 会收到图片。</p><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">'+items.map((item,i)=>'<div><img src="'+esc(item.data)+'" alt="照片预览" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;"><button class="btn ghost" type="button" data-remove-gallery="'+i+'">移除</button></div>').join('')+'</div>','<button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" id="send-gallery-photos">发送</button>');
      document.querySelectorAll('[data-remove-gallery]').forEach(el=>el.onclick=()=>{items.splice(Number(el.dataset.removeGallery),1);if(items.length)render();else closeModal();});
      $('send-gallery-photos').onclick=()=>void sendChatPhotoItems(items,pid,cid);
    };
    render();
  }catch(e){toast(e.message);}
  finally{if(button?.isConnected)button.disabled=false;}
}
async function sendChatPhotoItems(items,pid,cid){
  if(state.chatBusy||!isCurrentPair(pid,cid)||state.chatMode!=='chat')return toast('当前会话已改变或正在发送');
  state.chatBusy=true;
  const buttons=Array.from($('modal-root').querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);
  try{
    await api('/chat-photos',{profileId:pid,characterId:cid,items});
    closeModal();
    if(isCurrentPair(pid,cid)){pinCurrentChat();await loadThreads(cid);}
    else refreshInboxQuietly(pid);
  }catch(e){toast(e.message);}
  finally{state.chatBusy=false;buttons.forEach(b=>b.disabled=false);if(isCurrentPair(pid,cid))renderMessages();}
}
function singlePhotoDescription(m){
  const description=String(m?.photo_description||'').trim();
  if(/[\u3400-\u9fff]/.test(description)||m?.sender!=='ai')return description;
  // Old saves may contain a useful Chinese companion; display it instead
  // of the foreign description, never as a second paragraph.
  const cached=state.translations?.[m.id];
  const translated=String(cached?.translated_text||'').trim();
  return cached?.status==='ready'&&cached.content_version===computeContentVersionClient(cleanBodyText(m.text,m.sender))&&/[\u3400-\u9fff]/.test(translated)?translated:description;
}
async function openChatPhoto(mid){
  const pid=state.activeId,cid=state.threadId,m=state.messages.find(x=>x.id===mid);
  if(!m?.photo_kind||m.recalled||m.engine==='recalled')return;
  if(m.photo_kind==='virtual'){
    return modal('<div class="kicker">A PHOTO, IN WORDS</div><h2>'+(m.sender==='user'?'你发送的照片':'对方发送的照片')+'</h2><div class="photo-description-paper"><p style="white-space:pre-wrap">'+esc(singlePhotoDescription(m))+'</p></div>','<button class="btn primary" data-action="close-modal">关闭</button>');
  }
  const scope=beginPairModalRequest(pid,cid);
  try{
    const data=chatPhotoCache.get(chatPhotoKey(pid,cid,m.photo_ref))||(await api('/chat-photo-read',{profileId:pid,characterId:cid,messageId:mid})).data;
    if(!ownsPairModalRequest(scope))return;
    modal('<h2>照片</h2><img src="'+esc(data)+'" alt="真实照片" style="max-width:100%;max-height:70vh;object-fit:contain;border-radius:12px;">','<button class="btn primary" data-action="close-modal">关闭</button>');
  }catch(e){if(ownsPairModalRequest(scope))toast(e.message);}
}
function meetingClockText(){
  const now=Date.now(),start=Date.parse(state.meetingStartedAt||'');
  const elapsed=Number.isFinite(start)?Math.max(0,Math.floor((now-start)/1000)):0;
  const h=Math.floor(elapsed/3600),m=Math.floor(elapsed%3600/60),sec=elapsed%60;
  return '实时 1:1 · 已见面 '+(h?h+'时 ':'')+m+'分 '+String(sec).padStart(2,'0')+'秒';
}
setInterval(()=>{if(state.chatMode==='meeting'){const el=$('meeting-real-clock');if(el)el.textContent=meetingClockText();}},1000);
let activeChatQuote=null;
const activeQuote=()=>activeChatQuote&&activeChatQuote.profileId===state.activeId&&activeChatQuote.characterId===state.threadId?activeChatQuote:null;
function chatQuoteBar(){
  const q=activeQuote();
  if(!q||state.chatMode!=='chat')return '';
  return '<div class="chat-quote-compose" role="status"><div><b>引用 '+esc(q.sender==='user'?'自己':displayName(state.threads.find(x=>x.character.id===state.threadId)?.character))+'</b><span>'+esc(q.text.slice(0,120))+'</span></div><button type="button" data-action="cancel-chat-quote" aria-label="取消引用">'+I('x')+'</button></div>';
}
function lastAiRoundIds(){
  const ids=[];
  for(const m of [...state.messages].reverse()){
    if(m.mode!=='chat')break;
    if(m.recalled||m.engine==='recalled')continue;
    if(m.sender!=='ai')break;
    if(m.id&&m.id!=='typing'&&m.id!=='pending')ids.push(m.id);
  }
  return ids;
}
function openChatBubbleActions(mid){
  if(state.chatMode!=='chat'||!mid||state.chatBusy||state.flushBusy)return;
  const m=state.messages.find(x=>x.id===mid);
  if(!m||m.mode!=='chat'||m.recalled||m.engine==='recalled'||m.id==='pending'||m.id==='typing')return;
  const mine=m.sender==='user',roll=lastAiRoundIds();
  const actions=[
    ['quote-chat-message','引用'],
    ...(m.photo_kind==='gallery'?[]:[['edit-message','编辑']]),
    ...(mine?[['delete-message','撤回']]:roll.includes(mid)?[['regenerate-message','重抽整轮（'+roll.length+'条）']]:[]),
    ['prompt-forget-message','永久删除']
  ];
  const buttons=actions.map(([act,label])=>'<button type="button" class="btn '+(act==='prompt-forget-message'?'danger':'soft')+' bubble-option-btn" data-action="'+act+'" data-id="'+esc(mid)+'">'+esc(label)+'</button>').join('');
  const preview=m.photo_kind?'[照片]':voiceTranscript(m.text)?'[语音] '+voiceTranscript(m.text):locationName(m.text)?'[定位] '+locationName(m.text):cleanBodyText(m.text,m.sender);
  modal('<div class="kicker">MESSAGE ACTIONS</div><h2>消息操作</h2><p class="bubble-action-preview">'+esc(preview.slice(0,180))+'</p>',buttons+'<button type="button" class="btn ghost" data-action="close-modal">取消</button>');
}
function chatThoughtFor(mid){
  const rows=state.messages,selected=rows.find(m=>m.id===mid);
  if(!selected||selected.sender!=='ai'||selected.profile_id!==state.activeId||selected.character_id!==state.threadId||selected.recalled||selected.engine==='recalled')return null;
  const signature=m=>JSON.stringify([m.id,m.text,m.created_at,m.edited_at||'',m.sticker_id||'',m.photo_description||'',m.engine]);
  for(const owner of rows){
    const t=owner.private_thought;
    if(!t||t.version!==1||typeof t.text!=='string'||!t.text.trim()||t.text.length>400||/[<>\u0000-\u001f]|\[\[/.test(t.text)||!Array.isArray(t.group)||!Array.isArray(t.inputs)||t.group[0]?.id!==owner.id||!t.group.some(x=>x?.id===mid))continue;
    if([...t.group,...t.inputs].every((x,i)=>{const m=rows.find(y=>y.id===x?.id);return m&&m.profile_id===selected.profile_id&&m.character_id===selected.character_id&&m.mode==='chat'&&!m.recalled&&m.engine!=='recalled'&&m.sender===(i<t.group.length?'ai':'user')&&signature(m)===x.signature;}))return t;
  }
  return null;
}
function openChatThought(mid){
  const thought=chatThoughtFor(mid);if(!thought)return;
  modal('<div class="kicker">PRIVATE THOUGHT</div><h2>这一轮的心声</h2><p style="white-space:pre-wrap">'+esc(thought.text)+'</p><p class="caption content-note">角色当时的私人想法 · 并未作为消息告诉你</p>','<button type="button" class="btn primary" data-action="close-modal">关闭</button>');
}
function renderChatMessagesHtml(c){
  const pendingSet=new Set(state.queue?.pendingIds||[]);
  const charTyping=isCharacterTyping();
  const visibleMsgs=state.messages.filter(m=>!(state.hiddenReplyIds&&state.hiddenReplyIds.has(m.id))&&!(m.sender==='ai'&&m.mode!=='meeting'&&m.engine!=='recalled'&&!m.recalled&&/^[\s|｜]*[|｜]{2,}[\s|｜]*$/.test(cleanBodyText(m.text,m.sender))));
  const pName=activeProfile()?.name||'你';
  if(state.chatMode==='meeting'){
    // Reopened meetings may have newer SMS / another accidental meeting in between.
    // Keep the original meeting_id as the one source of truth.
    const sessionMsgs=state.activeMeetingId
      ?visibleMsgs.filter(m=>m.mode==='meeting'&&(m.meeting_id===state.activeMeetingId||['pending','typing'].includes(m.id)))
      :visibleMsgs.filter(m=>m.mode==='meeting');
    const locVal=state.meetingLocation||'见面地点待确认';
    const finalTurn=sessionMsgs.filter(m=>m.id!=='typing').at(-1);
    const latestUserTurn=sessionMsgs.filter(m=>m.sender==='user'&&m.id&&m.id!=='pending'&&m.id!=='typing'&&!m.recalled&&m.engine!=='recalled').at(-1);
    const turnsHtml=sessionMsgs.filter(m=>m.id!=='typing').map((m,idx)=>{
      const isUser=m.sender==='user';
      const canRoll=!isUser&&m===finalTurn&&m.id&&m.id!=='pending'&&!m.recalled&&m.engine!=='recalled'&&!charTyping&&!state.chatBusy&&!state.flushBusy&&!isCurrentThreadPaused();
      const canEditMeeting=isUser&&m===latestUserTurn&&!charTyping&&!state.chatBusy&&!state.flushBusy&&!state.revealingBubbles;
      return `<article class="novel-turn ${isUser?'novel-user':'novel-ai'}" data-message-id="${esc(m.id||'')}">
        <header class="novel-turn-head">
          <span class="novel-speaker">${isUser?`${esc(pName)} · 你的行动与台词`:`${esc(displayName(c))} · 现场描写`}</span>
          <span class="novel-turn-meta">#${idx+1} · ${fmtMessageTime(m.created_at)}${m.engine==='demo'?' · 演示':''}</span>
        </header>
        <div class="novel-prose">${formatNovelParagraphs(m.text,m.sender)}</div>
        ${canEditMeeting?`<div class="chat-time"><button type="button" class="msg-action-btn" data-action="edit-message" data-id="${esc(m.id)}" title="编辑你本次见面最新一段发言">编辑我的上一段</button></div>`:''}
        ${m.id&&m.id!=='pending'&&m.id!=='typing'&&!state.chatBusy&&!state.flushBusy?`<div class="chat-time"><button type="button" class="msg-action-btn" data-action="prompt-forget-message" data-id="${esc(m.id)}">永久删除此段</button></div>`:''}
        ${canRoll?`<div class="chat-time"><button type="button" class="msg-action-btn" data-action="regenerate-message" data-id="${esc(m.id)}" title="保留原文，重新生成同一幕">${I('refresh')} 重 Roll</button>${m.reroll_count?`<span>已重 Roll ${m.reroll_count} 次</span>`:''}</div>`:''}
      </article>`;
    }).join('');
    const emptyNovelHtml=(!turnsHtml&&!charTyping)?`<div class="novel-empty-card">
      <div class="kicker">FACE-TO-FACE NOVEL MODE</div>
      <h3>与 ${esc(displayName(c))} 的面对面互动</h3>
      <p>当前已进入独立文字小说页面（上方气泡聊天已折叠收起）。你可以在下方写下你的动作或台词，或者让 ${esc(displayName(c))} 先描写见面的第一幕。</p>
      <button type="button" class="btn soft" data-action="continue-reply">${I('book')} 让 ${esc(displayName(c))} 描写见面开场</button>
    </div>`:'';
    const typingNovelHtml=charTyping?`<div class="typing-inline novel-typing" role="status" aria-live="polite"><span class="typing-label">${esc(displayName(c))} 正在描写现场反应</span><span class="typing-ellipsis"><i>.</i><i>.</i><i>.</i></span></div>`:'';
    return `<div class="meeting-novel-stage">
      <div class="meeting-stage-bar">
        <div class="meeting-loc-pill">
          ${I('map')}
          <span>见面地点</span>
          <input id="meeting-location-input" class="meeting-loc-input" type="text" maxlength="40" value="${esc(locVal)}" placeholder="如：Lin 的卧室" title="请输入实际地点，修改后会同步给监控，并用于下一次角色回复" aria-label="当前见面地点（修改并失焦后自动保存）">
        </div>
        <span class="meeting-stage-hint" id="meeting-real-clock">${esc(meetingClockText())}</span>
      </div>
      <div class="meeting-novel-pages">
        ${emptyNovelHtml}
        ${turnsHtml}
        ${typingNovelHtml}
      </div>
    </div>`;
  }
  // Reopened meetings can span non-contiguous messages. Render one card per meeting_id.
  const blocks=[];
  const meetingGroups=new Map(),lastSeenMeeting=new Map();
  visibleMsgs.forEach((m,index)=>{
    if(m.mode!=='meeting'||m.id==='typing')return;
    const mid=m.meeting_id||('meet_'+m.id);
    if(!meetingGroups.has(mid))meetingGroups.set(mid,[]);
    meetingGroups.get(mid).push(m);
    lastSeenMeeting.set(mid,index);
  });
  visibleMsgs.forEach((m,index)=>{
    if(m.id==='typing')return;
    const at=Date.parse(m.created_at)||0;
    if(m.mode==='meeting'){
      const mid=m.meeting_id||('meet_'+m.id);
      if(lastSeenMeeting.get(mid)===index)blocks.push({type:'meeting_group',key:'meeting:'+mid,at,msgs:meetingGroups.get(mid)});
    }else blocks.push({type:'chat_msg',key:'message:'+m.id,at,msg:m});
  });
  const reading=chatReadingView(chatViewKey());
  const page=selectChatHistoryWindow(blocks,reading.pinned?null:reading.oldest);
  reading.oldest=page.oldest;
  reading.previous=page.previous;

  const autoTranslateOn=state.settings?.auto_translate!==false;
  const ignoreNames=[c?.name||'',pName,...(c?.aliases||[])];
  const latestAiRound=new Set(lastAiRoundIds());
  const look=resolvedChatAppearance(readChatAppearance(state.activeId,c?.id),state.activeId),lookTheme=getParallelTheme();
  const lookBySide={mine:chatAppearanceAttrs(look,lookTheme,'mine',true),role:chatAppearanceAttrs(look,lookTheme,'role',true)};

  const htmlParts=page.visible.map(b=>{
    if(b.type==='meeting_group'){
      const rec=findOrBuildMeetingRecord(b.msgs,c),times=meetingTimeDetails(rec,rec.id===state.activeMeetingId);
      return `<div class="meeting-card" data-chat-meeting-key="${esc(b.key)}" data-action="open-meeting-record" data-id="${esc(rec.id)}" role="button" tabindex="0" title="点击查看本次完整见面记录">
        <div class="meeting-card-head">
          <span class="meeting-card-badge">${I('book')} 见面回忆卡片</span>
          <span class="meeting-card-count">共 ${b.msgs.length} 段记录</span>
        </div>
        <div class="meeting-card-rows">
          <div class="meeting-card-row"><b>见面地点</b><span class="inline-ic-text">${I('map','inline-doodle-ic')}<span>${esc(meetingLocationTrail(rec))}</span></span></div>
          <div class="meeting-card-row"><b>开始时间</b><span class="inline-ic-text">${I('clock','inline-doodle-ic')}<span>${esc(times.start)}</span></span></div>
          <div class="meeting-card-row"><b>结束时间</b><span class="inline-ic-text">${I('clock','inline-doodle-ic')}<span>${esc(times.finish)}${times.duration?' · '+esc(times.duration):''}${times.last?'（末次互动 '+esc(times.last)+'）':''}</span></span></div>
          <div class="meeting-card-row is-summary"><b>见面梗概</b><span class="inline-ic-text">${I('book','inline-doodle-ic')}<span>${esc(rec.summary)}</span></span></div>
        </div>
        <div class="meeting-card-foot">
          <span>点击卡片阅读本次见面的完整文字小说记录</span>
          <span class="meeting-card-cta">查看见面记录 ${I('arrow')}</span>
        </div>
      </div>`;
    }
    const m=b.msg;
    if(m.engine==='recalled'||m.recalled){
      return `<div class="recall-notice" data-recalled-id="${esc(m.id)}">${I('refresh','recall-ic')}<span>${m.sender==='user'?'你撤回了一条消息':`${esc(displayName(c))} 撤回了一条消息`}</span></div>`;
    }
    if(m.call_record){return '<div class="bubble-row mine voice-call-card-row" data-message-id="'+esc(m.id)+'"><div><button type="button" class="voice-call-card" data-action="open-call-record" data-id="'+esc(m.id)+'">'+I(m.call_record.kind==='video'?'video':'phone')+'<span><b>'+esc(callRecordLabel(m.call_record))+'</b><small>点击查看通话记录</small></span></button><div class="chat-time">'+phoneTimeHtml(m.created_at)+'</div></div></div>';}
    const isRealMsg=Boolean(m.id&&m.id!=='pending'&&m.id!=='typing');
    const origText=cleanBodyText(m.text,m.sender),voice=m.mode==='chat'?voiceTranscript(m.text):'',sharedLocation=m.mode==='chat'?locationName(m.text):'';
    let translationHtml='';
    let translationActionBtn='';
    if(m.sender==='ai'&&isRealMsg&&!m.photo_kind&&!m.sticker_id){
      const needsTr=Boolean(visibleChatTranslation(m))||Boolean(state.translations?.[m.id]?.status==='ready')||needsChineseTranslationClient(voice||sharedLocation||origText,ignoreNames);
      if(needsTr){
        const ver=computeContentVersionClient(origText);
        const rawTr=state.translations?.[m.id]||null;
        const tr=(rawTr&&rawTr.content_version===ver)?rawTr:null;
        const isCollapsed=state.collapsedTranslations.has(m.id);
        const isExpanded=state.expandedTranslations.has(m.id);
        const isLoading=state.translatingIds.has(m.id);
        const shouldShow=!isCollapsed&&(autoTranslateOn||isExpanded);
        if(shouldShow){
          if(isLoading){
            translationHtml=`<div class="bubble-tr-divider" aria-hidden="true"></div><div class="bubble-tr-status" data-testid="bubble-translation-loading">正在翻译…</div>`;
          }else if(tr&&tr.status==='ready'&&tr.translated_text){
            translationHtml=`<div class="bubble-tr-divider" aria-hidden="true"></div><div class="bubble-tr-text" data-testid="bubble-translation">${esc(tr.translated_text)}</div>`;
          }else if(tr&&tr.status==='error'){
            translationHtml=`<div class="bubble-tr-divider" aria-hidden="true"></div><div class="bubble-tr-error" data-testid="bubble-translation-error"><span>译文暂不可用</span><button type="button" class="bubble-tr-retry-btn" data-action="retry-translation" data-id="${esc(m.id)}">重试翻译</button></div>`;
          }
        }
        if(shouldShow&&(isLoading||(tr&&tr.status==='ready'&&tr.translated_text))){
          translationActionBtn=`<button type="button" class="msg-action-btn" data-action="toggle-translation" data-id="${esc(m.id)}" title="隐藏此条译文" aria-label="隐藏此条译文">隐藏译文</button>`;
        }else if(tr&&tr.status==='ready'&&tr.translated_text){
          translationActionBtn=`<button type="button" class="msg-action-btn" data-action="toggle-translation" data-id="${esc(m.id)}" title="展开此条译文" aria-label="展开此条译文">展开译文</button>`;
        }else if(!(shouldShow&&tr&&tr.status==='error')){
          translationActionBtn=`<button type="button" class="msg-action-btn" data-action="retry-translation" data-id="${esc(m.id)}" title="翻译此条消息" aria-label="翻译此条消息">翻译</button>`;
        }
      }
    }
    // Message actions now open from the bubble itself. The whole final AI
    // batch is one regeneration unit, not individually rerolled bubbles.
    const canRerollRound=m.sender==='ai'&&latestAiRound.has(m.id)&&!charTyping;
    let receiptHtml='';
    if(m.sender==='user'){
      const isPending=(m.id==='pending'||(pendingSet.has(m.id)&&!charTyping));
      const isPaused=isPending&&isCurrentThreadPaused();
      if(isPaused){
        receiptHtml=`<span class="msg-receipt is-paused" title="回复已暂停，点击恢复后将一并发送">${I('clock','receipt-ic')}<em>待回复 · 已暂停</em></span>`;
      }else{
        receiptHtml=isPending
          ?`<span class="msg-receipt is-sent" title="已发出">${I('sent','receipt-ic')}<em>已发出</em></span>`
          :`<span class="msg-receipt is-read" title="对方已读">${I('read','receipt-ic')}<em>已读</em></span>`;
      }
    }
    const ordinaryText=!m.sticker_id&&!m.photo_kind&&!voice&&!sharedLocation;
    const lookAttrs=ordinaryText?lookBySide[m.sender==='user'?'mine':'role']:'';
    const time=`<span>${phoneTimeHtml(m.created_at)}${m.edited_at?' · 已编辑':''}${m.engine==='demo'?' · 演示回复':''}</span>${receiptHtml}${translationActionBtn}`;
    const senderAvatar=m.sender==='ai'?(chatThoughtFor(m.id)?`<button type="button" class="mini-avatar" style="border:0;padding:0;background:transparent;cursor:pointer" data-action="open-chat-thought" data-id="${esc(m.id)}" aria-label="查看角色心声">${avatar({...c,avatar:c.portrait})}</button>`:avatar({...c,avatar:c.portrait})):'';
    const quoteHtml=m.quote?'<div class="chat-quoted-content"><b>引用 '+esc(m.quote.sender==='user'?'自己':displayName(c))+'</b><span>'+esc(m.quote.text||'')+'</span></div>':'';
    if(sharedLocation&&!m.sticker_id&&!m.photo_kind&&!voice){
      return `<div class="bubble-row ${m.sender==='user'?'mine':''}" data-message-id="${esc(m.id||'')}">${senderAvatar}<div class="chat-location-stack">${quoteHtml}${renderChatLocation(m,sharedLocation)}<div class="chat-time">${time}</div></div></div>`;
    }
    return `<div class="bubble-row ${m.sender==='user'?'mine':''}" data-message-id="${esc(m.id||'')}">${senderAvatar}<div><div class="bubble ${m.sticker_id?'sticker-bubble':ordinaryText?'ordinary-text-bubble':''} ${translationHtml?'is-bilingual':''} ${isRealMsg?'bubble-tappable':''}"${lookAttrs} ${isRealMsg?'role="button" tabindex="0" data-action="open-chat-bubble-actions" data-id="'+esc(m.id)+'" aria-label="点击消息查看操作"':''}><div class="bubble-orig">${quoteHtml}${m.sticker_id?renderChatSticker(m):m.photo_kind?renderChatPhoto(m):voice?renderChatVoice(m,voice):esc(origText)}</div>${voice||sharedLocation?'':translationHtml}</div><div class="chat-time">${time}</div></div></div>`;
  }).join('');

  const typingHtml=charTyping?`<div class="typing-inline" role="status" aria-live="polite"><span class="typing-label">对方正在输入中</span><span class="typing-ellipsis"><i>.</i><i>.</i><i>.</i></span></div>`:'';
  return htmlParts+typingHtml;
}
function renderPausedTaskBanner(){
  const paused=isCurrentThreadPaused();
  const ts=state.taskState||state.queue?.taskState||null;
  const err=ts?.last_error||null;
  const pendingCount=state.chatMode==='chat'
    ?(state.queue?.pendingIds?.length||ts?.pending_ids?.length||0)
    :(ts?.pending_ids?.length||0);
  const bgList=state.bgErrors?Object.values(state.bgErrors):[];
  let bgHtml='';
  if(bgList.length&&!paused){
    const latestBg=bgList[bgList.length-1];
    const retryMonitor=monitorErrorContext(latestBg,state.activeId,state.threadId);
    bgHtml=`<div class="bg-error-inline-bar" data-testid="bg-error-banner">
      <div class="bg-error-inline-text">
        <span class="bg-error-dot"></span>
        <span>后台任务（${esc(latestBg.task_label||latestBg.task_type)}）上次同步未成功（${esc(latestBg.error_code||'API_ERROR')}），已保留原有数据。</span>
      </div>
      <div class="bg-error-inline-actions">
        ${retryMonitor&&latestBg.error_code!=='UPSTREAM_OAUTH_REQUIRED'?`<button type="button" class="btn soft tiny-btn" data-action="retry-bg-surveillance" data-date="${esc(retryMonitor.date)}" data-failure-key="${esc(retryMonitor.failureKey)}" ${manualSurveillanceBusy?'disabled':''}>一键重试</button>`:''}
        <button type="button" class="btn ghost tiny-btn" data-action="api-error-open-logs">查看日志</button>
        <button type="button" class="btn ghost tiny-btn" data-action="dismiss-bg-error">忽略</button>
      </div>
    </div>`;
  }
  if(!paused)return bgHtml;
  const codeBadge=err?.http_status?`HTTP ${err.http_status}`:(err?.error_code||'PAUSED');
  const reasonText=err?.title||(state.chatMode==='meeting'?'面对面小说生成已暂停':'手机聊天回复已暂停');
  const pendingHint=pendingCount>0
    ?`已安全保留 ${pendingCount} 条待回复消息；暂停期间发送的新消息将按顺序排入队列，不会自动触发调用。`
    :'当前任务的自动请求已停止；你的历史记录与角色记忆完好无损。';
  return `<div class="paused-task-banner" id="paused-task-banner" data-testid="paused-task-banner" role="region" aria-label="回复已暂停状态提示">
    <div class="paused-task-main">
      <div class="paused-task-title-row">
        <span class="paused-task-badge">${esc(codeBadge)}</span>
        <strong class="paused-task-headline">回复已暂停 · 点击恢复</strong>
      </div>
      <p class="paused-task-desc">${esc(reasonText)} · ${esc(pendingHint)}</p>
    </div>
    <div class="paused-task-actions">
      <button type="button" class="btn soft tiny-btn" data-action="api-error-show-detail" data-testid="paused-banner-detail-btn">错误详情</button>
      <button type="button" class="btn primary tiny-btn" data-action="api-error-retry" data-testid="paused-banner-resume-btn" ${state.retryInflight?'disabled':''}>${I('refresh')} ${state.retryInflight?'恢复中…':'点击恢复'}</button>
    </div>
  </div>`;
}
function renderHeaderModeButton(meeting){
  if(meeting){
    return `<button type="button" class="btn soft end-meeting-btn" data-action="surv-close-meeting" aria-label="结束见面" title="确认后才会结束见面，避免误触分出新卡片">${I('message')}<span>结束见面</span></button>`;
  }
  const isHot=Boolean(state.hotChat);
  const hotTitle=isHot
    ?'当前：热聊模式 · 点击切换回日常模式'
    :'当前：日常模式 · 点击开启热聊模式';
  return `<button type="button" class="icon-btn hot-chat-btn ${isHot?'is-hot':''}" data-action="toggle-hot-chat" aria-pressed="${isHot?'true':'false'}" aria-label="${isHot?'热聊模式已开启':'开启热聊模式'}" title="${hotTitle}">${I('hotchat')}</button><button type="button" class="icon-btn mode-icon-btn" data-action="change-mode" aria-label="进入面对面见面" title="进入面对面见面">${I('map')}</button>`;
}
// Preserve the user's scroll intent independently of viewport size and chat re-renders.
let trackedChatBody=null,chatResizeObserver=null,chatScrollState=null,chatScrollEvents=null;
const CHAT_HISTORY_PAGE=80,CHAT_HISTORY_TOP=60,chatReadingViews=new Map();
const nearChatBottom=(body,tolerance=48)=>body.scrollHeight-body.clientHeight-body.scrollTop<=tolerance;
const chatViewKey=()=>JSON.stringify([typingPair(state.activeId,state.threadId),state.chatMode==='meeting'?'meeting':'phone',state.chatMode==='meeting'?state.activeMeetingId||'':'']);
function chatReadingView(key){
  let view=chatReadingViews.get(key);
  if(view)chatReadingViews.delete(key);
  else view={pinned:true,position:null,oldest:null,previous:null};
  chatReadingViews.set(key,view);
  if(chatReadingViews.size>48)chatReadingViews.delete(chatReadingViews.keys().next().value);
  return view;
}
function selectChatHistoryWindow(blocks,oldest){
  const defaultStart=Math.max(0,blocks.length-CHAT_HISTORY_PAGE);
  let start=oldest?blocks.findIndex(block=>block.key===oldest.key):-1;
  // An explicitly deleted anchor cannot make its successors inaccessible.
  if(start<0&&oldest)start=blocks.findIndex(block=>block.at>=oldest.at);
  start=start<0?defaultStart:Math.min(start,defaultStart);
  const position=block=>block?{key:block.key,at:block.at}:null;
  return {visible:blocks.slice(start),oldest:position(blocks[start]),previous:start?position(blocks[Math.max(0,start-CHAT_HISTORY_PAGE)]):null};
}
const chatAnchors=body=>body.querySelectorAll('[data-message-id],[data-chat-meeting-key],[data-recalled-id]');
const chatAnchorKey=n=>n?.dataset.chatMeetingKey||(n?.dataset.messageId?'message:'+n.dataset.messageId:n?.dataset.recalledId?'message:'+n.dataset.recalledId:'');
function chatPosition(body){
  const top=body.getBoundingClientRect().top;
  const anchor=[...chatAnchors(body)].find(n=>n.getBoundingClientRect().bottom>top+1);
  return {top:body.scrollTop,id:chatAnchorKey(anchor),offset:anchor?anchor.getBoundingClientRect().top-top:0};
}
function applyChatPosition(body,pos){
  body.scrollTop=pos.top;
  if(pos.id){
    const n=[...chatAnchors(body)].find(el=>chatAnchorKey(el)===pos.id);
    if(n)body.scrollTop+=n.getBoundingClientRect().top-body.getBoundingClientRect().top-pos.offset;
  }
}
function rememberChatPosition(body,s){
  s.pinned=nearChatBottom(body);
  s.position=s.pinned?null:chatPosition(body);
  s.lastTop=body.scrollTop;
  s.view.pinned=s.pinned;s.view.position=s.position;
}
function rememberLeavingChat(){
  if(trackedChatBody?.isConnected&&chatScrollState&&!chatScrollState.viewportChanging&&chatScrollState.height===trackedChatBody.clientHeight)rememberChatPosition(trackedChatBody,chatScrollState);
}
function restoreChatScroll(body,s){
  if(trackedChatBody!==body||chatScrollState!==s||!body.isConnected)return;
  s.height=body.clientHeight;
  if(s.pinned)body.scrollTop=body.scrollHeight;
  else if(s.position)applyChatPosition(body,s.position);
  s.expectedTop=s.lastTop=body.scrollTop;
}
function scheduleChatScroll(body,s){
  restoreChatScroll(body,s);
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>restoreChatScroll(body,s));
}
function loadOlderChatBlocks(body,s){
  if(state.tab!=='messages'||state.chatMode==='meeting'||!s.view.previous||s.loadingOlder||s.viewportChanging||chatScrollState!==s||trackedChatBody!==body||s.key!==chatViewKey()||!body.isConnected||body.scrollTop>CHAT_HISTORY_TOP)return;
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  if(!thread)return;
  s.loadingOlder=true;
  try{
    s.pinned=false;s.position=chatPosition(body);
    s.view.pinned=false;s.view.position=s.position;
    s.view.oldest=s.view.previous;
    body.innerHTML=renderChatMessagesHtml(thread.character);
    // Preserve the top item and its offset, including grouped meeting cards.
    scheduleChatScroll(body,s);
    void hydrateChatPhotos();
  }finally{s.loadingOlder=false;}
}
function bindChatScroll(body){
  const key=chatViewKey();
  if(trackedChatBody===body&&chatScrollState?.key===key)return chatScrollState;
  rememberLeavingChat();
  chatResizeObserver?.disconnect();chatScrollEvents?.abort();
  trackedChatBody=body;
  const view=chatReadingView(key);
  const s=chatScrollState={key,view,pinned:view.pinned,position:view.position,height:body.clientHeight,viewportChanging:false,lastTop:body.scrollTop,expectedTop:null,loadingOlder:false};
  chatScrollEvents=new AbortController();
  const opt={passive:true,signal:chatScrollEvents.signal};
  body.addEventListener('scroll',()=>{
    if(trackedChatBody!==body||chatScrollState!==s||s.viewportChanging||s.height!==body.clientHeight)return;
    if(s.expectedTop!==null&&Math.abs(s.expectedTop-body.scrollTop)<1){s.expectedTop=null;return;}
    s.expectedTop=null;
    const towardsOlder=body.scrollTop<s.lastTop-.5;
    rememberChatPosition(body,s);
    if(towardsOlder)loadOlderChatBlocks(body,s);
  },opt);
  body.addEventListener('wheel',event=>{if(event.deltaY<0)loadOlderChatBlocks(body,s);},opt);
  let touchStart=null;
  body.addEventListener('touchstart',event=>{touchStart=event.touches.length===1?event.touches[0].clientY:null;},opt);
  body.addEventListener('touchend',event=>{
    if(touchStart!==null&&event.changedTouches[0]?.clientY-touchStart>24)loadOlderChatBlocks(body,s);
    touchStart=null;
  },opt);
  body.addEventListener('touchcancel',()=>{touchStart=null;},opt);
  body.addEventListener('keydown',event=>{if(event.target===body&&['PageUp','ArrowUp','Home'].includes(event.key))loadOlderChatBlocks(body,s);},{signal:opt.signal});
  if(typeof ResizeObserver==='function'){
    chatResizeObserver=new ResizeObserver(()=>restoreChatScroll(body,s));
    chatResizeObserver.observe(body);
  }
  return s;
}
function pinCurrentChat(){
  const body=$('chat-body');if(!body)return;
  const s=bindChatScroll(body);s.pinned=true;s.position=null;s.view.pinned=true;s.view.position=null;
  scheduleChatScroll(body,s);
}
let viewportSettleTimer;
function renderMessages(){
  if(state.tab!=='messages')return;
  updateWorldEntryPlacement?.();
  markDisplayedIncomingRead();
  const selected=state.threads.find(x=>x.character.id===state.threadId);
  const existingInput=$('chat-input');
  const wasFocused=existingInput&&document.activeElement===existingInput;
  const selStart=existingInput?existingInput.selectionStart:null;
  const selEnd=existingInput?existingInput.selectionEnd:null;
  if(existingInput&&state.renderedThreadId){
    state.draftInputs[state.renderedThreadId]=existingInput.value;
  }
  const isBusy=state.chatBusy||state.flushBusy||state.queue?.status==='inflight';
  const charTyping=isCharacterTyping();
  // Surgical update when staying on the same thread so typing in #chat-input is never interrupted
  const layoutEl=document.querySelector('#view .messages-layout');
  const chatBodyEl=$('chat-body');
  if(selected&&!selected.character.frozen&&layoutEl&&chatBodyEl&&existingInput&&state.renderedThreadId===typingPair(state.activeId,state.threadId)){
    const threadsEl=layoutEl.querySelector('.threads');
    if(threadsEl)threadsEl.innerHTML=renderMessagesListItems();
    const meeting=state.chatMode==='meeting';
    const chatViewEl=layoutEl.querySelector('.chat-view');
    if(chatViewEl)chatViewEl.classList.toggle('meeting-mode',meeting);
    const nameEl=layoutEl.querySelector('.chat-heading-text b');
    if(nameEl){
      nameEl.textContent=displayName(selected.character);
      nameEl.title=displayName(selected.character);
    }
    const subEl=layoutEl.querySelector('.chat-heading small');
    if(subEl){
      const c=selected.character;
      const subText='';
      subEl.className=charTyping?'typing-header-hint':'';
      subEl.textContent=charTyping?'对方正在输入中…':subText;
    }
    const modeSlot=layoutEl.querySelector('#chat-mode-btn-slot');
    if(modeSlot)modeSlot.innerHTML=renderHeaderModeButton(meeting);
    const sameScrollScope=trackedChatBody===chatBodyEl&&chatScrollState?.key===chatViewKey();
    const anchorState=bindChatScroll(chatBodyEl);
    if(sameScrollScope&&!anchorState.pinned)anchorState.position=chatPosition(chatBodyEl);
    chatBodyEl.className=`chat-body ${meeting?'meeting-novel-body':''}`;
    chatBodyEl.innerHTML=renderChatMessagesHtml(selected.character);
    applySavedChatFont(chatBodyEl,meeting);
    void hydrateChatPhotos();
    scheduleChatScroll(chatBodyEl,anchorState);
    const bannerSlot=$('chat-paused-banner-slot');
    if(bannerSlot)bannerSlot.innerHTML=renderPausedTaskBanner();
    existingInput.placeholder=meeting?'写下你在见面时的动作、神态或台词……':'输入消息……';
    const sendBtn=layoutEl.querySelector('#chat-form .send');
    if(sendBtn)sendBtn.disabled=isBusy;
    const plusBtn=layoutEl.querySelector('#chat-form .chat-plus-btn');
    if(plusBtn){
      plusBtn.classList.toggle('active',Boolean(state.chatPlusOpen));
      plusBtn.setAttribute('aria-expanded',state.chatPlusOpen?'true':'false');
    }
    const quoteSlot=$('chat-quote-slot');if(quoteSlot)quoteSlot.innerHTML=chatQuoteBar();
    const plusPanel=$('chat-plus-panel');
    if(plusPanel)plusPanel.classList.toggle('open',Boolean(state.chatPlusOpen));
    if(meeting||!state.chatPlusOpen)closeStickerPicker();
    renderVoiceMode();
    updateQueueCountdown();
    return;
  }
  rememberLeavingChat();
  state.renderedThreadId=selected?typingPair(state.activeId,state.threadId):'';
  $('view').innerHTML=state.threads.length?`<div class="messages-layout ${selected?'has-chat':''}"><div class="threads">${renderMessagesListItems()}</div><div class="chat-view ${state.chatMode==='meeting'?'meeting-mode':''}">${selected?renderChat(selected):'<div class="empty-state"><div class="empty-illustration">'+I('letter')+'</div><h2>选一段对话</h2><p>每次相遇都有延续的故事。</p></div>'}</div></div>`:empty('letter','还没有匹配对象','去发现页滑动卡片；右滑喜欢后，对方也有自己的选择。','去发现','discover');
  const body=$('chat-body');if(body){applySavedChatFont(body,state.chatMode==='meeting');scheduleChatScroll(body,bindChatScroll(body));void hydrateChatPhotos();}
  renderVoiceMode();
  updateQueueCountdown();
  const input=$('chat-input');
  if(input){
    const draft=state.draftInputs[typingPair(state.activeId,state.threadId)]||'';
    if(draft)input.value=draft;
    input.addEventListener('input',e=>{if(state.threadId){state.draftInputs[typingPair(state.activeId,state.threadId)]=e.target.value;state.lastSendAt=Date.now()}});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();$('chat-form').requestSubmit()}});
    $('chat-form').addEventListener('submit',sendMessage);
    if(wasFocused){
      input.focus();
      try{if(selStart!==null)input.setSelectionRange(selStart,selEnd)}catch{}
    }
  }
}
function renderChat(thread){
  const c=thread.character;
  if(c.frozen)return `<div class="chat-header"><div class="chat-heading"><button class="icon-btn mobile-back" data-action="back-threads" aria-label="返回列表">${I('back')}</button><button class="chat-avatar-trigger" data-action="open-char-hub" data-id="${esc(c.id)}">${avatar({...c,avatar:c.portrait})}<div class="chat-heading-text"><b>${esc(displayName(c))}</b></div></button></div></div><div id="chat-body" class="chat-body" tabindex="0">${renderChatMessagesHtml(c)}</div><div class="glass-info" style="margin:12px"><button class="btn primary" data-action="toggle-character-freeze">${I('snowflake')} 解除冻结</button></div>`;
  const dName=displayName(c);
  const subText='';
  const meeting=state.chatMode==='meeting';
  const isBusy=state.chatBusy||state.flushBusy||state.queue?.status==='inflight';
  const charTyping=isCharacterTyping();
  const plusOpen=Boolean(state.chatPlusOpen);
  const plusItemsHtml=CHAT_PLUS_ITEMS.map(item=>`<button type="button" class="chat-plus-item" data-action="chat-plus-item" data-feature="${item.id}" data-label="${item.label}">
    <span class="chat-plus-icon">${I(item.icon)}</span>
    <span class="chat-plus-label">${item.label}</span>
  </button>`).join('');
  return `<div class="chat-header"><div class="chat-heading"><button class="icon-btn mobile-back" data-action="back-threads" aria-label="返回列表" title="返回列表">${I('back')}</button><button type="button" class="chat-avatar-trigger" data-action="open-char-hub" data-id="${esc(c.id)}" aria-label="打开角色专属空间" title="打开角色专属空间">${avatar({...c,avatar:c.portrait})}<div class="chat-heading-text"><b title="${esc(dName)}">${esc(dName)}</b><small class="${charTyping?'typing-header-hint':''}" title="${esc(subText)}">${charTyping?'对方正在输入中…':esc(subText)}</small></div></button></div><div class="chat-header-actions"><span id="chat-mode-btn-slot">${renderHeaderModeButton(meeting)}</span><button type="button" class="icon-btn danger-icon" data-action="unmatch" aria-label="解除匹配" title="解除匹配">${I('unmatch')}</button></div></div><div id="chat-body" tabindex="0" class="chat-body ${meeting?'meeting-novel-body':''}">${renderChatMessagesHtml(c)}</div><div id="chat-paused-banner-slot">${renderPausedTaskBanner()}</div><div id="chat-quote-slot">${chatQuoteBar()}</div><form id="chat-form" class="chat-compose"><textarea id="chat-input" rows="1" placeholder="${meeting?'写下你在见面时的动作、神态或台词……':'输入消息……'}" maxlength="4000" required></textarea><button class="send" type="submit" title="发送消息" ${isBusy?'disabled':''}>${I('send')}</button><button type="button" id="chat-voice-mic" class="chat-voice-mic" data-action="chat-voice-compose" aria-label="输入语音">${I('mic')}<span>点击输入语音</span></button><button type="button" class="chat-voice-keyboard" data-action="chat-voice-keyboard" aria-label="返回文字输入">文字</button><button class="chat-plus-btn ${plusOpen?'active':''}" type="button" data-action="toggle-chat-plus" aria-label="更多功能" aria-expanded="${plusOpen?'true':'false'}" title="更多功能（照片、语音、定位、表情包、电话、视频电话）">${I('plus')}</button></form><div id="chat-plus-panel" class="chat-plus-panel ${plusOpen?'open':''}" role="region" aria-label="聊天扩展功能面板"><div class="chat-plus-grid">${plusItemsHtml}</div></div><div class="chat-queue-status" id="chat-queue-status" aria-live="polite"></div>`;
}
async function changeCharacterFreeze(data){
  const activePanel=$('role-status-panel');
  if(activePanel&&!roleStatusPanelCurrent(activePanel))return;
  const pid=state.activeId,cid=state.threadId,thread=state.threads.find(t=>t.character.id===cid);
  if(!thread)return;
  if(data.frozen===true&&thread.relation?.mode==='meeting'&&!confirm('冻结会结束当前见面并保留已有记录。继续吗？'))return;
  try{
    await api('/character-freeze',{profileId:pid,characterId:cid,...data});
    if(!isCurrentPair(pid,cid))return;
    closeModal();await loadThreads(cid);
    toast(data.startAt?'预约冻结已保存':data.cancelSchedule?'已取消预约':data.frozen?'角色已冻结，记录已保留':'角色已解除冻结');
  }catch(e){toast(e.message);}
}
/* ROLE STATUS DISPLAY BEGIN */
function roleStatusSummary(character){
  const c=character||{},labels=[];
  if(c.frozen)labels.push('冻结中');
  else if(c.freeze_schedule)labels.push('已预约冻结');
  if(c.remote_only)labels.push('仅限线上');
  else if(c.remote_schedule)labels.push('已预约不见面');
  return labels.join(' · ')||'聊天、通话与见面照常';
}
function roleRemoteLimits(c,relation,activity){
  const switchReason=c.frozen?'请先解除冻结。':
    relation?.mode==='meeting'?'请先结束当前见面，再立即切换。':
    activity.call?'请先结束当前通话。':
    activity.pending?'请先处理正在等待回复的消息。':
    activity.busy?'请等当前互动结束。':'';
  const scheduleReason=c.frozen?'请先解除冻结。':c.remote_only?'不见面模式已生效，结束后才能再预约。':'';
  return {switchReason,scheduleReason};
}
function roleStatusLocalValue(value){
  const t=new Date(value);
  return Number.isFinite(t.getTime())?new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
}
function roleStatusFutureISOString(value,now=Date.now()){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))return null;
  const t=new Date(value);
  return Number.isFinite(t.getTime())&&t.getTime()>now&&roleStatusLocalValue(t)===value?t.toISOString():null;
}
/* ROLE STATUS DISPLAY END */
function roleStatusThread(){
  return state.threads.find(x=>x.character.id===state.threadId);
}
function roleStatusPanel(which,body){
  return '<div id="role-status-panel" data-panel="'+which+'" data-pair="'+esc(JSON.stringify([state.activeId,state.threadId]))+'">'+body+'</div>';
}
function roleStatusPanelCurrent(panel){
  return Boolean(panel?.isConnected&&state.tab==='messages'&&panel.dataset.pair===JSON.stringify([state.activeId,state.threadId]));
}
function roleStatusScheduleLabel(plan){
  const d=new Date(plan?.at);
  return Number.isFinite(d.getTime())?d.toLocaleString():'';
}
function roleStatusRemoteLimits(thread){
  const calling=liveCallUI?.pid===state.activeId&&liveCallUI?.cid===thread.character.id&&
    ['dialing','connected'].includes(liveCallUI.record?.status);
  return roleRemoteLimits(thread.character,thread.relation,{
    call:calling,pending:Boolean(state.queue?.count),busy:isCharacterTyping()||state.queue?.status==='inflight',
  });
}
function openCharacterStatus(){
  const thread=roleStatusThread();if(!thread||!globalThis.ParallelOffline)return;
  const c=thread.character,remoteAt=roleStatusScheduleLabel(c.remote_schedule),freezeAt=roleStatusScheduleLabel(c.freeze_schedule);
  modal(roleStatusPanel('overview','<div class="kicker">CHARACTER STATUS</div><h2>角色状态 · '+esc(displayName(c))+'</h2>'+
    '<p class="caption">两种状态互不替代。请选择要管理的状态。</p>'+
    '<div class="char-hub-grid">'+
      '<button type="button" class="char-hub-item" data-action="open-character-remote"><span class="char-hub-ic">'+I('message')+'</span><b>不见面模式</b><small>'+esc(c.remote_only?'已开启 · 聊天与通话继续':remoteAt?'已预约 '+remoteAt:'只能线上联系，聊天和通话继续')+'</small></button>'+
      '<button type="button" class="char-hub-item" data-action="toggle-character-freeze"><span class="char-hub-ic">'+I('snowflake')+'</span><b>'+esc(c.frozen?'解除角色冻结':'角色冻结')+'</b><small>'+esc(c.frozen?'冻结中 · 聊天与互动已暂停':freezeAt?'已预约 '+freezeAt:'暂停角色互动，聊天记录保留')+'</small></button>'+
    '</div>'),
    '<button type="button" class="btn soft" data-action="open-char-hub">返回专属空间</button><button type="button" class="btn primary" data-action="close-modal">关闭</button>');
}
function openCharacterRemote(){
  const thread=roleStatusThread();if(!thread||!globalThis.ParallelOffline)return;
  const c=thread.character,limits=roleStatusRemoteLimits(thread),plan=c.remote_schedule,planAt=roleStatusScheduleLabel(plan);
  const latest=thread.relation?.remote?.events?.at(-1);
  const notice=plan?(typeof plan.notice_text==='string'?plan.notice_text.trim():''):
    typeof latest?.announcement==='string'&&c.remote_status==='confirmed'?latest.announcement.trim():'';
  const noticeLine=notice?'<p class="caption">角色通知：'+esc(notice)+'</p>':
    plan?'':c.remote_status==='attempted'?'<p class="caption">角色通知尚未确认，可手动重试。</p>':
    c.remote_status==='pending'?'<p class="caption">角色通知尚未发出。</p>':'';
  const min=roleStatusLocalValue(Math.ceil((Date.now()+1000)/60000)*60000);
  const value=planAt?roleStatusLocalValue(plan.at):roleStatusLocalValue(Math.ceil((Date.now()+30*60000)/60000)*60000);
  const status=c.remote_only?'当前：仅限线上':planAt?'已预约：'+planAt:latest?.kind==='end'?'当前：不见面已结束':'当前：未开启';
  const form=c.remote_only?'':'<div class="field"><label for="remote-start-at">预约开始时间（本地时间）</label><input type="datetime-local" id="remote-start-at" min="'+min+'" value="'+value+'" step="60" aria-describedby="remote-schedule-help"'+(limits.scheduleReason?' disabled':'')+'></div>'+
    '<p class="caption" id="remote-schedule-help">'+esc(limits.scheduleReason||(planAt?'修改时间后，需要重新保存预约。':'也可以预先设定一个开始时间。'))+'</p>';
  const changes=c.remote_only?
    '<button type="button" class="btn primary" data-action="role-remote-end"'+(limits.switchReason?' disabled':'')+'>结束不见面</button>':
    '<button type="button" class="btn soft" data-action="role-remote-now"'+(limits.switchReason?' disabled':'')+'>立即开启</button>'+
    (planAt?'<button type="button" class="btn soft" data-action="role-remote-cancel">取消预约</button>':'')+
    '<button type="button" class="btn primary" data-action="role-remote-schedule"'+(limits.scheduleReason?' disabled':'')+'>'+ (planAt?'保存新时间':'保存预约')+'</button>';
  modal(roleStatusPanel('remote','<div class="kicker">ONLINE ONLY</div><h2>不见面模式 · '+esc(displayName(c))+'</h2>'+
    '<p>不安排线下见面，角色仍正常生活、聊天和通话。这不是冻结。</p><p><b>'+esc(status)+'</b></p>'+noticeLine+
    form+(!c.remote_only?'<p class="caption">到点还在见面，会结束并归档，再切到线上。切换前会尝试在场景里道别；没发出就不补写。</p>':'')+(limits.switchReason?'<p class="caption">'+esc(limits.switchReason)+'</p>':'')+
    '<p class="caption" id="remote-status-error" role="status" hidden></p>'),
    '<button type="button" class="btn ghost" data-action="open-character-status">返回状态</button>'+
    (c.remote_status==='attempted'?'<button type="button" class="btn soft" data-action="retry-character-remote"'+(limits.switchReason?' disabled':'')+'>重试角色通知</button>':'')+changes);
}
function remoteStatusError(text){
  const error=$('remote-status-error');
  if(!error)return toast(text);
  error.textContent=text;error.hidden=false;
}
let roleRemoteRequest=false;
async function changeCharacterRemote(data){
  if(!globalThis.ParallelOffline)return toast('不见面模式仅在网页版 / 单 HTML 版支持');
  const pid=state.activeId,cid=state.threadId,thread=roleStatusThread(),panel=$('role-status-panel');
  if(!thread||!roleStatusPanelCurrent(panel)||roleRemoteRequest)return;
  const limits=roleStatusRemoteLimits(thread);
  if(data.startAt&&limits.scheduleReason)return remoteStatusError(limits.scheduleReason);
  if(!data.startAt&&!data.cancelSchedule&&limits.switchReason)return remoteStatusError(limits.switchReason);
  if(data.retry===true&&!confirm('旧请求可能已计费，确定重新生成角色生活事件？'))return;
  roleRemoteRequest=true;
  try{
    const result=await api('/character-remote',{profileId:pid,characterId:cid,...data});
    if(!isCurrentPair(pid,cid)||state.tab!=='messages')return;
    if(result.character)thread.character=result.character;
    if(result.relation)thread.relation=result.relation;
    renderMessages();
    if(roleStatusPanelCurrent(panel))openCharacterRemote();
    toast(data.cancelSchedule?'已取消不见面预约':data.startAt?'不见面预约已保存':data.retry?'已提交重试':data.enabled?'不见面已开启':'不见面已结束');
    void tickCharacterFreezes();
  }catch(e){if(roleStatusPanelCurrent(panel))remoteStatusError(e.message);}
  finally{roleRemoteRequest=false;}
}
function openCharacterFreezeSettings(){
  const activePanel=$('role-status-panel');
  if(activePanel&&!roleStatusPanelCurrent(activePanel))return;
  if(!globalThis.ParallelOffline)return toast('当前仅网页版 / 单 HTML 版支持角色冻结');
  const thread=roleStatusThread();if(!thread)return;
  if(thread.character.frozen)return changeCharacterFreeze({frozen:false});
  const plan=thread.character.freeze_schedule;
  const min=roleStatusLocalValue(Math.ceil((Date.now()+1000)/60000)*60000);
  const value=plan?roleStatusLocalValue(plan.at):roleStatusLocalValue(Math.ceil((Date.now()+30*60000)/60000)*60000);
  modal(roleStatusPanel('freeze',`<div class="kicker">CHARACTER FREEZE</div><h2>角色冻结 · ${esc(displayName(thread.character))}</h2><p>冻结前可以继续正常聊天和见面；到点自动休眠，记录与记忆保留。</p><label for="freeze-start-at">预约开始时间（本地时间）</label><input type="datetime-local" id="freeze-start-at" min="${min}" value="${value}" step="60"><label style="display:flex;align-items:center;gap:8px;margin-top:12px"><input type="checkbox" id="freeze-farewell" ${plan?.farewell!==false?'checked':''}>若尚未回复，允许角色在离开前主动道别</label><p>预约保存后，角色会在下一次回复中自然交代突然收到的通知及离开的原因。若一直没有回复，可在开始前30分钟内主动尝试一次道别；离线不会补发。</p>`),`<button type="button" class="btn ghost" data-action="open-character-status">返回状态</button><button class="btn soft" data-action="freeze-now">立即冻结</button>${plan?'<button class="btn soft" data-action="freeze-cancel-schedule">取消预约</button>':''}<button class="btn primary" data-action="freeze-save-schedule">保存预约</button>`);
}
let freezeTickBusy=false;
async function tickCharacterFreezes(){
  if(freezeTickBusy||!bootReady||!globalThis.ParallelOffline||!state.activeId||document.hidden)return;
  freezeTickBusy=true;const pid=state.activeId;
  try{
    const result=await api('/character-freeze-tick',{profileId:pid,allowFarewell:!backgroundQueueBusy&&!state.chatBusy&&!state.flushBusy&&!state.proactiveBusy&&!state.revealingBubbles&&!recoveryBusy&&state.settings.proactive_mode!=='off'});
    const remote=await api('/character-remote-tick',{profileId:pid,allow:!backgroundQueueBusy&&!state.chatBusy&&!state.flushBusy&&!state.proactiveBusy&&!state.revealingBubbles&&!recoveryBusy});
    result.sent=[...(result.sent||[]),...(remote.sent||[])];
    if(state.activeId!==pid)return;
    const changes=(result.transitioned||[]).some(x=>x.profileId===pid);
    const stale=state.threads.some(x=>!x.character.frozen&&x.character.freeze_schedule&&Date.parse(x.character.freeze_schedule.at)<=Date.now());
    if(changes||stale||remote.changed||result.sent?.length){
      const panel=$('role-status-panel'),thread=roleStatusThread();
      const signature=t=>{const c=t?.character;return JSON.stringify([c?.frozen,c?.freeze_schedule,c?.remote_only,c?.remote_schedule,c?.remote_status,t?.relation?.mode]);};
      const before=signature(thread);
      if(state.tab==='messages')await loadThreads(state.threadId);
      else await refreshInboxSnapshot(pid);
      if(!roleRemoteRequest&&roleStatusPanelCurrent(panel)&&before!==signature(roleStatusThread())){
        if(panel.dataset.panel==='remote')openCharacterRemote();
        else if(panel.dataset.panel==='overview')openCharacterStatus();
      }
    }
    for(const item of result.sent||[])toast('收到来自 '+item.characterName+' 的消息');
  }catch{}finally{freezeTickBusy=false;}
}
setInterval(()=>{void tickCharacterFreezes();},5000);
let lifeTickBusy=false,manualSurveillanceBusy=false;
async function tickSurveillanceLife(){
  if(backgroundQueueBusy||lifeTickBusy||manualSurveillanceBusy||!bootReady||!globalThis.ParallelOffline||!state.activeId||document.hidden||state.chatBusy||state.flushBusy||state.proactiveBusy||state.revealingBubbles||recoveryBusy)return;
  lifeTickBusy=true;const pid=state.activeId;try{await api('/surveillance-life-tick',{profileId:pid,allow:true});const date=$('surv-date-input');if(!manualSurveillanceBusy&&state.activeId===pid&&date?.value===localDateStr()&&document.activeElement!==date)await openSurveillanceModal(false,date.value,true);}catch{}finally{lifeTickBusy=false;}
}
setInterval(()=>{void tickSurveillanceLife();},60000);
let diaryTickBusy=false;
async function tickDiarySettlement(){
  if(backgroundQueueBusy||diaryTickBusy||!bootReady||!globalThis.ParallelOffline||!state.activeId||document.hidden||state.chatBusy||state.flushBusy||state.proactiveBusy||state.revealingBubbles||recoveryBusy||lifeTickBusy)return;
  diaryTickBusy=true;const pid=state.activeId;
  try{const result=await api('/diary-tick',{profileId:pid,allow:true});
    if(result.generated&&state.activeId===pid)delete state.diarySummaryMap[typingPair(pid,result.characterId)];
  }catch{}finally{diaryTickBusy=false;}
}
setInterval(()=>{void tickDiarySettlement();},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void tickDiarySettlement();});
function openCharacterHubModal(editingNick=false){
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  if(!thread)return;
  const c=thread.character;
  const dName=displayName(c);
  const hasNick=Boolean(c.nickname&&c.nickname.trim());
  const surv=state.surveillanceMap[typingPair(state.activeId,c.id)];
  const curLoc=surv?.current?.location||'';
  const dSum=state.diarySummaryMap[typingPair(state.activeId,c.id)];
  const latestDiaryHint=dSum?.latestDate?`最新：${dSum.latestDate} 日记`:(globalThis.ParallelOffline?'有值得记的事才写':'每日 00:00 自动生成');
  const html=`<div class="kicker">CHARACTER POCKET · 角色专属空间</div>
    <div class="char-hub-header">
      <div class="char-hub-top">
        ${avatar({...c,avatar:c.portrait},'mini-avatar char-hub-avatar')}
        <div class="char-hub-title">
          <button type="button" class="char-hub-name-btn" data-action="toggle-nickname-edit" title="点击角色名字修改专属备注（留空恢复原名）">
            <span class="char-hub-display-name">${esc(dName)}</span>
            <span class="char-hub-edit-pill">${I('edit')}<span>${hasNick?'改备注':'备注'}</span></span>
          </button>
          <div class="char-hub-source-line">${esc(c.source)} · ${esc(c.version)}</div>
        </div>
      </div>
      <div id="char-hub-nick-editor" class="char-hub-nick-editor" style="display:${editingNick?'grid':'none'}">
        <input id="char-hub-nick-input" type="text" maxlength="36" value="${esc(c.nickname||'')}" placeholder="输入给 TA 的备注名（留空恢复原名）">
        <div class="char-hub-nick-actions">
          ${hasNick?`<button type="button" class="btn soft tiny-btn" data-action="reset-nickname">恢复原名</button>`:''}
          <button type="button" class="btn ghost tiny-btn" data-action="cancel-nickname">取消</button>
          <button type="button" class="btn primary tiny-btn" data-action="save-nickname">${I('check')} 保存备注</button>
        </div>
      </div>
      <div class="char-hub-truename-bar">
        <span class="truename-tag">角色真名：<b>${esc(c.name)}</b></span>
        <span class="truename-status">${hasNick?`已设备注：${esc(dName)}`:'未设备注 · 显示原名'}</span>
      </div>
    </div>
    ${globalThis.ParallelOffline?`<div class="inline-row char-hub-avatar-options"><button type="button" class="btn soft tiny-btn" data-action="role-avatar-photo">更换头像</button>${c.custom_avatar?'<button type="button" class="btn ghost tiny-btn" data-action="role-avatar-default">恢复默认头像</button>':''}</div>`:''}
    <div class="char-hub-grid">
      ${globalThis.ParallelOffline?`<button type="button" class="char-hub-item" data-action="open-square-home" data-id="${esc(c.id)}"><span class="char-hub-ic">${I('user')}</span><b>个人主页</b><small>签名、公开动态与互动</small></button>`:''}
      <button type="button" class="char-hub-item" data-action="open-surveillance" title="查看角色此刻在哪、在做什么，或选择日期查看过往角色经历">
        <span class="char-hub-ic">${I('monitor')}</span>
        <b>实时监控</b>
        <small>${esc(surv?.current?.is_unconfirmed?'当前去向未确认':curLoc?`此刻在：${curLoc}`:'查看实时画面与过往行踪')}</small>
      </button>
      <button type="button" class="char-hub-item" data-action="open-diary" title="${globalThis.ParallelOffline?'有值得记的事才写，可按日期翻阅过往':'每日 00:00 根据前日监控自动生成角色私密日记，可按日期翻阅过往'}">
        <span class="char-hub-ic">${I('diary')}</span>
        <b>角色日记</b>
        <small>${esc(latestDiaryHint)}</small>
      </button>
      <button type="button" class="char-hub-item" data-action="open-memories" title="查看与管理该角色的记忆档案">
        <span class="char-hub-ic">${I('book')}</span>
        <b>记忆档案</b>
        <small>查看见面回忆与按日归档</small>
      </button>
      ${state.chatMode!=='meeting'&&!c.frozen?`<button type="button" class="char-hub-item" data-action="open-chat-appearance" aria-label="聊天外观">
        <span class="char-hub-ic" aria-hidden="true">Aa</span>
        <b>聊天外观</b>
        <small>字体与气泡</small>
      </button>`:''}
      <button type="button" class="char-hub-item" data-action="open-character-status" ${globalThis.ParallelOffline?'':'disabled title="当前仅网页版 / 单 HTML 版支持"'}><span class="char-hub-ic">${I('snowflake')}</span><b>角色状态</b><small>${esc(globalThis.ParallelOffline?roleStatusSummary(c):'当前仅网页版 / 单 HTML 版支持')}</small></button>
    </div>`;
  modal(html,`<button class="btn soft" data-action="close-modal">关闭</button>`);
  if(editingNick){
    setTimeout(()=>{$('char-hub-nick-input')?.focus();$('char-hub-nick-input')?.select()},40);
  }
}
async function saveCharacterNickname(nickValue){
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  if(!thread||!state.activeId)return;
  const clean=String(nickValue??'').trim().slice(0,36);
  const pid=state.activeId,cid=thread.character.id;
  try{
    const r=await api('/nickname',{profileId:pid,characterId:cid,nickname:clean});
    if(!isCurrentPair(pid,cid))return;
    if(r.character)thread.character=r.character;
    else thread.character.nickname=clean;
    renderMessages();
    openCharacterHubModal(false);
    toast(clean?`已将备注修改为「${clean}」`:`已恢复显示原名「${thread.character.name}」`);
  }catch(e){toast('修改备注失败：'+e.message)}
}
function monitorErrorContext(error,pid,cid){
  if(!globalThis.ParallelOffline||error?.task_type!=='surveillance'||!pid||!cid||
    (error.profile_id&&error.profile_id!==pid)||(error.character_id&&error.character_id!==cid))return null;
  const at=Date.parse(error.updated_at||'');
  const date=error.retry_context?.date||(Number.isFinite(at)?localDateStr(at):'');
  const failureKey=String(error.retry_context?.id||error.updated_at||'');
  return date===localDateStr()&&failureKey?{type:'surveillance',profileId:pid,characterId:cid,date,failureKey}:null;
}
async function openSurveillanceModal(forceRefresh=false,selectedDate='',readOnly=false,retryLife=false,retryFailureKey=''){
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  if(!thread||!state.activeId)return;
  const c=thread.character;
  const dName=displayName(c);
  const pid=state.activeId,scope=beginPairModalRequest(pid,c.id);
  try{
    const scrollTop=readOnly?document.querySelector('#modal-root .modal')?.scrollTop||0:0;
    const data=await api('/surveillance',{profileId:pid,characterId:c.id,date:selectedDate||'',refresh:Boolean(forceRefresh),readOnly:Boolean(readOnly),retryLife:Boolean(retryLife),continueLife:Boolean(retryLife),retryFailureKey});
    if(!ownsPairModalRequest(scope))return;
    if(data.isToday!==false){
      state.surveillanceMap[typingPair(pid,c.id)]=data;
      if(!readOnly&&globalThis.ParallelOffline){
        const other={...state.bgErrors};
        if(data.bgError)other.surveillance=data.bgError;
        else delete other.surveillance;
        state.bgErrors=Object.keys(other).length?other:null;
        if(state.tab==='messages')renderMessages();
      }
    }
    if(data.retryBlocked)toast(data.retryBlocked);
    if(!readOnly&&data.apiError){
      const context=monitorErrorContext(data.apiError,pid,c.id);
      if(context)return showApiErrorModal(data.apiError,null,context);
      if(forceRefresh&&!globalThis.ParallelOffline)return showApiErrorModal(data.apiError,null,{type:'surveillance',profileId:pid,characterId:c.id,date:selectedDate||''});
    }
    const isToday=data.isToday!==false;
    const manualLife=data.manualLife||{available:state.settings?.mode==='live'&&state.chatMode!=='meeting',reason:state.chatMode==='meeting'?'请先结束当前见面。':'请先在终端连接模型。'};
    const cur=data.current||{};
    const unlocked=data.unlockedSlots||[];
    const squareEvents=Array.isArray(data.socialEvents)?data.socialEvents:[];
    const lockedCount=Number(data.lockedCount||0);
    const todayStr=data.today||localDateStr();
    const curDateVal=data.date||todayStr;
    const html=`<div class="kicker">LIVE SURVEILLANCE · 角色行踪监控</div>
      <div class="modal-head-bar">
        <div class="modal-head-titles">
          <h2>${esc(dName)} 的${isToday?'实时监控':'过往经历监控'}</h2>
          <p class="caption">${esc(curDateVal)} · ${isToday?`当前时间 ${esc(data.nowTime||fmtTime(new Date().toISOString()))} · 与聊天及见面地点双向实时同步`:'过往日期全天 00:00–23:59 经历归档'}</p>
        </div>
        <div class="modal-head-controls">
          <div class="modal-date-picker" data-action="open-date-picker" title="点击打开日历选择日期">
            ${I('calendar')}
            <input type="date" id="surv-date-input" class="modal-date-input" value="${esc(curDateVal)}" max="${esc(todayStr)}" aria-label="选择监控日期">
          </div>
          ${!isToday?`<button type="button" class="btn soft tiny-btn" data-action="select-surv-date" data-date="${esc(todayStr)}">回到今日</button>`:''}
        </div>
      </div>
      ${isToday?`<div class="preset-diag-warn" style="margin-bottom:10px"><span>${manualLife.failed||data.bgError?'上次生活安排生成未成功。':manualLife.incomplete?'见面后的生活安排尚未生成。':''} ${esc(manualLife.available?'只补今天剩下的日程，保留已有记录。':manualLife.reason||'暂时无法接续。')}</span><button type="button" class="btn soft tiny-btn" data-action="retry-surveillance-life" data-date="${esc(curDateVal)}" ${manualLife.available?'':'disabled'}>继续生成今日日程</button></div>`:''}
      ${isToday?`<div class="surv-live-card">
        <div class="surv-live-head">
          <span class="surv-live-badge"><i class="surv-live-dot"></i> ${cur.is_unconfirmed?'去向待确认':cur.is_planned?'预计安排':'当前动态'}</span>
          <span class="surv-live-time">${esc(cur.start||'00:00')}</span>
        </div>
        <div class="surv-live-loc">${I('map')}<span>${esc(cur.is_unconfirmed?'当前去向未确认':cur.location||`${c.name}的常去地点`)}</span></div>
        <div class="surv-live-act">${esc(cur.activity||'正在处理日常事务')}</div>
        <div class="surv-live-scene">${esc(cur.is_unconfirmed?(cur.last_confirmed_location?'上次确认地点：'+cur.last_confirmed_location:''):(cur.scene||`${c.name}正在当下所在的位置处理日常事务。`))}</div>
        ${state.chatMode==='meeting'?`<div class="surv-live-actions"><button type="button" class="btn soft tiny-btn" data-action="surv-close-meeting">结束本次见面</button></div>`:(!cur.is_planned&&!cur.is_unconfirmed&&cur.location?`<div class="surv-live-actions"><button type="button" class="btn primary tiny-btn" data-action="surv-enter-meeting" data-loc="${esc(cur.location)}">${I('map')} 前往此处与 TA 见面</button></div>`:'')}
      </div>`:''}
      <section aria-labelledby="surv-footprints-title">
        <div class="surv-section-head">
          <h3 id="surv-footprints-title">${isToday?'今日生活足迹':`${esc(curDateVal)} 生活足迹`}</h3>
          <span class="caption">${unlocked.length} 条足迹</span>
        </div>
        <div class="surv-timeline">
          ${unlocked.length?unlocked.map(s=>`<div class="surv-slot ${s.isCurrent?'is-current':''} ${s.source==='meeting'?'is-meeting':''}">
            <div class="surv-slot-top">
              <span class="surv-slot-time">${esc(s.start)}</span>
              <span class="surv-slot-loc">${I('map')}<span>${esc(s.location)}</span></span>
              ${s.source==='meeting'?'<span class="surv-slot-tag">见面</span>':s.is_simulated?'<span class="surv-slot-tag">独立生活</span>':s.is_planned?'<span class="surv-slot-tag">计划</span>':''}
            </div>
            <div class="surv-slot-act">${esc(s.activity)}</div>
            ${((!isToday||s.source==='meeting')&&s.scene)?`<div class="surv-slot-scene">${esc(s.scene)}</div>`:''}
          </div>`).join(''):'<p class="caption">所选日期暂无生活足迹。</p>'}
        </div>
      </section>
      <section aria-labelledby="surv-square-title">
        <div class="surv-section-head">
          <h3 id="surv-square-title">广场互动</h3>
          <span class="caption">${squareEvents.length} 条互动</span>
        </div>
        <div class="surv-timeline">
          ${squareEvents.length?squareEvents.map(e=>`<div class="surv-slot"><div class="surv-slot-top"><span class="surv-slot-time">${esc(fmtTime(e.at))}</span><span class="surv-slot-tag">广场 · 公开互动</span></div><div class="surv-slot-act">${esc(e.summary)}</div></div>`).join(''):'<p class="caption">所选日期暂无广场互动。</p>'}
        </div>
      </section>
      `;
    modal(html,`<button class="btn soft" data-action="open-char-hub">返回角色空间</button><button class="btn primary" data-action="close-modal">关闭监控</button>`);
    const mEl=document.querySelector('#modal-root .modal');
    if(mEl){mEl.classList.add('modal-wide');if(readOnly)mEl.scrollTop=scrollTop;}
  }catch(e){if(!readOnly&&ownsPairModalRequest(scope))toast('读取实时监控失败：'+e.message)}
}
const diaryRewritePending=new Set();
const diaryRewriteKey=(pid,cid,date)=>JSON.stringify([pid,cid,date]);
async function openDiaryModal(selectedDate='',forceRefresh=false){
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  if(!thread||!state.activeId)return;
  const c=thread.character;
  const dName=displayName(c);
  const pid=state.activeId,scope=beginPairModalRequest(pid,c.id);
  try{
    const data=await api('/diary',{profileId:pid,characterId:c.id,date:selectedDate||'',refresh:Boolean(forceRefresh)});
    if(!ownsPairModalRequest(scope))return;
    state.diaryMap[typingPair(pid,c.id)]=data;
    state.diarySummaryMap[typingPair(pid,c.id)]={latestDate:data.latestDate,availableDates:data.availableDates};
    if(forceRefresh&&data.apiError){
      showApiErrorModal(data.apiError,null,{type:'diary',characterId:c.id,date:selectedDate||''});
      return;
    }
    const diary=data.diary||{};
    // Preserve every saved diary. Old engine labels are metadata, not a
    // reason to hide a stored entry or to create a replacement.
    const legacyDiary=Boolean(globalThis.ParallelOffline&&data.diary&&
      ['demo','curated','fallback'].includes(diary.engine));
    const legacyTemplate=legacyDiary&&/^今天没有完整、可核对的现场行踪记录/.test(diary.content||'');
    const diaryAttempt=data.attempt?.status;
    const writingFailed=['failed','uncertain'].includes(diaryAttempt);
    const diaryNoEntry=writingFailed?'日记生成失败。不会自动重试。':
      diaryAttempt==='skipped'?'这一天没有值得写进日记的事。':
      diaryAttempt==='sent'?'这一天尚未保存日记。如果上次生成中断，可以手动重试。':
      diaryAttempt==='invalidated'?'当天记录发生变化，未保存日记。':
      '这一天暂无已归档日记。翻阅不会触发生成。';

    const isLatest=(diary.date===data.latestDate);
    const curDiaryDate=data.selectedDate||diary.date||data.latestDate||localDateStr();
    const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);const maxDiaryDate=localDateStr(yesterday);
    const storedDates=new Set(Array.isArray(data.availableDates)?data.availableDates:[]);
    const diaryHistoryDates=[...new Set([...storedDates,...(data.attemptDates||[]),maxDiaryDate])].sort().reverse();
    const canPreviewLegacy=globalThis.ParallelOffline?.storageStatus?.().mode==='indexeddb';
    const footprints=Array.isArray(diary.footprints)?diary.footprints:[];
    const diaryActionLabel=data.diary?'重新生成日记':'生成日记';
    const diaryActionPending=diaryRewritePending.has(diaryRewriteKey(pid,c.id,curDiaryDate));
    const diaryActionReason=diaryActionPending?'正在写日记，请稍等。':data.manualDiary?.reason||'这一天暂时不能生成日记。';
    const showDiaryWeather=diary.weather||(!globalThis.ParallelOffline?'晴朗微风':'');
    const showDiaryMood=diary.mood||(!globalThis.ParallelOffline?'专注沉稳':'');
    const html=`<div class="kicker">CHARACTER DIARY · 角色私密日记</div>
      <div class="modal-head-bar">
        <div class="modal-head-titles">
          <h2>${esc(dName)} 的日记本</h2>
          <p class="caption">${globalThis.ParallelOffline?'有值得记的事才写 · 翻阅不会触发生成':'本地服务旧版日记 · 新版自动结算与策略仅在网页 / 单 HTML 版支持'}</p>
        </div>
        <div class="modal-head-controls">
          <div class="modal-date-picker" data-action="open-date-picker" title="点击打开日历选择日记日期">
            ${I('calendar')}
            <input type="date" id="diary-date-input" class="modal-date-input" value="${esc(curDiaryDate)}" max="${esc(maxDiaryDate)}" aria-label="选择日记日期">
          </div>
          ${!globalThis.ParallelOffline&&!isLatest&&data.latestDate?`<button type="button" class="btn soft tiny-btn" data-action="select-diary-date" data-date="${esc(data.latestDate)}">最新一篇</button>`:''}
          ${globalThis.ParallelOffline?`<div class="modal-head-controls">${['daily','off'].map(mode=>`<button type="button" class="btn ${(data.diaryMode==='off'?'off':'daily')===mode?'primary':'soft'} tiny-btn" aria-pressed="${(data.diaryMode==='off'?'off':'daily')===mode}" data-action="diary-mode" data-mode="${mode}" data-date="${esc(curDiaryDate)}">${mode==='daily'?'自动写日记':'停止自动写'}</button>`).join('')}</div>`:state.settings?.mode==='live'?`<button type="button" class="btn soft tiny-btn" data-action="refresh-diary" data-date="${esc(curDiaryDate)}">${I('refresh')} 重新执笔</button>`:''}
        </div>
      </div>
      ${globalThis.ParallelOffline?`<div class="modal-head-controls">
        <label class="caption" for="diary-history-select">已存日记（${storedDates.size} 篇）</label>
        <select id="diary-history-select" class="form-input">
          ${!diaryHistoryDates.includes(curDiaryDate)?'<option value="" selected>选择日期</option>':''}
          ${diaryHistoryDates.map(date=>`<option value="${esc(date)}" ${date===curDiaryDate?'selected':''}>${date===maxDiaryDate?'昨天 · ':''}${esc(date)}${storedDates.has(date)?'':' · 未保存'}</option>`).join('')}
        </select>
        ${canPreviewLegacy?'<button type="button" class="btn ghost tiny-btn" data-action="open-legacy-diary">查看迁移前的日记副本</button>':''}
      </div>
      <div class="modal-head-controls"><button type="button" class="btn soft tiny-btn" data-action="ask-diary-regenerate" aria-controls="diary-regenerate-confirm" aria-expanded="false" ${data.manualDiary?.available&&!diaryActionPending?'':'disabled aria-describedby="diary-regenerate-reason"'}>${I('refresh')} ${diaryActionLabel}</button></div>
      ${!data.manualDiary?.available||diaryActionPending?`<p id="diary-regenerate-reason" class="caption">${esc(diaryActionReason)}</p>`:''}
      <div id="diary-regenerate-confirm" hidden>
        <div class="glass-info">
          <p>为 ${esc(curDiaryDate)} ${data.diary?'重写这篇':'写一篇'}日记会调用一次模型。${data.diary?'只有成功才会替换原文；失败会保留原文。':''}</p>
          <div class="modal-head-controls">
            <button type="button" class="btn soft tiny-btn" data-action="cancel-diary-regenerate">取消</button>
            <button type="button" class="btn primary tiny-btn" data-action="confirm-diary-regenerate" data-date="${esc(curDiaryDate)}">确认${diaryActionLabel}</button>
          </div>
        </div>
      </div>
      <p id="diary-regenerate-result" class="caption" role="status" hidden></p>`:''}
      ${diary.stale_after_recovery?`<p class="caption">当日有补发的聊天记录，原日记已保留。需要时可选择${globalThis.ParallelOffline?'重新生成日记':'重新执笔'}。</p>`:''}
      ${!data.diary?`<div class="glass-info" role="status">${esc(diaryNoEntry)}</div>`:`<article class="diary-sheet">
        <header class="diary-sheet-head">
          <div class="diary-meta-pills">
            <span class="diary-date-pill">${I('calendar')}<span>${esc(curDiaryDate)}${isLatest?' · 最近保存':' · 过往日记'}</span></span>
            ${showDiaryWeather?`<span class="diary-meta-tag">天气：${esc(showDiaryWeather)}</span>`:''}
            ${showDiaryMood?`<span class="diary-meta-tag">心情：${esc(showDiaryMood)}</span>`:''}
          </div>
          <span class="diary-focus-badge ${diary.intimacy_stage==='deep_love'?'is-deeplove':''}" title="${esc(data.intimacy?.desc||'')}">${esc(diary.intimacy_label||data.intimacy?.label||'独立生活 · 自有天地')}</span>
        </header>
        ${legacyTemplate?'<p class="caption">旧版模板 · 当时存下的原文，不是本次生成</p>':legacyDiary?'<p class="caption">旧版存档 · 以下是当时保存的原文</p>':''}
        <div class="diary-prose">${formatNovelParagraphs(diary.content||'')}</div>
        <footer class="diary-sheet-foot">
          <div class="diary-foot-top">
            <span class="caption">${I('monitor','inline-doodle-ic')} <b>本文源自 ${esc(curDiaryDate)} 的角色监控经历：</b></span>
            <button type="button" class="btn ghost tiny-btn" data-action="select-surv-date" data-date="${esc(curDiaryDate)}">${I('monitor')} 查看当日监控记录</button>
          </div>
          ${footprints.length?`<div class="diary-footprint-chips">${footprints.map(f=>`<span class="diary-fp-chip">${esc(f)}</span>`).join('')}</div>`:''}
        </footer>
      </article>`}`;
    modal(html,`<button class="btn soft" data-action="open-char-hub">返回角色空间</button><button class="btn primary" data-action="close-modal">合上日记</button>`);
    const mEl=document.querySelector('#modal-root .modal');
    if(mEl)mEl.classList.add('modal-wide');
  }catch(e){if(ownsPairModalRequest(scope))toast('读取角色日记失败：'+e.message)}
}
async function openLegacyDiaryModal(date=''){
  const c=state.threads.find(t=>t.character.id===state.threadId)?.character,pid=state.activeId;
  if(!c||!pid)return;
  const scope=beginPairModalRequest(pid,c.id);
  try{
    const data=await api('/diary',{profileId:pid,characterId:c.id,date,previewLegacyDiary:true});
    if(!ownsPairModalRequest(scope))return;
    modal(`<h2>${esc(displayName(c))} · 迁移前的日记副本</h2>
      <p class="caption">只读，打开不会生成新日记，也不会覆盖当前存档。</p>
      ${data.dates.length?`<label class="caption" for="legacy-diary-date">副本日期（${data.dates.length} 篇）</label>
        <select id="legacy-diary-date" class="form-input">
          ${data.dates.map(d=>`<option value="${esc(d)}" ${d===data.date?'selected':''}>${esc(d)}</option>`).join('')}
        </select><article class="diary-sheet"><div class="diary-prose">${formatNovelParagraphs(data.content)}</div></article>`
        :'<div class="glass-info" role="status">这份副本里没有这个身份和角色的日记。</div>'}`,
      '<button type="button" class="btn primary" data-action="open-diary">回当前日记本</button>');
  }catch(e){if(ownsPairModalRequest(scope))toast('没有读到迁移前的日记副本：'+e.message);}
}
function toggleDiaryRegenerateConfirm(open){
  const confirm=$('diary-regenerate-confirm');
  const trigger=document.querySelector('#modal-root [data-action="ask-diary-regenerate"]');
  if(!confirm||!trigger||trigger.disabled)return;
  confirm.hidden=!open;
  trigger.setAttribute('aria-expanded',String(open));
  if(open)confirm.querySelector('[data-action="confirm-diary-regenerate"]')?.focus();
  else trigger.focus();
}
async function regenerateShownDiary(el){
  const trigger=document.querySelector('#modal-root [data-action="ask-diary-regenerate"]'),confirm=$('diary-regenerate-confirm');
  const status=$('diary-regenerate-result');
  if(el.disabled||!el.isConnected||!globalThis.ParallelOffline||!trigger||trigger.disabled||!confirm?.contains(el)||confirm.hidden)return;
  const profileId=state.activeId,characterId=state.threadId,date=el.dataset.date||'';
  const scope={pid:profileId,cid:characterId,seq:modalRequestSeq};
  if(!ownsPairModalRequest(scope)||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
  const key=diaryRewriteKey(profileId,characterId,date);
  if(diaryRewritePending.has(key))return;
  diaryRewritePending.add(key);
  const cancel=confirm.querySelector('[data-action="cancel-diary-regenerate"]');
  const oldLabel=el.textContent;
  el.disabled=true;trigger.disabled=true;if(cancel)cancel.disabled=true;
  el.textContent='正在写日记…';
  if(status){status.hidden=true;status.textContent='';}
  let result;
  try{result=await api('/diary',{profileId,characterId,date,regenerate:true});}
  catch(e){result={status:'failed',message:'日记没写成，已有原文未改动。'};}
  finally{
    diaryRewritePending.delete(key);
    if(ownsPairModalRequest(scope)&&el.isConnected){
      el.disabled=false;trigger.disabled=false;if(cancel)cancel.disabled=false;
      el.textContent=oldLabel;
    }
  }
  if(!ownsPairModalRequest(scope))return;
  if(result?.status==='generated'){
    await openDiaryModal(date);
    return;
  }
  toggleDiaryRegenerateConfirm(false);
  if(status){
    status.hidden=false;
    status.textContent=result?.message||'日记没写成，已有原文未改动。';
  }
}
const MEM_SOURCE_LABEL={
  meeting_summary:'见面回忆',
  confirmed_fact:'重要记忆/设定',
  dialogue:'重要约定',
  'daily-summary':'旧版每日聊天归档',
  daily_summary:'旧版每日聊天归档',
  'episode-summary':'情节归档',
  'episode-pending':'待归档情节',
  correction:'已澄清纠正',
  milestone:'关系节点',
  direct_experience:'亲历互动',
  spoken_claim:'重要陈述',
  inference:'推断印象'
};
function openMeetingRecordModal(meetingId){
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  const c=thread?.character||{name:'角色'};
  let rec=(state.meetings||[]).find(x=>x.id===meetingId)||
    (state.lastMemoriesData?.meetings||[]).find(x=>x.id===meetingId)||
    (state.lastMemoriesData?.memories||[]).find(x=>x.meeting_id===meetingId)?.meeting_data||null;
  if(!rec){
    const mMsgs=state.messages.filter(m=>m.mode==='meeting'&&(m.meeting_id===meetingId||('meet_'+m.id)===meetingId));
    if(mMsgs.length)rec=findOrBuildMeetingRecord(mMsgs,c);
    else{
      const allMeet=state.messages.filter(m=>m.mode==='meeting');
      if(allMeet.length)rec=findOrBuildMeetingRecord(allMeet,c);
    }
  }
  if(!rec){toast('未找到该次见面的详细记录');return}
  const entries=rec.entries||[],times=meetingTimeDetails(rec,rec.id===state.activeMeetingId);
  const html=`<div class="kicker">MEETING RECORD · 线下见面完整记录</div>
    <h2>与 ${esc(c.name)} 的见面记录</h2>
    <div class="meeting-modal-meta">
      <div class="inline-ic-text">${I('map','inline-doodle-ic')}<b>见面地点：</b><span>${esc(meetingLocationTrail(rec))}</span></div>
      <div class="inline-ic-text">${I('clock','inline-doodle-ic')}<b>开始时间：</b><span>${esc(times.start)}</span></div>
      <div class="inline-ic-text">${I('clock','inline-doodle-ic')}<b>结束时间：</b><span>${esc(times.finish)}</span></div>
      ${times.duration?`<div class="inline-ic-text">${I('clock','inline-doodle-ic')}<b>见面时长：</b><span>${esc(times.duration)}</span></div>`:''}
      ${times.last?`<div class="inline-ic-text"><b>末次互动：</b><span>${esc(times.last)}（非确认结束时间）</span></div>`:''}
      <div class="inline-ic-text">${I('book','inline-doodle-ic')}<b>见面梗概${rec.summary_source==='manual'?'（已手动编辑）':''}：</b><span>${esc(rec.summary||'')}</span></div>
    </div>
    ${state.chatMode==='chat'?`<div class="meeting-resume-location">
      <label for="resume-meeting-place">续接时的实际地点（可选）</label>
      <input id="resume-meeting-place" class="form-input" maxlength="40" autocomplete="off" placeholder="留空按剧情判断；例如：Lin 的卧室">
      <p class="caption">旧卡片地点可能过时。可在继续见面前手动校准，之后仍可在小说顶部修改。</p>
    </div>`:''}
    <div class="meeting-modal-transcript">
      ${entries.length?entries.map((e,idx)=>`<article class="novel-turn ${e.sender==='user'?'novel-user':'novel-ai'}">
        <header class="novel-turn-head">
          <span class="novel-speaker">${esc(e.speaker||(e.sender==='user'?'你':c.name))}</span>
          <span class="novel-turn-meta">#${idx+1} · ${esc(meetingTimeDetails({started_at:e.created_at}).start)}</span>
        </header>
        <div class="novel-prose">${formatNovelParagraphs(e.text,e.sender)}</div>
        ${e.id?`<button type="button" class="btn ghost tiny-btn" data-action="prompt-forget-message" data-id="${esc(e.id)}">永久删除此段</button>`:''}
      </article>`).join(''):'<p class="caption">暂无详细段落记录。</p>'}
    </div>`;
  const canRefresh=Boolean(rec.id&&entries.length&&rec.id!==state.activeMeetingId);
  const canEdit=Boolean(rec.id&&entries.length&&rec.id!==state.activeMeetingId);
  const canResume=Boolean(rec.id&&entries.length&&state.chatMode==='chat'&&!state.chatBusy&&!state.flushBusy);
  const canForget=Boolean(rec.id&&entries.length&&rec.id!==state.activeMeetingId&&!state.chatBusy);
  const buttons=`${canResume?`<button class="btn primary" data-action="resume-meeting" data-id="${esc(rec.id)}">继续这次见面</button>`:''}${canEdit?`<button class="btn soft" data-action="edit-meeting-summary" data-id="${esc(rec.id)}">${I('edit')} 编辑总结 / 粘贴外部总结</button>`:''}${canRefresh?`<button class="btn soft" data-action="refresh-meeting-summary" data-id="${esc(rec.id)}">重新整理整场梗概（消耗 Token）</button>`:''}${canForget?`<button class="btn danger" data-action="prompt-forget-meeting" data-id="${esc(rec.id)}">删除整场见面与关联记忆</button>`:''}<button class="btn soft" data-action="close-modal">关闭</button>`;
  modal(html,buttons);
  const mEl=document.querySelector('#modal-root .modal');
  if(mEl)mEl.classList.add('modal-wide');
}
async function resumeArchivedMeeting(meetingId){
  if(!meetingId||state.chatMode!=='chat'||state.chatBusy||state.flushBusy)return;
  const pid=state.activeId,cid=state.threadId;
  state.chatBusy=true;
  try{
    const actualLocation=String(document.querySelector('#resume-meeting-place')?.value||'').trim();
    await api('/mode',{profileId:pid,characterId:cid,mode:'meeting',resumeMeetingId:meetingId,triggerOpening:false,...(actualLocation?{location:actualLocation}:{})});
    closeModal();
    if(isCurrentPair(pid,cid)&&state.tab==='messages')await loadThreads(cid);
    else refreshInboxQuietly(pid);
    toast('已接回原来的见面剧情，开始时间与旧记录保留');
  }catch(e){toast('无法恢复见面：'+String(e.message||e));}
  finally{state.chatBusy=false;if(isCurrentPair(pid,cid)&&state.tab==='messages')renderMessages();}
}
function confirmForgetMessage(messageId){
  const m=state.messages.find(x=>x.id===messageId)||(state.meetings||[]).flatMap(x=>x.entries||[]).find(x=>x.id===messageId);
  if(!m)return toast('找不到这条消息');
  modal('<h2>永久删除这条消息？</h2><p>这会从聊天和见面原文中移除该段，并清理或重建引用它的关联记忆及归档。已生成的其他消息以及历史 API 诊断日志可能仍包含相关文字；此操作不能撤销，建议先导出存档。</p>',
    '<button class="btn soft" data-action="close-modal">取消</button><button class="btn danger" data-action="confirm-forget-message" data-id="'+esc(messageId)+'">确认永久删除</button>');
}
async function permanentlyForgetMessage(messageId){
  if(state.chatBusy||state.flushBusy)return;
  const pid=state.activeId,cid=state.threadId;
  state.chatBusy=true;
  try{
    const r=await api('/message-forget',{profileId:pid,characterId:cid,messageId});
    delete state.translations[messageId];
    state.collapsedTranslations.delete(messageId);
    state.expandedTranslations.delete(messageId);
    saveCollapsedTranslations();
    closeModal();
    if(isCurrentPair(pid,cid)&&state.tab==='messages')await loadThreads(cid);
    toast('消息已永久移除，引用它的记忆已清理');
  }catch(e){toast('删除失败：'+String(e.message||e));}
  finally{state.chatBusy=false;if(isCurrentPair(pid,cid)&&state.tab==='messages')renderMessages();}
}
function confirmForgetMeeting(meetingId){
  const rec=(state.meetings||[]).find(x=>x.id===meetingId);
  if(!rec)return toast('找不到这次见面');
  modal('<h2>删除整场见面？</h2><p>将永久删除这场见面的 '+Number(rec.entries?.length||rec.message_ids?.length||0)+' 段原文、回忆卡片及关联记忆。不会删除其他见面或短信；无法撤销，建议先导出备份。</p>',
    '<button class="btn soft" data-action="close-modal">取消</button><button class="btn danger" data-action="confirm-forget-meeting" data-id="'+esc(meetingId)+'">删除整场</button>');
}
async function permanentlyForgetMeeting(meetingId){
  if(state.chatBusy||state.flushBusy)return;
  const pid=state.activeId,cid=state.threadId;
  state.chatBusy=true;
  try{
    await api('/meeting-forget',{profileId:pid,characterId:cid,meetingId});
    closeModal();
    if(isCurrentPair(pid,cid)&&state.tab==='messages')await loadThreads(cid);
    toast('已删除选中的见面及关联记忆，其他剧情保留');
  }catch(e){toast('删除失败：'+String(e.message||e));}
  finally{state.chatBusy=false;if(isCurrentPair(pid,cid)&&state.tab==='messages')renderMessages();}
}
function openMeetingSummaryEditor(meetingId){
  const rec=(state.meetings||[]).find(x=>x.id===meetingId)||
    (state.lastMemoriesData?.meetings||[]).find(x=>x.id===meetingId);
  if(!rec||!rec.entries?.length)return toast('找不到本次见面的原始记录');
  if(meetingId===state.activeMeetingId)return toast('请先结束这次见面，再编辑最终总结');
  const initial=String(rec.ai_summary||'').trim();
  const html=`<div class="kicker">MEETING RECAP · 手动归档</div>
    <h2>编辑这次见面的总结</h2>
    <p class="caption">可直接粘贴外部 AI 整理的总结，不消耗 Parallel Token。保存后同步更新见面卡片与角色记忆检索索引，原始聊天和时间线保持不变。</p>
    <label class="field-label" for="meeting-summary-editor">整场见面梗概（6–4000字）</label>
    <textarea id="meeting-summary-editor" class="form-input" maxlength="4000" rows="12" style="display:block;width:100%;min-height:240px;resize:vertical;white-space:pre-wrap;margin-top:8px" placeholder="在这里粘贴你的总结…">${esc(initial)}</textarea>
    <p class="caption">保存后标记为「已手动编辑」。AI 重新整理前会要求确认；若继续同一场见面，旧摘要将失效。</p>`;
  modal(html,`<button type="button" class="btn soft" data-action="open-meeting-record" data-id="${esc(meetingId)}">取消</button><button type="button" class="btn primary" data-action="save-meeting-summary" data-id="${esc(meetingId)}">保存总结</button>`);
  document.querySelector('#meeting-summary-editor')?.focus();
}
async function saveMeetingSummary(meetingId){
  const input=document.querySelector('#meeting-summary-editor');
  const summary=String(input?.value||'').trim();
  if(summary.length<6||summary.length>4000){toast('请输入 6–4000 字的见面总结');input?.focus();return;}
  const pid=state.activeId,cid=state.threadId;
  if(!pid||!cid||!meetingId)return;
  const scope={pid,cid,seq:modalRequestSeq};
  const btn=document.querySelector('[data-action="save-meeting-summary"]');
  if(btn){btn.disabled=true;btn.textContent='正在保存…';}
  try{
    const result=await api('/meeting-summary-save',{profileId:pid,characterId:cid,meetingId,summary});
    if(!result?.meetingRecord)throw Error('没有收到保存后的见面记录');
    if(!ownsPairModalRequest(scope))return;
    const rec=result.meetingRecord;
    const current=(state.meetings||[]).find(x=>x.id===rec.id);
    if(current)Object.assign(current,rec);else (state.meetings||=[]).push(rec);
    const cached=(state.lastMemoriesData?.meetings||[]).find(x=>x.id===rec.id);
    if(cached)Object.assign(cached,rec);
    const mem=(state.lastMemoriesData?.memories||[]).find(x=>x.meeting_id===rec.id&&x.source_type==='meeting_summary');
    if(mem)mem.summary=('和 '+(activeProfile()?.name||'你')+' 在「'+rec.location+'」见面：'+rec.summary).slice(0,280);
    if(state.tab==='messages')renderMessages();
    openMeetingRecordModal(meetingId);
    toast('见面总结已保存，原始聊天记录没有改变');
  }catch(e){
    if(ownsPairModalRequest(scope))toast('保存失败：'+String(e.message||e));
    if(btn?.isConnected){btn.disabled=false;btn.textContent='保存总结';}
  }
}
let meetingFinalizePending=false;
function showMeetingFinalizeProgress(retry=false){
  meetingFinalizePending=true;
  ++modalRequestSeq;
  const mode=state.settings?.mode;
  const subtitle=mode==='live'?(retry?'正在请求 AI 重新整理小结…':'正在保存原文并请求 AI 整理小结…'):(mode==='demo'?'演示模式：仅整理本地记录，不调用 API。':'未连接 API：仅保存原文，不生成 AI 小结。');
  $('modal-root').innerHTML=`<div class="modal-overlay meeting-finalize-overlay" id="modal-overlay"><div class="modal meeting-finalize-progress" role="dialog" aria-modal="true" aria-busy="true" aria-label="正在整理见面记录"><span class="meeting-finalize-spinner" aria-hidden="true"></span><div class="kicker">MEETING RECORD</div><h2>${mode==='live'?'正在生成见面小结…':'正在整理见面记录…'}</h2><p role="status" aria-live="polite">${esc(subtitle)}</p><p class="caption">请勿重复结束见面；生成耗时不会计入剧情时间。</p></div></div>`;
}
function showMeetingFinalizeFailure(meetingId,message){
  modal(`<div class="kicker">MEETING RECORD</div><h2>见面已结束，小结未生成</h2><p>原始对话和见面时间已保存。你可以稍后重新整理，不需要重复结束见面。</p><p class="caption">${esc(message||'未收到有效的小结。')}</p>`,`<button class="btn soft" data-action="close-modal">稍后处理</button>${meetingId?'<button class="btn primary" data-action="retry-meeting-finalize" data-id="'+esc(meetingId)+'">重试小结</button>':''}`);
}
async function retryMeetingFinalize(meetingId){
  if(meetingFinalizePending||state.chatBusy)return;
  const pid=state.activeId,cid=state.threadId;
  if(!pid||!cid||!meetingId)return;
  state.chatBusy=true;showMeetingFinalizeProgress(true);
  try{
    const result=await api('/meeting-summary-refresh',{profileId:pid,characterId:cid,meetingId});
    if(!result?.meetingRecord||result.meetingRecord.summary_source!=='ai')throw Error('未收到有效 AI 小结');
    if(isCurrentPair(pid,cid)&&state.tab==='messages')await loadThreads(cid);
    else refreshInboxQuietly(pid);
    meetingFinalizePending=false;closeModal();toast('见面小结已生成');
  }catch(e){meetingFinalizePending=false;if(isCurrentPair(pid,cid))showMeetingFinalizeFailure(meetingId,e.message);else closeModal();}
  finally{meetingFinalizePending=false;state.chatBusy=false;if(isCurrentPair(pid,cid)&&state.tab==='messages')renderMessages();}
}
async function refreshMeetingSummary(meetingId,overwriteManual=false){
  const pid=state.activeId,cid=state.threadId;
  if(!pid||!cid||!meetingId)return;
  const btn=document.querySelector('[data-action="refresh-meeting-summary"]');
  if(btn){btn.disabled=true;btn.textContent='正在按整场时间线整理…';}
  try{
    const result=await api('/meeting-summary-refresh',{profileId:pid,characterId:cid,meetingId,overwriteManual});
    if(!result?.meetingRecord)throw Error('没有收到更新后的见面梗概');
    if(state.activeId!==pid||state.threadId!==cid)return;
    const rec=result.meetingRecord;
    const current=(state.meetings||[]).find(x=>x.id===rec.id);
    if(current)Object.assign(current,rec);
    else (state.meetings||=[]).push(rec);
    const mem=(state.lastMemoriesData?.meetings||[]).find(x=>x.id===rec.id);
    if(mem)Object.assign(mem,rec);
    if(state.tab==='messages')renderMessages();
    openMeetingRecordModal(meetingId);
    toast('已按整场见面重新生成梗概，原始对话保持不变');
  }catch(e){
    toast('重新整理未完成：'+String(e.message||e));
    if(btn){btn.disabled=false;btn.textContent='重新整理整场梗概';}
  }
}
function openDailyMessagesModal(memId){
  const mem=(state.lastMemoriesData?.memories||[]).find(x=>x.id===memId);
  if(!mem){toast('未找到当日对话详情');return}
  const msgs=mem.day_messages||[];
  const html=`<div class="kicker">EPISODE ARCHIVE · 聊天原文</div>
    <h2>${esc(mem.episode?.title||'情节')} 原文</h2>
    <p class="caption">${esc(cleanBodyText(mem.summary,mem.source_type==='correction'||mem.source_type==='manual'?'user':'ai'))}</p>
    <div class="daily-modal-messages">
      ${msgs.length?msgs.map(m=>`<div class="daily-msg-row ${m.sender==='user'?'is-user':'is-ai'}">
        <div class="daily-msg-meta"><b>${esc(m.speaker)}</b><span>${fmtMessageTime(m.created_at)}</span></div>
        <div class="daily-msg-text">${esc(mem.episode?m.text:cleanBodyText(m.text,m.sender))}</div>
      </div>`).join(''):'<p class="caption">暂无当日明细消息。</p>'}
    </div>`;
  modal(html,`<button class="btn soft" data-action="open-memories">返回记忆档案</button><button class="btn primary" data-action="close-modal">关闭</button>`);
  const mEl=document.querySelector('#modal-root .modal');
  if(mEl)mEl.classList.add('modal-wide');
}
async function openMemoriesModal(query='',category=state.memoryCategory||'all'){
  const thread=state.threads.find(x=>x.character.id===state.threadId);
  if(!thread||!state.activeId)return;
  const c=thread.character,pid=state.activeId,scope=beginPairModalRequest(pid,c.id);
  state.memoryCategory=category;
  try{
    const qs=`?profileId=${encodeURIComponent(pid)}&characterId=${encodeURIComponent(c.id)}${query?`&query=${encodeURIComponent(query)}`:''}`;
    const data=await api('/memories'+qs);
    if(!ownsPairModalRequest(scope))return;
    state.lastMemoriesData=data;
    if(Array.isArray(data.meetings)&&data.meetings.length)state.meetings=data.meetings;
    const recalled=data.recalledPreview||[];
    const allList=data.memories||[];
    const meetingList=allList.filter(m=>m.source_type==='meeting_summary');
    const importantList=allList.filter(m=>['confirmed_fact','dialogue','correction'].includes(m.source_type));
    const squareList=allList.filter(m=>m.source_type==='square');
    const dailyList=allList.filter(m=>['daily-summary','daily_summary','episode-summary','episode-pending'].includes(m.source_type));
    const filtered=category==='square'?squareList:category==='meeting'?meetingList:(category==='important'?importantList:(category==='daily'?dailyList:allList));
    const html=`<div class="kicker">ORGANIZED MEMORY ARCHIVE · 角色专属记忆归档</div>
      <h2>${esc(c.name)} 的记忆档案</h2>
      <p class="caption">已自动过滤琐碎操作与逐句流水账：仅归档<b>「线下见面回忆卡片」</b>、<b>「重要约定与设定」</b>与<b>「情节归档」</b>（旧版按日汇总保留）。点击卡片即可查看详情。</p><p class="caption">情节归档由系统后台自动完成，包括旧情节与失败重试。你无需手动总结；网页关闭时暂缓，下次打开继续。</p>
      <div class="memory-layers-grid">
        <div class="memory-layer-box"><b>第一层 · 身份设定</b><span>${esc(c.source)} · ${esc(c.version)}</span></div>
        <div class="memory-layer-box"><b>第二层 · 关系基线</b><span>${esc(data.baseline||'暂无关系事件')}</span></div>
        <div class="memory-layer-box"><b>第四层 · 今日活跃窗口</b><span>携带最近 ${data.workingWindowCount} 条对话（共 ${data.totalMessagesCount} 条）</span></div>
      </div>
      <div class="memory-section">
        <label class="field-label">可选 · 补充重要共同记忆 / 约定</label>
        <div class="source-composer" style="margin-top:6px">
          <input id="memory-add-input" type="text" maxlength="400" placeholder="例如：约定下周五晚一起去看海 / 对方记得我不喝冰美式">
          <button type="button" class="btn primary" data-action="add-memory">${I('plus')} 记录</button>
        </div>
      </div>
      <div class="memory-section">
        <div class="row-between" style="flex-wrap:wrap;gap:8px">
          <div class="memory-cat-tabs">
            <button type="button" class="chip ${category==='all'?'active':''}" data-action="filter-memories" data-cat="all">全部归档 (${allList.length})</button>
            <button type="button" class="chip ${category==='meeting'?'active':''}" data-action="filter-memories" data-cat="meeting">${I('map')} 见面回忆 (${meetingList.length})</button>
            <button type="button" class="chip ${category==='important'?'active':''}" data-action="filter-memories" data-cat="important">${I('spark')} 约定与重点 (${importantList.length})</button>
            <button type="button" class="chip ${category==='daily'?'active':''}" data-action="filter-memories" data-cat="daily">${I('clock')} 情节归档 (${dailyList.length})</button><button type="button" class="chip ${category==='square'?'active':''}" data-action="filter-memories" data-cat="square">${I('message')} 广场 (${squareList.length})</button>
          </div>
        </div>
        <div class="source-composer" style="margin-top:10px">
          <input id="memory-search-input" type="text" placeholder="输入关键词检索过往见面或约定…" value="${esc(query)}">
          <button type="button" class="btn soft" data-action="search-memories">${I('search')} 检索</button>
        </div>
        ${query&&recalled.length?`<div class="memory-recalled-list" style="margin-top:8px">${recalled.map(m=>`<div class="memory-recalled-item">${esc(m.formatted)}</div>`).join('')}</div>`:''}
        <div class="memory-archive-list" style="margin-top:10px">
          ${filtered.length?filtered.map(m=>{
            const isMeeting=m.source_type==='meeting_summary';
            const isDaily=['daily-summary','daily_summary','episode-summary','episode-pending'].includes(m.source_type);
            const isPending=m.source_type==='episode-pending',ep=m.episode;
            const meetId=m.meeting_id||String(m.source_key||'').replace('meeting:','');
            return `<div class="memory-item ${m.disputed?'is-disputed':''} ${isMeeting?'is-meeting-memory':''}">
              <div class="memory-item-top">
                <span class="memory-badge ${esc(m.source_type)}">${esc((m.source_type==='square'?'广场互动':MEM_SOURCE_LABEL[m.source_type])||m.source_type)}</span>
                ${m.unresolved?'<span class="memory-badge unresolved">待兑现约定</span>':''}
                ${m.disputed?'<span class="memory-badge disputed">存疑/已纠正</span>':''}
                <span class="memory-date">${esc((m.created_at||'').slice(0,16).replace('T',' '))}</span>
              </div>
              ${ep?.title?`<h3>${esc(ep.title)}</h3>`:''}
              ${ep?`<p class="caption">${esc(ep.startedAt||'')} — ${esc(ep.endedAt||'')} · ${m.raw_msg_ids?.length||0} 条消息</p>`:''}
              ${m.archive_status?`<p class="caption">${esc(m.archive_status)}${m.archive_retry_at?' · 下次可重试 '+esc(new Date(m.archive_retry_at).toLocaleString()):''}</p>`:''}
              ${m.archive_stale?'<p class="caption">旧摘要已失效，不再用于角色回忆。</p>':''}
              <div class="memory-summary">${esc(m.summary)}</div>
              ${ep?.participants?`<p class="caption">参与者：${esc(ep.participants.join('、'))}${ep.relatedPeople?.length?'；被提及：'+esc(ep.relatedPeople.join('、')):''}</p>`:''}
              ${ep?.keywords?.length?`<p><b>关键词：</b>${esc(ep.keywords.join('、'))}</p>`:''}
              ${ep?.keyInformation?.length?`<p><b>关键信息：</b>${esc(ep.keyInformation.join('；'))}</p>`:''}
              ${ep?.emotionalMemory?`<p><b>角色的情绪记忆：</b>${esc(ep.emotionalMemory)}</p>`:''}
              <div class="memory-item-actions">
                ${isMeeting?`<button type="button" class="btn soft tiny-btn" data-action="open-meeting-record" data-id="${esc(meetId)}">${I('book')} 查看见面详情记录</button>`:''}
                ${isDaily&&m.day_messages?.length?`<button type="button" class="btn soft tiny-btn" data-action="open-daily-messages" data-id="${esc(m.id)}">${I('message')} 查看原始对话 (${m.day_messages.length}条)</button>`:''}
                ${isPending&&m.archive_state!=='running'&&(m.archive_state==='failed'||state.settings.archive_enabled===false)?`<button type="button" class="btn ghost tiny-btn" data-action="archive-episode" data-key="${esc(m.source_key)}" data-signature="${esc(m.signature)}">立即重试（可选）</button>`:''}
                ${!isPending&&!m.disputed?`<button type="button" class="btn ghost tiny-btn" data-action="prompt-correct-memory" data-id="${esc(m.id)}">澄清/纠正</button>`:''}
                <button type="button" class="btn ghost tiny-btn danger-text" data-action="delete-memory" data-id="${esc(m.id)}">删除</button>
              </div>
              <div class="memory-correct-box" id="mem-correct-${esc(m.id)}" style="display:none">
                <input type="text" id="mem-correct-input-${esc(m.id)}" placeholder="输入真实情况，原记忆将标记为存疑…">
                <button type="button" class="btn soft tiny-btn" data-action="submit-correct-memory" data-id="${esc(m.id)}">确认纠正</button>
              </div>
            </div>`;
          }).join(''):'<div class="caption" style="padding:14px 0">当前分类下暂无归档记录。完成一次线下见面、聊到重要约定或对话结束超过三小时后会整理情节归档。</div>'}
        </div>
      </div>`;
    modal(html,`<button class="btn soft" data-action="close-modal">关闭档案</button>`);
    const mEl=document.querySelector('#modal-root .modal');
    if(mEl)mEl.classList.add('modal-wide');
  }catch(e){if(ownsPairModalRequest(scope))toast('读取记忆档案失败：'+e.message)}
}
function updateQueueCountdown(){
  const el=$('chat-queue-status');
  if(el)el.textContent='';
}
async function revealMultipleBubbles(replies,profileId,id){
  if(!Array.isArray(replies)||replies.length<=1){
    if(bubbleRevealPair===typingPair(profileId,id)){
      state.hiddenReplyIds.clear();
      state.revealingBubbles=false;
      bubbleRevealPair='';
    }
    if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')await loadThreads(id);
    else refreshInboxQuietly(profileId);
    return;
  }
  bubbleRevealPair=typingPair(profileId,id);
  state.hiddenReplyIds=new Set(replies.slice(1).map(x=>x.id));
  state.revealingBubbles=true;
  if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')await loadThreads(id);
  for(const nextMsg of replies.slice(1)){
    const delayMs=Math.min(1400,Math.max(550,(nextMsg.text||'').length*38));
    await new Promise(res=>setTimeout(res,delayMs));
    state.hiddenReplyIds.delete(nextMsg.id);
    if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')renderMessages();
  }
  state.revealingBubbles=false;
  bubbleRevealPair='';
  state.hiddenReplyIds.clear();
  if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')renderMessages();
  else refreshInboxQuietly(profileId);
}
async function flushChat(force=false){if(recoveryBusy||state.flushBusy||state.chatBusy||state.revealingBubbles||!state.threadId||state.chatMode!=='chat')return;
  state.flushBusy=true;const id=state.threadId,profileId=state.activeId;
  if(state.tab==='messages'&&state.threadId===id)renderMessages();
  try{
    const r=await api('/chat-flush',{profileId,characterId:id,force});
    state.flushBusy=false;
    if(r.apiError){
      if(isCurrentPair(profileId,id)&&hasCurrentThreadSnapshot()){
        if(r.queue)state.queue=r.queue;
        if(r.taskState)state.taskState=r.taskState;
      }
      if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages'){
        await loadThreads(id);
        showApiErrorModal(r.apiError,r.taskState,{type:'chat_flush',profileId,characterId:id,mode:'chat'});
      }else{
        await refreshInboxSnapshot(profileId);
      }
      return;
    }
    if(r.warning)toast(r.warning);
    if(r.replies&&r.replies.length>1){
      await revealMultipleBubbles(r.replies,profileId,id);
    }else if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages'){
      await loadThreads(id);
    }else if(state.activeId===profileId){await refreshInboxSnapshot(profileId);}
  }catch(e){
    state.flushBusy=false;
    if(e.apiError)showApiErrorModal(e.apiError,null,{type:'chat_flush',profileId,characterId:id,mode:'chat'});
    else toast('发送失败：'+e.message);
    if(state.tab==='messages'&&state.threadId===id)renderMessages();
  }
}
// Background requests use their own lock. The engine deduplicates requests
// per character; a slow role in the inbox must not lock another conversation.
let backgroundQueueBusy=false;
async function flushBackgroundQueues(){
  if(backgroundQueueBusy||recoveryBusy||state.flushBusy||state.chatBusy||state.revealingBubbles||!state.activeId)return;
  backgroundQueueBusy=true;const profileId=state.activeId;
  const activeCid=(state.tab==='messages'&&state.threadId)?state.threadId:'';
  try{
    const r=await api('/chat-flush-due',{profileId,activeCharacterId:activeCid});
    const list=r?.flushed||[];
    for(const item of list){
      if(item.apiError){
        if(!item.background&&state.tab==='messages'&&isCurrentPair(profileId,item.characterId)){
          showApiErrorModal(item.apiError,item.taskState,{type:'chat_flush',profileId,characterId:item.characterId,mode:'chat'});
        }else{
          toast(`${item.characterName} 后台回复已暂停（${item.apiError.title||item.apiError.error_code}）`);
        }
      }else if(item.warning){
        toast(`${item.characterName} 回复失败：${item.warning}`);
      }else if(item.reply){
        toast(`收到来自 ${item.characterName} 的新消息`);
      }
    }
    if(list.length&&state.activeId===profileId){
      if(state.tab==='messages')await loadThreads(state.threadId);
      else await refreshInboxSnapshot(profileId);
    }
  }catch{}finally{backgroundQueueBusy=false}
}
async function checkProactiveMessages(trigger='startup',targetCharId=''){
  if(backgroundQueueBusy||recoveryBusy||state.proactiveBusy||state.flushBusy||state.chatBusy||state.revealingBubbles||!state.activeId)return;
  if(state.settings.mode==='normal')return;
  if(trigger!=='manual'&&state.settings.proactive_mode==='off')return;
  state.proactiveBusy=true;
  const profileId=state.activeId;
  const showTypingOnCurrent=Boolean(targetCharId&&state.tab==='messages'&&state.threadId===targetCharId);
  if(showTypingOnCurrent){
    state.flushBusy=true;
    renderMessages();
  }
  try{
    const r=await api('/proactive-check',{profileId,trigger,characterId:targetCharId});
    const list=r?.delivered||[];
    if(showTypingOnCurrent)state.flushBusy=false;
    for(const item of list){
      toast(`收到来自 ${item.characterName} 的主动消息`);
      if(state.activeId===profileId&&state.tab==='messages'){
        if(state.threadId===item.characterId&&item.replies?.length>1){
          await revealMultipleBubbles(item.replies,profileId,item.characterId);
        }else{
          await loadThreads(state.threadId);
        }
      }
    }
    if(list.length&&state.activeId===profileId&&state.tab!=='messages')await refreshInboxSnapshot(profileId);
    if(!list.length&&trigger==='manual'){
      toast('当前还没有已匹配的角色，先去「发现」右滑匹配一位角色吧');
    }
  }catch(e){
    if(showTypingOnCurrent)state.flushBusy=false;
    if(trigger==='manual')toast('主动消息触发失败：'+e.message);
  }finally{
    state.proactiveBusy=false;
    if(showTypingOnCurrent&&state.tab==='messages')renderMessages();
  }
}
async function tickChatQueue(){
  if(!bootReady||recoveryBusy||document.hidden||!state.activeId)return;
  const curDate=localDateStr();
  if(state.lastKnownDate!==curDate){state.lastKnownDate=curDate;void tickDiarySettlement();}
  if(state.tab==='messages'&&state.threadId&&state.chatMode==='chat'&&hasCurrentThreadSnapshot()){
    updateQueueCountdown();
    const q=state.queue;
    if(q?.count>0&&!q.blocked&&!q.paused&&q.status!=='paused'&&q.status!=='inflight'&&!isCurrentThreadPaused()&&!state.chatBusy&&!state.flushBusy&&!state.revealingBubbles){
      const now=Date.now();
      const isHot=Boolean(state.hotChat||q.paceMode==='hot');
      const effectiveDue=isHot?Math.max(Number(q.dueAt||0),(state.lastSendAt||0)+60000):Number(q.dueAt||0);
      if(effectiveDue>0&&now>=effectiveDue){
        await flushChat(false);
        return;
      }
    }
  }
  state.bgTickCount=(state.bgTickCount+1)%3;
  if(state.bgTickCount===0&&!state.chatBusy&&!state.flushBusy&&!state.revealingBubbles){
    await flushBackgroundQueues();
  }
  state.idleTickCount=(state.idleTickCount+1)%15;
  if(state.idleTickCount===0&&state.settings.proactive_mode!=='off'&&state.settings.mode!=='normal'){
    const idleMs=Date.now()-(state.lastUserActiveAt||Date.now());
    if(idleMs>=180000&&!state.chatBusy&&!state.flushBusy&&!state.revealingBubbles&&!state.proactiveBusy){
      state.lastUserActiveAt=Date.now();
      await checkProactiveMessages('idle',state.tab==='messages'?state.threadId:'');
    }
  }
}
setInterval(tickChatQueue,1000);
let archiveTickInFlight=false;
async function runArchiveTick(){
  if(!bootReady||!globalThis.ParallelOffline||document.hidden||!state.activeId||archiveTickInFlight||backgroundQueueBusy||recoveryBusy||state.chatBusy||state.flushBusy||state.revealingBubbles)return;
  archiveTickInFlight=true;
  try{
    const r=await api('/episode-archive-tick',{profileId:state.activeId});
    const search=$('memory-search-input'),add=$('memory-add-input'),root=$('modal-root');
    if((r?.status==='done'||r?.status==='failed')&&r.profileId===state.activeId&&r.characterId===state.threadId&&search&&root&&!root.contains(document.activeElement)&&!add?.value){
      const prev=root.querySelector('.modal'),scroll=prev?.scrollTop||0;
      await openMemoriesModal(search.value,state.memoryCategory||'all');
      const next=root.querySelector('.modal');if(next)next.scrollTop=scroll;
    }
  }catch{}finally{archiveTickInFlight=false;}
}
setInterval(()=>{void runArchiveTick();},60000);
async function toggleHotChat(){
  if(!state.threadId||!state.activeId||state.chatBusy)return;
  const nextHot=!state.hotChat,pid=state.activeId,cid=state.threadId;
  try{
    const r=await api('/hot-chat',{profileId:pid,characterId:cid,hotChat:nextHot});
    if(!isCurrentPair(pid,cid)||!hasCurrentThreadSnapshot())return;
    state.hotChat=Boolean(r.hotChat);
    if(r.queue)state.queue=r.queue;
    if(state.hotChat)state.lastSendAt=Date.now();
    renderMessages();
    toast(state.hotChat?'已开启热聊模式':'已切回日常模式');
  }catch(e){toast(e.message)}
}
async function sendMessage(e){e.preventDefault();if(state.chatBusy)return;
  const input=$('chat-input'),txt=input?.value.trim();if(!txt)return;
  state.chatBusy=true;const id=state.threadId,mode=state.chatMode,profileId=state.activeId,quote=mode==='chat'?activeQuote():null;
  const wasPaused=isCurrentThreadPaused();
  input.value='';state.draftInputs[typingPair(profileId,id)]='';state.lastSendAt=Date.now();
  pinCurrentChat();
  const now=new Date().toISOString();state.messages.push({id:'pending',sender:'user',mode,text:txt,created_at:now,engine:'human',quote:quote?{id:quote.id,sender:quote.sender,text:quote.text}:null});
  if(mode==='meeting'&&!wasPaused)state.messages.push({id:'typing',sender:'ai',mode,text:'…',created_at:now,engine:'human'});
  renderMessages();
  try{
    const r=await api('/message',{profileId,characterId:id,text:txt,...(quote?{quoteMessageId:quote.id}:{}),});
    if(quote&&activeChatQuote===quote)activeChatQuote=null;
    if(isCurrentPair(profileId,id)&&hasCurrentThreadSnapshot()){
      if(r.queue)state.queue=r.queue;
      if(r.taskState)state.taskState=r.taskState;
    }
    if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')await loadThreads(id);
    else refreshInboxQuietly(profileId);
    if(r.apiError){
      showApiErrorModal(r.apiError,r.taskState,{type:'message',profileId,characterId:id,mode});
    }else if(r.paused&&wasPaused){
      toast('消息已保存并按顺序加入待回复队列（当前处于暂停状态，点击「点击恢复」后发送）');
    }else if(r.warning){
      toast(r.warning);
    }
  }catch(e){
    if(e.apiError)showApiErrorModal(e.apiError,null,{type:'message',profileId,characterId:id,mode});
    else toast(e.message);
    if(state.activeId===profileId&&state.threadId===id)await loadThreads(id);
  }finally{state.chatBusy=false;if(state.tab==='messages'&&isCurrentPair(profileId,id)){renderMessages();const el=$('chat-input');if(el)el.focus()}}
}
async function continueReply(){if(state.chatBusy||state.flushBusy||state.queue?.status==='inflight'||!state.threadId)return;
  if(state.chatMode==='chat'&&state.queue?.count){return flushChat(true)}
  state.chatBusy=true;const id=state.threadId,profileId=state.activeId,mode=state.chatMode;state.messages.push({id:'typing',sender:'ai',mode,text:'…',created_at:new Date().toISOString(),engine:'human'});renderMessages();
  try{
    const r=await api('/reply',{profileId,characterId:id,});
    if(isCurrentPair(profileId,id)&&hasCurrentThreadSnapshot()&&r.taskState)state.taskState=r.taskState;
    if(r.apiError){
      state.chatBusy=false;
      if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')await loadThreads(id);
      showApiErrorModal(r.apiError,r.taskState,{type:'reply',profileId,characterId:id,mode});
      return;
    }
    if(r.warning)toast(r.warning);
    if(r.replies&&r.replies.length>1){state.chatBusy=false;await revealMultipleBubbles(r.replies,profileId,id);return}
    if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages')await loadThreads(id);
    else refreshInboxQuietly(profileId);
  }catch(e){
    if(e.apiError)showApiErrorModal(e.apiError,null,{type:'reply',profileId,characterId:id,mode});
    else toast(e.message);
    if(state.activeId===profileId&&state.threadId===id)await loadThreads(id);
  }finally{state.chatBusy=false;if(state.tab==='messages'&&state.activeId===profileId&&state.threadId===id)renderMessages()}
}
async function deleteMessage(mid){
  if(!mid||!state.threadId||state.chatBusy)return;
  const id=state.threadId,profileId=state.activeId;
  try{
    await api('/message-delete',{profileId,characterId:id,messageId:mid});
    delete state.translations[mid];
    state.collapsedTranslations.delete(mid);
    state.expandedTranslations.delete(mid);
    saveCollapsedTranslations();
    if(state.activeId===profileId&&state.threadId===id)await loadThreads(id);
    toast('已撤回一条消息');
  }catch(e){toast(e.message)}
}
function openEditMessageModal(mid){
  if(state.chatBusy||state.flushBusy||state.revealingBubbles)return;
  const msg=(state.messages||[]).find(m=>m.id===mid);
  if(!msg||msg.recalled||msg.engine==='recalled')return;
  const isMeeting=msg.mode==='meeting';
  if(isMeeting){
    const latest=(state.messages||[]).filter(m=>m.mode==='meeting'&&m.meeting_id===state.activeMeetingId&&m.sender==='user'&&!m.recalled&&m.engine!=='recalled').at(-1);
    if(!latest||latest.id!==mid){toast('仅支持编辑当前见面的最新一条自己的发言');return;}
  }
  const curTxt=msg.photo_kind==='virtual'?msg.photo_description:msg.mode==='chat'&&(voiceTranscript(msg.text)||locationName(msg.text))?voiceTranscript(msg.text)||locationName(msg.text):cleanBodyText(msg.text,msg.sender);
  modal(
    isMeeting
      ?`<div class="kicker">EDIT SCENE · 修改现场发言</div><h2>编辑我刚才的内容</h2><p class="caption">只可修改本次见面最新一条自己的发言。保存后，之后的角色回复将撤销并根据修改后的内容重新生成；如模型失败，修改仍会保留。</p><div class="field"><label for="edit-message-input">你的行动与台词</label><textarea id="edit-message-input" rows="6" maxlength="4000">${esc(curTxt)}</textarea></div>`
      :`<div class="kicker">EDIT MESSAGE · 编辑消息</div><h2>编辑聊天消息</h2><p class="caption">修改原文后，旧译文将自动失效；如需补译，请手动点击翻译。</p><div class="field"><label for="edit-message-input">消息原文</label><textarea id="edit-message-input" rows="4" maxlength="4000">${esc(curTxt)}</textarea></div>`,
    `<button type="button" class="btn ghost" data-action="close-modal">取消</button><button type="button" class="btn primary" data-action="confirm-edit-message" data-id="${esc(mid)}">${isMeeting?'保存并重新生成':'保存修改'}</button>`
  );
  setTimeout(()=>$('edit-message-input')?.focus(),30);
}
async function submitEditMessage(mid){
  if(state.chatBusy||state.flushBusy||state.revealingBubbles)return;
  const input=$('edit-message-input');
  let txt=input?.value?.trim()||'';
  if(!txt){toast('消息内容不能为空');return}
  const original=state.messages.find(m=>m.id===mid);
  if(original?.mode==='chat'&&voiceTranscript(original.text)){txt=voiceMessageText(txt);if(!txt)return toast('语音内容格式无效');}
  if(original?.mode==='chat'&&locationName(original.text)){txt=locationMessageText(txt);if(!txt)return toast('定位名称格式无效');}
  const id=state.threadId,profileId=state.activeId;
  const isMeeting=(state.messages||[]).find(m=>m.id===mid)?.mode==='meeting';
  state.chatBusy=true;
  try{
    const r=await api('/message-edit',{profileId,characterId:id,messageId:mid,text:txt});
    delete state.translations[mid];
    for(const k of [...state.translationAutoAttempted]){
      if(k.startsWith(mid+':'))state.translationAutoAttempted.delete(k);
    }
    for(const rid of r.removedIds||[]){
      delete state.translations[rid];
      state.collapsedTranslations.delete(rid);
      state.expandedTranslations.delete(rid);
    }
    saveCollapsedTranslations();
    closeModal();
    if(isCurrentPair(profileId,id)&&state.tab==='messages')await loadThreads(id);
    if(isMeeting&&r.changed&&r.regenerate){
      if(isCurrentPair(profileId,id)&&state.tab==='messages'){
        state.messages.push({id:'typing',sender:'ai',mode:'meeting',text:'…',created_at:new Date().toISOString(),engine:'human'});
        renderMessages();
      }
      const reply=await api('/reply',{profileId,characterId:id});
      if(isCurrentPair(profileId,id)&&state.tab==='messages'){
        await loadThreads(id);
        if(reply.apiError)showApiErrorModal(reply.apiError,reply.taskState,{type:'reply',profileId,characterId:id,mode:'meeting'});
        else toast(reply.warning||'已修改你的发言，并重新生成现场描写');
      }
    }else toast(r.changed===false?'内容没有变化':'消息已更新');
  }catch(e){
    toast('编辑失败：'+e.message);
    if(isCurrentPair(profileId,id)&&state.tab==='messages')await loadThreads(id);
  }finally{
    state.chatBusy=false;
    if(isCurrentPair(profileId,id)&&state.tab==='messages')renderMessages();
  }
}
async function regenerateMessage(mid){
  closeModal();
  if(!state.threadId||!state.activeId||state.chatBusy||state.flushBusy||state.revealingBubbles)return;
  const id=state.threadId,profileId=state.activeId,mode=state.chatMode;
  state.chatBusy=true;
  renderMessages();
  try{
    const r=await api('/message-regenerate',{profileId,characterId:id,messageId:mid,});
    state.chatBusy=false;
    if(r.apiError){
      if(mode==='meeting'){toast(r.warning||'重 Roll 失败，原文已保留。');}
      else showApiErrorModal(r.apiError,null,{type:'reply',profileId,characterId:id,mode:'chat'});
      renderMessages();
      return;
    }
    if(r.warning)toast(r.warning);
    if(Array.isArray(r.removedIds)){
      for(const rid of r.removedIds){
        delete state.translations[rid];
        state.collapsedTranslations.delete(rid);
        state.expandedTranslations.delete(rid);
      }
      saveCollapsedTranslations();
    }
    if(r.replies&&r.replies.length>1){
      await revealMultipleBubbles(r.replies,profileId,id);
    }else if(state.activeId===profileId&&state.threadId===id&&state.tab==='messages'){
      await loadThreads(id);
    }
    if(r.ok)toast(mode==='meeting'?'已替换为新的现场描写':'已重新生成回复');
  }catch(e){
    state.chatBusy=false;
    toast('重新生成失败：'+e.message);
    if(state.tab==='messages'&&state.threadId===id)renderMessages();
  }
}
async function changeMode(){
  if(!state.threadId||state.chatBusy||state.flushBusy)return;
  const id=state.threadId,profileId=state.activeId;
  const next=state.chatMode==='chat'?'meeting':'chat';
  if(next==='meeting'){
    if(state.threads.find(t=>t.character.id===id)?.character.remote_only)return toast('当前仅限线上互动');
    const input=$('chat-input');
    const draftTxt=input?.value?.trim()||'';
    try{
      if(draftTxt){
        input.value='';
        state.draftInputs[typingPair(profileId,id)]='';
        state.messages.push({id:'pending',sender:'user',mode:'chat',text:draftTxt,created_at:new Date().toISOString(),engine:'human'});
        renderMessages();
        await api('/message',{profileId,characterId:id,text:draftTxt});
      }
      state.flushBusy=true;
      renderMessages();
      const r=await api('/mode',{profileId,characterId:id,mode:'meeting',triggerOpening:true});
      state.flushBusy=false;
      if(state.tab==='messages'&&isCurrentPair(profileId,id))await loadThreads(id);else refreshInboxQuietly(profileId);
      if(r.apiError){
        showApiErrorModal(r.apiError,r.taskState,{type:'meeting_opening',profileId,characterId:id,mode:'meeting'});
      }else{
        if(r.warning)toast(r.warning);
        toast('已进入面对面文字小说页面');
      }
    }catch(e){
      state.flushBusy=false;
      renderMessages();
      if(e.apiError)showApiErrorModal(e.apiError,null,{type:'meeting_opening',profileId,characterId:id,mode:'meeting'});
      else toast(e.message);
    }
    return;
  }
  // A location blur can trigger a save just before the end-meeting click.
  // Serialize it so a late save cannot accidentally reopen a new meeting.
  if(state.meetingLocationSyncPromise)await state.meetingLocationSyncPromise.catch(()=>{});
  // The explicit location editor already persisted its correction via /mode.
  state.chatBusy=true;
  const meetingId=state.activeMeetingId,live=state.settings?.mode==='live';
  showMeetingFinalizeProgress();
  try{
    const result=await api('/mode',{profileId,characterId:id,mode:'chat',finalizeMeeting:true});
    if(state.tab==='messages'&&isCurrentPair(profileId,id))await loadThreads(id);else refreshInboxQuietly(profileId);
    meetingFinalizePending=false;closeModal();
    const rec=result?.meetingRecord;
    if(rec&&live&&rec.summary_source==='fallback'&&isCurrentPair(profileId,id)){
      showMeetingFinalizeFailure(rec.id,result.summaryError?.message||'AI 未返回有效小结');
    }else if(monitorErrorContext(result?.surveillance?.apiError,profileId,id)&&state.tab==='messages'&&isCurrentPair(profileId,id)){
      showApiErrorModal(result.surveillance.apiError,null,monitorErrorContext(result.surveillance.apiError,profileId,id));
    }else if(rec&&rec.summary_source==='ai')toast('见面小结已生成，原文与起止时间已保存');
    else if(rec)toast('已保存见面记录，本次未生成 AI 小结');
    else toast('已结束见面（没有需要归档的现场原文）');
  }catch(e){
    // Distinguish an interrupted request from a confirmed saved meeting.
    if(state.tab==='messages'&&isCurrentPair(profileId,id))await loadThreads(id).catch(()=>{});
    meetingFinalizePending=false;closeModal();
    const saved=(state.meetings||[]).find(x=>x.id===meetingId&&x.finished_at);
    if(saved&&state.chatMode==='chat'&&isCurrentPair(profileId,id))showMeetingFinalizeFailure(meetingId,e.message);
    else toast('结束请求未确认：'+String(e.message||e));
  }finally{meetingFinalizePending=false;state.chatBusy=false;if(state.tab==='messages'&&isCurrentPair(profileId,id))renderMessages();}
}
function confirmUnmatch(){const t=state.threads.find(x=>x.character.id===state.threadId);if(!t)return;modal(`<h2>要解除与 ${esc(t.character.name)} 的匹配吗？</h2><p>这会把对方从消息列表移除，但不会删除你们的聊天记录或角色的记忆。以后再次匹配时还会认得你。</p>`,`<button class="btn soft" data-action="close-modal">取消</button><button class="btn danger" data-action="confirm-unmatch">解除匹配</button>`)}
// Terminal
async function loadTerminal(){const pid=state.activeId,requestSeq=threadRequestSeq;const [a,b,c]=await Promise.all([api('/settings'),api('/presets'),api('/system-logs').catch(()=>({logs:[]}))]);if(state.tab!=='terminal'||pid!==state.activeId||requestSeq!==threadRequestSeq)return;state.settings=a;state.presets=b.entries||[];state.presetDiagnostics=b.diagnostics||{};state.systemLogs=c?.logs||[];state.logEnabled=c?.enabled!==false;state.logStorage=c?.storage||'session';renderChrome();renderTerminal()}
function renderTerminal(){$('topbar-actions').innerHTML=`<span class="status-pill ${state.settings.mode==='live'?'live':''}">${state.settings.mode==='live'?'LIVE API':(state.settings.mode==='normal'?'NORMAL · 未连接 API':'DEMO MODE')}</span>`;const tabBody=state.terminalTab==='api'?renderApiSettings():(state.terminalTab==='presets'?renderPresets():renderSystemLogs());$('view').innerHTML=`<div class="terminal-screen"><div class="terminal-tabs"><button class="terminal-tab ${state.terminalTab==='api'?'active':''}" data-action="term-tab" data-tab="api">${I('link')} 连接与模型</button><button class="terminal-tab ${state.terminalTab==='presets'?'active':''}" data-action="term-tab" data-tab="presets">${I('book')} 文字预设</button><button class="terminal-tab ${state.terminalTab==='logs'?'active':''}" data-action="term-tab" data-tab="logs">${I('monitor')} 生成日志${state.systemLogs.length?` (${state.systemLogs.length})`:''}</button></div>${state.terminalTab==='api'?renderAppearanceSettings():''}${tabBody}${globalThis.ParallelOffline&&state.terminalTab==='api'?renderPortableBackup():''}</div>`;if(state.terminalTab==='api'){const form=$('api-settings-form');form.addEventListener('submit',saveSettings);$('api-temperature').addEventListener('input',e=>$('temp-output').textContent=e.target.value);$('api-top-p').addEventListener('input',e=>$('topp-output').textContent=e.target.value);const langSel=$('api-char-lang-pref');if(langSel){langSel.addEventListener('change',e=>{const wrap=$('api-char-lang-custom-wrap');if(wrap)wrap.hidden=e.target.value!=='custom';});}bindModelPickers()} }
// M03 backup preflight: intentionally pure/read-only. This function only
// inspects supplied JSON; it does not access or alter the active game save.
function inspectParallelBackupFile(raw){
  if(typeof raw!=='string'||!raw.trim())throw Error('备份文件为空或不是有效 JSON');
  if(raw.length>100*1024*1024)throw Error('备份文件超过 100 MB 上限');
  let pack;
  try{pack=JSON.parse(raw)}catch{throw Error('备份文件不是有效 JSON');}
  if(pack?.format!=='parallel-portable-backup'||pack?.schemaVersion!==1||!pack.data||typeof pack.data!=='object')
    throw Error('备份格式或版本不受支持，已停止检查');
  const data=pack.data;
  if(!Array.isArray(data.profiles)||!Array.isArray(data.messages)||!Array.isArray(data.events)||
     !Array.isArray(data.presets)||!data.connection||typeof data.connection!=='object'||
     !data.relations||typeof data.relations!=='object'||Array.isArray(data.relations)||
     !data.swipes||typeof data.swipes!=='object'||Array.isArray(data.swipes))
    throw Error('备份数据缺少必要的 Profile、消息或设置字段');
  if(['api_key','image_api_key','archive_api_key'].some(k=>Boolean(data.connection[k])))
    throw Error('备份意外包含 API 密钥，不能作为安全备份分享');
  if(Object.prototype.hasOwnProperty.call(data,'systemLogs'))
    throw Error('备份包含生成日志，可能泄露私密请求内容');
  const warnings=[];
  for(const [key,kind] of [['meetings',[]],['episodicMemories',[]],['surveillance',{}],['diaries',{}]]){
    const value=data[key];
    if(value==null){warnings.push('缺少 '+key+' 资料集合，无法确认这部分经历已备份');continue;}
    if(Array.isArray(kind)?!Array.isArray(value):(typeof value!=='object'||Array.isArray(value)))
      throw Error('备份中的 '+key+' 数据结构无效');
  }
  const messageIds=new Set();
  for(const m of data.messages){
    if(!m||typeof m.id!=='string'||!m.id)throw Error('备份中存在无效消息 ID');
    if(messageIds.has(m.id))throw Error('备份中存在重复消息 ID');
    messageIds.add(m.id);
  }
  const records=Array.isArray(data.meetings)?data.meetings:[];
  for(const m of records){
    if(!m||typeof m!=='object')throw Error('见面归档数据结构无效');
    const ids=Array.isArray(m.message_ids)?m.message_ids:[];
    if(ids.some(id=>!messageIds.has(id)))warnings.push('有见面归档的原始消息来源缺失，不能证明该场完整');
    else if(Array.isArray(m.entries)&&m.entries.length&&!ids.length)
      warnings.push('有见面归档缺少关联消息 ID，请谨慎确认完整性');
  }
  const needed=new Set();
  for(const m of data.messages){
    if(m.photo_kind!=='gallery'||m.recalled||m.engine==='recalled')continue;
    if(typeof m.photo_ref!=='string'||!m.photo_ref)throw Error('有照片消息缺少照片引用');
    needed.add(m.photo_ref);
  }
  for(const world of Object.values(data.square||{}))for(const post of Array.isArray(world?.posts)?world.posts:[])for(const photo of Array.isArray(post?.photos)?post.photos:[]){if(photo?.kind!=='gallery')continue;if(typeof photo.ref!=='string'||!photo.ref)throw Error('广场照片缺少照片引用');needed.add(photo.ref);}
  const photoBundle=Object.prototype.hasOwnProperty.call(pack,'chatPhotoFiles');
  const files=photoBundle?pack.chatPhotoFiles:[];
  if(photoBundle&&!Array.isArray(files))throw Error('照片备份格式无效');
  const available=new Set();
  for(const row of files){
    if(!row||typeof row.ref!=='string'||!row.ref||
       typeof row.data!=='string'||row.data.length>1500000||
       !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(row.data))
      throw Error('照片备份数据无效，不能确认照片可恢复');
    if(available.has(row.ref))throw Error('发现重复的照片引用');
    available.add(row.ref);
  }
  if([...needed].some(ref=>!available.has(ref)))
    throw Error('备份缺少聊天照片，不能作为完整照片备份');
  if(files.length>needed.size)
    warnings.push('照片包内有未被当前消息引用的附件，恢复时可能不会重新关联');
  if(!photoBundle)warnings.push('这份文件没有独立照片包；若曾发送真实照片，请使用“导出完整存档”');
  const byDateTotal=store=>Object.values(store||{}).reduce((n,item)=>n+
    Object.keys(item?.byDate&&typeof item.byDate==='object'?item.byDate:{}).length,0);
  const counts={
    profiles:data.profiles.length,messages:data.messages.length,
    meetings:records.length,memories:Array.isArray(data.episodicMemories)?data.episodicMemories.length:0,
    diaries:byDateTotal(data.diaries),surveillanceDays:byDateTotal(data.surveillance),
    photoRefs:needed.size,photoFiles:files.length
  };
  // The actual restoration path also limits the unpacked non-photo JSON to
  // 20 MiB. Apply the same restriction without writing a single byte.
  const {chatPhotoFiles:omitted,...meta}=pack;
  if(JSON.stringify(meta).length>20*1024*1024)
    throw Error('照片以外的存档超过 20 MB，当前恢复程序无法安全处理');
  return {ok:true,photoBundle,counts,warnings};
}
async function verifyBackupFiles(fileList){
  const files=Array.from(fileList||[]);
  if(files.length<1||files.length>2){toast('请选择一份或两份备份 JSON 核对');return;}
  try{
    const checked=[];
    for(const file of files){
      if(file.size>100*1024*1024)throw Error('备份文件超过 100 MB 上限');
      const bytes=await file.arrayBuffer();
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      const inspection=inspectParallelBackupFile(raw);
      let digest='';
      if(globalThis.crypto?.subtle){
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        digest=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');
      }
      checked.push({name:file.name,size:file.size,digest,inspection});
    }
    const same=checked.length===2&&checked.every(x=>x.digest)&&checked[0].digest===checked[1].digest;
    const compare=checked.length===1?'只检查了 1 份文件。还需在另一个位置留存第二份，再一起核对。':
      (!checked.every(x=>x.digest)?'浏览器不支持 SHA-256 核对，无法确认两份字节相同。':
       same?'两份文件的 SHA-256 一致（内容逐字节相同的强校验）。':
       '两份文件的 SHA-256 不同！请从同一份导出文件复制两份后重新核对。');
    const rows=checked.map((x,i)=>{
      const c=x.inspection.counts,warning=x.inspection.warnings;
      const items='Profile '+c.profiles+' · 消息 '+c.messages+' · 见面 '+c.meetings+
        ' · 记忆 '+c.memories+' · 日记 '+c.diaries+' · 监控日期 '+c.surveillanceDays+
        ' · 真实照片引用 '+c.photoRefs+' / 文件 '+c.photoFiles;
      return '<p><b>第 '+(i+1)+' 份：'+esc(x.name)+'</b>（'+(x.size/1024/1024).toFixed(2)+' MB）<br>'+esc(items)+
        (warning.length?'<br><span class="subtle">'+warning.map(esc).join('；')+'</span>':'')+'</p>';
    }).join('');
    modal('<div class="kicker">BACKUP PREFLIGHT · READ ONLY</div><h2>备份只读核验</h2>'+
      rows+'<p><b>'+esc(compare)+'</b></p>'+
      '<p class="caption">这里只检查所选文件的格式、引用与两份文件的一致性，不上传、不恢复、不修改现有存档。'+
      '无法仅凭备份文件证明手机原始存档没有缺漏，也不能替代另一个独立位置的保存。</p>');
  }catch(error){
    modal('<div class="kicker">BACKUP PREFLIGHT · READ ONLY</div><h2>备份检查未通过</h2>'+
      '<p>'+esc(String(error?.message||error))+'</p>'+
      '<p class="caption">现有存档未被修改。请重新从终端导出完整存档，先不要执行恢复或迁移。</p>');
  }
}
function renderPortableBackup(){const storage=globalThis.ParallelOffline.storageStatus?.();return `<div class="terminal-card"><div class="kicker">LOCAL DATA</div><h3>存档备份</h3>${storage?`<p class="caption">主存档：${storage.mode==='indexeddb'?'IndexedDB 数据库':'旧版 localStorage'} · ${Math.round(storage.bytes/1024)} KiB（未压缩字符数估算）</p>${storage.error?`<div class="notice">${esc(storage.error)}</div>`:''}<div class="inline-row"><button type="button" class="btn soft" data-action="upgrade-main-storage" ${storage.mode==='indexeddb'||!storage.can_migrate?'disabled':''}>迁移至 IndexedDB</button>${storage.error?'<button type="button" class="btn soft" data-action="retry-main-storage">重试保存</button>':''}${storage.mode==='indexeddb'?'<button type="button" class="btn ghost" data-action="export-legacy-storage">导出迁移前文字快照</button>':''}</div>`:''}<p class="caption">单 HTML 版把聊天和 Profile 存在当前浏览器中。移动文件或清理浏览器数据可能导致存档丢失。建议先导出一份完整备份，再复制到两个不同的安全位置，使用「只读核验两份备份」核对相同文件的 SHA-256。此核验不会覆盖当前存档。完整备份包含真实照片，请妥善保管；不包含 API Key 与生成日志。</p>${globalThis.ParallelOffline.storageAvailable?'':`<div class="notice" style="margin:12px 0">当前浏览器禁止本地持久化，刷新页面后存档可能消失。请在结束前导出备份。</div>`}<div class="inline-row" style="margin-top:14px"><button type="button" class="btn soft" data-action="export-backup">${I('book')} 导出完整存档 JSON</button><button type="button" class="btn ghost" data-action="export-text-backup">仅导出文字存档</button><label class="btn soft file-upload">只读核验两份备份<input type="file" id="portable-backup-check" accept=".json,application/json" multiple></label><label class="btn soft file-upload">${I('refresh')} 恢复存档<input type="file" id="portable-restore" accept=".json,application/json"></label></div></div>`}
async function exportBackup(textOnly=false){try{const raw=textOnly?globalThis.ParallelOffline.exportData():await globalThis.ParallelOffline.exportDataWithPhotos(),blob=new Blob([raw],{type:'application/json'}),href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='Parallel_Backup_'+localDateStr()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);toast(textOnly?'文字存档已导出，不包含真实照片':'完整存档已导出（含照片，不含 API Key）')}catch(e){toast('导出失败：'+e.message)}}
let pendingBackupRestore=null,backupReadSeq=0,backupRestoreBusy=false;
async function importBackup(file){
  if(!file||backupRestoreBusy)return;
  pendingBackupRestore=null;
  const readSeq=++backupReadSeq,priorModal=modalRequestSeq;
  const current=()=>readSeq===backupReadSeq&&priorModal===modalRequestSeq&&state.tab==='terminal';
  try{
    const raw=await file.text();
    if(!current())return;
    const counts=globalThis.ParallelOffline.inspectBackupPhotoRestore(raw);
    const textOnly=counts.missingChatPhotos+counts.missingSquarePhotos>0;
    const name='<b>'+esc(file.name)+'</b>';
    const cancel='<button class="btn ghost" data-action="close-modal">取消</button>';
    if(textOnly){
      modal('<h2>备份缺少照片</h2><p>'+name+' 缺少 '+counts.missingChatPhotos+' 条聊天照片、'+counts.missingSquarePhotos+' 张广场照片。当前存档未改动。</p><p>「仅恢复文字」会覆盖当前存档，保留聊天和广场文字，但不会恢复此备份的任何真实照片（共 '+counts.chatPhotos+' 条聊天照片、'+counts.squarePhotos+' 张广场照片）。建议先导出当前的完整备份。</p>',cancel+'<button type="button" class="btn danger" data-action="confirm-restore-text-backup">仅恢复文字并覆盖</button>');
    }else{
      modal('<h2>恢复存档确认</h2><p>这将用备份文件 '+name+' 覆盖当前存档。确定继续吗？</p>',cancel+'<button type="button" class="btn primary" data-action="confirm-restore-backup">确认恢复</button>');
    }
    pendingBackupRestore={raw,textOnly,seq:modalRequestSeq};
  }catch(e){if(current())toast('读取备份失败：'+e.message);}
}
async function confirmRestoreBackup(textOnly=false){
  const job=pendingBackupRestore;
  if(!job||job.seq!==modalRequestSeq||textOnly!==job.textOnly||backupRestoreBusy)return;
  backupRestoreBusy=true;pendingBackupRestore=null;
  const buttons=[...document.querySelectorAll('#modal-overlay button')];buttons.forEach(b=>b.disabled=true);
  try{
    const r=await globalThis.ParallelOffline.importDataWithPhotos(job.raw,{textOnly});
    chatPhotoCache.clear();chatReadingViews.clear();chatScrollEvents?.abort();chatResizeObserver?.disconnect();trackedChatBody=null;chatScrollState=null;closeModal();state.activeId='';state.profileDraft=null;state.threadId='';state.renderedThreadId='';loadedThreadPair='';typingRequests.clear();bubbleRevealPair='';state.draftInputs={};discoverDecks.clear();discoverRequests.clear();discoverAllSources.clear();state.candidates=[];state.deckIndex=0;state.threads=[];state.messages=[];await bootstrap();
    toast(`已${textOnly?'仅恢复文字：':'恢复 '}${r.profiles} 个 Profile、${r.messages} 条消息${textOnly?'，照片未导入':'，请重新填写 API Key'}`);
  }catch(e){
    if(job.seq===modalRequestSeq)pendingBackupRestore=job;
    toast('恢复失败：'+e.message);
  }finally{backupRestoreBusy=false;buttons.forEach(b=>b.disabled=false);}
}

const modelPickerConfig={
  chat:{input:'api-model',url:'api-url',key:'api-key',settingUrl:'base_url',hasKey:'has_key',route:'/models',label:'聊天模型'},
  image:{input:'api-image-model',url:'api-image-url',key:'api-image-key',settingUrl:'image_base_url',hasKey:'has_image_key',route:'/image-models',label:'图片模型'}
};
const modelPickerCache={chat:null,image:null};
const modelPickerManual={chat:false,image:false};
const modelPickerRequests={chat:0,image:0};
function normalizeModelIds(values){return [...new Set((Array.isArray(values)?values:[]).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()))];}
function filterModelIds(ids,query){const q=String(query||'').trim().toLowerCase();return q?ids.filter(x=>x.toLowerCase().includes(q)):ids;}
function savedModelConnection(kind){
  const c=modelPickerConfig[kind];
  if(!c)return false;
  return Boolean(state.settings[c.hasKey]&&$(''+c.url)?.value.trim()===(state.settings[c.settingUrl]||'')&&!$(c.key)?.value);
}
function availableModelIds(kind){
  const c=modelPickerConfig[kind],cache=modelPickerCache[kind];
  return c&&cache&&cache.url===state.settings[c.settingUrl]&&savedModelConnection(kind)?cache.ids:[];
}
function invalidateModelPicker(kind){modelPickerCache[kind]=null;modelPickerManual[kind]=false;++modelPickerRequests[kind];}
function syncModelPicker(kind){
  const c=modelPickerConfig[kind],field=$(c.input),ids=availableModelIds(kind);
  if(!field)return;
  const selectable=ids.length>0;
  field.readOnly=selectable&&!modelPickerManual[kind];
  if(field.readOnly){field.setAttribute('aria-haspopup','dialog');field.setAttribute('title','点击选择模型');}
  else{field.removeAttribute('aria-haspopup');field.removeAttribute('title');}
  const btn=$('model-picker-'+kind);
  if(btn){btn.hidden=!selectable;btn.disabled=!selectable;btn.textContent=selectable?'选择 ('+ids.length+')':'选择';}
}
function modelPickerRows(kind,query=''){
  const ids=filterModelIds(availableModelIds(kind),query);
  const current=$(modelPickerConfig[kind].input)?.value.trim();
  return ids.length?ids.map(id=>'<button type="button" class="model-picker-option'+(id===current?' selected':'')+'" data-action="pick-model" data-kind="'+kind+'" data-model="'+esc(id)+'"><span>'+esc(id)+'</span>'+(id===current?I('check'):'')+'</button>').join(''):'<p class="model-picker-empty">没有匹配的模型，可更换搜索词或手动输入 ID。</p>';
}
function openModelPicker(kind){
  const c=modelPickerConfig[kind],ids=availableModelIds(kind);
  if(!c||!ids.length)return;
  modelPickerManual[kind]=false;syncModelPicker(kind);
  modal('<div class="kicker">MODEL SELECTOR</div><h2>选择'+c.label+'</h2><p>共 '+ids.length+' 个模型，点击即可填入模型 ID。</p><div class="field"><label for="model-picker-search">搜索模型</label><input id="model-picker-search" type="search" autocomplete="off" placeholder="输入模型名称筛选" data-kind="'+kind+'"></div><div id="model-picker-options" class="model-picker-options">'+modelPickerRows(kind)+'</div>','<button type="button" class="btn ghost" data-action="manual-model" data-kind="'+kind+'">手动输入 ID</button><button type="button" class="btn soft" data-action="close-modal">关闭</button>');
  $('model-picker-search').addEventListener('input',e=>{$('model-picker-options').innerHTML=modelPickerRows(kind,e.target.value);});
}
function selectModelId(kind,id){
  const c=modelPickerConfig[kind],field=c&&$(c.input);
  if(!field||!availableModelIds(kind).includes(id))return;
  field.value=id;modelPickerManual[kind]=false;syncModelPicker(kind);closeModal();
}
function manualModelId(kind){
  const c=modelPickerConfig[kind],field=c&&$(c.input);
  if(!field)return;
  modelPickerManual[kind]=true;closeModal();syncModelPicker(kind);field.focus();
}
async function pullModelIds(kind){
  const c=modelPickerConfig[kind],field=$(c.input),form=$('api-settings-form');
  if(!savedModelConnection(kind)){toast('请先保存'+(kind==='image'?'图片 ':'')+'API 地址和密钥，再拉取模型');return;}
  const seq=++modelPickerRequests[kind],url=state.settings[c.settingUrl];
  const btn=document.querySelector('[data-action="'+(kind==='image'?'fetch-image-models':'fetch-models')+'"]');
  if(btn)btn.disabled=true;
  try{
    const r=await api(c.route);
    if(seq!==modelPickerRequests[kind]||state.settings[c.settingUrl]!==url)return;
    const ids=normalizeModelIds(r.models);
    modelPickerCache[kind]={url,ids};
    modelPickerManual[kind]=false;
    if(state.tab!=='terminal'||state.terminalTab!=='api'||$('api-settings-form')!==form||!savedModelConnection(kind))return;
    syncModelPicker(kind);
    if(!ids.length){toast('接口没有返回模型列表，可手动输入模型 ID');return;}
    openModelPicker(kind);
  }catch(e){if(seq===modelPickerRequests[kind])toast(e.message);}
  finally{if(btn&&btn.isConnected)btn.disabled=false;}
}
function bindModelPickers(){
  for(const kind of ['chat','image']){
    const c=modelPickerConfig[kind],field=$(c.input);
    if(!field)continue;
    syncModelPicker(kind);
    field.addEventListener('keydown',e=>{if(field.readOnly&&['Enter',' ','ArrowDown'].includes(e.key)){e.preventDefault();openModelPicker(kind);}});
    for(const id of [c.url,c.key])$(id)?.addEventListener('input',()=>{syncModelPicker(kind);});
  }
}

const TASK_TOKEN_FIELDS=[["meeting","面对面小说",null],["surveillance","全天监控",8192],["diary","角色日记",4096],["bio","候选人物档案（每批）",8192],["match","匹配判断",1024],["first_message","首次匹配与重逢开场",1024],["proactive","主动联系",1024],["meeting_summary","见面摘要",1024],["archive","情节归档",4000],["photo","照片文字描写",1024],["translation","双语翻译（每批）",null],["chat_continue","聊天续写",null]];
function renderTaskTokenSettings(s){
  const overrides=s.task_max_tokens||{};
  const hint=(k,d)=>d===null?(k==='meeting'?'继承手机聊天上限':k==='translation'?'自动按译文批次计算':'自动（沿用原有续写上限）'):'默认 '+d;
  return `<details style="margin-top:18px"><summary>高级生成设置 · 按任务设置 Token 上限</summary><p class="caption">留空使用默认值或继承设置。仅控制单次生成上限，不是固定扣费；带推理模型的思考可能占用预算，供应商也可能另有限制。</p>${TASK_TOKEN_FIELDS.filter(([k])=>k!=='archive'||s.portable).map(([k,label,d])=>`<div class="field"><label for="api-task-tokens-${k}">${label}</label><input id="api-task-tokens-${k}" type="number" inputmode="numeric" min="100" max="32768" step="1" placeholder="${hint(k,d)}" value="${esc(overrides[k]??'')}"><span class="field-hint">${hint(k,d)} · 留空恢复默认</span></div>`).join('')}</details>`;
}
function readTaskTokenSettings(){
  const out={};
  for(const [k] of TASK_TOKEN_FIELDS){
    const field=$('api-task-tokens-'+k);if(!field)continue;
    const raw=field.value.trim();
    if(!raw){out[k]=null;continue;}
    const n=Number(raw);if(!Number.isInteger(n)||n<100||n>32768)throw Error('高级生成设置必须为 100–32768 的整数');
    out[k]=n;
  }
  return out;
}
function renderApiSettings(){const s=state.settings;const pmOff=(s.proactive_mode==='off');const autoTr=(s.auto_translate!==false);const langPref=['natural','zh','en','custom'].includes(s.character_language_pref)?s.character_language_pref:'natural';return `<form id="api-settings-form"><div class="terminal-card"><div class="kicker">CONNECTION</div><h3>连接到你的模型</h3><p class="caption">${globalThis.ParallelOffline?'单文件 HTML 版直接从浏览器调用 OpenAI-compatible API（需要供应商允许 CORS）。':'使用 OpenAI-compatible 接口。通过本机服务调用模型。'}</p><div class="field"><label>API Base URL</label><input id="api-url" autocomplete="off" type="url" placeholder="https://your-provider.example/v1" value="${esc(s.base_url||'')}"></div><div class="field"><label>API Key</label><input id="api-key" type="password" autocomplete="new-password" placeholder="${s.has_key?'已保存密钥（留空不更改）':'sk-...'}"><span class="field-hint">${globalThis.ParallelOffline?'密钥在当前浏览器存储中以明文保存，避免在共享设备使用；如需更安全的 API 代理，请使用服务器版。':'密钥只在本机服务端 data/connection.json 中保存（权限 0600），不要分享 data 文件夹。'}</span></div><div class="inline-row" style="margin-top:14px"><button type="button" class="btn soft" data-action="clear-key">${I('trash')} 删除已存密钥</button>${s.has_key?'<span class="pill">密钥已保存</span>':''}</div><div class="divider"></div><div class="field"><label>聊天模型 ID</label><div class="inline-row" style="align-items:stretch"><input id="api-model" data-action="model-field" data-kind="chat" autocomplete="off" placeholder="点击拉取，或直接填写模型名" value="${esc(s.model||'')}" style="flex:1;min-width:130px"><button id="model-picker-chat" type="button" class="btn soft model-picker-trigger" data-action="open-model-picker" data-kind="chat" hidden>选择</button><button type="button" class="btn soft" data-action="fetch-models">${I('refresh')} 拉取</button></div></div></div><div class="terminal-card"><div class="kicker">BILINGUAL CHAT · 语言与翻译</div><h3>语言与中文双语翻译</h3><p class="caption">角色默认使用原作语言。非中文原文与简体中文译文由同一次角色回复生成（译文仅作阅读辅助，不进入对话历史、Prompt 或记忆）。历史缺译文可手动补译。</p><div class="field"><label class="checkbox-label"><input id="api-auto-translate" type="checkbox" ${autoTr?'checked':''}> 同次回复附带中文译文（不另发翻译请求；关闭后新回复不要求译文）</label></div><div class="field"><label for="api-char-lang-pref">角色语言偏好</label><select id="api-char-lang-pref"><option value="natural" ${langPref==='natural'?'selected':''}>原作语言（默认 · 不跟随玩家语言）</option><option value="zh" ${langPref==='zh'?'selected':''}>中文（简体中文）</option><option value="en" ${langPref==='en'?'selected':''}>英语（English）</option><option value="custom" ${langPref==='custom'?'selected':''}>自定义语言</option></select></div><div class="field" id="api-char-lang-custom-wrap" ${langPref==='custom'?'':'hidden'}><label for="api-char-lang-custom">自定义语言名称</label><input id="api-char-lang-custom" maxlength="40" placeholder="例如：日语 / 法语 / 西班牙语" value="${esc(s.character_language_custom||'')}"></div></div><div class="terminal-card"><div class="kicker">PROACTIVE MESSAGES · 角色主动消息</div><h3>角色主动消息开关</h3><p class="caption">控制是否允许已匹配的角色主动给你发消息。</p><div class="field"><label for="api-proactive-mode">主动消息状态</label><select id="api-proactive-mode"><option value="daily" ${!pmOff?'selected':''}>开启</option><option value="off" ${pmOff?'selected':''}>关闭</option></select></div></div>${s.portable?`<div class="terminal-card"><div class="kicker">EPISODE ARCHIVE</div><h3>情节归档设置</h3><p class="caption">连续对话间隔超过三小时后归档，跨午夜不拆分。默认沿用主 AI，归档为独立请求，可能消耗额度。旧情节也会自动补齐，失败后退避重试。浏览器关闭时暂停，重新打开后自动继续。</p><div class="field"><label><input id="archive-enabled" type="checkbox" ${s.archive_enabled!==false?'checked':''}> 自动情节归档</label></div><div class="field"><label>归档 AI</label><select id="archive-mode"><option value="inherit" ${s.archive_mode!=='custom'?'selected':''}>跟随主 AI（默认）</option><option value="custom" ${s.archive_mode==='custom'?'selected':''}>独立归档 AI</option></select></div><details ${s.archive_mode==='custom'?'open':''}><summary>独立模型配置（选填）</summary><div class="field"><label>API Base URL</label><input id="archive-url" type="url" value="${esc(s.archive_base_url||'')}"></div><div class="field"><label>模型 ID</label><input id="archive-model" value="${esc(s.archive_model||'')}"></div><div class="field"><label>API Key</label><input id="archive-key" type="password" autocomplete="new-password" placeholder="${s.has_archive_key?'已保存（留空不更改）':'独立 API Key'}"></div></details></div>`:''}<div class="terminal-card"><div class="kicker">SAMPLING</div><h3>生成参数</h3><p class="caption">按模型能力调整；不是每家供应商都支持所有参数。</p><div class="range-line"><span>Temperature</span><b id="temp-output">${s.temperature??.85}</b></div><input class="range" id="api-temperature" type="range" min="0" max="2" step="0.05" value="${s.temperature??.85}"><div class="range-line" style="margin-top:19px"><span>Top P</span><b id="topp-output">${s.top_p??1}</b></div><input class="range" id="api-top-p" type="range" min="0.05" max="1" step="0.05" value="${s.top_p??1}"><div class="field" style="margin-top:18px"><label for="api-max-tokens">手机聊天 Max tokens</label><span class="field-hint">现有聊天预算（100–32768）；面对面默认继承，可在下方独立设置。上限不等于实际用量。</span><input id="api-max-tokens" type="number" min="100" max="32768" step="1" required value="${s.max_tokens||4096}"></div>${renderTaskTokenSettings(s)}</div><div class="terminal-card"><div class="kicker">PHOTO &amp; IMAGE AI</div><h3>角色照片呈现与图片生成 AI</h3><p class="caption">如果填写了下方图片生成 AI 的 API 链接、密钥与模型，发现页将调用该接口生成角色照片；如果留空未填写，则保持文字描写显示。</p><div class="field"><label>图片生成 API Base URL（选填）</label><input id="api-image-url" autocomplete="off" type="url" placeholder="https://your-image-provider.example/v1（留空则用文字呈现照片）" value="${esc(s.image_base_url||'')}"></div><div class="field"><label>图片生成 API Key（选填）</label><input id="api-image-key" type="password" autocomplete="new-password" placeholder="${s.has_image_key?'已保存图片密钥（留空不更改）':'sk-...（留空则用文字呈现照片）'}"><span class="field-hint">支持兼容 OpenAI <code>/images/generations</code> 接口的生图服务。不填则自动使用文字描写。</span></div><div class="inline-row" style="margin-top:14px"><button type="button" class="btn soft" data-action="clear-image-key">${I('trash')} 删除图片密钥</button><span class="pill">${s.image_mode==='live'?'已启用图片生成 AI':(s.has_image_key?'图片密钥已保存':'当前：文字照片呈现')}</span></div><div class="divider"></div><div class="field"><label>图片生成模型 ID（选填）</label><div class="inline-row" style="align-items:stretch"><input id="api-image-model" data-action="model-field" data-kind="image" autocomplete="off" placeholder="点击拉取，或直接填写生图模型名" value="${esc(s.image_model||'')}" style="flex:1;min-width:130px"><button id="model-picker-image" type="button" class="btn soft model-picker-trigger" data-action="open-model-picker" data-kind="image" hidden>选择</button><button type="button" class="btn soft" data-action="fetch-image-models">${I('refresh')} 拉取</button></div></div></div><button type="submit" class="btn primary" style="width:100%;padding:15px">${I('check')} 保存终端配置</button><div class="notice" style="margin-top:14px">演示模式使用已收录的角色目录、确定性的示例匹配和明显标注的演示回复。只有连接模型后才会调用真实 LLM 或生图接口。首次调用可能产生费用。${globalThis.ParallelOffline?'模型供应商需允许网页跨域请求（CORS），否则请运行 Python 服务版。':'模型调用由本机服务端发起。'}</div></form>`}
async function saveSettings(e){e.preventDefault();try{const data={base_url:$('api-url').value.trim(),model:$('api-model').value.trim(),proactive_mode:$('api-proactive-mode')?.value||'daily',auto_translate:$('api-auto-translate')?$('api-auto-translate').checked:true,character_language_pref:$('api-char-lang-pref')?.value||'natural',character_language_custom:$('api-char-lang-custom')?.value.trim()||'',image_base_url:$('api-image-url').value.trim(),image_model:$('api-image-model').value.trim(),temperature:Number($('api-temperature').value),top_p:Number($('api-top-p').value),max_tokens:Number($('api-max-tokens').value),task_max_tokens:readTaskTokenSettings()};if($('archive-mode')){Object.assign(data,{archive_enabled:$('archive-enabled').checked,archive_mode:$('archive-mode').value,archive_base_url:$('archive-url').value.trim(),archive_model:$('archive-model').value.trim()});if($('archive-key').value)data.archive_api_key=$('archive-key').value;}if($('api-key').value)data.api_key=$('api-key').value;if($('api-image-key').value)data.image_api_key=$('api-image-key').value;const res=await api('/settings',data);if(data.api_key||res.settings.base_url!==state.settings.base_url)invalidateModelPicker('chat');if(data.image_api_key||res.settings.image_base_url!==state.settings.image_base_url)invalidateModelPicker('image');state.settings=res.settings;state.portraitFailed={};renderChrome();renderTerminal();toast('终端配置已保存')}catch(e){toast(e.message)}}
async function fetchModels(){return pullModelIds('chat');}
async function fetchImageModels(){return pullModelIds('image');}
function renderPresetDiagnosticsBox(mode,items){
  const diag=state.presetDiagnostics?.[mode]||(globalThis.ParallelOffline?.diagnosePresets?globalThis.ParallelOffline.diagnosePresets(mode):null);
  if(!diag)return '';
  const rb=diag.rolesBreakdown||{system:0,user:0,assistant:0};
  const warnList=Array.isArray(diag.warnings)?diag.warnings:[];
  return `<div class="preset-diag-card" id="preset-diag-box">
    <div class="preset-diag-head">
      <div>
        <div class="kicker">PRESET DIAGNOSTICS · 预设编译与冲突诊断</div>
        <h4>${mode==='meeting'?'面对面小说模式':mode==='call'?'语音通话模式':'手机聊天模式'} · 已启用 ${diag.enabledCount}/${diag.totalCount} 条（共 ${diag.totalEnabledChars} 字符）</h4>
      </div>
      <span class="preset-badge ${diag.enabledCount>0?'ok':'warn'}">${diag.enabledCount>0?'编译就绪':'无启用条目'}</span>
    </div>
    <div class="preset-diag-chips">
      <span class="preset-chip">System: ${rb.system||0}</span>
      <span class="preset-chip">User: ${rb.user||0}</span>
      <span class="preset-chip">Assistant: ${rb.assistant||0}</span>
      ${mode==='meeting'?`<span class="preset-chip ${diag.hasCotCheck?'active':''}">COT 连续性自检: ${diag.hasCotCheck?'已启用':'未启用'}</span>`:''}
      ${mode==='meeting'?`<span class="preset-chip ${diag.hasBottomPledge?'active':''}">Assistant 底部誓约: ${diag.hasBottomPledge?'已后置生效':'未启用'}</span>`:''}
      ${mode==='meeting'&&diag.styleGroupTotal>0?`<span class="preset-chip ${diag.enabledStyleCount===1?'active':'warn'}">文风（单选）: ${diag.enabledStyleCount===1?esc(diag.enabledStyleNames[0]):(diag.enabledStyleCount===0?'未选':'多选('+diag.enabledStyleCount+')')}</span>`:''}
    </div>
    ${warnList.length?`<div class="preset-diag-warnings">${warnList.map(w=>`<div class="preset-diag-warn"><span>${esc(w.message)}</span></div>`).join('')}
      <div class="inline-row" style="margin-top:8px">
        ${diag.defaultAndCustomCoexist?`<button type="button" class="btn soft" data-action="preset-disable-defaults">停用默认条目（仅保留导入预设）</button>`:''}
        ${diag.duplicateCount>0?`<button type="button" class="btn soft" data-action="preset-deduplicate">清理重复条目（移除 ${diag.duplicateCount} 条重复项）</button>`:''}
      </div>
    </div>`:`<p class="caption" style="margin-top:6px">当前模式预设结构正常，未检测到默认条目冲突、重复导入或文风单选冲突。</p>`}
  </div>`;
}

function getPresetGroupName(p){
  const stored=String(p?.group||'').trim();
  if(stored)return stored;
  const name=String(p?.name||'');
  const separator=name.indexOf(' / ');
  return separator>0?name.slice(0,separator).trim()||'未分组':'未分组';
}
function getPresetDisplayName(p,group){
  const raw=String(p?.name||'');
  for(const separator of [' / ',' ／ ']){
    const prefix=group+separator;
    if(group!=='未分组'&&raw.startsWith(prefix))return raw.slice(prefix.length).trim()||raw;
  }
  return raw;
}
function getPresetGroupRuns(items){
  // Contiguous groups keep the exact original global injection order (including
  // unusual imported configurations that interleave the same group).
  const runs=[];
  items.forEach((p,i)=>{
    const group=getPresetGroupName(p);
    const last=runs.at(-1);
    if(last&&last.name===group)last.rows.push({preset:p,index:i});
    else runs.push({name:group,rows:[{preset:p,index:i}]});
  });
  return runs;
}
const presetGroupStateKey=(mode,group)=>JSON.stringify([mode,group]);
function renderPresetRow(p,index,total,group){
  const content=String(p.content||'');
  return `<div class="preset-row ${p.enabled?'is-enabled':'is-disabled'}">
    <div class="preset-order">
      <button type="button" class="icon-btn" title="上移" aria-label="上移 ${esc(p.name)}" data-action="move-preset" data-id="${esc(p.id)}" data-dir="-1" ${index===0?'disabled':''}>${I('up')}</button>
      <button type="button" class="icon-btn" title="下移" aria-label="下移 ${esc(p.name)}" data-action="move-preset" data-id="${esc(p.id)}" data-dir="1" ${index===total-1?'disabled':''}>${I('down')}</button>
    </div>
    <div class="preset-text">
      <div class="preset-title-line"><strong><span class="preset-seq">#${index+1}</span> ${esc(getPresetDisplayName(p,group))}</strong></div>
      <div class="preset-row-tags"><span class="preset-role-tag role-${esc(p.role)}">${esc(p.role)}</span><span class="preset-state-tag ${p.enabled?'on':'off'}">${p.enabled?'启用中':'已禁用'}</span></div>
      <small>${content.length} 字符 · ${esc(content.replace(/\s+/g,' ').slice(0,75))}${content.length>75?'…':''}</small>
    </div>
    <button type="button" class="icon-btn preset-edit-btn" title="编辑" aria-label="编辑 ${esc(p.name)}" data-action="edit-preset" data-id="${esc(p.id)}">${I('edit')}</button>
    <button type="button" class="toggle ${p.enabled?'on':''}" title="${p.enabled?'禁用':'启用'}" aria-label="${p.enabled?'禁用':'启用'} ${esc(p.name)}" aria-pressed="${p.enabled?'true':'false'}" data-action="toggle-preset" data-id="${esc(p.id)}"></button>
  </div>`;
}
function renderPresetGroup(run,mode,total){
  const active=run.rows.filter(row=>row.preset.enabled).length;
  const collapsed=state.collapsedPresetGroups.has(presetGroupStateKey(mode,run.name));
  const panelId='preset-group-'+mode+'-'+run.rows[0].index;
  return `<section class="preset-group-section ${collapsed?'is-collapsed':''}">
    <button type="button" class="preset-group-header" data-action="preset-group-toggle" data-group="${esc(run.name)}" aria-expanded="${!collapsed}" aria-controls="${esc(panelId)}">
      <span class="preset-group-head-main"><span class="preset-group-name">${esc(run.name)}</span><span class="preset-group-subtitle">${run.rows.length} 个条目 · ${active} 个启用</span></span>
      <span class="preset-group-chevron" aria-hidden="true">${I('down')}</span>
    </button>
    <div class="preset-group-body" id="${esc(panelId)}" ${collapsed?'hidden':''}>${run.rows.map(row=>renderPresetRow(row.preset,row.index,total,run.name)).join('')}</div>
  </section>`;
}
function setPresetGroupCollapsed(group,collapsed,persist=true){
  const key=presetGroupStateKey(state.presetMode,group);
  if(collapsed)state.collapsedPresetGroups.add(key);else state.collapsedPresetGroups.delete(key);
  document.querySelectorAll('.preset-group-header').forEach(button=>{
    if(button.dataset.group!==group)return;
    const section=button.closest('.preset-group-section');
    if(!section)return;
    section.classList.toggle('is-collapsed',collapsed);
    button.setAttribute('aria-expanded',String(!collapsed));
    const body=section.querySelector('.preset-group-body');
    if(body)body.hidden=collapsed;
  });
  if(persist)saveCollapsedPresetGroups();
}
function setAllPresetGroupsCollapsed(collapsed){
  const groups=new Set([...document.querySelectorAll('.preset-group-header')].map(x=>x.dataset.group));
  for(const group of groups)setPresetGroupCollapsed(group,collapsed,false);
  saveCollapsedPresetGroups();
}
function renderPresets(){
  const items=state.presets.filter(x=>x.mode===state.presetMode).sort((a,b)=>a.sort_order-b.sort_order);
  const groups=getPresetGroupRuns(items);
  return `<div class="terminal-card preset-editor">
    <div class="kicker">TEXT PRESETS</div>
    <h3>Prompt 条目管理</h3>
    <p class="caption">内置 Dogtopia V2.0 · 模拟通话沿用手机聊天的人物和语言风格，通话格式独立。旧通话条目保留在存档中，不再启用。</p>
    <div class="terminal-tabs">
      <button class="terminal-tab ${state.presetMode==='chat'?'active':''}" data-action="preset-mode" data-mode="chat">手机聊天</button>
      <button class="terminal-tab ${state.presetMode==='meeting'?'active':''}" data-action="preset-mode" data-mode="meeting">面对面小说</button>
    </div>
    ${renderPresetDiagnosticsBox(state.presetMode,items)}
    <div class="preset-toolbar"><span class="caption">${items.length} 个 Prompt 条目 · ${items.filter(x=>x.enabled).length} 个启用 · ${items.filter(x=>!x.enabled).length} 个禁用</span><button type="button" class="btn soft" data-action="add-preset">${I('plus')} 添加条目</button></div>
    <div class="inline-row preset-import-actions"><button type="button" class="btn soft" data-action="export-preset" data-scope="current">${I('book')} 导出当前模式</button><button type="button" class="btn soft" data-action="export-preset" data-scope="all">${I('book')} 导出全部</button><label class="btn soft file-upload">${I('plus')} 导入 JSON<input id="preset-import-file" type="file" accept=".json,application/json"></label><button type="button" class="btn soft" data-action="preset-restore">恢复当前模式默认预设</button></div>
    <p class="caption">支持 Parallel 与 Elsewhere 自有预设 JSON，完整保留条目分组、角色、启停状态及实际顺序。</p>
    ${groups.length?`<div class="preset-group-tools"><span class="caption">${groups.length} 个编组 · 点击标题展开或收起</span><div class="preset-group-tool-actions"><button type="button" class="btn ghost" data-action="preset-groups-expand">全部展开</button><button type="button" class="btn ghost" data-action="preset-groups-collapse">全部收起</button></div></div>`:''}
    <div class="preset-list preset-group-list">${groups.map(group=>renderPresetGroup(group,state.presetMode,items.length)).join('')}</div>
  </div>
  <div class="terminal-card"><h3>预设与职责边界说明</h3><p class="caption">Parallel 提供原作身份、玩家 Profile、关系记忆、场景与历史；预设控制文风、视角、连续性等。编辑或启停后下次生成生效，编组折叠只影响显示。</p></div>`;
}
function tokenCountOrNull(v){if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isSafeInteger(n)&&n>=0?n:null}
function requestTokenUsage(log){
 const u=log?.usage||{},input=tokenCountOrNull(u.prompt_tokens),output=tokenCountOrNull(u.completion_tokens),reported=tokenCountOrNull(u.total_tokens);
 const valid=[input,output,reported].some(x=>x!==null&&x>0),verifiedTotal=reported!==null&&reported>0?reported:null,total=valid?(verifiedTotal??(input!==null&&output!==null?input+output:null)):null;
 return {input:valid?input:null,output:valid?output:null,total,reasoning:valid?tokenCountOrNull(u.reasoning_tokens):null,source:!valid?'missing':verifiedTotal!==null?'provider':total!==null?'sum':'partial',hasUsage:valid};
}
function requestTextLength(log){
 const msgs=log?.request_payload?.messages;if(!Array.isArray(msgs))return null;
 const size=x=>typeof x==='string'?x.length:Array.isArray(x)?x.reduce((n,a)=>n+size(a),0):x&&typeof x==='object'&&typeof x.text==='string'?x.text.length:0;
 return msgs.reduce((n,m)=>n+size(m?.content),0);
}
// A local text estimate, not a model tokenizer or a billing calculation.
function estimateRequestLogText(content){
 const parts=typeof content==='string'?[content]:Array.isArray(content)&&content.length&&content.every(p=>p?.type==='text'&&typeof p.text==='string')?content.map(p=>p.text):null;
 if(!parts||parts.some(text=>text.includes('***REDACTED***')))return null;
 const encoder=new TextEncoder(),eastAsian=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
 return parts.reduce((n,text)=>{
   let units=0;
   const remaining=text.replace(eastAsian,()=>{units++;return ''});
   return n+Math.ceil(units*1.2+encoder.encode(remaining).length/4);
 },0);
}
function requestTokenEstimates(log,u=requestTokenUsage(log)){
 const unknown={input:null,output:null,total:null};
 if(log?.error||log?.status==='error'||log?.storage_warning)return unknown;
 const payload=log?.request_payload,choices=log?.raw_response?.choices;
 const sumParts=(rows,get)=>{
   if(!Array.isArray(rows)||!rows.length)return null;
   let total=0;
   for(const row of rows){const n=get(row);if(n===null)return null;total+=n}
   return total>0?total:null;
 };
 const plainText=m=>!m||m.tool_calls||m.function_call||m.refusal||m.audio?null:estimateRequestLogText(m.content);
 const input=u.input===null&&!payload?.tools&&!payload?.functions?sumParts(payload?.messages,plainText):null;
 const output=u.output===null?sumParts(choices,c=>c?.error||['tool_calls','function_call','content_filter'].includes(c?.finish_reason)?null:plainText(c?.message)):null;
 // Never add an estimate to a reported value or to a partially unavailable request.
 return {input,output,total:u.total===null&&input!==null&&output!==null?input+output:null};
}
function requestTokenLabel(reported,estimated){
 const format=n=>n.toLocaleString('en-US');
 return reported!==null?format(reported):estimated!==null?format(estimated)+'（估算）':'—';
}
function renderTokenUsagePanel(logs){
 const f=n=>n===null?'—':Number(n).toLocaleString('en-US');
 const rows=logs.map(log=>{const u=requestTokenUsage(log);return {log,u,estimate:requestTokenEstimates(log,u),chars:requestTextLength(log)}});
 const counted=rows.filter(x=>x.u.total!==null),ins=rows.filter(x=>x.u.input!==null),outs=rows.filter(x=>x.u.output!==null);
 const sum=(arr,k)=>arr.reduce((n,x)=>n+x.u[k],0),missing=rows.filter(x=>!x.u.hasUsage).length;
 const stat=(label,n,sub)=>`<div class="token-summary"><small>${label}</small><strong>${f(n)}</strong><span>${sub}</span></div>`;
 const modeName=m=>m==='parallel_story'?'平行世界':m==='meeting'?'面对面':m==='chat'?'手机聊天':m==='translation'?'翻译':m==='json'?'结构化任务':m||'其他请求';
 const list=rows.map(({log,u,estimate,chars})=>{
   const dt=new Date(log.created_at||''),time=!Number.isNaN(dt.getTime())?dt.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):String(log.created_at||'未知时间').slice(0,19);
   const note=u.source==='provider'?'接口 usage 已报告':u.source==='sum'?'输入和输出相加':u.source==='partial'?'部分统计':'未返回有效 usage（或返回全零占位），无法确认扣费';
   const value=k=>requestTokenLabel(u[k],estimate[k]);
   return `<article class="token-request-row ${log.error?'token-request-error':''}">
     <div class="token-request-head"><div><span class="preset-badge ${log.mode==='meeting'?'ok':''}">${esc(modeName(log.mode))}</span> <strong>${esc(log.entry_point||'request')}</strong> <span class="caption">${esc(time)}</span></div><span class="preset-badge ${log.error?'danger':'ok'}">${log.error?'请求失败':'已返回'}</span></div>
     <div class="token-request-ident">${esc(log.character_name||log.profile_name||'—')} · ${esc(log.model||'未知模型')}</div>
     <div class="token-request-values"><span>输入 <b>${value('input')}</b></span><span>输出 <b>${value('output')}</b></span><span>总计 <b>${value('total')}</b></span>${u.reasoning!==null&&u.reasoning>0?`<span>其中思考 <b>${f(u.reasoning)}</b></span>`:''}</div>
     <div class="token-request-footer"><span>${esc(note)}${chars===null?'':` · 发送文本 ${f(chars)} 字符（不是 Token）`}</span><button type="button" class="btn soft" data-action="open-token-request-log" data-id="${esc(log.id)}">查看请求详情</button></div>
   </article>`;
 }).join('');
 return `<div class="token-usage-panel"><div class="kicker">TOKEN USAGE · PER REQUEST</div><h3>每次 Request 的 Token 用量</h3>
 <p class="caption">只统计当前筛选中保存的请求，不是全部历史账单。「估算」只算现有日志中的文字，不发额外请求，不计入上方实报汇总。</p>
 <div class="token-summary-grid">
   ${stat('实报总 Token',counted.length?sum(counted,'total'):null,counted.length+' / '+rows.length+' 条可汇总')}
   ${stat('已报告输入',ins.length?sum(ins,'input'):null,ins.length+' 条有效')}
   ${stat('已报告输出',outs.length?sum(outs,'output'):null,outs.length+' 条有效')}
   ${stat('无法核实',missing,'缺失 / 全零占位')}
 </div>
 ${rows.length?`<div class="token-request-list">${list}</div>`:'<div class="notice">暂无请求记录。请开启调试记录并发送一次请求。</div>'}
 <p class="caption">失败、超时和重试仍可能计费；没有 usage 不能判断实际扣费。思考 Token 通常已计入输出，不重复相加。日志最多保留 40 条 / 4 MiB；关闭调试记录后不会补录。</p></div>`;
}

function renderSystemLogs(){
  const filter=state.logFilterMode||'all';
  const allLogs=Array.isArray(state.systemLogs)?state.systemLogs:[];
  const logs=filter==='all'?allLogs:allLogs.filter(x=>x.mode===filter);
  return `<div class="terminal-card">
    <div class="kicker">GENERATION LOGS · 终端生成诊断日志</div>
    <div class="preset-diag-head" style="margin-bottom:8px">
      <div>
        <h3>模型调用与预设注入日志</h3>
        <p class="caption">记录实际请求与模型回复，仅用于本地调试，不参与角色记忆。日志与正式存档隔离，最多40条且不超过4 MiB。${state.logStorage==='indexeddb'?'独立 IndexedDB 存储。':'当前为会话内存存储，刷新或重启后可能清空。'}</p>
      </div>
      <div class="inline-row">
        <button type="button" class="btn ${state.logEnabled===false?'soft':'primary'}" data-action="toggle-system-logs">${state.logEnabled===false?'开启调试记录':'关闭调试记录'}</button>
        <button type="button" class="btn soft" data-action="refresh-system-logs">${I('refresh')} 刷新</button>
        <button type="button" class="btn danger" data-action="clear-system-logs" ${allLogs.length?'':'disabled'}>${I('trash')} 清空日志</button>
      </div>
    </div>
    <div class="terminal-tabs" style="margin-bottom:14px">
      <button class="terminal-tab ${filter==='all'?'active':''}" data-action="filter-system-logs" data-mode="all">全部 (${allLogs.length})</button>
      <button class="terminal-tab ${filter==='meeting'?'active':''}" data-action="filter-system-logs" data-mode="meeting">面对面小说 (${allLogs.filter(x=>x.mode==='meeting').length})</button>
      <button class="terminal-tab ${filter==='chat'?'active':''}" data-action="filter-system-logs" data-mode="chat">手机聊天 (${allLogs.filter(x=>x.mode==='chat').length})</button>
      <button class="terminal-tab ${filter==='translation'?'active':''}" data-action="filter-system-logs" data-mode="translation">双语翻译 (${allLogs.filter(x=>x.mode==='translation').length})</button>
    </div>
    <div class="token-layout-toggle" role="group" aria-label="日志查看方式"><button type="button" class="btn ${state.logLayout!=='diagnostics'?'primary':'soft'}" data-action="log-layout" data-layout="usage">Token 用量</button><button type="button" class="btn ${state.logLayout==='diagnostics'?'primary':'soft'}" data-action="log-layout" data-layout="diagnostics">诊断详情</button></div>
    ${state.logLayout!=='diagnostics'?renderTokenUsagePanel(logs):''}
    ${state.logLayout==='diagnostics'?(logs.length===0?`<div class="notice">暂无生成日志。当你在「消息」或「面对面小说」中触发模型回复后，这里会记录完整的请求 Payload、生效预设与模型原始响应。</div>`:`<div class="syslog-list">${logs.map((log,idx)=>{
      const isErr=Boolean(log.error);
      const isTrunc=Boolean(log.truncation_warning)||log.finish_reason==='length'||log.finish_reason==='max_tokens';
      const u=requestTokenUsage(log);
      const estimate=requestTokenEstimates(log,u),value=k=>requestTokenLabel(u[k],estimate[k]);
      const smp=log.sampling||{};
      const actList=Array.isArray(log.active_presets)?log.active_presets:[];
      const disList=Array.isArray(log.disabled_presets)?log.disabled_presets:[];
      const modeLabel=log.mode==='parallel_story'?'平行世界':log.mode==='meeting'?'面对面小说':(log.mode==='chat'?'手机聊天':(log.mode==='translation'?'双语翻译':(log.mode||'系统')));
      return `<div class="syslog-card ${isErr?'is-error':(isTrunc?'is-warn':'')}" id="syslog-${esc(log.id)}">
        <div class="syslog-head">
          <div class="syslog-title">
            <span class="preset-badge ${log.mode==='meeting'?'ok':''}">${esc(modeLabel)}</span>
            <strong>${esc(log.entry_point||log.mode||'request')}</strong>
            <span>${esc(log.profile_name||'—')} ↔ ${esc(log.character_name||'—')}</span>
            <small>${esc(String(log.created_at||'').replace('T',' ').slice(0,19))}</small>
          </div>
          <div class="inline-row">
            <span class="preset-badge ${isErr?'danger':(isTrunc?'warn':'ok')}">${isErr?'请求失败':(isTrunc?'截断 (finish='+esc(log.finish_reason)+')':'finish='+esc(log.finish_reason||'stop'))}</span>
            <button type="button" class="btn soft" style="padding:5px 9px;font-size:11px" data-action="copy-system-log" data-id="${esc(log.id)}">复制 JSON</button>
            <button type="button" class="icon-btn" title="删除此条日志" data-action="delete-system-log" data-id="${esc(log.id)}">${I('trash')}</button>
          </div>
        </div>
        ${log.storage_warning?`<div class="preset-diag-warn">${esc(log.storage_warning)}</div>`:''}
        ${log.truncation_warning?`<div class="preset-diag-warn" style="margin:8px 0"><span>${esc(log.truncation_warning)}</span></div>`:''}
        ${log.error?`<div class="preset-diag-warn" style="margin:8px 0"><span>错误信息：${esc(log.error)}</span></div>`:''}
        <div class="syslog-meta-grid">
          <div><small>模型 ID</small><b>${esc(log.model||'—')}</b></div>
          <div><small>采样参数</small><b>T=${smp.temperature??'—'} · P=${smp.top_p??'—'} · Max=${smp.max_tokens??'—'}</b></div>
          <div><small>生效预设</small><b>${log.active_preset_count??actList.length} 启用 / ${log.disabled_preset_count??disList.length} 禁用</b></div>
          <div><small>正文字数</small><b>原始 ${log.char_count_raw??0} 字 → 展示 ${log.char_count_parsed??0} 字</b></div>
          <div><small>Token 消耗</small><b>输入 ${value('input')} · 输出 ${value('output')}${u.reasoning?` (其中思考 ${u.reasoning})`:''} · 总计 ${value('total')}</b></div>
          <div><small>耗时与鉴权</small><b>${log.duration_ms??0} ms · ${esc(log.headers_masked?.Authorization||'Bearer ***')}</b></div>
        </div>
        <details class="syslog-details">
          <summary>查看生效预设条目 (${actList.length} 条启用 / ${disList.length} 条禁用)</summary>
          <div class="syslog-preset-box">
            <p class="caption" style="margin:0 0 6px"><b>已启用并注入本次请求的条目（按实际编译顺序）：</b></p>
            <div class="syslog-preset-tags">${actList.map((ap,i)=>`<span class="preset-chip active">#${i+1} [${esc(ap.role)}] ${esc(ap.name)} (${ap.chars}字)</span>`).join('')||'<span>无</span>'}</div>
            ${disList.length?`<p class="caption" style="margin:10px 0 6px"><b>已禁用且未参与本次生成的条目：</b></p><div class="syslog-preset-tags">${disList.map(dp=>`<span class="preset-chip">[${esc(dp.role)}] ${esc(dp.name)} (已禁用)</span>`).join('')}</div>`:''}
          </div>
        </details>
        <details class="syslog-details" ${idx===0?'open':''}>
          <summary>查看模型原始输出 vs 解析后展示文本 (${log.char_count_raw??0} 字 → ${log.char_count_parsed??0} 字)</summary>
          <div class="syslog-compare-grid">
            <div>
              <div class="caption"><b>模型原始返回文本 (Raw Content)</b></div>
              ${log.reasoning_content?`<pre class="syslog-pre" style="margin-bottom:6px;background:#F5EFE6">[思考链 Reasoning Content · ${log.reasoning_content.length} 字]\n${esc(log.reasoning_content)}</pre>`:''}
              <pre class="syslog-pre">${esc(log.raw_content||'（空）')}</pre>
            </div>
            <div>
              <div class="caption"><b>解析清洗后最终展示文本 (Parsed Content)</b></div>
              <pre class="syslog-pre">${esc(log.parsed_content||'（空）')}</pre>
            </div>
          </div>
        </details>
        <details class="syslog-details">
          <summary>查看实际发送的完整 Request Payload (${log.request_payload?.messages?.length||0} 条 messages)</summary>
          <pre class="syslog-pre">${esc(JSON.stringify(log.request_payload||{},null,2))}</pre>
        </details>
        <details class="syslog-details">
          <summary>查看模型原始返回 Raw Response JSON</summary>
          <pre class="syslog-pre">${esc(JSON.stringify(log.raw_response||{},null,2))}</pre>
        </details>
      </div>`;
    }).join('')}</div>`):''}
  </div>`;
}
async function refreshSystemLogs(){
  const d=await api('/system-logs').catch(()=>({logs:[]}));
  state.systemLogs=d.logs||[];state.logEnabled=d.enabled!==false;state.logStorage=d.storage||'session';
  if(state.tab==='terminal')renderTerminal();
}
function makePresetPackage(scope){
  const modes=scope==='current'?[state.presetMode]:['chat','meeting'].filter(m=>state.presets.some(p=>p.mode===m));
  const entries=state.presets.filter(p=>modes.includes(p.mode)).sort((a,b)=>modes.indexOf(a.mode)-modes.indexOf(b.mode)||a.sort_order-b.sort_order).map(p=>({mode:p.mode,name:p.name,role:p.role,enabled:!!p.enabled,content:p.content,sort_order:p.sort_order,...(p.group?{group:p.group}:{})}));
  if(!entries.length)throw Error('当前模式没有可导出的 Prompt 条目');
  return {format:'parallel-text-preset',schemaVersion:1,name:'Parallel 自定义文字预设',exportedAt:new Date().toISOString(),modes,entries};
}
function downloadJson(value,name){
  const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json;charset=utf-8'}),href=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=href;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);
}
function exportPreset(scope){const pack=makePresetPackage(scope);downloadJson(pack,'Parallel_Preset_'+(scope==='current'?state.presetMode:'all')+'_'+new Date().toISOString().slice(0,10)+'.json');toast('已导出 '+pack.entries.length+' 个预设条目，不包含账号、记忆或密钥')}
async function choosePresetImport(file){if(!file)return;
  try{if(file.size>4*1024*1024)throw Error('预设文件不能超过 4 MB');const pack=JSON.parse(await file.text());
    let desc='',importCount=pack?.entries?.length;if(pack?.format==='elsewhere-preset'&&pack.schemaVersion===1&&Array.isArray(pack.entries)&&pack.entries.length>0&&pack.entries.length<=200){
      const enCnt=pack.entries.filter(x=>x.enabled===true).length;
      const disCnt=pack.entries.length-enCnt;
      desc=`Elsewhere 自有预设 · 共 ${pack.entries.length} 个条目（${enCnt} 个启用、${disCnt} 个禁用）→ 导入至面对面小说模式`;
    }else if(pack?.format==='parallel-text-preset'&&pack.schemaVersion===1&&Array.isArray(pack.entries)&&Array.isArray(pack.modes)&&pack.entries.length>0&&pack.entries.length<=200){
      if(!pack.modes.length||new Set(pack.modes).size!==pack.modes.length||pack.modes.some(m=>!['chat','meeting','call'].includes(m)||!pack.entries.some(x=>x?.mode===m))||pack.entries.some(x=>!pack.modes.includes(x?.mode)))throw Error('预设模式或条目不匹配，未替换任何预设');
      const count=m=>pack.entries.filter(x=>x.mode===m).length;
      const omitCall=pack.modes.includes('call');
      if(omitCall&&pack.modes.length===1)throw Error('通话已沿用手机聊天预设，请导入手机聊天或面对面预设');
      desc=pack.modes.filter(m=>!omitCall||m!=='call').map(m=>(m==='chat'?'手机聊天':m==='call'?'语音通话':'面对面小说')+' '+count(m)+' 条').join('、');
      if(omitCall){
        desc+='；略过旧通话条目 '+count('call')+' 条';importCount-=count('call');
        pack.modes=pack.modes.filter(m=>m!=='call');
        pack.entries=pack.entries.filter(e=>e.mode!=='call');
      }
    }else throw Error('仅支持 Parallel 或 Elsewhere 自有预设 JSON');
    state.presetImportDraft=pack;
    modal(`<h2>导入文字预设</h2><p>文件：${esc(file.name)}</p><p>包含：${esc(desc)}</p><div class="notice"><b>推荐使用「替换涉及模式」</b>：将完整替换为新预设的 ${importCount} 个条目，避免与系统默认条目叠加冲突。<br>「追加导入」会保留当前已有条目并在末尾追加。不会修改原始 JSON 文件，也不会影响聊天或 API 设置。</div>`,`<button class="btn ghost" data-action="close-modal">取消</button><button class="btn soft" data-action="apply-preset-import" data-how="append">追加导入</button><button class="btn primary" data-action="apply-preset-import" data-how="replace">替换涉及模式（推荐）</button>`);
  }catch(e){state.presetImportDraft=null;toast('导入文件无效：'+e.message)}
}
async function applyPresetImport(how){
  const pack=state.presetImportDraft;if(!pack)throw Error('请重新选择预设文件');
  const isElsewhere=pack.format==='elsewhere-preset';
  const result=await api('/preset-import',{import_mode:how,preset:pack});state.presetImportDraft=null;if(isElsewhere)state.presetMode='meeting';else if(result.modes?.length===1)state.presetMode=result.modes[0];closeModal();await refreshPresets();toast(`成功导入 ${result.imported} 个 Prompt 条目（${how==='replace'?'已替换目标模式':'已追加'}）${result.omitted_modes?.includes('call')?'，已略过语音通话预设':''}`);
}
async function refreshPresets(){const view=$('view');const previousScroll=state.tab==='terminal'&&state.terminalTab==='presets'?(view?.scrollTop??null):null;const d=await api('/presets');state.presets=d.entries||[];state.presetDiagnostics=d.diagnostics||{};renderTerminal();if(previousScroll!==null&&$('view'))$('view').scrollTop=previousScroll;}

function editPresetModal(p){
  const item=p||{id:'',name:'新 Prompt 条目',group:'',role:'system',enabled:true,content:'',mode:state.presetMode};
  const groups=[...new Set(state.presets.filter(x=>x.mode===state.presetMode).map(getPresetGroupName).filter(g=>g!=='未分组'))];
  const html=`<h2>${p?'编辑 Prompt':'新增 Prompt'}</h2>
    <p>仅适用于「${item.mode==='chat'?'手机聊天':item.mode==='call'?'语音通话':'面对面小说'}」模式。编组仅用于整理，实际调用仍依条目顺序。</p>
    <form id="preset-edit-form">
      <div class="field"><label for="pe-name">条目名称</label><input id="pe-name" maxlength="100" value="${esc(item.name)}" required></div>
      <div class="field"><label for="pe-group">所属编组（可选）</label><input id="pe-group" maxlength="70" list="pe-group-list" value="${esc(item.group||(getPresetGroupName(item)==='未分组'?'':getPresetGroupName(item)))}" placeholder="例如：入园仪式"><datalist id="pe-group-list">${groups.map(g=>`<option value="${esc(g)}"></option>`).join('')}</datalist><small class="field-hint">使用已有编组名可放进同一组；留空显示为「未分组」。</small></div>
      <div class="field"><label for="pe-role">Role</label><select id="pe-role">${(item.mode==='call'?['system']:['system','user','assistant']).map(r=>`<option ${item.role===r?'selected':''}>${r}</option>`).join('')}</select></div>
      <div class="field"><label for="pe-content">Prompt 内容</label><textarea id="pe-content" rows="9" style="min-height:170px">${esc(item.content)}</textarea></div>
      <label class="inline-row" style="font-size:12px;margin-top:12px"><input id="pe-enabled" type="checkbox" ${item.enabled?'checked':''}> 启用此条目</label>
    </form>`;
  modal(html,`${p?'<button class="btn danger" data-action="delete-preset" data-id="'+esc(p.id)+'">删除</button>':''}<button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="save-preset" data-id="${esc(item.id)}">保存条目</button>`);
}
async function savePreset(id){
  try{
    await api('/preset',{id:id||undefined,mode:state.presetMode,name:$('pe-name').value,group:$('pe-group').value.trim(),role:$('pe-role').value,content:$('pe-content').value,enabled:$('pe-enabled').checked});
    closeModal();await refreshPresets();toast('Prompt 已保存');
  }catch(e){toast(e.message)}
}
async function togglePreset(id){const p=state.presets.find(x=>x.id===id);if(!p)return;await api('/preset', {...p,enabled:!p.enabled});await refreshPresets()}
async function movePreset(id,dir){const list=state.presets.filter(x=>x.mode===state.presetMode).sort((a,b)=>a.sort_order-b.sort_order),idx=list.findIndex(x=>x.id===id);if(idx<0||idx+dir<0||idx+dir>=list.length)return;[list[idx],list[idx+dir]]=[list[idx+dir],list[idx]];await api('/preset',{action:'order',ids:list.map(x=>x.id)});await refreshPresets()}
function modal(html,buttons){if(disposeChatLookPreview){disposeChatLookPreview();disposeChatLookPreview=null;}++modalRequestSeq;$('modal-root').innerHTML=`<div class="modal-overlay" id="modal-overlay"><div class="modal" role="dialog" aria-modal="true"><button class="icon-btn modal-close" data-action="close-modal">${I('x')}</button>${html}<div class="modal-actions">${buttons||`<button class="btn soft" data-action="close-modal">好的</button>`}</div></div></div>`}
function closeModal(){
  if(meetingFinalizePending)return;
  if(pendingBackupRestore?.seq===modalRequestSeq)pendingBackupRestore=null;
  const returnToCharacterHub=Boolean($('chat-look-title'));
  if(disposeChatLookPreview){disposeChatLookPreview();disposeChatLookPreview=null;}
  ++modalRequestSeq;
  if(state.activeErrorContext){
    state.activeErrorContext=null;
    if(state.tab==='messages')renderMessages();
  }
  $('modal-root').innerHTML='';
  if(returnToCharacterHub&&state.tab==='messages')document.querySelector('.chat-avatar-trigger[data-action="open-char-hub"]')?.focus({preventScroll:true});
}
function showApiErrorModal(apiError,taskState=null,retryContext=null){
  if(retryContext?.profileId&&retryContext?.characterId&&!isCurrentPair(retryContext.profileId,retryContext.characterId))return;
  const isMonitorError=retryContext?.type==='surveillance';
  const ts=isMonitorError?null:taskState||state.taskState||state.queue?.taskState||null;
  const err=apiError||ts?.last_error||{
    error_code:'API_ERROR',
    http_status:0,
    title:'模型接口调用未成功',
    message:'当前请求未能获得有效的模型回复，已被统一错误网关拦截。',
    character_name:state.threads.find(x=>x.character.id===state.threadId)?.character?.name||'',
    task_label:state.chatMode==='meeting'?'面对面小说推进':'手机聊天回复',
    user_message_saved:true
  };
  const charName=err.character_name||ts?.character_name||state.threads.find(x=>x.character.id===(err.character_id||state.threadId))?.character?.name||'全局任务';
  const taskLabel=err.task_label||ts?.task_label||'模型生成任务';
  const statusBadge=err.http_status?`HTTP ${err.http_status} · ${err.error_code||'ERROR'}`:(err.error_code||'API_ERROR');
  const needsTerminal=Boolean(err.suggest_terminal||[400,401,403,404].includes(Number(err.http_status))||/CONFIG|KEY|AUTH|401|403|404|PROXY/i.test(String(err.error_code||'')));
  const retryAfterSec=Number(err.retry_after)||0;
  const requiresUpstreamAuthFix=err.error_code==='UPSTREAM_OAUTH_REQUIRED';
  state.activeErrorContext={
    apiError:err,
    taskState:ts,
    retryContext:retryContext||{
      type:state.chatMode==='meeting'?'meeting':'chat_flush',
      profileId:err.profile_id||ts?.profile_id||state.activeId,
      characterId:err.character_id||ts?.character_id||state.threadId,
      mode:ts?.mode||state.chatMode||'chat'
    }
  };
  const html=`<div class="api-error-modal-body" data-testid="api-error-modal">
    <div class="api-error-top-row">
      <span class="kicker">API ERROR GATEWAY · 错误拦截保护</span>
      <span class="api-error-code-badge" data-testid="api-error-code">${esc(statusBadge)}</span>
    </div>
    <h2 class="api-error-title" data-testid="api-error-title">${esc(err.title||'模型接口请求失败')}</h2>
    <p class="api-error-message" data-testid="api-error-message">${esc(err.message||'请求未能完成，已拦截异常响应以保护聊天存档与角色记忆。')}</p>
    <div class="api-error-meta-card">
      <div class="api-error-meta-item">
        <small>涉及角色</small>
        <b data-testid="api-error-character">${esc(charName)}</b>
      </div>
      <div class="api-error-meta-item">
        <small>失败任务类型</small>
        <b data-testid="api-error-task-type">${esc(taskLabel)}</b>
      </div>
      <div class="api-error-meta-item">
        <small>状态码 / 错误类型</small>
        <b>${esc(statusBadge)}</b>
      </div>
      <div class="api-error-meta-item">
        <small>重试次数</small>
        <b>第 ${Number(ts?.attempt||1)} 次尝试</b>
      </div>
    </div>
    <div class="api-error-safe-banner" data-testid="api-error-saved-notice">
      ${I('shield','inline-doodle-ic')}
      <span>${isMonitorError?'<b>已有行踪记录未改动。</b>重试只会重新请求这次失败的日程，不会重新发送消息。':'<b>你的消息已安全保存，未丢失。</b>异常响应已被拦截，不会写入角色气泡、聊天上下文或角色记忆档案。'}</span>
    </div>
    ${retryAfterSec>0?`<div class="api-error-hint-box is-rate-limit" data-testid="api-error-retry-after">
      ${I('clock','inline-doodle-ic')}
      <span>服务商建议等待时间（Retry-After）：建议等待约 <b>${retryAfterSec} 秒</b> 后再点击重试。</span>
    </div>`:''}
    ${requiresUpstreamAuthFix?`<div class="api-error-hint-box is-token-warn"><span><b>不要继续重试：</b>这不是临时服务器繁忙，而是上游身份凭证类型错误。请先修复代理的 Google 渠道认证，或在终端改选可用的 API Key 模型渠道，再重新触发回复。</span></div>`:''}
    ${err.may_consume_tokens?`<div class="api-error-hint-box is-token-warn" data-testid="api-error-token-warn">
      ${I('info','inline-doodle-ic')}
      <span>注意：请求超时或网络中断时，上游服务商可能已处理该请求，手动重试可能产生额外 Token 消耗。</span>
    </div>`:''}
    ${err.detail?`<details class="api-error-detail-fold">
      <summary>查看上游接口原始报错摘要</summary>
      <pre class="syslog-pre">${esc(err.detail)}</pre>
    </details>`:''}
    <div class="api-error-quick-links">
      <button type="button" class="btn ghost tiny-btn" data-action="api-error-open-logs" data-testid="api-error-logs-btn">${I('monitor')} 查看系统日志</button>
      ${needsTerminal?`<button type="button" class="btn soft tiny-btn" data-action="api-error-go-terminal" data-testid="api-error-terminal-btn">${I('terminal')} 前往终端检查 API 配置</button>`:''}
    </div>
  </div>`;
  const dismissLabel=isMonitorError?'关闭':'暂停调用';
  const retryLabel=isMonitorError?'一键重试':'重试';
  const buttons=`<button type="button" class="btn soft" data-action="api-error-pause" data-testid="api-error-pause-btn">${dismissLabel}</button>${requiresUpstreamAuthFix?'':`<button type="button" class="btn primary" data-action="api-error-retry" data-testid="api-error-retry-btn" ${state.retryInflight?'disabled':''}>${I('refresh')} ${state.retryInflight?'正在重试…':retryLabel}</button>`}`;
  modal(html,buttons);
}
async function pauseFailedApiTask(toastMsg='已暂停当前对话的模型调用；点击聊天页「点击恢复」可随时继续'){
  const ctx=state.activeErrorContext;
  if(ctx?.retryContext?.type==='surveillance'){closeModal();return;}
  const pid=ctx?.retryContext?.profileId||state.activeId;
  const cid=ctx?.retryContext?.characterId||state.threadId;
  const mode=ctx?.retryContext?.mode||state.chatMode||'chat';
  state.activeErrorContext=null;
  closeModal();
  if(pid&&cid&&!['discover_refresh','swipe','portrait','photo_description'].includes(ctx?.retryContext?.type)){
    try{
      const r=await api('/task-action',{profileId:pid,characterId:cid,mode,action:'pause'});
      if(isCurrentPair(pid,cid)&&hasCurrentThreadSnapshot()){
        if(r.queue)state.queue=r.queue;
        if(r.taskState)state.taskState=r.taskState;
      }
      if(state.tab==='messages'&&state.activeId===pid)await loadThreads(state.threadId||cid);
    }catch{}
  }
  if(toastMsg)toast(toastMsg);
}
async function retryFailedApiTask(){
  if(state.retryInflight)return;
  const ctx=state.activeErrorContext;
  const rCtx=ctx?.retryContext||{
    type:state.chatMode==='meeting'?'meeting':'chat_flush',
    profileId:state.activeId,
    characterId:state.threadId,
    mode:state.chatMode||'chat'
  };
  const pid=rCtx.profileId||state.activeId;
  const cid=rCtx.characterId||state.threadId;
  const mode=rCtx.mode||state.chatMode||'chat';
  state.retryInflight=true;
  const retryBtn=document.querySelector('[data-action="api-error-retry"]');
  if(retryBtn){retryBtn.disabled=true;retryBtn.textContent='正在重试…';}
  try{
    if(rCtx.type==='discover_refresh'){
      if(pid!==state.activeId||state.tab!=='discover'){state.activeErrorContext=null;closeModal();toast('请回到原身份的发现页再刷新。');return;}
      state.activeErrorContext=null;
      closeModal();
      await loadCandidates(true);
      return;
    }
    if(rCtx.type==='swipe'){
      state.activeErrorContext=null;closeModal();
      if(pid===state.activeId&&state.tab==='discover'&&state.candidates[state.deckIndex]?.id===cid)await doSwipe(rCtx.direction);else toast('原候选已变化，请回到对应卡片再尝试。');
      return;
    }
    if(rCtx.type==='portrait'){
      state.activeErrorContext=null;
      closeModal();
      await generateCardPortrait(Boolean(rCtx.regenerate),false);
      return;
    }
    if(rCtx.type==='photo_description'){
      state.activeErrorContext=null;
      closeModal();
      await photoDescriptionModal(true,true);
      return;
    }
    if(rCtx.type==='surveillance'){
      if(!isCurrentPair(pid,cid)||state.tab!=='messages'||(rCtx.failureKey&&rCtx.date!==localDateStr())){
        closeModal();toast('当前角色或日期已变更，没有重试旧日程。');return;
      }
      state.activeErrorContext=null;
      closeModal();
      await openSurveillanceModal(!rCtx.failureKey,rCtx.date||'',false,false,rCtx.failureKey||'');
      return;
    }
    if(rCtx.type==='diary'){
      state.activeErrorContext=null;
      closeModal();
      await openDiaryModal(rCtx.date||'',true);
      return;
    }
    state.activeErrorContext=null;
    closeModal();
    if(state.tab==='messages'&&isCurrentPair(pid,cid)){
      state.flushBusy=true;
      renderMessages();
    }
    const res=await api('/task-action',{profileId:pid,characterId:cid,mode,action:'retry'});
    state.flushBusy=false;
    if(isCurrentPair(pid,cid)&&hasCurrentThreadSnapshot()){
      if(res.queue)state.queue=res.queue;
      state.taskState=res.taskState||null;
    }
    if(res.apiError){
      if(state.tab==='messages'&&state.activeId===pid)await loadThreads(state.threadId||cid);
      showApiErrorModal(res.apiError,res.taskState,rCtx);
      return;
    }
    if(res.replies&&res.replies.length>1&&state.tab==='messages'&&isCurrentPair(pid,cid)){
      await revealMultipleBubbles(res.replies,pid,cid);
    }else if(state.tab==='messages'&&state.activeId===pid){
      await loadThreads(state.threadId||cid);
    }else{
      await refreshInboxSnapshot(pid);
    }
    toast('重试成功 · 角色回复已生成');
  }catch(e){
    state.flushBusy=false;
    if(e.apiError)showApiErrorModal(e.apiError,state.taskState,rCtx);
    else toast('重试失败：'+e.message);
    if(state.tab==='messages')renderMessages();
  }finally{
    state.retryInflight=false;
    if(state.activeErrorContext?.retryContext?.type==='surveillance'){
      const nextBtn=document.querySelector('#modal-root [data-action="api-error-retry"]');
      if(nextBtn){nextBtn.disabled=false;nextBtn.innerHTML=I('refresh')+' 一键重试';}
    }
    if(state.tab==='messages')renderMessages();
  }
}
// Keyboard support for the same bubble menu available by touch or mouse.
addEventListener('keydown',e=>{
  const target=e.target.closest?.('[data-action="open-chat-bubble-actions"]');
  if(target&&(e.key==='Enter'||e.key===' ')){
    e.preventDefault();openChatBubbleActions(target.dataset.id);
  }
});
// Central action delegation
addEventListener('click',async e=>{
if(state.profileMenuOpen&&!e.target.closest('#topbar-profile-dropdown')){
  state.profileMenuOpen=false;
  $('topbar-profile-dropdown')?.classList.remove('is-open');
  document.querySelector('#topbar-profile-dropdown .profile-dropdown-menu')?.classList.remove('open');
  document.querySelector('#topbar-profile-dropdown .profile-dropdown-btn')?.setAttribute('aria-expanded','false');
}
const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action;try{

if(a==='world-anomalies-open')return await openWorldAnomalies();
if(a==='open-square-home')return await openSquareHome(el.dataset.id);
if(a==='square-refresh')return await loadSquare();
if(a==='square-more')return await loadSquare(true);
if(a==='square-notices')return await openSquareNotices();
if(a==='square-compose-open')return openSquareComposer();
if(a==='square-add-photo')return openSquarePhotoChooser();
if(a==='square-remove-photo'){squarePhotoDrafts.set(state.activeId,sqDraftPhotos().filter((_,i)=>i!==Number(el.dataset.index)));return renderSqPhotoDraft();}
if(a==='square-open-photo')return await openSquarePhoto(el);
if(a==='square-photo-back'){const owner=el.dataset.owner;closeModal();if(owner)return await openSquareHome(owner);return;}
if(a==='square-post'){const text=$('sq-post-text')?.value.trim()||'',photos=sqDraftPhotos();if(!text&&!photos.length)return toast('写点内容或添加照片再发布');return await sqPerform({type:'post',text,photos},el);}
if(a==='square-like')return await sqPerform({type:'like',post_id:el.dataset.id},el);
if(a==='square-comment')return openSquareComment(el.dataset.id,el.dataset.comment||'');
if(a==='square-comment-cancel'){const owner=el.dataset.owner;closeModal();if(owner)return await openSquareHome(owner);return;}
if(a==='square-comment-send'){const text=$('sq-comment-text')?.value.trim();if(!text)return toast('请填写评论');const owner=el.dataset.owner,comment=el.dataset.comment;el.disabled=true;
  const pid=state.activeId;try{const r=await api('/square-action',{profileId:pid,type:comment?'reply':'comment',post_id:el.dataset.id,comment_id:comment,text});if(state.activeId!==pid)return;closeModal();if(state.tab==='square'){squareUI.pid=pid;renderSquare(r,$('sq-post-text')?.value||'');}if(owner)await openSquareHome(owner);toast('评论已发送');}finally{if(el.isConnected)el.disabled=false;}return;}
if(a==='square-match')return await squareMatch(el.dataset.id,el);
if(a==='square-chat'){closeModal();state.threadId=el.dataset.id;return await navigate('messages');}
if(a==='square-go-compose'){closeModal();await navigate('square');return openSquareComposer();}
if(a==='square-edit-profile'){closeModal();return await navigate('profile');}
if(a==='square-jump'){const id=el.dataset.id,pid=state.activeId;closeModal();await navigate('square');let post=document.getElementById('sq-'+id);while(!post&&state.activeId===pid&&state.tab==='square'&&squareUI.data?.has_more){const count=squareUI.data.posts.length;await loadSquare(true);post=document.getElementById('sq-'+id);if(!squareUI.data||squareUI.data.posts.length<=count)break;}if(post)post.scrollIntoView({block:'start'});else if(state.activeId===pid&&state.tab==='square')toast('这条动态已不可见');return;}

if(a==='toggle-profile-menu'){
  state.profileMenuOpen=!state.profileMenuOpen;
  $('topbar-profile-dropdown')?.classList.toggle('is-open',state.profileMenuOpen);
  const menu=document.querySelector('#topbar-profile-dropdown .profile-dropdown-menu');
  if(menu)menu.classList.toggle('open',state.profileMenuOpen);
  el.setAttribute('aria-expanded',state.profileMenuOpen?'true':'false');
  return;
}
if(a==='quick-switch-profile'){
  const nextId=el.dataset.id;
  if(!activateProfile(nextId))return;
  renderChrome();
  $('view').innerHTML='<div class="empty-state"><p>正在读取当前身份…</p></div>';
  const curName=activeProfile()?.name||'';
  if(state.tab==='discover')await loadCandidates(false);
  else if(state.tab==='messages')await loadThreads();
  else if(state.tab==='square')await loadSquare();
  else if(state.tab==='profile')renderProfile(activeProfile());
  if(state.tab!=='messages')refreshInboxQuietly();
  toast(`已切换至账户「${curName}」`);
  return;
}
if(a==='toggle-chat-plus'){
  state.chatPlusOpen=!state.chatPlusOpen;
  if(!state.chatPlusOpen)closeStickerPicker();
  el.classList.toggle('active',state.chatPlusOpen);
  el.classList.toggle('is-open',state.chatPlusOpen);
  el.setAttribute('aria-expanded',state.chatPlusOpen?'true':'false');
  const panel=$('chat-plus-panel');
  if(panel){
    panel.classList.toggle('open',state.chatPlusOpen);
    panel.classList.toggle('is-open',state.chatPlusOpen);
  }
  const body=$('chat-body');
  if(body)scheduleChatScroll(body,bindChatScroll(body));
  return;
}
if(a==='open-chat-photo')return await openChatPhoto(el.dataset.id);
if(a==='open-chat-voice')return openChatVoice(el.dataset.id);
if(a==='open-call-record')return openCallRecord(el.dataset.id);
if(a==='open-chat-location')return openChatLocation(el.dataset.id);
if(a==='chat-voice-compose')return openVoiceComposer();
if(a==='chat-voice-keyboard')return toggleVoiceMode(false);
if(a==='chat-plus-item'){
  if(el.dataset.feature==='sticker')return openStickerPicker();
  if(el.dataset.feature==='photo')return openPhotoChooser();
  if(el.dataset.feature==='voice')return toggleVoiceMode(true);
  if(el.dataset.feature==='location')return openLocationComposer();
  if(el.dataset.feature==='call')return startLiveCall();
  if(el.dataset.feature==='videocall')return startLiveCall('video');
  const label=el.dataset.label||'功能';
  toast(`「${label}」功能位置已就绪，接下来可以为你定制具体交互`);
  return;
}
if(a==='nav')return await navigate(el.dataset.tab);
if(a==='retry')return await navigate(state.tab);
if(a==='go-profile')return navigate('profile');
if(a==='go-discover')return navigate('discover');
if(a==='new-profile'){state.profileDraft=newDraft();return renderProfile(state.profileDraft)}
if(a==='switch-profile'){if(!activateProfile(el.dataset.id))return;renderChrome();refreshInboxQuietly();return renderProfile(activeProfile())}
if(a==='allow-all-sources'){state.allowAllSources=true;return loadCandidates(true)}
if(a==='gender-chip')return editChips(el);
if(a==='add-source-tag')return addSourceTag();
if(a==='remove-source-tag')return removeSourceTag(el);
if(a==='identify')return identifyAction();
if(a==='choose-identity'){let x;try{x=JSON.parse(el.dataset.canon||'null')}catch{}if(!x)return toast('原作档案无效，请重新识别');$('pf-role-id').value=x.id;$('pf-canon-identity').value=JSON.stringify(x);$('identity-label').textContent=x.name+' · '+x.version;$('canon-profile-preview').innerHTML=renderCanonProfilePreview(x);document.querySelectorAll('.ident-option').forEach(v=>v.classList.toggle('active',v===el));return}
if(a==='clear-role'){$('pf-role-id').value='';$('pf-canon-identity').value='null';$('identity-label').textContent='使用普通 Profile';$('identify-results').innerHTML='';$('canon-profile-preview').innerHTML='';return}
if(a==='upload-avatar')return $('upload-avatar').click();
if(a==='role-avatar-photo')return openParallelRoleAvatar();
if(a==='role-avatar-default')return updateParallelRoleLook({pid:state.activeId,cid:state.threadId},{avatar:null});
if(a==='clear-avatar'){state.profileDraft=readProfileDraft();state.profileDraft.avatar='';return renderProfile(state.profileDraft)}
if(a==='refresh')return loadCandidates(true);
if(a==='swipe-left')return doSwipe('left');
if(a==='swipe-right')return doSwipe('right');
if(a==='card-details')return cardModal();
if(a==='photo-description')return photoDescriptionModal();
if(a==='photo-text-fallback')return photoDescriptionModal(false,true);
if(a==='photo-description-refresh')return photoDescriptionModal(true,true);
if(a==='generate-portrait')return generateCardPortrait(false,false);
if(a==='regenerate-portrait')return generateCardPortrait(true,false);
if(a==='choose-api-mode'){
  const useDemo=el.dataset.demo==='yes';
  try{sessionStorage.setItem('parallel-api-choice',useDemo?'demo':'normal')}catch{}
  const r=await api('/settings',{demo_enabled:useDemo});
  state.settings=r.settings;
  closeModal();
  renderChrome();
  if(state.tab==='terminal')renderTerminal();
  return toast(useDemo?'已进入演示模式':'已保持正常模式（未连接 API）');
}
if(a==='open-chat-appearance')return openChatAppearance();
if(a==='close-modal'){
  if(state.activeErrorContext){
    return await pauseFailedApiTask('');
  }
  return closeModal();
}
if(a==='api-error-retry')return await retryFailedApiTask();
if(a==='api-error-pause')return await pauseFailedApiTask();
if(a==='api-error-show-detail'){
  const ts=state.taskState||state.queue?.taskState||null;
  return showApiErrorModal(ts?.last_error||null,ts,{
    type:state.chatMode==='meeting'?'meeting':'chat_flush',
    profileId:state.activeId,
    characterId:state.threadId,
    mode:state.chatMode||'chat'
  });
}
if(a==='api-error-open-logs'){
  if(state.activeErrorContext)await pauseFailedApiTask('');
  else closeModal();
  state.terminalTab='logs';
  await navigate('terminal');
  await refreshSystemLogs();
  return;
}
if(a==='api-error-go-terminal'){
  if(state.activeErrorContext)await pauseFailedApiTask('');
  else closeModal();
  state.terminalTab='api';
  return await navigate('terminal');
}
if(a==='dismiss-bg-error'){
  if(state.activeId&&state.threadId){
    await api('/task-action',{profileId:state.activeId,characterId:state.threadId,action:'dismiss-bg'});
    state.bgErrors=null;
    renderMessages();
  }
  return;
}
if(a==='retry-bg-surveillance'){
  const retry=monitorErrorContext(state.bgErrors?.surveillance,state.activeId,state.threadId);
  if(!retry||retry.failureKey!==el.dataset.failureKey||retry.date!==el.dataset.date||manualSurveillanceBusy||state.retryInflight)return;
  manualSurveillanceBusy=true;
  try{
    if(state.tab==='messages')renderMessages();
    return await openSurveillanceModal(false,retry.date,false,false,retry.failureKey);
  }finally{manualSurveillanceBusy=false;if(state.tab==='messages')renderMessages();}
}
if(a==='open-match'){const id=el.dataset.id;closeModal();state.threadId=id;return navigate('messages')}
if(a==='retry-backlog')return recoverOnOpen(0,true);
if(a==='select-thread')return loadThread(el.dataset.id);
if(a==='back-threads'){++threadRequestSeq;++modalRequestSeq;state.threadId='';state.renderedThreadId='';state.lastMemoriesData=null;return renderMessages()}
if(a==='change-mode')return changeMode();
if(a==='surv-close-meeting')return modal('<h2>结束这次见面？</h2><p>会把这一场存为回忆卡片并切回手机聊天。若是不小心点到，请选「继续见面」；即使误结束，也能从旧卡片接着这一场继续。</p>','<button class="btn primary" data-action="close-modal">继续见面</button><button class="btn soft" data-action="confirm-surv-close-meeting">确认结束并归档</button>');
if(a==='confirm-surv-close-meeting'){closeModal();return changeMode();}
if(a==='retry-meeting-finalize')return retryMeetingFinalize(el.dataset.id);
if(a==='open-character-status')return openCharacterStatus();
if(a==='open-character-remote')return openCharacterRemote();
if(a==='role-remote-now')return changeCharacterRemote({enabled:true});
if(a==='role-remote-end')return changeCharacterRemote({enabled:false});
if(a==='role-remote-cancel')return changeCharacterRemote({cancelSchedule:true});
if(a==='role-remote-schedule'){
  const startAt=roleStatusFutureISOString($('remote-start-at')?.value);
  if(!startAt)return remoteStatusError('请选择未来有效的本地时间，精确到分钟。');
  return changeCharacterRemote({startAt});
}
if(a==='retry-character-remote')return changeCharacterRemote({retry:true});
if(a==='toggle-character-freeze')return openCharacterFreezeSettings();
if(a==='freeze-now')return changeCharacterFreeze({frozen:true});
if(a==='freeze-cancel-schedule')return changeCharacterFreeze({cancelSchedule:true});
if(a==='freeze-save-schedule'){
  const raw=$('freeze-start-at')?.value,ms=raw?new Date(raw).getTime():NaN;
  if(!Number.isFinite(ms)||ms<=Date.now())return toast('请选择未来的时间');
  return changeCharacterFreeze({startAt:new Date(ms).toISOString(),farewell:Boolean($('freeze-farewell')?.checked)});
}
if(a==='toggle-hot-chat')return toggleHotChat();
if(a==='open-char-hub')return openCharacterHubModal(false);
if(a==='toggle-nickname-edit'){
  const ed=$('char-hub-nick-editor');
  if(ed){
    const nextShow=ed.style.display==='none';
    ed.style.display=nextShow?'grid':'none';
    if(nextShow){$('char-hub-nick-input')?.focus();$('char-hub-nick-input')?.select()}
  }else{
    openCharacterHubModal(true);
  }
  return;
}
if(a==='save-nickname')return saveCharacterNickname($('char-hub-nick-input')?.value||'');
if(a==='reset-nickname')return saveCharacterNickname('');
if(a==='cancel-nickname'){
  const ed=$('char-hub-nick-editor');
  if(ed)ed.style.display='none';
  return;
}
if(a==='open-date-picker'){
  if(e.target.tagName!=='INPUT'){
    const inp=el.querySelector('input[type="date"]');
    if(inp){
      inp.focus();
      try{if(typeof inp.showPicker==='function')inp.showPicker()}catch{}
    }
  }else{
    try{if(typeof e.target.showPicker==='function')e.target.showPicker()}catch{}
  }
  return;
}
if(a==='open-surveillance')return openSurveillanceModal(false,'');
if(a==='refresh-surveillance')return openSurveillanceModal(true,el.dataset.date||'');
if(a==='retry-surveillance-life'){
 if(el.disabled||manualSurveillanceBusy)return;
 manualSurveillanceBusy=true;el.disabled=true;el.textContent='正在生成…';
 try{return await openSurveillanceModal(false,el.dataset.date||'',false,true)}
 finally{manualSurveillanceBusy=false;if(el.isConnected){el.disabled=false;el.textContent='继续生成今日日程'}}
}
if(a==='select-surv-date')return openSurveillanceModal(false,el.dataset.date||'');
if(a==='open-diary')return openDiaryModal('',false);
if(a==='open-legacy-diary')return openLegacyDiaryModal();
if(a==='refresh-diary'&&!globalThis.ParallelOffline)return openDiaryModal(el.dataset.date||'',true);
if(a==='ask-diary-regenerate')return toggleDiaryRegenerateConfirm(true);
if(a==='cancel-diary-regenerate')return toggleDiaryRegenerateConfirm(false);
if(a==='confirm-diary-regenerate')return regenerateShownDiary(el);
if(a==='diary-mode'){
  if(!globalThis.ParallelOffline)return toast('日记策略仅在网页版 / 单 HTML 版支持');
  if(el.disabled||el.getAttribute('aria-pressed')==='true')return;
  const pid=state.activeId,cid=state.threadId,scope={pid,cid,seq:modalRequestSeq};
  const controls=Array.from(document.querySelectorAll('#modal-root [data-action="diary-mode"]'));
  controls.forEach(x=>x.disabled=true);
  try{await api('/diary-mode',{profileId:pid,characterId:cid,mode:el.dataset.mode});if(ownsPairModalRequest(scope))await openDiaryModal(el.dataset.date||'');}
  catch(e){if(ownsPairModalRequest(scope)){controls.forEach(x=>x.disabled=false);toast(e.message);}}
  return;
}
if(a==='select-diary-date')return openDiaryModal(el.dataset.date||'',false);
if(a==='surv-enter-meeting'){
  const loc=el.dataset.loc||'';
  if(loc)state.meetingLocation=loc;
  closeModal();
  return changeMode();
}
if(a==='open-meeting-record')return openMeetingRecordModal(el.dataset.id);
if(a==='resume-meeting')return await resumeArchivedMeeting(el.dataset.id);
if(a==='prompt-forget-message')return confirmForgetMessage(el.dataset.id);
if(a==='confirm-forget-message')return await permanentlyForgetMessage(el.dataset.id);
if(a==='prompt-forget-meeting')return confirmForgetMeeting(el.dataset.id);
if(a==='confirm-forget-meeting')return await permanentlyForgetMeeting(el.dataset.id);
if(a==='edit-meeting-summary')return openMeetingSummaryEditor(el.dataset.id);
if(a==='save-meeting-summary')return await saveMeetingSummary(el.dataset.id);
if(a==='refresh-meeting-summary'){
  const mid=el.dataset.id;
  const rec=(state.meetings||[]).find(x=>x.id===mid);
  if(rec?.summary_source==='manual'){
    return modal('<h2>用 AI 覆盖手动总结？</h2><p>重新整理会替换你粘贴的正式总结，原始见面记录不受影响。如需保留当前总结，请先自行复制。</p>',
      '<button class="btn soft" data-action="open-meeting-record" data-id="'+esc(mid)+'">取消</button><button class="btn primary" data-action="confirm-refresh-meeting-summary" data-id="'+esc(mid)+'">确认重新整理</button>');
  }
  return await refreshMeetingSummary(mid);
}
if(a==='confirm-refresh-meeting-summary')return await refreshMeetingSummary(el.dataset.id,true);
if(a==='open-daily-messages')return openDailyMessagesModal(el.dataset.id);
if(a==='open-memories')return openMemoriesModal('',state.memoryCategory||'all');
if(a==='filter-memories')return openMemoriesModal($('memory-search-input')?.value.trim()||'',el.dataset.cat||'all');
if(a==='search-memories')return openMemoriesModal($('memory-search-input')?.value.trim()||'',state.memoryCategory||'all');
if(a==='add-memory'){
  const val=$('memory-add-input')?.value.trim()||'';
  if(!val){toast('请先输入记忆内容');return}
  await api('/memory-action',{profileId:state.activeId,characterId:state.threadId,action:'add',summary:val});
  toast('已写入该角色的共同记忆档案');
  return openMemoriesModal($('memory-search-input')?.value.trim()||'',state.memoryCategory||'all');
}
if(a==='prompt-correct-memory'){
  const box=$('mem-correct-'+el.dataset.id);
  if(box){box.style.display=box.style.display==='none'?'flex':'none';$('mem-correct-input-'+el.dataset.id)?.focus()}
  return;
}
if(a==='submit-correct-memory'){
  const mid=el.dataset.id,val=$('mem-correct-input-'+mid)?.value.trim()||'';
  if(!val){toast('请输入澄清后的真实情况');return}
  await api('/memory-action',{profileId:state.activeId,characterId:state.threadId,action:'correct',memoryId:mid,correction:val});
  toast('已标记原记忆存疑并写入澄清记录');
  return openMemoriesModal($('memory-search-input')?.value.trim()||'',state.memoryCategory||'all');
}
if(a==='archive-episode'){
  el.disabled=true;
  try{const r=await api('/memory-action',{profileId:state.activeId,characterId:state.threadId,action:'archive-episode',sourceKey:el.dataset.key,signature:el.dataset.signature});toast(r.ok?'情节归档完成':r.reason||'归档已排队，系统将继续处理');return await openMemoriesModal('',state.memoryCategory||'all');}finally{el.disabled=false;}
}
if(a==='delete-memory'){
  await api('/memory-action',{profileId:state.activeId,characterId:state.threadId,action:'delete',memoryId:el.dataset.id});
  toast('记忆条目已删除');
  return openMemoriesModal($('memory-search-input')?.value.trim()||'',state.memoryCategory||'all');
}
if(a==='upgrade-main-storage'){if(!confirm('建议先导出完整备份，并关闭其他 Parallel 页面。迁移会保留旧存档快照，是否继续？'))return;el.disabled=true;try{await globalThis.ParallelOffline.upgradeStorage();toast('已验证并切换到 IndexedDB');await navigate('terminal');}catch(e){toast(e.message);}finally{if(el.isConnected)el.disabled=false;}return;}
if(a==='export-legacy-storage'){try{const raw=await globalThis.ParallelOffline.exportLegacyData(),href=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=document.createElement('a');link.href=href;link.download='Parallel_PreMigration_'+localDateStr()+'.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);toast('旧版文字快照已导出（不含真实照片）');}catch(e){toast(e.message);}return;}
if(a==='retry-main-storage'){try{await globalThis.ParallelOffline.retryStorage();toast('存档已保存');await navigate('terminal');}catch(e){toast(e.message);}return;}
if(a==='export-backup')return exportBackup();
if(a==='export-text-backup')return await exportBackup(true);
if(a==='confirm-restore-backup')return confirmRestoreBackup();
if(a==='confirm-restore-text-backup')return confirmRestoreBackup(true);
if(a==='continue-reply')return continueReply();
if(a==='open-chat-thought')return openChatThought(el.dataset.id);
    if(a==='open-chat-bubble-actions')return openChatBubbleActions(el.dataset.id);
if(a==='quote-chat-message'){
  const m=state.messages.find(x=>x.id===el.dataset.id);
  if(!m||m.mode!=='chat'||m.recalled||m.engine==='recalled')return;
  activeChatQuote={profileId:state.activeId,characterId:state.threadId,id:m.id,sender:m.sender,text:cleanBodyText(m.text,m.sender).slice(0,220)};
  closeModal();renderMessages();$('chat-input')?.focus();return;
}
if(a==='cancel-chat-quote'){activeChatQuote=null;renderMessages();return;}
if(a==='delete-message')return deleteMessage(el.dataset.id);
if(a==='edit-message')return openEditMessageModal(el.dataset.id);
if(a==='confirm-edit-message')return submitEditMessage(el.dataset.id);
if(a==='regenerate-message')return regenerateMessage(el.dataset.id);
if(a==='toggle-translation')return toggleMessageTranslation(el.dataset.id);
if(a==='retry-translation')return retryMessageTranslation(el.dataset.id);
if(a==='unmatch')return confirmUnmatch();
if(a==='confirm-unmatch'){await api('/unmatch',{profileId:state.activeId,characterId:state.threadId});closeModal();state.threadId='';state.renderedThreadId='';await loadThreads();return toast('已解除匹配，记忆和聊天保留')}
if(a==='ui-theme'){applyParallelTheme(el.dataset.theme,true);return;}
if(a==='term-tab'){state.terminalTab=el.dataset.tab;if(state.terminalTab==='logs')refreshSystemLogs();return renderTerminal()}
if(a==='preset-restore'){
  const mode=state.presetMode;
  const label=mode==='chat'?'手机聊天':'面对面小说';
  return modal('<h2>恢复'+label+'默认预设？</h2><p>将用 Dogtopia V2.0 替换本模式全部条目，包括自定义内容和启停设置。建议先导出当前模式。其他模式、聊天记录和 API 设置不变。</p>',
    '<button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="preset-restore-confirm" data-mode="'+mode+'">继续恢复</button>');
}
if(a==='preset-restore-confirm'){
  const mode=el.dataset.mode;
  if(mode!==state.presetMode||!confirm('再次确认：覆盖'+(mode==='chat'?'手机聊天':'面对面小说')+'全部预设？此操作无法撤销。'))return;
  await api('/preset',{action:'restore_dogtopia',mode,confirmed:true});
  closeModal();await refreshPresets();return toast('已恢复当前模式的 Dogtopia V2.0 预设');
}
if(a==='preset-mode'){state.presetMode=el.dataset.mode;return renderTerminal()}
if(a==='preset-group-toggle'){const group=el.dataset.group;const key=presetGroupStateKey(state.presetMode,group);return setPresetGroupCollapsed(group,!state.collapsedPresetGroups.has(key));}
if(a==='preset-groups-expand')return setAllPresetGroupsCollapsed(false);
if(a==='preset-groups-collapse')return setAllPresetGroupsCollapsed(true);
if(a==='preset-disable-defaults'){await api('/preset',{action:'disable_defaults',mode:state.presetMode});await refreshPresets();return toast('已停用默认条目，仅保留自定义预设')}
if(a==='preset-deduplicate'){const r=await api('/preset',{action:'deduplicate',mode:state.presetMode});await refreshPresets();return toast(`已清理 ${r.removed||0} 条重复预设`)}
if(a==='toggle-system-logs'){await api('/system-logs-settings',{enabled:state.logEnabled===false});await refreshSystemLogs();return toast(state.logEnabled?'调试记录已开启':'调试记录已关闭')}
if(a==='refresh-system-logs'){await refreshSystemLogs();return toast('生成日志已刷新')}
if(a==='log-layout'){state.logLayout=el.dataset.layout==='diagnostics'?'diagnostics':'usage';return renderTerminal()}
if(a==='open-token-request-log'){state.logLayout='diagnostics';renderTerminal();const target=document.getElementById('syslog-'+el.dataset.id);if(target)target.scrollIntoView({block:'start'});return}
if(a==='filter-system-logs'){state.logFilterMode=el.dataset.mode||'all';return renderTerminal()}
if(a==='clear-system-logs'){return modal('<h2>清空所有生成日志？</h2><p>这将清空本地保存的模型生成诊断日志（不影响聊天记录、记忆或预设）。</p>','<button class="btn ghost" data-action="close-modal">取消</button><button class="btn danger" data-action="confirm-clear-system-logs">确认清空</button>')}
if(a==='confirm-clear-system-logs'){await api('/system-logs-clear',{});state.systemLogs=[];closeModal();renderTerminal();return toast('生成日志已清空')}
if(a==='delete-system-log'){await api('/system-logs-clear',{id:el.dataset.id});await refreshSystemLogs();return toast('已删除该条日志')}
if(a==='copy-system-log'){const log=(state.systemLogs||[]).find(x=>x.id===el.dataset.id);if(!log)return;try{await navigator.clipboard.writeText(JSON.stringify(log,null,2));toast('诊断日志 JSON 已复制到剪贴板')}catch{downloadJson(log,'Parallel_Log_'+log.id+'.json');toast('已下载诊断日志 JSON')}return}
if(a==='clear-key'){return modal('<h2>清除 API Key？</h2><p>确定清除当前保存的 API Key 吗？</p>','<button class="btn ghost" data-action="close-modal">取消</button><button class="btn danger" data-action="confirm-clear-key">确认清除</button>')}
if(a==='confirm-clear-key'){const r=await api('/settings',{clear_key:true});invalidateModelPicker('chat');state.settings=r.settings;closeModal();renderTerminal();return toast('密钥已清除')}
if(a==='clear-image-key'){return modal('<h2>清除图片 API Key？</h2><p>确定清除当前保存的图片生成 API Key 吗？清除后将恢复为文字呈现照片。</p>','<button class="btn ghost" data-action="close-modal">取消</button><button class="btn danger" data-action="confirm-clear-image-key">确认清除</button>')}
if(a==='confirm-clear-image-key'){const r=await api('/settings',{clear_image_key:true});invalidateModelPicker('image');state.settings=r.settings;closeModal();renderTerminal();return toast('图片密钥已清除，已恢复文字照片模式')}
if(a==='model-field'){if(el.readOnly)return openModelPicker(el.dataset.kind);return;}
if(a==='open-model-picker')return openModelPicker(el.dataset.kind);
if(a==='pick-model')return selectModelId(el.dataset.kind,el.dataset.model);
if(a==='manual-model')return manualModelId(el.dataset.kind);
if(a==='fetch-models')return fetchModels();
if(a==='fetch-image-models')return fetchImageModels();
if(a==='trigger-proactive-now')return checkProactiveMessages('manual',state.threadId||'');
if(a==='export-preset')return exportPreset(el.dataset.scope);
if(a==='apply-preset-import')return applyPresetImport(el.dataset.how);
if(a==='add-preset')return editPresetModal(null);
if(a==='edit-preset')return editPresetModal(state.presets.find(x=>x.id===el.dataset.id));
if(a==='toggle-preset')return togglePreset(el.dataset.id);
if(a==='move-preset')return movePreset(el.dataset.id,Number(el.dataset.dir));
if(a==='save-preset')return savePreset(el.dataset.id);
if(a==='delete-preset'){await api('/preset',{action:'delete',id:el.dataset.id});closeModal();toast('条目已删除');return refreshPresets()}
}catch(err){toast(err.message)}});
addEventListener('pointerdown',()=>{state.lastUserActiveAt=Date.now()},{passive:true});
addEventListener('change',async e=>{
  if(e.target.id==='portable-backup-check'){await verifyBackupFiles(e.target.files);e.target.value='';return;}
  if(e.target.id==='portable-restore'){const file=e.target.files[0];e.target.value='';void importBackup(file);}
  if(e.target.id==='preset-import-file')choosePresetImport(e.target.files[0]);
  if(e.target.id==='meeting-location-input'&&state.chatMode==='meeting'&&state.activeId&&state.threadId){
    const next=e.target.value.trim();
    if(!next){toast('见面地点不能为空');e.target.value=state.meetingLocation||'';return;}
    state.meetingLocation=next;
    const profileId=state.activeId,characterId=state.threadId;
    const saving=api('/mode',{profileId,characterId,mode:'meeting',location:next});
    state.meetingLocationSyncPromise=saving;
    try{
      const updated=await saving;
      if(isCurrentPair(profileId,characterId)){
        if(updated.surveillance)state.surveillanceMap[typingPair(profileId,characterId)]=updated.surveillance;
        toast('见面地点已同步到监控与后续剧情');
      }
    }catch(error){toast('地点同步失败：'+error.message);}
    finally{if(state.meetingLocationSyncPromise===saving)state.meetingLocationSyncPromise=null;}
    return;
  }
  if(e.target.id==='surv-date-input'&&e.target.value)openSurveillanceModal(false,e.target.value);
  if(e.target.id==='diary-date-input'&&e.target.value)openDiaryModal(e.target.value,false);
  if(e.target.id==='diary-history-select'&&e.target.value)openDiaryModal(e.target.value,false);
  if(e.target.id==='legacy-diary-date'&&e.target.value)openLegacyDiaryModal(e.target.value);
});
addEventListener('keydown',e=>{state.lastUserActiveAt=Date.now();if(e.target.id==='char-hub-nick-input'&&e.key==='Enter'){e.preventDefault();saveCharacterNickname(e.target.value);return}if(e.target.id==='pf-source-input'&&e.key==='Enter'){e.preventDefault();addSourceTag();return}if(e.target.id==='memory-search-input'&&e.key==='Enter'){e.preventDefault();openMemoriesModal(e.target.value.trim());return}if(e.target.id==='memory-add-input'&&e.key==='Enter'){e.preventDefault();document.querySelector('[data-action="add-memory"]')?.click();return}if(e.key==='Escape')closeModal();if(state.tab==='discover'&&e.target.tagName!=='INPUT'&&e.target.tagName!=='TEXTAREA'&&!$('modal-overlay')){if(e.key==='ArrowLeft')doSwipe('left');if(e.key==='ArrowRight')doSwipe('right')}});
// Fit the visible viewport while the iOS keyboard is open without disabling pinch zoom.
function syncVisibleViewport(){
  const vv=window.visualViewport;
  if(vv&&Math.abs(vv.scale-1)>0.01)return;
  const height=vv?.height||window.innerHeight;
  const body=$('chat-body'),s=body?bindChatScroll(body):null;
  if(s)s.viewportChanging=true;
  if(height>0)document.documentElement.style.setProperty('--parallel-visible-height',Math.round(height)+'px');
  document.documentElement.style.setProperty('--parallel-visible-top',Math.round(vv?.offsetTop||0)+'px');
  if(s){
    scheduleChatScroll(body,s);
    clearTimeout(viewportSettleTimer);
    viewportSettleTimer=setTimeout(()=>{restoreChatScroll(body,s);s.viewportChanging=false;},180);
  }
}
window.addEventListener('resize',syncVisibleViewport,{passive:true});
window.visualViewport?.addEventListener('resize',syncVisibleViewport,{passive:true});
window.visualViewport?.addEventListener('scroll',syncVisibleViewport,{passive:true});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenSince=Date.now();try{localStorage.setItem(LAST_VISIBLE_KEY,String(hiddenSince));}catch{}return;}
  if(bootReady&&state.activeId){
    const since=hiddenSince||lastVisibleAt;hiddenSince=0;
    // A brief tab switch is not a new failed-task retry session.
    if(Date.now()-since>=60000)void recoverOnOpen(since).finally(()=>runArchiveTick());
    else if(state.tab==='messages')void loadThreads(state.threadId).catch(()=>{});
    else refreshInboxQuietly();
    void runArchiveTick();
  }
});
window.addEventListener('pagehide',()=>{if(!document.hidden)noteVisible();});
setInterval(noteVisible,10000);
setInterval(refreshPhoneTimeLabels,15000);
document.addEventListener('visibilitychange',refreshPhoneTimeLabels);
window.addEventListener('pageshow',refreshPhoneTimeLabels);
applyParallelTheme(getParallelTheme());
syncVisibleViewport();
bootstrap();
