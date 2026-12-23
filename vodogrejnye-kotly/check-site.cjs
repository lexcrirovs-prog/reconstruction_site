// 23.12.2026 · Codex / GPT-6 · 2026.12.23.3
// После node build.mjs --site. Сеть заменена файлами сборки. Формы не отправляем.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'site');
const origin = 'https://catalog.test/';
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const errors = [];
async function test(browser,width){
  const mobile = width===390;
  const page = await browser.newPage({viewport:{width,height:mobile?844:960},isMobile:mobile,
    hasTouch:mobile,deviceScaleFactor:mobile?3:2,reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const seen = new Set();
  let release;
  const hold = new Promise(resolve=>{release=resolve});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url = route.request().url();
    const file = url.slice(origin.length)||'index.html';
    if(!url.startsWith(origin)||!(/^(?:index\.html|(?:media|photos|thumbs)\/[a-z0-9-]+\.(?:webp|woff2|mp4))$/.test(file))){
      errors.push(url);
      return route.abort();
    }
    seen.add(file);
    // Имитируем медленный ответ на иллюстрации карточек, шрифты и миниатюры.
    if(file!=='index.html')await hold;
    await route.fulfill({path:path.join(root,file)});
  });
  const matching = re=>[...seen].filter(f=>re.test(f));
  const tap = sel=>mobile?page.locator(sel).first().tap():page.locator(sel).first().click();
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const marks=selector=>page.locator(selector+' .pass-icon use').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
  const neutral=await page.locator('#tabIcon').getAttribute('href');
  assert.deepEqual(await marks('.pair h2'),['#two','#three']);
  try{
    await tap('[data-ser="C"]');
    assert.equal(await page.inputValue('#series'),'C');
    assert.equal(await page.locator('#results tr.series-C').count(),8);
    assert.equal(await page.locator('#results tbody tr').count(),8);
    await page.waitForFunction(()=>[...document.querySelectorAll('.photo-open img')].slice(0,3)
      .every(i=>i.currentSrc.startsWith('data:image/webp')&&i.naturalWidth>80));
    assert.equal(await page.locator('tr.series-C').first().evaluate(r=>r.getBoundingClientRect().top<innerHeight),true);
    if(mobile)assert(await page.locator('.photo-open img[data-preview]').count()>0);
    assert.deepEqual(matching(/^(photos\/|media\/(?:fire|section)-)/),[]);
  }finally{release()}
  await page.waitForLoadState('load');
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(matching(mobile?/^media\/[cel]-576\.webp$/:/^media\/[cel]\.webp$/).length,3);
  await tap('.more');
  assert.equal(await page.locator('#results tr.series-C').count(),15);
  const last = page.locator('.photo-open img').last();
  await last.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('.photo-open img')].at(-1).naturalWidth>80);
  assert(matching(/^thumbs\//).length>0);
  for(const series of ['E','LONG','C']){
    await tap('[data-ser="'+series+'"]');
    assert.equal(await page.inputValue('#series'),series);
    assert.equal(await page.locator('tr.series-'+series).count(),8);
    const kind=series==='C'?'two':'three';
    assert.deepEqual(await marks('#results'),Array(8).fill('#'+kind));
    const tab=page.locator('#tabIcon');
    assert.equal(await tab.getAttribute('href'),await tab.getAttribute('data-'+kind));
    assert.notEqual(await tab.getAttribute('href'),neutral);
  }
  assert.deepEqual(matching(/^(photos\/|media\/(?:fire|section)-)/),[]);
  await tap('.photo-open');
  await page.waitForFunction(()=>document.querySelector('#largePhoto').naturalWidth>400);
  assert.equal(matching(/^photos\//).length,1);
  assert.deepEqual(await marks('#photoCaption'),['#two']);
  await tap('#photos .close');
  await tap('.reset');
  assert.equal(await page.locator('#tabIcon').getAttribute('href'),neutral);
  await tap('.compare');
  await page.waitForFunction(()=>[...document.querySelectorAll('.cut-model img')].every(i=>i.naturalWidth===2200));
  assert.equal(matching(/^media\/section-/).length,3);
  assert.deepEqual(await marks('.cut-label'),['#two','#three','#three']);
  assert.deepEqual(await marks('#matrix'),['#two','#three','#three']);
  await tap('.cut-c .cut-open');
  for(const [i,type] of ['#two','#three','#three','#two'].entries()){
    await tap('[data-switch="'+(i%3)+'"]');
    assert.deepEqual(await marks('#detail .path-toggle'),[type]);
  }
  assert.equal(matching(/\.mp4$/).length,0);
  await page.close();
  console.log('OK',width,'px. Серия C до загрузки медиа, прокрутка, галерея и сравнение без анимации.');
}
(async()=>{
  assert(Buffer.byteLength(html)<150000,'Проверить вес начального HTML');
  assert(!html.includes('data:video/'));
  for(const name of ['C','E','LONG'])assert(html.includes('data-ser="'+name+'" href="#models?series='+name+'"'));
  const browser = await chromium.launch();
  try{
    for(const w of [390,1440])await test(browser,w);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
