// 23.12.2026 • Codex / GPT-6 • 2026.12.23.3
// Без параметров — один автономный HTML. С --site — лёгкий каталог с отложенной загрузкой медиа.
import fs from 'node:fs/promises';
const local = file => new URL(file, import.meta.url);
const read = file => fs.readFile(local(file), 'utf8');
const inline = async (file, type) => 'data:' + type + ';base64,' + (await fs.readFile(local('assets/'+file))).toString('base64');
const site = process.argv.includes('--site');
if (site) await Promise.all(['photos','thumbs','media'].map(dir=>fs.mkdir(local('site/'+dir),{recursive:true})));
async function asset(file,type,target='media/'+file){
  if(!site) return inline(file,type);
  await fs.copyFile(local('assets/'+file),local('site/'+target));
  return target;
}
// Знаки «Пламя» из набора PREMIUM № 01. У двух SVG один id градиента.
// Пространства имён разделены, чтобы серый и синий цвета сохранялись в одной странице.
async function passSymbol(n,id){
  const source=await read('assets/pass-icons/art/'+n+'-pass.svg');
  const body=source.slice(source.indexOf('<defs>'),source.indexOf('</svg>'))
    .replaceAll('id="','id="'+id+'-').replaceAll('url(#','url(#'+id+'-');
  return '<symbol id="'+id+'" viewBox="0 0 64 64" stroke="none">'+body+'</symbol>';
}
const [TWO,THREE,BRAND,TABTWO,TABTHREE]=await Promise.all([
  passSymbol(2,'two'),passSymbol(3,'three'),
  ...['brand','2-pass','3-pass'].map(name=>inline('pass-icons/'+name+'.svg','image/svg+xml'))
]);
const [template, style, script, data, licence, logo, c, e, l, ru, en, flow, ...media] = await Promise.all([
  ...['src/page.html','src/catalog.css','src/app.js','src/models.json','assets/OFL.txt'].map(read),
  inline('logo.svg','image/svg+xml'), ...['c','e','l'].map(name=>asset(name+'.webp','image/webp')),
  ...['cyrillic','latin'].map(name=>asset(name+'.woff2','font/woff2')),read('src/flow.html'),
  ...['c','e','l'].flatMap(key=>[asset('section-'+key+'.webp','image/webp'),asset('fire-'+key+'.mp4','video/mp4')])
]);
// На телефоне иллюстрация занимает до 192 CSS-пикселей. Для DPR 3 достаточно 576.
const responsive={};
for(const key of ['c','e','l']){
  const small=key+'-576.webp';
  if(site) await asset(small,'image/webp');
  responsive['SOURCES'+key.toUpperCase()]=site ?
    'srcset="media/'+small+' 576w, media/'+key+'.webp 1050w" sizes="(max-width: 680px) 192px, (max-width: 879px) 224px, 430px" ' : '';
}
const models = JSON.parse(data);
const {models: photoMap, albums} = JSON.parse(await read('src/photos.json'));
const keys = [...new Set(Object.values(albums).flat())];
for (const m of models) {
  if (!albums[photoMap[m.name]?.album]?.length) throw Error('Нет фото для '+m.name);
}
// Первые три строки каждой серии видны на телефоне сразу, без отдельного HTTP-запроса.
// У моделей с общей галереей передаём только одну копию миниатюры.
const firstScreen = new Set([...new Set(models.map(m=>m.series))].flatMap(series=>
  models.filter(m=>m.series===series).slice(0,3).map(m=>albums[photoMap[m.name].album][0])
));
const photos = Object.fromEntries(await Promise.all(keys.map(async key=>{
  if (!/^[a-z0-9-]+$/.test(key)) throw Error('Имя фото '+key);
  const file='photos/'+key+'.webp';
  const small='photos/'+key+'-small.webp';
  const preview=firstScreen.has(key) ? await inline(small,'image/webp') : await asset(small,'image/webp','thumbs/'+key+'.webp');
  return [key,{preview,src:await asset(file,'image/webp',file)}];
})));
const galleryData = JSON.stringify({photoMap,albums,photos}).replaceAll('<','\\u003c');
const vars = {TWO,THREE,BRAND,TABTWO,TABTHREE,...responsive, PHOTOS:galleryData, STYLE:style, JS:script, FLOW:flow, DATA:JSON.stringify(models).replaceAll('<','\\u003c'),
  FONT_LICENSE:licence.split(/\r?\n/).filter(s=>!/^[-]+$/.test(s)).join('\n').replaceAll('--','- -'),
  CUTC:media[0],FIREC:media[1],CUTE:media[2],FIREE:media[3],CUTL:media[4],FIREL:media[5],LOGO:logo,C:c,E:e,L:l,RU:ru,EN:en};
const expand = source => source.replace(/\{\{([A-Z_]+)\}\}/g,(_,name)=>{
  if(!(name in vars))throw new Error('Missing '+name);
  return vars[name];
});
await fs.writeFile(local(site?'site/index.html':'index.html'),expand(expand(template)));
console.log('Готово. '+models.length+' карточек, '+keys.length+' фотографий.');
