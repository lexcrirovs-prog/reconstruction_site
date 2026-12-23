// 23.12.2026 • Codex / GPT-6 • 2026.12.23.1
// Без параметров — один автономный HTML. С --site — крупные фото загружаются при открытии.
import fs from 'node:fs/promises';
const local = file => new URL(file, import.meta.url);
const read = file => fs.readFile(local(file), 'utf8');
const inline = async (file, type) => 'data:' + type + ';base64,' + (await fs.readFile(local('assets/'+file))).toString('base64');
const [template, style, script, data, licence, logo, c, e, l, ru, en, flow, ...media] = await Promise.all([
  ...['src/page.html','src/catalog.css','src/app.js','src/models.json','assets/OFL.txt'].map(read),
  inline('logo.svg','image/svg+xml'), ...['c','e','l'].map(name=>inline(name+'.webp','image/webp')),
  ...['cyrillic','latin'].map(name=>inline(name+'.woff2','font/woff2')),read('src/flow.html'),
  ...['c','e','l'].flatMap(key=>[inline('section-'+key+'.webp','image/webp'),inline('fire-'+key+'.mp4','video/mp4')])
]);
const models = JSON.parse(data);
const site = process.argv.includes('--site');
const {models: photoMap, albums} = JSON.parse(await read('src/photos.json'));
const keys = [...new Set(Object.values(albums).flat())];
for (const m of models) {
  if (!albums[photoMap[m.name]?.album]?.length) throw Error('Нет фото для '+m.name);
}
if (site) await fs.mkdir(local('site/photos/'),{recursive:true});
const photos = Object.fromEntries(await Promise.all(keys.map(async key=>{
  if (!/^[a-z0-9-]+$/.test(key)) throw Error('Имя фото '+key);
  const file='photos/'+key+'.webp';
  const preview=await inline('photos/'+key+'-small.webp','image/webp');
  if(site) await fs.copyFile(local('assets/'+file),local('site/'+file));
  return [key,{preview,src:site?file:await inline(file,'image/webp')}];
})));
const galleryData = JSON.stringify({photoMap,albums,photos}).replaceAll('<','\\u003c');
const vars = {PHOTOS:galleryData, STYLE:style, JS:script, FLOW:flow, DATA:JSON.stringify(models).replaceAll('<','\\u003c'),
  FONT_LICENSE:licence.split(/\r?\n/).filter(s=>!/^[-]+$/.test(s)).join('\n').replaceAll('--','- -'),
  CUTC:media[0],FIREC:media[1],CUTE:media[2],FIREE:media[3],CUTL:media[4],FIREL:media[5],LOGO:logo,C:c,E:e,L:l,RU:ru,EN:en};
const expand = source => source.replace(/\{\{([A-Z_]+)\}\}/g,(_,name)=>{
  if(!(name in vars))throw new Error('Missing '+name);
  return vars[name];
});
await fs.writeFile(local(site?'site/index.html':'index.html'),expand(expand(template)));
console.log('Готово. '+models.length+' карточек, '+keys.length+' фотографий.');
