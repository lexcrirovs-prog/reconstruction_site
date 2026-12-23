// Проверка макета • 23.12.2026 • Codex / GPT-6. Используется установленный Playwright.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'index.html')).href;
const data=JSON.parse(fs.readFileSync(path.resolve(__dirname,'src/models.json'),'utf8'));
const errors=[];
const clean=s=>s.replace(/[\s\u00a0]/g,'');
const cost=m=>(m.min/100).toFixed(m.min%100?2:0).replace('.',',');
async function verify(browser,width){
  const page=await browser.newPage({viewport:{width,height:width<600?844:930},locale:'ru-RU',isMobile:width<600,hasTouch:width<600,offline:true});
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>errors.push([width,String(e)]));
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push([width,'external request']);});
  await page.goto(url);
  await page.evaluate(()=>document.fonts.ready);
  async function fit(where){
    const overflow=await page.evaluate(()=>{
      const filters=['html','article','dialog[open]','dialog[open] .inside','dialog[open] #matrix','.cut-box','.cut-title','.viewbar','.cut-controls','.variants','.model-table','td'];
      return [...document.querySelectorAll(filters.join(','))].filter(e=>e.clientWidth>0&&e.scrollWidth-e.clientWidth>1)
        .map(e=>[e.id||e.tagName,e.scrollWidth,e.clientWidth]);
    });
    assert.deepEqual(overflow,[],width+' '+where+JSON.stringify(overflow));
  }
  await fit('first screen');
  assert.equal(await page.locator('.pair.three article').count(),2);
  assert(await page.evaluate(()=>[...document.images].every(i=>i.id==='largePhoto'||i.hasAttribute('data-src') ? !i.hasAttribute('src') : i.complete&&i.naturalWidth>0)));
  await page.locator('.more').click();
  const links=page.locator('#results a.name');
  assert.equal(await links.count(),35);
  await fit('all');
  const results=await page.locator('#results tbody tr').evaluateAll(rows=>rows.map(r=>[r.querySelector('a').href, r.querySelector('.price').textContent]));
  for(const [i,m] of data.entries()){
    assert.equal(results[i][0],'https://kotelpremium.ru'+m.url);
    assert.ok(clean(results[i][1]).includes(cost(m)+'₽'));
    const prefix=m.series==='LONG'||m.container?'':'от';
    const edition=m.series==='LONG'?'Толькоисполнение.01':'Возможныисполнения.01и.02';
    assert.equal(clean(results[i][1]),prefix+cost(m)+'₽'+edition);
  }
  assert.equal(await page.locator('.photo-open').count(),35);
  const signs=await page.locator('tr .name small use').evaluateAll(icons=>icons.map(i=>i.getAttribute('href')));
  assert.deepEqual(signs,data.map(m=>m.series==='C'?'#two':'#three'));
  await page.waitForFunction(()=>[...document.querySelectorAll('.photo-open img')].every(img=>img.naturalWidth>80));
  const thumb=page.locator('.series-E .photo-open').first();
  await thumb.scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>scrollY);
  await thumb.click();
  await page.waitForFunction(()=>document.querySelector('#largePhoto').naturalWidth>500);
  assert.equal(await page.locator('#photoTitle').textContent(),'Фото серии PREMIUM E');
  assert.equal(await page.locator('#photoCount').textContent(),'1 из 2');
  await fit('gallery');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#photoCount').textContent(),'2 из 2');
  await page.locator('#photos .prev').click();
  await page.locator('#photoZoom').click();
  assert(await page.locator('#photoWindow').evaluate(v=>v.scrollWidth>v.clientWidth));
  await page.locator('#photoZoom').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#photos').isVisible(),false);
  assert(Math.abs(before-await page.evaluate(()=>scrollY))<3);
  if(width===390||width===1440){
    for(const [i,m] of data.entries()){
      await page.locator('.photo-open').nth(i).click();
      await page.waitForFunction(()=>document.querySelector('#largePhoto').naturalWidth>450);
      assert.equal(await page.locator('#photoCaption use').getAttribute('href'),m.series==='C'?'#two':'#three');
      await fit('photo '+m.name);
      await page.locator('#photos .close').click();
      await page.locator('.line-quote').nth(i).click();
      const locked=m.series==='LONG';
      assert.equal(await page.locator('#editionField').isVisible(),!locked);
      const mail=async()=>decodeURIComponent(await page.locator('#mail').getAttribute('href'));
      if(locked){
        assert((await mail()).includes('исполнение .01'));
        assert(!(await mail()).includes('исполнение .02'));
      }else{
        await page.selectOption('#edition','.02');
        assert((await mail()).includes('исполнение .02'));
        assert(!(await page.locator('#quotePrice').textContent()).includes('₽'));
      }
      await page.locator('#inquiry .close').click();
    }
  }
  await page.locator('.compare').click();
  assert.equal(await page.locator('.cut-open').count(),3);
  await page.waitForFunction(()=>[...document.querySelectorAll('.cut-model img')].every(img=>img.naturalWidth>0));
  assert.deepEqual(await page.locator('.cut-model img').evaluateAll(imgs=>imgs.map(m=>[m.naturalWidth,m.naturalHeight])),Array(3).fill([2200,1496]));
  assert.deepEqual(await page.locator('.cut-open').evaluateAll(items=>items.map(b=>b.querySelectorAll('svg.gas text').length)),[2,3,3]);
  await page.locator('#comparison .path-toggle').click();
  assert.equal(await page.locator('.cut-c .gas').evaluate(el=>getComputedStyle(el).opacity),'1');
  await page.locator('.cut-e button').click();
  assert.equal(await page.locator('#detailTitle').innerText(),'PREMIUM E-2500');
  await fit('detail');
  await page.locator('[data-switch="2"]').click();
  assert.equal(await page.locator('#detailTitle').innerText(),'PREMIUM E LONG-2500');
  await page.locator('.zoom').click();
  assert(await page.locator('.viewport').evaluate(v=>v.scrollWidth>v.clientWidth));
  await page.locator('.zoom').click();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#detailTitle').innerText(),'PREMIUM C-2500');
  await page.locator('#detail .path-toggle').click();
  await page.keyboard.press('Escape');
  assert(await page.locator('#comparison').isVisible());
  assert.equal(await page.locator('#comparison .path-toggle').getAttribute('aria-pressed'),'false');
  for(const p of [2500,3500,4000,5000]){
    await page.selectOption('#equal',String(p));
    await fit('compare '+p);
    assert.deepEqual((await page.locator('#matrix tbody tr').nth(1).locator('td').allInnerTexts()).map(clean),['.01и.02','.01и.02','только.01']);
    const values=await page.locator('#matrix tr:last-child td').allInnerTexts();
    assert.deepEqual(values.map(clean),data.filter(m=>m.power===p&&m.temp===115).map(cost));
  }
  await page.selectOption('#equal','2500');
  await page.locator('#matches').click();
  assert.equal(await links.count(),3);
  assert.ok(page.url().endsWith('#models?power=2500&temp=115'));
  await page.locator('.line-quote').nth(1).click();
  const mail=decodeURIComponent(await page.locator('#mail').getAttribute('href'));
  assert.ok(mail.includes('E-2500')&&mail.includes('исполнение .01'));
  await fit('quote');
  await page.keyboard.press('Escape');
  await page.locator('[data-ser="LONG"]').click();
  await page.selectOption('#temp','150');
  assert.equal(await links.count(),6);
  assert.equal(await links.filter({hasText:'Перегретая'}).count(),6);
  await fit('long');
  await page.reload();
  assert.equal(await links.count(),6);
  await page.selectOption('#series','C');
  assert.equal(await links.count(),0);
  await page.locator('#moreOptions').click();
  assert.equal(await links.count(),6);
  await page.locator('[data-ser="C"]').click();
  await page.selectOption('#power','3000');
  assert.equal(await links.count(),2);
  assert.ok(clean(await page.locator('#results tr').filter({hasText:'контейнера'}).innerText()).includes('2950000₽'));
  await page.locator('.reset').click();
  assert.equal(await page.locator('#status').innerText(),'35 моделей');
  if(width<=1020){
    await page.locator('.hamb').click();
    assert.ok(await page.locator('#navigation').isVisible());
    await page.locator('#navigation .close').click();
  }
  await page.close();
  console.log('OK '+width+' px');
}
(async()=>{
  assert.equal(data.length,35);assert.equal(new Set(data.map(m=>m.url)).size,35);
  assert.deepEqual(['C','E','LONG'].map(s=>data.filter(m=>m.series===s).length),[15,8,12]);
  assert.ok(data.every(m=>m.min>0&&Number.isSafeInteger(m.min)));
  const browser=await chromium.launch();
  try{
    for(const group of [[320,360,375,390,430],[600,680,768,879,880],[960,1024,1280,1366,1440,1920]]){
      const res=await Promise.allSettled(group.map(w=>verify(browser,w)));
      for(const r of res)if(r.status==='rejected')errors.push(r.reason.stack||r.reason.message);
    }
    // Проверяем декодирование встроенных роликов, остановку и настройки движения.
    const demo=await browser.newPage({offline:true,viewport:{width:1366,height:840},reducedMotion:'reduce'});
    demo.setDefaultTimeout(7500);
    await demo.goto(url);await demo.locator('.compare').click();
    const media=()=>demo.evaluate(()=>[...document.querySelectorAll('.cut-open video')].map(v=>v.paused));
    assert.deepEqual(await media(),[true,true,true]);
    await demo.locator('#comparison .motion-toggle').click();
    await demo.waitForFunction(()=>[...document.querySelectorAll('.cut-open video')].every(v=>v.currentTime>0 && v.readyState>=2 && v.videoWidth>600 && v.muted && v.loop));
    await demo.locator('.cut-c .cut-open').click();
    await demo.waitForFunction(()=>document.querySelector('#panel video').currentTime>0);
    assert.deepEqual(await media(),[true,true,true]);
    await demo.locator('#detail .motion-toggle').click();
    assert(await demo.locator('#panel video').evaluate(v=>v.paused));
    await demo.locator('#detail .close').click();
    await demo.locator('#comparison .close').click();
    await demo.close();
    console.log('OK: 3 встроенные анимации, пауза, крупный план, уменьшение движения.');
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
