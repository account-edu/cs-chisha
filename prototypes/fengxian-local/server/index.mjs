import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const port=Number(process.env.PORT ?? 4317);
const app=await createApp({root});
app.listen(port,'127.0.0.1',()=>console.log('吃啥 · 奉贤校区\nLocal: http://127.0.0.1:' + port + '\n本机单用户试用，非公开校园服务。'));
app.on('error',error=>{console.error(error.message);process.exitCode=1;});
