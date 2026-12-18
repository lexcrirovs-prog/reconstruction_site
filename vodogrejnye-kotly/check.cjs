// Проверка макета • 18.12.2026 • Codex / GPT-6. Используется установленный Playwright.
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
      const filters=['html','article','dialog[open]','dialog[open] .inside','dialog[open] #matrix','.model-table','td'];
      return [...document.querySelectorAll(filters.join(','))].filter(e=>e.clientWidth>0&&e.scrollWidth-e.clientWidth>1)
        .map(e=>[e.id||e.tagName,e.scrollWidth,e.clientWidth]);
    });
    assert.deepEqual(overflow,[],width+' '+where+JSON.stringify(overflow));
  }
  await fit('first screen');
  assert.equal(await page.locator('.pair.three article').count(),2);
  assert(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)));
  await page.locator('.more').click();
  const links=page.locator('#results a.name');
  assert.equal(await links.count(),35);
  await fit('all');
  const results=await page.locator('#results tbody tr').evaluateAll(rows=>rows.map(r=>[r.querySelector('a').href, r.querySelector('.price').textContent]));
  for(const [i,m] of data.entries()){
    assert.equal(results[i][0],'https://kotelpremium.ru'+m.url);
    assert.ok(clean(results[i][1]).includes(cost(m)+'₽'));
    if(m.series==='E')assert.equal(clean(results[i][1]),'от'+cost(m)+'₽Исполнение.01');
  }
  await page.locator('.compare').click();
  for(const p of [2500,3500,4000,5000]){
    await page.selectOption('#equal',String(p));
    await fit('compare '+p);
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
      for(const r of res)if(r.status==='rejected')errors.push(r.reason.message);
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
