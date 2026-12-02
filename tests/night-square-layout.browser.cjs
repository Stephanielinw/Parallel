'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const source=path.resolve(__dirname,'../parallel_src/parallel_ai_date/static/style.css');
const css=fs.readFileSync(source,'utf8');
const fixture='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
  '<div class="backdrop"></div><div class="shell"><aside class="sidebar glass"></aside>' +
  '<section class="main-panel glass"><header class="topbar"><div class="topbar-title"><div class="eyebrow">EVERYONE HAS A STORY</div><h1>广场</h1></div><button class="icon-btn">+</button></header>' +
  '<main class="main-view"><div class="sq-screen"><div class="sq-heading"><button class="sq-notice-entry">互动消息</button><button class="icon-btn">刷新</button></div><div class="sq-feed">' +
  ['Carlos','Leon'].map(name=>'<article class="sq-post"><button class="sq-avatar-btn"><span class="mini-avatar">'+name[0]+'</span></button><div class="sq-post-main"><div class="sq-post-author"><button class="sq-name">'+name+'</button><small>已匹配</small></div><div class="sq-body">A sample post to test the square feed without using an account.</div><div class="sq-meta"><small>12月2日 11:33</small></div><div class="sq-interactions"><div class="sq-likers">♡ Lin</div><div class="sq-comments"><div class="sq-comment">A sample reply.</div></div></div></div></article>').join('')+
  '</div></div></main><nav class="mobile-nav"><button class="active">广场</button></nav></section></div>';

async function view(browser,width,theme,stylesheet=css,capture=''){
  const context=await browser.newContext({viewport:{width,height:844},hasTouch:width<871});
  try{
    const page=await context.newPage();
    await page.setContent(fixture);
    await page.addStyleTag({content:stylesheet});
    await page.evaluate(t=>document.documentElement.dataset.parallelTheme=t,theme);
    if(capture)await page.screenshot({path:capture,animations:'disabled'});
    await page.keyboard.press('Tab');
    return await page.evaluate(()=>{
      const get=sel=>getComputedStyle(document.querySelector(sel));
      const frame=get('.main-panel'),post=get('.sq-post'),comments=get('.sq-comments');
      const tray=get('.sq-interactions'),nav=get('.mobile-nav'),button=get('.topbar .icon-btn');
      return {
        frame:[frame.borderTopWidth,frame.borderRightWidth,frame.borderBottomWidth,frame.borderLeftWidth],
        post:[post.borderTopWidth,post.borderRightWidth,post.borderBottomWidth,post.borderLeftWidth],
        postBackground:post.backgroundColor,postRadius:post.borderRadius,
        trayRadius:tray.borderRadius,trayBackground:tray.backgroundColor,panelBackground:frame.backgroundColor,
        commentsBackground:comments.backgroundColor,commentsDivider:comments.borderTopWidth,
        navBorder:nav.borderTopWidth,buttonBorder:button.borderTopWidth,
        buttonFocus:[button.outlineStyle,button.outlineWidth],
        buttonFocused:document.activeElement===document.querySelector('.topbar .icon-btn'),
      };
    });
  }finally{await context.close();}
}

(async()=>{
  const engine=process.env.TEST_BROWSER==='webkit'?webkit:chromium;
  const args=engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined}: {};
  const browser=await engine.launch(args);
  try{
    const screenshots=process.env.SQUARE_SCREENSHOT_DIR;
    if(screenshots)fs.mkdirSync(screenshots,{recursive:true});
    const out=label=>screenshots?path.join(screenshots,label+'.png'):'';
    const day=await view(browser,390,'day',css,out('mobile-day'));
    const night=await view(browser,390,'night',css,out('mobile-night'));
    for(const active of [day,night]){
      assert.deepEqual(active.frame,['0px','0px','0px','0px'],'mobile main panel must meet the viewport without a frame');
      assert.deepEqual(active.post,['0px','0px','1px','0px'],'feed items must only have a bottom separator');
      assert.equal(active.postBackground,'rgba(0, 0, 0, 0)','post should sit directly on the page surface');
      assert.equal(active.postRadius,'0px','feed items are not rounded cards');
      assert.equal(active.trayRadius,'8px');
      assert.notEqual(active.trayBackground,active.panelBackground,'reaction tray must stand out from the post surface');
      assert.equal(active.commentsBackground,'rgba(0, 0, 0, 0)','comments share the reaction tray background');
      assert.equal(active.commentsDivider,'1px');
      assert.notEqual(active.navBorder,'0px','mobile navigation controls keep their border');
      assert.notEqual(active.buttonBorder,'0px','header controls keep their border');
      assert.equal(active.buttonFocused,true);
      assert.notEqual(active.buttonFocus[0],'none','keyboard focus stays visible');
      assert.notEqual(active.buttonFocus[1],'0px','keyboard focus keeps a visible outline');
    }
    const tablet=await view(browser,870,'night');
    assert.deepEqual(tablet.frame,['0px','0px','0px','0px'],'mobile breakpoint is inclusive');
    const desktopDay=await view(browser,1280,'day');
    const desktopNight=await view(browser,1280,'night');
    assert.deepEqual(desktopNight.frame,desktopDay.frame,'night does not change the desktop frame geometry');
    assert.equal(desktopNight.frame[0],'2px','desktop panel keeps the intentional frame');
    assert.deepEqual(desktopNight.post,desktopDay.post,'desktop Square posts likewise use a single divider');
    console.log('Night Square: mobile and desktop frame, feed dividers, inset surfaces, controls and keyboard focus passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
