import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
for(const file of ['server/index.mjs','server/app.mjs','server/store.mjs','server/recommend.mjs','public/app.js']) {
  execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
}
const data=JSON.parse(readFileSync('data/catalog.json','utf8'));
if(data.campus.id!=='fengxian'||data.canteens.length!==4||new Set(data.canteens.map(c=>c.id)).size!==4) throw new Error('奉贤目录不符合范围要求');
if(data.verifiedDishes.length) throw new Error('未经现场核验不应预置真实菜单');
if(data.canteens.some(c=>c.hours!==null||c.priceRange!==null||c.availability!=='unknown')) throw new Error('未核验字段必须保留未知');
console.log('语法与奉贤目录检查通过。');
