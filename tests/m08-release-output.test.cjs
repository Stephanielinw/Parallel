const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=x=>fs.readFileSync(path.join(root,x),'utf8');
const base='parallel_src/parallel_ai_date/static/';
const index=read(base+'index.html');
const css=read(base+'style.css');
const offline=read(base+'offline.js');
const app=read(base+'app.js');
const {previewAssets,previewBootstrap,stickerNames,stickerPreviewAssets}=require('../parallel_src/parallel_ai_date/chat-preview-assets.cjs');
const previews=previewBootstrap(path.join(root,base));
const sourcePreviews=previewAssets(path.join(root,base)),publicPreviews=previewAssets(path.join(root,'public/parallel')),distPreviews=previewAssets(path.join(root,'dist/parallel'));
for(const key of ['map','user','ai']){assert(sourcePreviews[key].equals(publicPreviews[key]),'Source/public preview bytes differ: '+key);assert(sourcePreviews[key].equals(distPreviews[key]),'Source/dist preview bytes differ: '+key);}
const stickerSource=stickerPreviewAssets(path.join(root,base)),stickerPublic=stickerPreviewAssets(path.join(root,'public/parallel')),stickerDist=stickerPreviewAssets(path.join(root,'dist/parallel'));
for(const id of stickerNames){assert(stickerSource[id].equals(stickerPublic[id]),'Source/public sticker differs: '+id);assert(stickerSource[id].equals(stickerDist[id]),'Source/dist sticker differs: '+id);}
const expected=index
  .replace('<title>Parallel — 跨世界心动</title><link rel="stylesheet" href="/style.css">',
    '<title>Parallel — 跨世界心动 (单文件直开版)</title><style>'+css+'</style>')
  .replace('<script src="/app.js" defer></script>',
    ()=>'<script>'+previews+'</script><script>'+offline+'</script><script>'+app+'</script>');
assert.notEqual(expected,index,'portable substitutions must match the canonical index');
for(const file of ['parallel_src/Parallel_v0.5_直接打开.html','public/Parallel_v0.5_直接打开.html']){
  assert.equal(read(file),expected,'downloadable standalone HTML must embed this build\'s complete engine and frontend: '+file);
}
for(const file of ['app.js','offline.js','style.css','index.html']){
  assert.equal(read('dist/parallel/'+file),read(base+file),'Pages dist must use exactly the same shipped asset: '+file);
}
assert.equal(read('dist/Parallel_v0.5_直接打开.html'),expected,'Pages downloadable HTML must not lag behind current app logic');
assert(fs.existsSync(path.join(root,'public/Parallel_v0.5_HTML与源码_修复版.zip')),'Source archive must be emitted by the same build');
console.log('M08: release Pages, standalone HTML and canonical frontend/engine binaries are identical.');
