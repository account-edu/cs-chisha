import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend} from '../server/recommend.mjs';
const catalog=JSON.parse(readFileSync(new URL('../data/catalog.json',import.meta.url)));
const demo=JSON.parse(readFileSync(new URL('../data/demo-meals.json',import.meta.url)));
const choose=()=>0;

test('默认只选奉贤食堂并保留供应未知状态',()=>{
 const r=recommend(catalog,demo,{},choose);
 assert.equal(r.mode,'canteen');assert.equal(r.result.availability,'unknown');assert.equal(r.result.priceRange,null);
 assert.ok(catalog.canteens.some(c=>c.id===r.result.id));
});
test('只支持奉贤，拒绝不存在的食堂与非法输入',()=>{
 for(const input of [{campus:'xuhui'},{canteenId:'fake'},{mode:'fake'},null,[]]) assert.throws(()=>recommend(catalog,demo,input));
});
test('换一个时有多个候选就避免上次结果',()=>{
 const r=recommend(catalog,demo,{previousId:catalog.canteens[0].id},choose);
 assert.notEqual(r.result.id,catalog.canteens[0].id);
});
test('按食堂和类别筛选，不自动放宽',()=>{
 assert.equal(recommend(catalog,demo,{canteenId:'jingui',category:'social'},choose).result.id,'jingui');
 assert.equal(recommend(catalog,demo,{canteenId:'haitang',category:'social'},choose).result,null);
});
test('饮食限制与未知配料冲突时拒绝宣称适用',()=>{
 for(const mode of ['canteen','demo']){
 const r=recommend(catalog,demo,{mode,budget:50,avoid:'花生'},choose);
 assert.equal(r.result,null);assert.equal(r.relaxationAllowed,false);
 }
});
test('演示预算、餐次、口味严格过滤，所有结果显著标示演示',()=>{
 for(let budget=1;budget<=30;budget++){
 const r=recommend(catalog,demo,{mode:'demo',budget,meal:'lunch',taste:'mild'},choose);
 assert.equal(r.isDemo,true);
 if(r.result){assert.ok(r.result.price<=budget);assert.equal(r.result.spicy,false);assert.ok(r.result.meals.includes('lunch'));assert.equal(r.result.isDemo,true);}
 }
});
test('缺少预算、非法金额和口味被拒绝',()=>{
 for(const input of [{},{budget:NaN},{budget:'20'},{budget:0},{budget:201},{budget:20,taste:'fake'},{budget:20,meal:'fake'}]){
 assert.throws(()=>recommend(catalog,demo,{...input,mode:'demo'}));
 }
});
test('没有真实核验菜单，历史公告不作为当前营业状态',()=>{
 assert.deepEqual(catalog.verifiedDishes,[]);
 for(const s of catalog.sources.filter(s=>s.status==='historical')) assert.ok(s.validTo<'2026-10-15');
});
