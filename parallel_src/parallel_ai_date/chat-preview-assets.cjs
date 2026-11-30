'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const mapHash='15e41cd050dbd72b4ddcb7566264e83a2fba45e495183edaf04075da1d1cbf25';
function previewAssets(dir){
  const read=name=>fs.readFileSync(path.join(dir,name));
  const map=read('chat-location.jpg');
  if(crypto.createHash('sha256').update(map).digest('hex')!==mapHash)throw Error('chat-location.jpg must be the original supplied JPEG, without resizing or recompression');
  return {map,user:read('chat-photo-user.webp'),ai:read('chat-photo-ai.webp')};
}
function previewBootstrap(dir){
  const assets=previewAssets(dir),data=(mime,buf)=>'data:'+mime+';base64,'+buf.toString('base64');
  return 'globalThis.ParallelLocationPreview='+JSON.stringify(data('image/jpeg',assets.map))+';globalThis.ParallelPhotoPreviews='+JSON.stringify({user:data('image/webp',assets.user),ai:data('image/webp',assets.ai)})+';';
}
module.exports={previewAssets,previewBootstrap};
