'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const mapHash='15e41cd050dbd72b4ddcb7566264e83a2fba45e495183edaf04075da1d1cbf25';
function previewAssets(dir){
  const read=name=>fs.readFileSync(path.join(dir,name));
  const map=read('chat-location.jpg');
  if(crypto.createHash('sha256').update(map).digest('hex')!==mapHash)throw Error('chat-location.jpg must be the original supplied JPEG, without resizing or recompression');
  const user=read('chat-photo-user.webp'),ai=read('chat-photo-ai.webp');
  const expected={user:'8e997928f56bf4862540f552536f01ab2ff4cb2db54410b436e76e89bb20fa57',ai:'78ef4e7e6122ba495a5d3b6c3dc4a163453bdb065da2c9ebc895c1558704d31f'};
  for(const [name,bytes] of Object.entries({user,ai})){
    if(crypto.createHash('sha256').update(bytes).digest('hex')!==expected[name])throw Error('Missing verified full-resolution lossless dog preview: '+name);
  }
  const video=read('chat-video-call.jpg');
  if(crypto.createHash('sha256').update(video).digest('hex')!=='268a39b8cb1c0f92763fde4f2e80785c9858712879aa7cd46098d9c00616cc95')throw Error('chat-video-call.jpg must be the supplied 1254×1254 original JPEG');
  return {map,user,ai,video};
}
function previewBootstrap(dir){
  const assets=previewAssets(dir),data=(mime,buf)=>'data:'+mime+';base64,'+buf.toString('base64');
  return 'globalThis.ParallelLocationPreview='+JSON.stringify(data('image/jpeg',assets.map))+';globalThis.ParallelVideoCallPreview='+JSON.stringify(data('image/jpeg',assets.video))+';globalThis.ParallelPhotoPreviews='+JSON.stringify({user:data('image/webp',assets.user),ai:data('image/webp',assets.ai)})+';';
}
module.exports={previewAssets,previewBootstrap};
