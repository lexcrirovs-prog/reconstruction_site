// Версия 2026.12.23.3 • Codex / GPT-6. Денежные суммы храним в копейках.
'use strict';
const $ = id => document.getElementById(id);
const models = JSON.parse($('data').textContent);
const {photoMap,albums,photos} = JSON.parse($('photoData').textContent);
const number = new Intl.NumberFormat('ru-RU');
const currency = new Intl.NumberFormat('ru-RU', { minimumFractionDigits:2, maximumFractionDigits:2 });
const pretty = n => number.format(n).replace(/^(\d)(\d{3})$/, '$1\u00a0$2');
const amount = value => value ? (value%100 ? currency.format(value/100) : pretty(value/100)) + '\u00a0₽' : 'По запросу';
const price = m => (m.min && m.series!=='LONG' && !m.container ? 'от ' : '') + amount(m.min);
const detail = m => 'PREMIUM ' + m.name + (m.container ? ' для контейнера' : '') + ' · ' + m.temp + ' °C';
const productPage = m => 'https://kotelpremium.ru'+m.url;
const form = ['series','power','temp'];
const allPowers = [...new Set(models.map(m=>m.power))].sort((a,b)=>a-b);
const common = allPowers.filter(p=>new Set(models.filter(m=>m.power===p && m.temp===115).map(m=>m.series)).size===3);
let expanded = false;
for (const p of allPowers) $('power').add(new Option(pretty(p)+' кВт',p));
for (const p of common) $('equal').add(new Option(pretty(p)+' кВт',p));
$('chosen').add(new Option('Нужен подбор котла',''));
for(const [i,m] of models.entries()) $('chosen').add(new Option(detail(m),i));
// Одно соответствие для названия, строки списка, сравнения и значка вкладки.
const passType = m => m.series==='C'?'two':'three';
const passMark = m => '<svg class="pass-icon" aria-hidden="true"><use href="#'+passType(m)+'"/></svg>';
const tabIcon=$('tabIcon'), brandIcon=tabIcon.href;
function showTabIcon(type){
  const url=tabIcon.dataset[type] || brandIcon;
  if(tabIcon.href!==url)tabIcon.href=url;
}
const passLabel = m => passType(m)==='two' ? 'Двухходовый' : 'Трёхходовый';
function optionText(m) {
  const type = passLabel(m);
  if (m.container) return type+' · Для контейнера';
  return type + (m.temp===150 ? ' · Перегретая вода' : '');
}
// Исполнения и основание цены — разные данные. У E цену «от» берём только из .01.
const variants = m => m.series==='LONG' ? 'Только исполнение\u00a0.01' : 'Возможны исполнения .01\u00a0и\u00a0.02';
const albumFor = m => albums[photoMap[m.name].album];
const seriesName = m => m.series==='LONG' ? 'E LONG' : m.series;
function photoLabel(m) {
  return photoMap[m.name].seriesPhoto ? 'Фото серии PREMIUM '+seriesName(m) : 'Фото PREMIUM '+m.name;
}
// Предзагружаем лишь ближайшие к экрану миниатюры. Полные снимки открывает галерея.
function loadPreview(img){
  img.src=img.dataset.preview;
  img.removeAttribute('data-preview');
}
const previews = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting || !target.isConnected || !target.hasAttribute('data-preview'))continue;
    previews.unobserve(target);
    loadPreview(target);
  }
},{rootMargin:'240px 0px'}) : null;
function row(m){
  const i=models.indexOf(m), images=albumFor(m);
  const preview=photos[images[0]].preview;
  const source=preview.startsWith('data:') ? 'src' : 'data-preview';
  return '<tr class="series-'+m.series+'"><td><div class="model-info">'+
    '<button class="photo-open" data-photo="'+i+'" aria-haspopup="dialog" aria-label="Открыть фото. '+detail(m)+'" title="'+photoLabel(m)+'">'+
    '<img '+source+'="'+preview+'" decoding="async" width="80" height="60" alt=""><svg aria-hidden="true"><use href="#expand"/></svg></button>'+
    '<a class="name" href="'+productPage(m)+'" translate="no"><span>PREMIUM '+m.name+'</span><small>'+passMark(m)+optionText(m)+'</small></a></div></td>'+
    '<td class="mode">'+m.temp+'&nbsp;°C &nbsp;/&nbsp; '+number.format(m.pressure)+'&nbsp;МПа</td>'+
    '<td class="dimension">'+m.size.join(' × ')+' мм</td>'+
    '<td class="price">'+price(m)+'<small>'+variants(m)+'</small></td>'+
    '<td><button class="text line-quote" data-id="'+i+'" aria-label="Запросить КП на '+detail(m)+'">Запросить КП</button></td></tr>';
}
const choose = () => models.filter(m=>form.every(f=>!$(f).value || String(m[f])===$(f).value));
function update(){
  const found=choose(), count=found.length;
  const kind=count && found.every(m=>passType(m)===passType(found[0])) ? passType(found[0]) : '';
  showTabIcon(kind);
  const plural=new Intl.PluralRules('ru').select(count);
  $('status').textContent=count ? count+' '+({one:'модель',few:'модели',many:'моделей'})[plural] : 'Моделей по этим условиям нет';
  document.querySelector('.reset').hidden=!form.some(f=>$(f).value);
  $('priceNote').hidden=!count;
  $('basePrice').hidden=!found.some(m=>m.series==='E');
  const more=document.querySelector('.more');
  more.hidden=count<=8;
  more.textContent=expanded ? 'Свернуть список' : 'Показать все ('+count+')';
  for(const a of document.querySelectorAll('[data-ser]')){
    if($('series').value===a.dataset.ser) a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  }
  previews?.disconnect();
  $('results').innerHTML=count ? '<table class="model-table" aria-label="Модели водогрейных котлов"><thead><tr>'+
    '<th scope="col">Фото и модель</th><th scope="col">Температура / давление</th><th class="dimension" scope="col">Длина × ширина × высота</th><th scope="col">Цена с НДС</th><th scope="col" aria-label="Запрос"></th>'+
    '</tr></thead><tbody>'+found.slice(0,expanded?count:8).map(row).join('')+'</tbody></table>' :
    '<div class="empty"><p>'+($('temp').value==='150'?'Перегретая вода до 150 °C доступна у E LONG.':'Попробуйте другую мощность или выберите все серии.')+'</p>'+
    '<button class="text" id="moreOptions">'+($('temp').value==='150'?'Показать все E LONG на 150 °C':'Показать все модели')+'</button></div>';
  for(const img of $('results').querySelectorAll('img[data-preview]')){
    if(previews)previews.observe(img);
    else {img.loading='lazy';loadPreview(img);}
  }
}
function apply(state={}){
  for(const key of form){
    const value=String(state[key] || '');
    $(key).value=Array.from($(key).options).some(o=>o.value===value)?value:'';
  }
  expanded=state.list==='all';
  update();
}
function save(scroll=false){
  const params=new URLSearchParams();
  for(const key of form) if($(key).value) params.set(key,$(key).value);
  if(expanded)params.set('list','all');
  const hash='#models'+(params.size?'?'+params:'');
  if(location.hash!==hash)history.pushState(null,'',hash);
  if(scroll)goToModels();
}
function goToModels(focus=true){
  if(focus)$('models').focus({preventScroll:true});
  $('models').scrollIntoView({block:'start'});
}
function readUrl(){
  const [where,params]=location.hash.split('?');
  apply(Object.fromEntries(new URLSearchParams(where==='#models'?params:'')));
}
window.addEventListener('popstate',()=>{
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
  readUrl();
});
for(const f of form) $(f).addEventListener('change',()=>{ expanded=false;update();save(); });
for(const a of document.querySelectorAll('[data-ser]')){
  a.addEventListener('click',ev=>{
    if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
    ev.preventDefault();
    apply({series:a.dataset.ser});save(true);
  });
}
document.querySelector('.reset').onclick=()=>{ apply(); save(true) };
document.querySelector('.more').onclick=()=>{
  expanded=!expanded;update();save(!expanded);
  if(expanded)$('results').querySelectorAll('a.name')[8].focus();
};
$('results').addEventListener('click',ev=>{
  const btn=ev.target.closest('button');
  if(!btn)return;
  if(btn.id==='moreOptions'){
    apply($('temp').value==='150'?{series:'LONG',temp:150}:{});
    save(true);
  } else if(btn.hasAttribute('data-photo')) openPhotos(models[btn.dataset.photo],btn.querySelector('img'));
  else quote(btn.dataset.id);
});
function compare(){
  const list=models.filter(m=>m.power===Number($('equal').value) && m.temp===115 && !m.container);
  const fields=[['Ходов',m=>'<span class="pass-count">'+passMark(m)+(passType(m)==='two'?2:3)+'</span>'],['Исполнения',m=>m.series==='LONG'?'только .01':'.01 и .02'],['Длина, мм',m=>pretty(m.size[0])],['Ширина, мм',m=>pretty(m.size[1])],['Высота, мм',m=>pretty(m.size[2])],['Цена, ₽',m=>amount(m.min).replace(/.₽$/,'').replace(/,(\d{2})$/,'<span class="cents">,$1</span>')]];
  $('matrix').innerHTML='<table aria-label="Котлы одинаковой мощности"><thead><tr><th scope="col">Серия</th>'+
    list.map(m=>'<th scope="col" translate="no">'+(m.series==='LONG'?'E LONG':m.series)+'</th>').join('')+
    '</tr></thead><tbody>'+fields.map(([name,fn])=>'<tr><th scope="row">'+name+'</th>'+list.map(m=>'<td>'+fn(m)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const [,e,long]=list;
  $('difference').textContent='При мощности '+pretty(e.power)+' кВт версия E LONG на '+(long.size[0]-e.size[0])+' мм длиннее E и на '+amount(long.min-e.min)+' дороже.';
}
$('equal').onchange=compare;
$('matches').onclick=()=>{
  $('comparison').close();
  apply({power:$('equal').value,temp:115});
  save(true);
};
function initEdition(){
  const m=models[$('chosen').value];
  $('editionField').hidden=!m||m.series==='LONG';
  $('edition').value=(m?.series==='LONG' || m?.container) ? '.01' : (m?.variant || '');
  prepareEmail();
}
function prepareEmail(){
  const m=models[$('chosen').value];
  const execution=$('edition').value;
  // У контейнерной модели индекс .01 уже входит в название карточки.
  const selected=m ? detail(m).replace('C-3000.01 для контейнера','C-3000 для контейнера') : '';
  const subject=m?'Запрос КП на '+selected:'Подбор водогрейного котла';
  const lines=['Добрый день!','',m?'Прошу подготовить коммерческое предложение на '+selected+(execution?', исполнение '+execution:'')+'.':'Прошу помочь с подбором водогрейного котла.'];
  if(m)lines.push(productPage(m));
  lines.push('','Количество котлов: ','Город поставки: ','Контактное лицо: ','Телефон: ');
  const listedPrice=m && execution!=='.02' ? price(m)+' с НДС' : '';
  $('quotePrice').textContent=!m ? '' : execution==='.02' ? 'Стоимость исполнения .02 уточнит менеджер.' :
    listedPrice+(m.series==='LONG'?' · Только исполнение .01':m.variant?' за исполнение .01':'');
  $('mail').href='mailto:premium-gas@mail.ru?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(lines.join('\r\n'));
}
$('chosen').onchange=initEdition;
$('edition').onchange=prepareEmail;
function quote(id){
  $('chosen').value=id ?? (choose().length===1 ? String(models.indexOf(choose()[0])) : '');
  initEdition();$('inquiry').showModal();
}
for(const btn of document.querySelectorAll('[data-quote]'))btn.onclick=()=>quote();
for(const btn of document.querySelectorAll('[data-dialog]'))btn.onclick=()=>{
  const dialog=$(btn.dataset.dialog);
  if(dialog.id==='comparison'){
    $('equal').value=common.includes(Number($('power').value))?$('power').value:String(common[0]);compare();
  }
  dialog.showModal();dialog.scrollTop=0;
  if(dialog===comparison)enableMedia();
};
for(const d of document.querySelectorAll('dialog')){
  d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const rect=d.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
  });
}
readUrl();
if(location.hash.startsWith('#models'))requestAnimationFrame(()=>goToModels(false));

