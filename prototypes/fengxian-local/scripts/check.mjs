import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
for(const file of ['server/index.mjs','server/app.mjs','server/store.mjs','server/recommend.mjs','public/app.js']) {
  execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
}
const data=JSON.parse(readFileSync('data/catalog.json','utf8'));
const canteenIds=new Set(data.canteens.map(c=>c.id));
if(data.campus.id!=='fengxian'||data.canteens.length!==5||canteenIds.size!==5||!canteenIds.has('shida-xiaochu')) throw new Error('奉贤目录应包含四处食堂和师大小厨校内店铺');
if(data.verifiedDishes.length) throw new Error('未经现场核验不应预置真实菜单');
if(data.canteens.some(c=>c.hours!==null||c.priceRange!==null||c.availability!=='unknown')) throw new Error('未核验字段必须保留未知');
console.log('语法与奉贤目录检查通过。');
