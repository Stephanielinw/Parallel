const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync('public/parallel/offline.js','utf8'),storage=new Map(),window={};
vm.runInNewContext(code,{window,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URLSearchParams,AbortController,TextEncoder,TextDecoder,crypto:require('crypto').webcrypto,setTimeout,clearTimeout,console});
test('character avatar and frame are private to the player-role pair and survive backup',async()=>{
 const engine=window.ParallelOffline,archive=JSON.parse(engine.exportData()),cid='re-game:leon:re6';
 archive.data.profiles=['a','b'].map(id=>({id,name:id,age:25,gender:'female',interested_in:['all'],min_age:18,max_age:65,sources:[],interests:[],bio:'',avatar:'',role_character_id:''}));
 for(const id of ['a','b'])archive.data.relations[id+'|'+cid]={profile_id:id,character_id:cid,status:'matched',mode:'chat',updated_at:new Date().toISOString()};
 await engine.importData(JSON.stringify(archive));
 const input={profileId:'a',characterId:cid},image='data:image/jpeg;base64,AA==',frame={id:'preset_frame_010',scale:1.4,x:3,y:-2};
 const saved=await engine.request('/role-avatar-look',{...input,avatar:image,frame});
 assert.equal(saved.character.custom_avatar,image);assert.equal(saved.character.avatar_frame.id,frame.id);
 const thread=(profileId)=>engine.request('/thread?profileId='+profileId+'&characterId='+encodeURIComponent(cid));
 assert.equal((await thread('a')).character.custom_avatar,image);
 assert.equal((await thread('b')).character.custom_avatar,null);
 await assert.rejects(engine.request('/role-avatar-look',{...input,frame:{id:'outside'}}));
 await engine.importData(engine.exportData());assert.equal((await thread('a')).character.avatar_frame.y,-2);
 assert.equal((await thread('b')).character.avatar_frame,null);
});