// Срезы показаны для трёх реальных сборок на 2 500 кВт. Выбор мощности меняет таблицу.
const comparison=$('comparison'), detailView=$('detail');
const cuts=Array.from(document.querySelectorAll('.cut-open'));
const stillMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let motionOn=!stillMotion.matches, pathsOn=false, detailIndex=0;
const zoomBtn=document.querySelector('.zoom'), viewport=document.querySelector('.viewport');
const newControls=document.querySelector('.cut-controls').cloneNode(true);
document.querySelector('.viewbar').append(newControls);
function enableMedia(){
  const active=detailView.open?detailView:comparison.open?comparison:null;
  // Даже preload="none" не экономит трафик, когда ролик встроен в HTML.
  // Сначала показываем корпус. Только после загрузки его разреза запускаем огонь.
  for(const img of active?.querySelectorAll('.cut-model img') || []){
    if(!img.complete || img.dataset.src)img.onload=enableMedia;
    if(img.dataset.src){
      img.src=img.dataset.src;
      img.removeAttribute('data-src');
    }
  }
  for(const video of document.querySelectorAll('.cut-model video')){
    if(motionOn && !document.hidden && active?.contains(video) && video.parentElement.querySelector('img').naturalWidth){
      if(video.dataset.src){
        video.src=video.dataset.src;
        video.removeAttribute('data-src');
      }
      video.muted=true;
      video.onplaying=()=>video.classList.add('ready');
      video.onerror=()=>video.classList.remove('ready');
      const started=video.play();
      if(started)started.catch(()=>video.classList.remove('ready'));
    }else{
      video.pause();
    }
  }
  for(const btn of document.querySelectorAll('.motion-toggle')){
    const label=motionOn?'Поставить анимацию на паузу':'Включить анимацию';
    btn.setAttribute('aria-label',label);
    btn.title=label;
    btn.querySelector('use').setAttribute('href',motionOn?'#motion':'#continue');
  }
  document.body.classList.toggle('motion-off',!motionOn);
}
function displayPaths(){
  document.body.classList.toggle('with-paths',pathsOn);
  document.querySelectorAll('.path-toggle').forEach(b=>b.setAttribute('aria-pressed',String(pathsOn)));
}
function zoom(on){
  zoomBtn.setAttribute('aria-pressed',String(on));
  zoomBtn.querySelector('span').textContent=on?'Уменьшить':'Увеличить';
  $('panel').classList.toggle('big',on);
  viewport.scrollLeft=on?(viewport.scrollWidth-viewport.clientWidth)*.50:0;
  viewport.scrollTop=on?(viewport.scrollHeight-viewport.clientHeight)*(detailIndex===2 ? .63 : .54):0;
}
function detailSelect(i){
  if(!cuts[i])return;
  detailIndex=i;
  const btn=cuts[i];
  $('detailTitle').textContent=btn.dataset.model;
  $('detailText').textContent=btn.dataset.explain;
  const mark=btn.closest('.cut-box').querySelector('.cut-label use').getAttribute('href');
  detailView.querySelector('.path-toggle use').setAttribute('href',mark);
  document.querySelectorAll('[data-switch]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  $('panel').querySelector('video')?.pause();
  $('panel').replaceChildren(btn.querySelector('.cut-model').cloneNode(true));
  $('panel').querySelector('video').classList.remove('ready');
  zoom(false);
  enableMedia();
}
cuts.forEach((btn,i)=>btn.addEventListener('click',()=>{
  detailView.showModal();
  detailSelect(i);
  detailView.scrollTop=0;
}));
document.querySelectorAll('[data-switch]').forEach(btn=>btn.onclick=()=>detailSelect(Number(btn.dataset.switch)));
zoomBtn.onclick=()=>zoom(!$('panel').classList.contains('big'));
document.querySelectorAll('.path-toggle').forEach(btn=>btn.onclick=()=>{pathsOn=!pathsOn;displayPaths()});
document.querySelectorAll('.motion-toggle').forEach(btn=>btn.onclick=()=>{motionOn=!motionOn;enableMedia()});
detailView.addEventListener('keydown',e=>{
  if($('panel').classList.contains('big')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    detailSelect((detailIndex+(e.key==='ArrowRight'?1:cuts.length-1))%cuts.length);
    document.querySelector('[data-switch="'+detailIndex+'"]').focus({preventScroll:true});
  }
});
detailView.addEventListener('close',()=>{
  $('panel').querySelector('video')?.pause();
  $('panel').replaceChildren();
  enableMedia();
});
comparison.addEventListener('close',enableMedia);
document.addEventListener('visibilitychange',enableMedia);
stillMotion.addEventListener('change',()=>{motionOn=!stillMotion.matches;enableMedia()});
displayPaths();
enableMedia();

// На телефоне увеличенную картинку можно прокручивать пальцем.
let startPan=null;
viewport.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0||!$('panel').classList.contains('big'))return;
  startPan=[e.clientX+viewport.scrollLeft,e.clientY+viewport.scrollTop];
  viewport.setPointerCapture(e.pointerId);
  viewport.classList.add('panning');
});
viewport.addEventListener('pointermove',e=>{
  if(!startPan)return;
  viewport.scrollLeft=startPan[0]-e.clientX;
  viewport.scrollTop=startPan[1]-e.clientY;
});
viewport.addEventListener('lostpointercapture',()=>{
  startPan=null;
  viewport.classList.remove('panning');
});

