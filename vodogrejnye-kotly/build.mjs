// 20.12.2026 • Codex / GPT-6 • 2026.12.20.1
// Сборка автономного прототипа из локальных материалов без доступа к сети.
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
const vars = {STYLE:style, JS:script, FLOW:flow, DATA:JSON.stringify(models).replaceAll('<','\\u003c'),
  FONT_LICENSE:licence.split(/\r?\n/).filter(s=>!/^[-]+$/.test(s)).join('\n').replaceAll('--','- -'),
  CUTC:media[0],FIREC:media[1],CUTE:media[2],FIREE:media[3],CUTL:media[4],FIREL:media[5],LOGO:logo,C:c,E:e,L:l,RU:ru,EN:en};
const expand = source => source.replace(/\{\{([A-Z_]+)\}\}/g,(_,name)=>{
  if(!(name in vars))throw new Error('Missing '+name);
  return vars[name];
});
await fs.writeFile(local('index.html'),expand(expand(template)));
console.log('Готово. '+models.length+' карточек.');
