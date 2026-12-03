const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {OUT,RELEASE_ASSETS,releaseId,releaseManifest,run}=require('../scripts/m09-release-manifest.cjs');
const filename=path.join(OUT,'parallel/release-manifest.json');
const actual=JSON.parse(fs.readFileSync(filename,'utf8'));
assert.deepEqual(actual,run('--check'),'Published release inventory must exactly match the built payload');
assert.deepEqual(actual,releaseManifest());
assert.equal(actual.releaseId,releaseId(),'The cache key and release ID must come from actual current source bytes');
assert.equal(new Set(actual.assets.map(x=>x.path)).size,RELEASE_ASSETS.length);
assert(actual.assets.every(x=>/^[a-f0-9]{64}$/.test(x.sha256)&&x.bytes>0));
assert(actual.assets.every(x=>!x.path.includes('private')&&!x.path.includes('secret')));
assert(!JSON.stringify(actual).includes('api_key'));
assert(!JSON.stringify(actual).includes('M09_FAKE_PRIVATE_TEXT'));
assert.equal(actual.format,'parallel-release-manifest');
assert.equal(actual.schemaVersion,1);
// Changing any release artifact bytes without rewriting its manifest must be detected.
const target=path.join(OUT,'parallel/app.js');
const altered=releaseManifest(file=>file===target
  ?Buffer.concat([fs.readFileSync(file),Buffer.from('// synthetic drift')])
  :fs.readFileSync(file));
assert.notDeepEqual(altered,actual,'M09 must reject a shipped JS file changed after release attestation');
assert.notEqual(altered.assets.find(x=>x.path==='parallel/app.js').sha256,
                actual.assets.find(x=>x.path==='parallel/app.js').sha256);
const canonical=path.join(__dirname,'../public/parallel/offline.js');
const different=releaseId(file=>file===canonical
  ?Buffer.concat([fs.readFileSync(file),Buffer.from('// changed engine')])
  :fs.readFileSync(file));
assert.notEqual(different,actual.releaseId,'M09 must rotate the browser cache key for a new engine');
const initial=fs.readFileSync(filename,'utf8');
run('--write');
assert.equal(fs.readFileSync(filename,'utf8'),initial,'Repeated builds must create identical metadata without timestamps');
// Archive metadata must not depend on a checkout's file times or file mode.
const archive = path.join(OUT,'Parallel_v0.5_HTML与源码_修复版.zip');
execFileSync('python3',['-c',`
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.infolist(), "Empty release ZIP"
    for entry in z.infolist():
        assert entry.date_time == (1980, 1, 1, 0, 0, 0), "Non-portable checkout timestamp: " + entry.filename
        assert entry.create_system == 3 and entry.external_attr >> 16 == 0o100644, "Non-portable checkout mode: " + entry.filename
`,archive],{stdio:'inherit'});
const webkit=fs.readFileSync(path.join(__dirname,'../.github/workflows/pages.yml'),'utf8');
assert(webkit.includes('node tests/m09-release-integrity.test.cjs'),'Release provenance tests must gate Pages deployment');
const browserStep=webkit.indexOf('name: Run mobile-size WebKit regression suite');
const uploadStep=webkit.indexOf('uses: actions/upload-pages-artifact@v3');
assert(browserStep>=0&&uploadStep>browserStep);
assert.match(webkit.slice(browserStep,uploadStep),
  /run: node scripts\/m09-release-manifest\.cjs --check/,
  'Read-only manifest check must run after browser tests and before Pages upload');
console.log('M09: release fingerprints, deterministic manifest, static asset cache bust, tamper rejection passed.');
