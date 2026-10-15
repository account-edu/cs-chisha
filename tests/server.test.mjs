import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createApp} from '../server/app.mjs';

test('HTTP闭环：来源、CSRF、写入持久化、删除、输入限制和文件隔离',async(t)=>{
 const dir=await mkdtemp(join(tmpdir(),'chisha-test-'));
 const root=fileURLToPath(new URL('..',import.meta.url));
 const storeFile=join(dir,'state.json');
 const server=await createApp({root,storeFile});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});});
 const config=await(await fetch(base+'/api/config')).json();
 const headers={'Content-Type':'application/json','X-Chisha-Token':config.token};
 const cat=await(await fetch(base+'/api/catalog')).json();
 assert.equal(cat.canteens.length,4);
 let r=await fetch(base+'/api/notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({canteenId:'ziteng',text:'本地笔记测试'})});
 assert.equal(r.status,403);
 r=await fetch(base+'/api/notes',{method:'POST',headers:{...headers,Origin:'https://example.com'},body:'{}'});
 assert.equal(r.status,403);
 r=await fetch(base+'/api/notes',{method:'POST',headers,body:JSON.stringify({canteenId:'ziteng',text:'<script>alert(1)</script>用餐笔记'})});
 assert.equal(r.status,201);
 const row=await r.json();
 assert.equal(row.status,'local-only');
 assert.equal((await(await fetch(base+'/api/notes')).json()).length,1);
 const second=await createApp({root,storeFile});
 await new Promise(r=>second.listen(0,'127.0.0.1',r));
 try {
  const saved=await(await fetch('http://127.0.0.1:'+second.address().port+'/api/notes')).json();
  assert.equal(saved[0].id,row.id);
 } finally {await new Promise(r=>second.close(r));}
 r=await fetch(base+'/api/corrections',{method:'POST',headers,body:JSON.stringify({canteenId:'haitang',text:'营业时间需要核实',field:'hours'})});
 assert.equal(r.status,201);assert.equal((await r.json()).status,'local-pending');
 r=await fetch(base+'/api/corrections',{method:'POST',headers,body:JSON.stringify({canteenId:'fake',text:'错误食堂',field:'hours'})});
 assert.equal(r.status,400);
 r=await fetch(base+'/api/notes/'+row.id,{method:'DELETE',headers});
 assert.equal(r.status,200);assert.deepEqual(await(await fetch(base+'/api/notes')).json(),[]);
 assert.equal((await fetch(base+'/api/notes/'+row.id,{method:'DELETE',headers})).status,404);
 assert.equal((await fetch(base+'/api/notes',{method:'POST',headers,body:'{bad'})).status,400);
 assert.equal((await fetch(base+'/api/notes',{method:'POST',headers,body:JSON.stringify({text:'x'.repeat(20000)})})).status,413);
 assert.equal((await fetch(base+'/data/catalog.json')).status,404);
 assert.equal((await fetch(base+'/.git/config')).status,404);
});
