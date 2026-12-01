const fs = require('fs');
const path = require('path');

const baseDir = __dirname;
const staticDir = path.join(baseDir, 'static');
const {previewBootstrap}=require('./chat-preview-assets.cjs');
const stickerNames=["dog-shock","dog-happy","dog-sleep","dog-confused","dog-stars","dog-smug","dog-angry","dog-cover"];
const stickerAssets=Object.fromEntries(stickerNames.map(id=>[id,'data:image/png;base64,'+fs.readFileSync(path.join(staticDir,'sticker-'+id+'.png')).toString('base64')]));
const previews=previewBootstrap(staticDir)+';globalThis.ParallelStickerAssets='+JSON.stringify(stickerAssets)+';';
// Preview bytes are canonical in static/. Copy the verified original into Pages without re-encoding.
const publicStatic=path.resolve(baseDir,'..','..','public','parallel');
fs.mkdirSync(publicStatic,{recursive:true});
for(const name of ['chat-location.jpg','chat-photo-user.webp','chat-photo-ai.webp','chat-video-call.jpg',...stickerNames.map(id=>'sticker-'+id+'.png')]){
  fs.copyFileSync(path.join(staticDir,name),path.join(publicStatic,name));
}

const indexHtml = fs.readFileSync(path.join(staticDir, 'index.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(staticDir, 'style.css'), 'utf8');
const offlineJs = fs.readFileSync(path.join(staticDir, 'offline.js'), 'utf8');
const appJs = fs.readFileSync(path.join(staticDir, 'app.js'), 'utf8');

let portableHtml = indexHtml
  .replace(
    '<title>Parallel — 跨世界心动</title><link rel="stylesheet" href="/style.css">',
    () => `<title>Parallel — 跨世界心动 (单文件直开版)</title><style>${styleCss}</style>`
  )
  .replace(
    '<script src="/app.js" defer></script>',
    () => `<script>${previews}</script><script>${offlineJs}</script><script>${appJs}</script>`
  );

const outPaths = [
  path.resolve(baseDir, '..', 'Parallel_v0.5_直接打开.html'),
  path.resolve(baseDir, '..', '..', 'public', 'Parallel_v0.5_直接打开.html'),
];

for (const outPath of outPaths) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, portableHtml, 'utf8');
  console.log('Built portable HTML:', outPath, `(${fs.statSync(outPath).size} bytes)`);
}