// Прямая ссылка позволяет открыть сравнение сразу при загрузке страницы.
if(location.hash==='#compare'||document.body.dataset.start==='compare'){
  document.querySelector('.compare').click();
}

// Заводские фотографии открываются независимо от ссылки на товар.
// В режиме сайта загружается один выбранный кадр, общий снимок подписан по серии.
const albumDialog=$('photos'), albumWindow=$('photoWindow'), zoomPhoto=$('photoZoom');
let activeAlbum=[], frameIndex=0, startTouch=null;
function photoScale(enlarged){
  albumWindow.classList.toggle('enlarged',enlarged);
  zoomPhoto.setAttribute('aria-pressed',String(enlarged));
  zoomPhoto.querySelector('span').textContent=enlarged?'Уменьшить':'Увеличить';
  albumWindow.scrollLeft=enlarged?(albumWindow.scrollWidth-albumWindow.clientWidth)/2:0;
  albumWindow.scrollTop=enlarged?(albumWindow.scrollHeight-albumWindow.clientHeight)/2:0;
}
function showPhoto(index){
  frameIndex=(index+activeAlbum.length)%activeAlbum.length;
  const slide=photos[activeAlbum[frameIndex]];
  const count=(frameIndex+1)+' из '+activeAlbum.length;
  $('photoCount').textContent=count;
  $('photoStrip').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===frameIndex)));
  const img=$('largePhoto');
  img.alt=$('photoTitle').textContent+', фото '+count;
  img.onerror=()=>{
    img.onerror=null;
    img.src=slide.preview;
    $('photoCount').textContent=count+' · Эскиз';
  };
  albumWindow.style.backgroundImage='url("'+slide.preview+'")';
  img.onload=()=>{albumWindow.style.backgroundImage='';img.style.opacity='1';};
  img.style.opacity='0';
  img.src=slide.src;
  photoScale(false);
}
function openPhotos(m,thumb){
  activeAlbum=albumFor(m);
  $('photoTitle').textContent=photoLabel(m);
  $('photoCaption').querySelector('use').setAttribute('href','#'+passType(m));
  $('photoCaption').querySelector('span').textContent=photoMap[m.name].seriesPhoto ?
    passLabel(m)+' · '+m.name+' · '+m.temp+'\u00a0°C\nВнешний вид зависит от мощности.' :
    optionText(m)+' · '+pretty(m.power)+' кВт';
  $('photoStrip').replaceChildren(...activeAlbum.map((key,i)=>{
    const b=document.createElement('button'),img=new Image();
    img.alt='';img.src=photos[key].preview;
    b.append(img);
    b.setAttribute('aria-label','Показать фото '+(i+1));
    b.onclick=()=>showPhoto(i);
    return b;
  }));
  // Фиксируем размер рамки, чтобы при перелистывании кнопки оставались на месте.
  const ratio=Math.min(1.17,Math.max(.58,(thumb.naturalHeight/thumb.naturalWidth)||.8));
  albumWindow.style.setProperty('--photo-height',ratio*100+'vw');
  albumWindow.style.setProperty('--large-height',Math.min(590,ratio*806)+'px');
  showPhoto(0);
  albumDialog.showModal();
  albumDialog.scrollTop=0;
}
albumDialog.querySelector('.prev').onclick=()=>showPhoto(frameIndex-1);
albumDialog.querySelector('.next').onclick=()=>showPhoto(frameIndex+1);
zoomPhoto.onclick=()=>photoScale(!albumWindow.classList.contains('enlarged'));
albumWindow.addEventListener('click',e=>{
  if(e.detail)zoomPhoto.click();
});
albumDialog.addEventListener('keydown',e=>{
  if(albumWindow.classList.contains('enlarged')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    showPhoto(frameIndex+(e.key==='ArrowRight'?1:-1));
  }
});
albumWindow.addEventListener('touchstart',e=>{
  startTouch=(!albumWindow.classList.contains('enlarged')&&e.touches.length===1)?e.touches[0]:null;
},{passive:true});
// При горизонтальном жесте листаем только слайды, без прокрутки документа.
albumWindow.addEventListener('touchmove',e=>{
  if(e.touches.length>1)startTouch=null;
  if(!startTouch||!e.cancelable)return;
  const dx=Math.abs(e.touches[0].clientX-startTouch.clientX);
  const dy=Math.abs(e.touches[0].clientY-startTouch.clientY);
  if(dx>8 && dx>1.5*dy)e.preventDefault();
},{passive:false});
albumWindow.addEventListener('touchend',e=>{
  if(!startTouch)return;
  const dx=e.changedTouches[0].clientX-startTouch.clientX,dy=e.changedTouches[0].clientY-startTouch.clientY;
  startTouch=null;
  if(Math.abs(dx)>44&&Math.abs(dx)>1.5*Math.abs(dy)){
    if(e.cancelable)e.preventDefault();
    showPhoto(frameIndex+(dx<0?1:-1));
  }
},{passive:false});
albumWindow.addEventListener('touchcancel',()=>{ startTouch=null; });
albumDialog.addEventListener('close',()=>{
  startTouch=null;
  const photo=$('largePhoto');
  photo.onerror=photo.onload=null;
  photo.removeAttribute('src');
  $('photoStrip').replaceChildren();
});
