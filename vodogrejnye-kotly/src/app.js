// Версия 2026.12.18.1 • Codex / GPT-6. Денежные суммы храним в копейках.
'use strict';
const $ = id => document.getElementById(id);
const models = JSON.parse($('data').textContent);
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
function optionText(m) {
  if (m.container) return 'Для контейнера';
  if (m.series==='C') return 'Двухходовый';
  if (m.temp===150) return 'Перегретая вода';
  return 'Трёхходовый';
}
function row(m){
  const i=models.indexOf(m);
  return '<tr><td><a class="name" href="'+productPage(m)+'" translate="no"><span>PREMIUM '+m.name+'</span><small>'+optionText(m)+'</small></a></td>'+
    '<td class="mode">'+m.temp+'&nbsp;°C &nbsp;/&nbsp; '+number.format(m.pressure)+'&nbsp;МПа</td>'+
    '<td class="dimension">'+m.size.join(' × ')+' мм</td>'+
    '<td class="price">'+price(m)+(m.variant?'<small>Исполнение '+m.variant+'</small>':'')+'</td>'+
    '<td><button class="text line-quote" data-id="'+i+'" aria-label="Запросить КП на '+detail(m)+'">Запросить КП</button></td></tr>';
}
const choose = () => models.filter(m=>form.every(f=>!$(f).value || String(m[f])===$(f).value));
function update(){
  const found=choose(), count=found.length;
  const plural=new Intl.PluralRules('ru').select(count);
  $('status').textContent=count ? count+' '+({one:'модель',few:'модели',many:'моделей'})[plural] : 'Моделей по этим условиям нет';
  document.querySelector('.reset').hidden=!form.some(f=>$(f).value);
  $('priceNote').hidden=!count;
  const more=document.querySelector('.more');
  more.hidden=count<=8;
  more.textContent=expanded ? 'Свернуть список' : 'Показать все ('+count+')';
  for(const a of document.querySelectorAll('[data-ser]')){
    if($('series').value===a.dataset.ser) a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  }
  $('results').innerHTML=count ? '<table class="model-table" aria-label="Модели водогрейных котлов"><thead><tr>'+
    '<th scope="col">Модель</th><th scope="col">Температура / давление</th><th class="dimension" scope="col">Длина × ширина × высота</th><th scope="col">Цена с НДС</th><th scope="col" aria-label="Запрос"></th>'+
    '</tr></thead><tbody>'+found.slice(0,expanded?count:8).map(row).join('')+'</tbody></table>' :
    '<div class="empty"><p>'+($('temp').value==='150'?'Перегретая вода до 150 °C доступна у E LONG.':'Попробуйте другую мощность или выберите все серии.')+'</p>'+
    '<button class="text" id="moreOptions">'+($('temp').value==='150'?'Показать все E LONG на 150 °C':'Показать все модели')+'</button></div>';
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
function goToModels(){
  $('models').focus({preventScroll:true});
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
  a.href='#models?series='+a.dataset.ser;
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
  } else quote(btn.dataset.id);
});
function compare(){
  const list=models.filter(m=>m.power===Number($('equal').value) && m.temp===115 && !m.container);
  const fields=[['Ходов',m=>m.series==='C'?2:3],['Длина, мм',m=>pretty(m.size[0])],['Ширина, мм',m=>pretty(m.size[1])],['Высота, мм',m=>pretty(m.size[2])],['Цена, ₽',m=>amount(m.min).replace(/.₽$/,'').replace(/,(\d{2})$/,'<span class="cents">,$1</span>')]];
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
function prepareEmail(){
  const m=models[$('chosen').value];
  const subject=m?'Запрос КП на '+detail(m):'Подбор водогрейного котла';
  const lines=['Добрый день!','',m?'Прошу подготовить коммерческое предложение на '+detail(m)+(m.variant?', исполнение '+m.variant:'')+'.':'Прошу помочь с подбором водогрейного котла.'];
  if(m)lines.push(productPage(m));
  lines.push('','Количество котлов: ','Город поставки: ','Контактное лицо: ','Телефон: ');
  $('quotePrice').textContent=m?price(m)+' с НДС'+(m.variant?' за исполнение '+m.variant:''):'';
  $('mail').href='mailto:premium-gas@mail.ru?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(lines.join('\r\n'));
}
$('chosen').onchange=prepareEmail;
function quote(id){
  $('chosen').value=id ?? (choose().length===1 ? String(models.indexOf(choose()[0])) : '');
  prepareEmail();$('inquiry').showModal();
}
for(const btn of document.querySelectorAll('[data-quote]'))btn.onclick=()=>quote();
for(const btn of document.querySelectorAll('[data-dialog]'))btn.onclick=()=>{
  const dialog=$(btn.dataset.dialog);
  if(dialog.id==='comparison'){
    $('equal').value=common.includes(Number($('power').value))?$('power').value:String(common[0]);compare();
  }
  dialog.showModal();dialog.scrollTop=0;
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
if(location.hash.startsWith('#models'))requestAnimationFrame(goToModels);
