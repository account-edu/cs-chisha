const $=(s,p=document)=>p.querySelector(s);
function h(tag,attrs={},...children){
  const el=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v===null||v===undefined||(v===false&&!k.startsWith('aria-')))continue;
    if(k.startsWith('on'))el.addEventListener(k.slice(2).toLowerCase(),v);
    else if(k==='class')el.className=v;
    else if(k==='value')el.value=v;
    else if(['disabled','hidden','required'].includes(k))el[k]=Boolean(v);
    else el.setAttribute(k,String(v));
  }
  for(const v of children.flat(Infinity))if(v!==null&&v!==undefined&&v!==false)el.append(v instanceof Node?v:document.createTextNode(String(v)));
  return el;
}
const navs={discover:['◈','发现'],canteens:['▦','校园食堂'],notes:['✎','用餐笔记'],saved:['♡','我的收藏'],contribute:['⊕','资料共建'],sources:['↗','调研来源'],map:['⌖','校园地图'],admin:['▣','内容管理']};
const cats=[['all','全部食堂'],['breakfast','早餐面食'],['setmeal','大众快餐'],['regional','地方风味'],['social','聚会空间']];
let token='',catalog,notes=[],corrections=[],view='discover',category='all',query='',favorites=new Set(),timer,user=null,adminAuthenticated=false,profileOpen=false,pendingLoginView=null;
function readFavorites(account){if(!account)return new Set();try{const a=JSON.parse(localStorage.getItem('chisha.favorites.'+account.studentId)||'[]');return new Set(Array.isArray(a)?a.filter(x=>typeof x==='string'):[]);}catch{return new Set();}}
function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('visible'),3500);}
async function api(path,{method='GET',body}={}){
  const headers={'Content-Type':'application/json'};
  if(method!=='GET')headers['X-Chisha-Token']=token;
  const res=await fetch('/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const value=await res.json();if(!res.ok)throw new Error(value.error||'请求失败');return value;
}
async function masterApi(path,{method='GET',body}={}){
  const res=await fetch('/master-api/'+path,{method,credentials:'include',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const value=await res.json();if(!res.ok)throw new Error(value.message||value.error||'请求失败');return value;
}
const button=(text,fn,cls='button')=>h('button',{type:'button',class:cls,onClick:fn},text);
function go(next){view=next;category='all';query='';render();window.scrollTo({top:0,behavior:'smooth'});$('#main').focus({preventScroll:true});}
function refreshCurrent(){render();window.scrollTo({top:0,behavior:'smooth'});$('#main').focus({preventScroll:true});}
async function logoutAccount(){try{if(user)await masterApi('auth/logout',{method:'POST'});if(adminAuthenticated)await masterApi('admin/logout',{method:'POST'});user=null;adminAuthenticated=false;favorites=new Set();profileOpen=false;if(view==='saved')view='discover';render();toast('已退出登录');}catch(err){toast(err.message);}}
function save(id){if(!user){toast('登录后才能使用收藏');openLogin();return;}favorites.has(id)?favorites.delete(id):favorites.add(id);try{localStorage.setItem('chisha.favorites.'+user.studentId,JSON.stringify([...favorites]));}catch{toast('浏览器存储不可用，收藏仅本次会话有效');}render();}
function sourceLink(id){const s=catalog.sources.find(s=>s.id===id);return s?h('a',{href:s.url,target:'_blank',rel:'noopener noreferrer',class:'source-link'},s.title+' ↗'):null;}
function render(){
  const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'}).format(new Date());
  const breadcrumb=h('div',{class:'breadcrumb'},button('吃啥',()=>go('discover'),'crumb-parent'),h('span',{class:'crumb-separator'},'/'),button(navs[view][1],refreshCurrent,'crumb-current'));
  const primaryNav=h('nav',{class:'top-nav','aria-label':'主要导航'},[['discover','发现'],['canteens','校园食堂'],['notes','用餐笔记'],['map','校园地图']].map(([id,label])=>button(label,()=>go(id),'top-nav-link '+(view===id?'active':''))));
  const search=h('label',{class:'top-search'},h('span',{'aria-hidden':'true'},'⌕'),h('input',{type:'search',placeholder:'搜索食堂、窗口或菜品…','aria-label':'搜索食堂、窗口或菜品'}));
  const profileItems=[button(user||adminAuthenticated?'退出登录':'登录 / 注册',()=>user||adminAuthenticated?logoutAccount():openLogin(),'profile-item'),button('我的收藏',()=>{profileOpen=false;if(!user){pendingLoginView='saved';openLogin();return;}go('saved');},'profile-item'),button('资料共建',()=>{profileOpen=false;go('contribute');},'profile-item'),button('内容管理',()=>{profileOpen=false;go('admin');},'profile-item')];
  const account=h('div',{class:'profile-menu '+(profileOpen?'open':'')},h('button',{type:'button',class:'avatar','aria-label':'账号菜单','aria-expanded':profileOpen,onClick:()=>{profileOpen=!profileOpen;render();}},user?.name?.slice(0,1)|| (adminAuthenticated?'管':'吃')),h('div',{class:'profile-dropdown','role':'menu'},profileItems));
  const header=h('header',{class:'topbar'},h('div',{class:'brand-crumb'},h('a',{href:'#',class:'top-brand',onClick:e=>{e.preventDefault();go('discover');}},h('span',{class:'brand-icon'},h('img',{src:'/assets/bowl.svg',alt:''})),h('strong',{},'吃啥')),breadcrumb),primaryNav,search,h('div',{class:'header-meta'},h('span',{class:'date'},date),account));
  const main=h('main',{id:'main',class:'main',tabindex:'-1'});
  ({discover:discover,canteens:directory,saved:savedView,notes:notesView,contribute:contribute,sources:sourcesView,map:campusMap,admin:adminView})[view](main);
  const footer=h('footer',{class:'page-footer'},button('调研来源 ↗',()=>go('sources'),'footer-research'),h('div',{class:'footer-message'},h('span',{class:'footer-sprout'},'❋'),h('strong',{},'三餐有着落，日子有滋味。'),h('span',{},'从奉贤的这一顿开始')),h('p',{},'上海师范大学 · 奉贤校园食堂与店铺指南'));
  $('#app').replaceChildren(h('div',{class:'workspace'},header,main,footer));
}
function title(first,second,eyebrow,desc){return h('section',{class:'page-title'},h('div',{class:'eyebrow'},eyebrow),h('h1',{},first,h('span',{},second)),h('p',{},desc));}
function discover(main){
  main.append(h('section',{class:'hero'},h('div',{class:'hero-copy'},h('div',{class:'eyebrow'},'一日三餐，认真对待'),h('h1',{},'今天，',h('br'),'也要',h('span',{},'好好吃饭。')),h('p',{},'从奉贤校区的食堂与校内店铺，找到这一顿的小期待。',h('br'),'少一点纠结，多一点好滋味。'),h('div',{class:'hero-actions'},button('帮我选一处 ↗',openRecommend,'button primary'),button('逛逛食堂 →',()=>go('canteens'),'button text-button')),h('small',{class:'hero-caption'},'✦ 先选目的地，再到窗口确认今日供应')),
    h('div',{class:'hero-art','aria-hidden':'true'},h('span',{class:'orbit'}),h('span',{class:'art-word'},'ENJOY',h('br'),'YOUR MEAL'),h('img',{src:'/assets/bowl.svg',alt:''}),h('span',{class:'art-label'},'饭要一口一口吃',h('small',{},'TAKE YOUR TIME.')),h('span',{class:'art-star'},'✳'))));
  main.append(h('div',{class:'intro-strip'},h('div',{},h('strong',{},'04'),h('span',{},'处校园食堂')),h('div',{},h('strong',{},'01'),h('span',{},'家校内店铺')),h('div',{},h('strong',{class:'status-value'},'地图'),h('span',{},'按位置探索')),h('p',{},'校园餐饮位置、楼层与窗口信息，一页轻松浏览。',h('br'),h('small',{},'上海师范大学 · 奉贤校区'))));
  const left=h('section',{},h('div',{class:'section-heading'},h('div',{},h('div',{class:'eyebrow muted'},'CAMPUS CANTEENS'),h('h2',{},'从这里，开启一顿好饭')),button('全部食堂 ↗',()=>go('canteens'),'inline-link')),filters(),h('div',{class:'canteen-grid',id:'canteen-cards'}));
  const rail=h('aside',{class:'right-rail'},h('section',{class:'random-card'},h('div',{class:'rail-eyebrow'},'A LITTLE SURPRISE'),h('span',{class:'dice','aria-hidden':'true'},'⚄'),h('h2',{},'选择困难？',h('br'),'让随机来帮忙。'),h('p',{},'在真实目录里选一处，',h('br'),'也许会遇到新的喜欢。'),button('抽一个目的地 →',openRecommend,'button dark')),
    h('section',{class:'progress-card'},h('div',{class:'rail-eyebrow'},'FENGXIAN CAMPUS'),h('h3',{},'按位置，发现好味道'),h('div',{class:'progress-row'},'上海师范大学',h('strong',{},'奉贤校区')),h('div',{class:'map-teaser'},h('span',{},'⌖'),h('span',{},'从校园地图开启探索')) ,h('p',{},'查看紫藤、金桂、玉兰、海棠与师大小厨的位置。'),button('打开校园地图 →',()=>go('map'),'inline-link')),
    h('div',{class:'quiet-note'},h('span',{},'↗'),h('p',{},'知道最新的窗口信息？',h('br'),button('留一条待核验线索',()=>go('contribute'),'inline-link'))));
  main.append(h('div',{class:'content-columns'},left,rail));renderCards(left);
}
function filters(){return h('div',{class:'filters','aria-label':'食堂类别'},cats.map(([id,name])=>h('button',{type:'button',class:'filter '+(id===category?'active':''),'aria-pressed':id===category,onClick:()=>{category=id;const box=$('#canteen-cards');const parent=box.parentElement;$('.filters',parent).replaceWith(filters());renderCards(parent);}},name)));}
function empty(heading,desc,fn,label){return h('div',{class:'empty'},h('span',{class:'empty-icon','aria-hidden':'true'},'◌'),h('h3',{},heading),h('p',{},desc),fn?button(label,fn,'button soft'):null);}
function renderCards(parent){
  const rows=catalog.canteens.filter(c=>(view!=='saved'||favorites.has(c.id))&&(category==='all'||c.categories.includes(category))&&(!query||(c.name+c.description+c.tags.join('')+c.floors.map(f=>f.summary).join('')).includes(query)));
  $('#canteen-cards',parent).replaceChildren(...rows.map(card));
  if(!rows.length)$('#canteen-cards',parent).append(empty('暂时没有匹配的食堂','试试其他类别或搜索词。',()=>{query='';category='all';render();},'重置筛选'));
}
function card(c){
  const saved=favorites.has(c.id);
  return h('article',{class:'canteen-card'},h('div',{class:'card-visual '+c.accent},h('span',{class:'card-number'},String(catalog.canteens.indexOf(c)+1).padStart(2,'0')),h('span',{class:'visual-caption'},'FENGXIAN',h('br'),'CANTEEN'),h('img',{src:'/assets/bowl.svg',alt:'餐食插画，非'+c.name+'实拍',loading:'lazy'}),h('span',{class:'directory-tag'},c.id==='shida-xiaochu'?'校内店铺':'官方目录'),h('button',{type:'button',class:'favorite '+(saved?'selected':''),'aria-label':(saved?'取消收藏':'收藏')+c.name,'aria-pressed':saved,onClick:()=>save(c.id)},saved?'♥':'♡')),
    h('div',{class:'card-body'},h('div',{class:'card-title-row'},h('h3',{},c.name),h('span',{class:'unknown-badge'},'校内餐饮')),h('p',{class:'card-subtitle'},c.subtitle),h('div',{class:'tags'},c.tags.map(t=>h('span',{},t))),h('div',{class:'card-bottom'},h('small',{},'奉贤校区 · '+c.floors.length+'层目录'),button('看看这里 ↗',()=>openCanteen(c),'card-link'))));
}
function directory(main){
  main.append(title('食堂不止一处，','喜欢可以慢慢发现。','FENGXIAN FOOD GUIDE','从奉贤校区食堂与校内店铺开始探索。营业、准入和菜单请向现场确认。'));
  const section=h('section',{},h('div',{class:'directory-toolbar'},h('label',{class:'search-box'},h('span',{'aria-hidden':'true'},'⌕'),h('input',{type:'search',placeholder:'搜索食堂、面食、小份菜…','aria-label':'搜索食堂',onInput:e=>{query=e.target.value.trim();renderCards(section);}})),button('随机选一处 ↗',openRecommend,'button primary compact')),filters(),h('p',{class:'directory-hint'},'目录来自学校后勤官网。插画为视觉示意，未提供实时营业或排队信息。'),h('div',{class:'canteen-grid full-grid',id:'canteen-cards'}));
  main.append(section);renderCards(section);
}
function savedView(main){
  if(!user){main.append(title('把喜欢的地方，','留给下一顿。','YOUR LITTLE COLLECTION','登录后即可使用收藏。'),empty('登录后使用收藏','登录后可以收藏食堂，并在这里查看。',()=>{pendingLoginView='saved';openLogin();},'登录 / 注册'));return;}
  main.append(title('把喜欢的地方，','留给下一顿。','YOUR LITTLE COLLECTION','收藏仅保存在当前浏览器，可随时取消。'));
  if(!favorites.size){main.append(empty('还没有收藏','逛逛四处食堂，点一下爱心，就能留在这里。',()=>go('canteens'),'去逛食堂'));return;}
  const section=h('section',{},h('div',{class:'canteen-grid full-grid',id:'canteen-cards'}));main.append(section);renderCards(section);
}
function canteenSelect(){return h('select',{name:'canteenId',required:true,'aria-label':'选择食堂'},h('option',{value:''},'选择一处食堂'),catalog.canteens.map(c=>h('option',{value:c.id},c.name)));}
function record(row,kind){
  const c=catalog.canteens.find(c=>c.id===row.canteenId);
  const when=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(row.createdAt));
  const fields={menu:'菜单信息',price:'价格信息',hours:'营业时间',location:'位置与准入',other:'其他线索'};
  return h('article',{class:'record'},h('div',{class:'record-head'},h('strong',{},c?.name||'未知食堂'),h('small',{},when)),kind==='corrections'?h('span',{class:'record-type'},fields[row.field]+' · 本机待核验'):null,h('p',{},row.text),button('删除记录',async()=>{try{await api(kind+'/'+row.id,{method:'DELETE'});if(kind==='notes')notes=await api(kind);else corrections=await api(kind);render();toast('记录已删除');}catch(e){toast(e.message);}},'delete-button'));
}
function notesView(main){entryView(main,'notes');}
function contribute(main){entryView(main,'corrections');}
function entryView(main,kind){
  const isNote=kind==='notes',rows=isNote?notes:corrections;
  main.append(isNote?title('每一顿的感受，','都值得记下来。','MY MEAL JOURNAL','本机笔记可保存、回看和删除，尚未开通公开社区。'):title('一条小线索，','让下一顿更有着落。','BUILD IT TOGETHER','线索保存在本机，不会自动提交学校，也不会直接覆盖官方目录。'));
  const form=h('form',{class:'entry-form',onSubmit:async e=>{
    e.preventDefault();const submit=$('button[type=submit]',form);submit.disabled=true;
    try{const fd=new FormData(form);const row={canteenId:fd.get('canteenId'),text:fd.get('text')};if(!isNote)row.field=fd.get('field');await api(kind,{method:'POST',body:row});if(isNote)notes=await api(kind);else corrections=await api(kind);render();toast(isNote?'笔记已保存于本机':'线索已存本机，尚未提交学校');}catch(err){toast(err.message);submit.disabled=false;}
  }},h('h2',{},isNote?'记下这一顿':'补充一条待核验线索'),h('label',{},'关于哪处食堂？',canteenSelect()));
  if(!isNote)form.append(h('label',{},'信息类型',h('select',{name:'field',required:true},[['menu','菜单信息'],['price','价格信息'],['hours','营业时间'],['location','位置与准入'],['other','其他线索']].map(([id,name])=>h('option',{value:id},name)))));
  form.append(h('label',{},isNote?'有什么想记住的？':'请写清内容与观察时间',h('textarea',{name:'text',required:true,minlength:2,maxlength:1000,rows:5,placeholder:isNote?'记录口味、份量，或下次想尝试的搭配。请勿填写学号、健康隐私。':'写下观察时间、具体窗口和文字来源，请勿填写他人隐私。'})),h('div',{class:'form-actions'},h('small',{},'2—1000字 · 保存在本机服务的数据文件中'),h('button',{type:'submit',class:'button primary compact'},isNote?'保存笔记 ↗':'保存线索 ↗')));
  main.append(h('div',{class:'journal-layout'},h('div',{},form,!isNote?h('aside',{class:'callout'},h('strong',{},'窗口经营者 / 资料志愿者'),h('p',{},'可先记录菜单、规格、价格和供应时段。窗口认证、多人权限与审核流程将在后续版本建设。')):null),h('div',{class:'records'},h('h2',{class:'records-heading'},(isNote?'最近的记录':'待核验线索')+' · '+rows.length),rows.length?rows.map(r=>record(r,kind)):empty(isNote?'第一条笔记，等你来写':'还没有待核验线索','你的记录会出现在这里。'))));
}
function sourcesView(main){
  main.append(title('每条信息，','都应该有出处。','RESEARCH & EVIDENCE','调研范围仅限上海师范大学奉贤校区。查阅日期：2026年10月15日。'),h('div',{class:'source-summary'},h('div',{},h('strong',{},'4'),h('span',{},'处食堂目录')),h('div',{},h('strong',{},'3'),h('span',{},'条官方资料')),h('div',{},h('strong',{},'0'),h('span',{},'份现场核验菜单'))));
  main.append(h('div',{class:'source-list'},catalog.sources.map(s=>h('article',{class:'source-card'},h('div',{class:'source-meta'},h('span',{class:s.status==='historical'?'historical-tag':'official-tag'},s.status==='historical'?'历史公告 · 已过适用期':'官方目录 · 当前状态仍需核验'),h('small',{},s.publishedAt?'发布于 '+s.publishedAt:'页面未标注发布日期')),h('h2',{},s.title),h('p',{},s.scope),h('div',{class:'source-bottom'},h('small',{},'来源：'+s.publisher),sourceLink(s.id))))));
  main.append(h('section',{class:'research-boundary'},h('h2',{},'已查到什么，还需到店确认什么？'),h('div',{class:'boundary-grid'},h('div',{},h('h3',{},'已建立的资料'),h('ul',{},h('li',{},'四处食堂名称及楼层类别'),h('li',{},'云餐厅属于金桂苑二楼'),h('li',{},'官方页面与查阅日期'))),h('div',{},h('h3',{},'下一步现场采集'),h('ul',{},h('li',{},'窗口、菜单、规格和价格'),h('li',{},'学期营业时间、准入与支付'),h('li',{},'配料与过敏原声明'))))),h('aside',{class:'callout'},h('strong',{},'当前的推荐能力'),h('p',{},'默认按官方目录随机选食堂。菜品搭配为虚构样例演示，未接入AI、实时营业或排队接口。历史公告仅作研究材料。')));
}
function modal(name){
  const dialog=h('dialog',{class:'modal','aria-label':name});
  const close=()=>{dialog.close();dialog.remove();};
  dialog.append(h('div',{class:'modal-header'},h('div',{},h('div',{class:'eyebrow muted'},'CHISHA · FENGXIAN'),h('h2',{},name)),h('button',{type:'button',class:'close-button','aria-label':'关闭',onClick:close},'×')));
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});dialog.addEventListener('cancel',()=>dialog.remove());document.body.append(dialog);dialog.showModal();return {dialog,close};
}
function openCanteen(c){
  const {dialog,close}=modal(c.name);
  dialog.append(h('div',{class:'detail-art '+c.accent},h('img',{src:'/assets/bowl.svg',alt:'餐食插画，非实拍'}),h('p',{},c.subtitle)),
    h('div',{class:'detail-content'},h('p',{class:'detail-description'},c.description),h('div',{class:'tags'},c.tags.map(t=>h('span',{},t))),h('h3',{},'楼层与餐饮类别'),c.floors.map(f=>h('div',{class:'floor-row'},h('strong',{},f.name),h('span',{},f.summary))),
      h('dl',{class:'facts'},h('dt',{},'营业时间'),h('dd',{},'待现场核验'),h('dt',{},'菜单与价格'),h('dd',{},'待采集，无当前报价'),h('dt',{},'位置说明'),h('dd',{},c.locationNote),h('dt',{},'目录查阅'),h('dd',{},c.checkedAt+'（不等于营业确认）')),sourceLink(c.sourceIds[0]),
      h('aside',{class:'callout'},'出发前请确认当前营业与餐厅准入；插画为视觉示意，非实拍。'),h('div',{class:'detail-actions'},button(favorites.has(c.id)?'取消收藏':'收藏这处食堂',()=>{save(c.id);close();toast(favorites.has(c.id)?'已收藏':'已取消收藏');},'button primary compact'),button('在地图查看楼层 →',()=>{close();go('map');},'button soft compact'),button('补充信息 →',()=>{close();go('contribute');$('select[name=canteenId]').value=c.id;},'button soft compact'))));
}
function imageUrl(path){return typeof path==='string'&&path.startsWith('/api/uploads/')?'/master-api/'+path.slice(5):path;}
function openLogin(){
  profileOpen=false;render();
  const {dialog,close}=modal('登录 / 注册');
  dialog.addEventListener('close',()=>{if(!user)pendingLoginView=null;},{once:true});
  let mode='login';
  const content=h('div',{class:'account-modal-content'});
  const paint=()=>{
    const registering=mode==='register';
    const form=h('form',{class:'entry-form account-form',onSubmit:async e=>{
      e.preventDefault();const fd=new FormData(form),submit=$('button[type=submit]',form);submit.disabled=true;
      try{
        const result=registering?await masterApi('auth/register',{method:'POST',body:{inviteCode:fd.get('inviteCode'),name:fd.get('name'),studentId:fd.get('studentId'),department:fd.get('department'),password:fd.get('password'),tasteProfile:null}}):await masterApi('auth/login',{method:'POST',body:{studentId:fd.get('studentId'),password:fd.get('password')}});
        user=result.user;favorites=readFavorites(user);profileOpen=false;close();const nextView=pendingLoginView;pendingLoginView=null;if(nextView)go(nextView);else render();toast(registering?'注册成功':'登录成功');
      }catch(err){toast(err.message);submit.disabled=false;}
    }},h('h2',{},registering?'邀请码注册':'欢迎回来'),registering?h('label',{},'邀请码',h('input',{name:'inviteCode',required:true,autocomplete:'off'})):null,registering?h('label',{},'姓名',h('input',{name:'name',required:true,autocomplete:'name'})):null,h('label',{},'学号',h('input',{name:'studentId',required:true,autocomplete:'username'})),registering?h('label',{},'院系（选填）',h('input',{name:'department',autocomplete:'organization'})):null,h('label',{},'密码',h('input',{name:'password',type:'password',required:true,minlength:registering?8:undefined,autocomplete:registering?'new-password':'current-password'})),h('button',{type:'submit',class:'button primary wide'},registering?'注册并登录':'登录'));
    form.append(button(registering?'已有账号？去登录':'有邀请码？注册账号',()=>{mode=registering?'login':'register';paint();},'inline-link account-switch'));
    content.replaceChildren(form);
  };
  paint();dialog.append(content);
}
async function uploadAdminImage(file){
  if(!file||!file.size)return '';
  if(file.size>8*1024*1024)throw new Error('图片不能超过 8 MB。');
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('读取图片失败。'));reader.readAsDataURL(file);});
  return (await masterApi('admin/uploads',{method:'POST',body:{dataUrl}})).url;
}
async function campusMap(main){
  main.append(title('一张校园地图，','找到下一顿。','SHNU · FENGXIAN CAMPUS','点击地图上的地点，查看楼层与已录入窗口。地图标注为位置示意。'));
  const toolbar=h('div',{class:'map-toolbar'},h('label',{},'学校',h('select',{},h('option',{},'上海师范大学'))),h('label',{},'校区',h('select',{},h('option',{},'奉贤校区'))),h('span',{class:'map-note'},'更多学校与校区可在后续切换'));
  const canvas=h('div',{class:'campus-map','aria-label':'上海师范大学奉贤校区地图'}),legend=h('div',{class:'map-legend'},h('span',{},'● 食堂'),h('span',{},'● 校内店铺'));
  main.append(toolbar,h('section',{class:'map-panel'},canvas,legend));
  try{
    const map=await masterApi('campuses/shnu-fengxian/map');
    canvas.style.backgroundImage=`url("${map.imageUrl}")`;
    map.places.forEach(place=>{const pin=place.id==='canteen-haitang'?'marker-hetang':place.id==='canteen-ziteng'?'marker-ziteng':place.id==='canteen-jingui'?'marker-jingui':place.id==='canteen-yulan'?'marker-yulan':'marker-shida';canvas.append(h('button',{type:'button',class:'map-marker '+pin+' '+(place.kind==='shop'?'shop-marker':''),onClick:()=>openMapPlace(place)},h('span',{},'⌖'),place.name.replace('食堂','')));});
  }catch(err){canvas.append(empty('地图暂时无法加载',err.message));}
}
async function openMapPlace(place){
  const c=catalog.canteens.find(item=>place.id.endsWith(item.id)||item.id==='shida-xiaochu'&&place.id==='shop-shida-xiaochu');
  const {dialog}=modal(place.name);
  const content=h('div',{class:'detail-content'},h('p',{class:'detail-description'},c?.description||'窗口资料由管理员逐步录入。'),h('h3',{},'楼层与窗口'));
  dialog.append(content);
  const slot=h('div',{class:'map-place-detail'});content.append(slot);
  try{
    const [allStalls]=await Promise.all([masterApi('campuses/shnu-fengxian/stalls')]);
    const floors=place.floors||[];
    let selected=floors[0]?.number;
    const showFloor=()=>{
      const floor=floors.find(row=>row.number===selected);
      const linked=(floor?.windows||[]).map(row=>allStalls.find(stall=>stall.id===row.stallId)).filter(Boolean);
      if(!floors.length){slot.replaceChildren(empty('楼层结构资料待补充','尚未录入楼层信息或窗口，后续按实际结构补充。'));return;}
      slot.replaceChildren(h('div',{class:'floor-tabs'},floors.map(row=>button(row.label,()=>{selected=row.number;showFloor();},'floor-tab '+(selected===row.number?'active':'')))),
        linked.length?h('div',{class:'window-list'},linked.map(stall=>h('button',{class:'window-card',onClick:()=>showStall(stall)},h('strong',{},stall.name),h('span',{},stall.windowNumber+' · '+(stall.dishes?.length||0)+' 道菜')))):empty('这个楼层暂时没有窗口资料','窗口、菜单与楼层结构会在管理员录入后显示。'));
    };
    const showStall=stall=>{
      const back=button('← 返回楼层',showFloor,'inline-link');
      slot.replaceChildren(back,h('h3',{class:'stall-heading'},stall.name+' · '+stall.windowNumber),stall.coverImage?h('img',{class:'stall-photo',src:imageUrl(stall.coverImage),alt:stall.name}):null,h('p',{class:'detail-description'},stall.description||'窗口资料'),h('h3',{},'菜单'),...(stall.menuPhotos||[]).map((photo,i)=>h('img',{class:'menu-photo',src:imageUrl(photo),alt:stall.name+' 菜单照片 '+(i+1)})),stall.dishes?.length?h('div',{class:'dish-list'},stall.dishes.map(dish=>h('article',{class:'dish-row'},dish.imageUrl?h('img',{src:imageUrl(dish.imageUrl),alt:dish.name}):null,h('div',{},h('strong',{},dish.name),h('p',{},dish.taste||'口味待补充',dish.ingredients?.length?' · '+dish.ingredients.join('、'):'')),h('b',{},'¥'+Number(dish.price).toFixed(2))))):empty('菜单资料待补充','价格、口味与食材以现场菜单为准。'));
    };
    showFloor();
  }catch(err){slot.append(empty('暂时无法读取窗口资料',err.message));}
}
async function adminView(main){
  main.append(title('内容管理，','从这里维护。','ADMINISTRATION','仅管理员账号可进入后台，资料保存至本机服务端。'));
  const root=h('section',{class:'admin-panel'});main.append(root);
  try{
    const session=await masterApi('admin/session');adminAuthenticated=session.authenticated;
    if(!session.authenticated){
      const form=h('form',{class:'entry-form admin-login',onSubmit:async e=>{e.preventDefault();const fd=new FormData(form);try{await masterApi('admin/login',{method:'POST',body:{username:fd.get('username'),password:fd.get('password')}});adminAuthenticated=true;go('admin');}catch(err){toast(err.message);}}},h('h2',{},'管理员登录'),h('label',{},'账号',h('input',{name:'username',autocomplete:'username',required:true})),h('label',{},'密码',h('input',{name:'password',type:'password',autocomplete:'current-password',required:true})),h('button',{type:'submit',class:'button primary compact'},'登录后台 ↗'));
      root.append(form);return;
    }
    let active='stalls';
    const bodyBox=h('div',{class:'admin-body'}),tabs=h('div',{class:'admin-tabs'});
    const show=async()=>{
      bodyBox.replaceChildren(h('p',{class:'form-tip'},'正在读取…'));
      try{
        if(active==='stalls'){
          const [map,stalls]=await Promise.all([masterApi('admin/maps/shnu-fengxian'),masterApi('admin/stalls')]);
          const placeSelect=h('select',{name:'placeId',required:true},map.places.map(place=>h('option',{value:place.id},place.name)));
          const floorSelect=h('select',{name:'floorNumber',required:true});
          const updateFloors=()=>{const p=map.places.find(p=>p.id===placeSelect.value);floorSelect.replaceChildren(...(p?.floors||[]).map(f=>h('option',{value:f.number},f.label)));};
          placeSelect.addEventListener('change',updateFloors);updateFloors();
          const form=h('form',{class:'entry-form admin-form',onSubmit:async e=>{e.preventDefault();const fd=new FormData(form);const submit=$('button[type=submit]',form);submit.disabled=true;const dishName=String(fd.get('dishName')||'').trim();try{const [coverUpload,menuUpload,dishUpload]=await Promise.all([uploadAdminImage(fd.get('coverFile')),uploadAdminImage(fd.get('menuFile')),uploadAdminImage(fd.get('dishFile'))]);const coverImage=coverUpload||String(fd.get('coverImage')||'');const menuPhoto=menuUpload||String(fd.get('menuPhoto')||'');const dishImage=dishUpload||String(fd.get('dishImage')||'');const split=v=>String(v||'').split(/[，,、\n]+/).map(x=>x.trim()).filter(Boolean);const dish=dishName?[{name:dishName,price:Number(fd.get('dishPrice')||0),taste:fd.get('taste'),ingredients:split(fd.get('ingredients')),imageUrl:dishImage,tasteTags:split(fd.get('taste')),mealTypes:['breakfast','lunch','dinner']}]:[];await masterApi('admin/stalls',{method:'POST',body:{placeId:fd.get('placeId'),floorNumber:Number(fd.get('floorNumber')),stall:{name:fd.get('stallName'),windowNumber:fd.get('windowNumber'),description:fd.get('description'),averagePrice:Number(fd.get('averagePrice')||0),openHours:fd.get('openHours'),tags:split(fd.get('tags')),coverImage,shopPhotos:coverImage?[coverImage]:[],menuPhotos:menuPhoto?[menuPhoto]:[],dishes:dish}}});toast('窗口资料已保存');show();}catch(err){toast(err.message);}finally{submit.disabled=false;}},},h('h2',{},'新增窗口与菜单'),h('div',{class:'admin-grid'},h('label',{},'地点',placeSelect),h('label',{},'楼层',floorSelect),h('label',{},'窗口名称',h('input',{name:'stallName',required:true,placeholder:'例：手工面档'})),h('label',{},'窗口位置',h('input',{name:'windowNumber',required:true,placeholder:'例：二楼 08 号'})),h('label',{},'人均价格 / 元',h('input',{name:'averagePrice',type:'number',min:0,step:'0.5',placeholder:'可选'})),h('label',{},'营业时间',h('input',{name:'openHours',placeholder:'待现场核验'})),h('label',{},'风味标签',h('input',{name:'tags',placeholder:'家常菜，实惠，微辣'})),h('label',{},'窗口照片 URL',h('input',{name:'coverImage',placeholder:'可用图片链接，也可上传'}),h('input',{name:'coverFile',type:'file',accept:'image/png,image/jpeg,image/webp,image/gif'})),h('label',{},'菜单照片 URL',h('input',{name:'menuPhoto',placeholder:'可用图片链接，也可上传'}),h('input',{name:'menuFile',type:'file',accept:'image/png,image/jpeg,image/webp,image/gif'})),h('label',{},'窗口说明',h('input',{name:'description',placeholder:'简短介绍'})),h('label',{},'菜品名称（可选）',h('input',{name:'dishName',placeholder:'例：番茄鸡蛋面'})),h('label',{},'菜品价格 / 元',h('input',{name:'dishPrice',type:'number',min:0,step:'0.01'})),h('label',{},'口味',h('input',{name:'taste',placeholder:'例：酸甜、微辣'})),h('label',{},'主要食材',h('input',{name:'ingredients',placeholder:'逗号分隔'})),h('label',{},'菜品照片 URL',h('input',{name:'dishImage',placeholder:'可用图片链接，也可上传'}),h('input',{name:'dishFile',type:'file',accept:'image/png,image/jpeg,image/webp,image/gif'}))),h('button',{type:'submit',class:'button primary compact'},'保存窗口资料 ↗'));
          bodyBox.replaceChildren(form,h('h2',{class:'records-heading'},'已录入窗口 · '+stalls.length),stalls.length?h('div',{class:'admin-records'},stalls.map(stall=>{const extra=h('form',{class:'admin-extra-dish',onSubmit:async e=>{e.preventDefault();const fd=new FormData(extra);try{await masterApi('admin/stalls/'+encodeURIComponent(stall.id)+'/dishes',{method:'POST',body:{name:fd.get('name'),price:Number(fd.get('price')),taste:fd.get('taste'),ingredients:String(fd.get('ingredients')||'').split(/[，,、]+/).filter(Boolean),tasteTags:[],imageUrl:fd.get('imageUrl')||''}});toast('菜品已添加');show();}catch(err){toast(err.message);}}},h('input',{name:'name',required:true,placeholder:'添加一道菜'}),h('input',{name:'price',required:true,type:'number',min:0,step:'0.5',placeholder:'价格 / 元'}),h('button',{type:'submit',class:'button soft compact'},'添加菜品'));
            return h('article',{class:'record admin-record'},h('div',{class:'admin-record-title'},h('div',{},h('strong',{},stall.name),h('small',{},stall.areaName+' · '+stall.windowNumber),h('p',{},(stall.dishes||[]).map(d=>d.name+' ¥'+d.price).join('、')||'尚无菜单')),button('删除',async()=>{if(!confirm('删除“'+stall.name+'”及其菜单？'))return;try{await masterApi('admin/stalls/'+encodeURIComponent(stall.id),{method:'DELETE'});toast('窗口资料已删除');show();}catch(err){toast(err.message);}},'delete-button')),extra);})):empty('还没有窗口资料','从上方表单添加第一条窗口信息。'));
        } else if(active==='invites'){
          const invites=await masterApi('admin/invites');
          const form=h('form',{class:'entry-form admin-form',onSubmit:async e=>{e.preventDefault();const fd=new FormData(form);try{await masterApi('admin/invites',{method:'POST',body:{prefix:fd.get('prefix'),count:Number(fd.get('count'))}});toast('邀请码已生成');show();}catch(err){toast(err.message);}}},h('h2',{},'生成内测邀请码'),h('div',{class:'admin-grid'},h('label',{},'邀请码前缀',h('input',{name:'prefix',value:'SHNU26',required:true})),h('label',{},'数量',h('input',{name:'count',type:'number',min:1,max:100,value:5,required:true}))),h('button',{type:'submit',class:'button primary compact'},'生成邀请码'));
          bodyBox.replaceChildren(form,h('h2',{class:'records-heading'},'邀请码 · '+invites.length),invites.length?h('div',{class:'admin-records'},invites.map(invite=>h('article',{class:'record admin-record'},h('strong',{},invite.code),h('small',{},invite.status==='used'?'已使用':'待发放')))):empty('还没有邀请码','按需要生成一批内测邀请码。'));
        }else bodyBox.replaceChildren(empty(active==='submissions'?'暂无待审核菜单投稿':'暂无待处理评价举报','新提交的内容会显示在此处。'));
      }catch(err){bodyBox.replaceChildren(empty('暂时无法载入后台资料',err.message));}
    };
    for(const [id,label] of [['stalls','窗口与菜单'],['invites','邀请码'],['submissions','菜单投稿'],['reports','评价举报']])tabs.append(button(label,()=>{active=id;tabs.querySelectorAll('button').forEach(b=>b.classList.remove('active'));tabs.querySelector(`[data-tab="${id}"]`)?.classList.add('active');show();},'admin-tab '+(active===id?'active':'')));
    tabs.querySelectorAll('button').forEach((b,i)=>b.dataset.tab=['stalls','invites','submissions','reports'][i]);
    root.append(h('div',{class:'admin-head'},h('p',{},'已登录管理员'),button('退出登录',async()=>{await masterApi('admin/logout',{method:'POST'});adminAuthenticated=false;go('admin');},'inline-link')),tabs,bodyBox);show();
  }catch(err){root.append(empty('管理员服务暂时不可用',err.message));}
}
function openRecommend(){
  const {dialog,close}=modal('这一顿，从哪里开始？');
  let previousId=null;
  const output=h('div',{class:'recommend-output','aria-live':'polite'});
  const mode=h('select',{name:'mode'},h('option',{value:'canteen'},'随机选食堂 · 真实官方目录'),h('option',{value:'demo'},'菜品搭配 · 虚构样例演示'));
  const scope=h('select',{name:'canteenId'},h('option',{value:'all'},'四处食堂都可以'),catalog.canteens.map(c=>h('option',{value:c.id},c.name)));
  const budget=h('input',{name:'budget',type:'number',min:1,max:200,value:20,required:true,disabled:true});
  const meal=h('select',{name:'meal',disabled:true},h('option',{value:'lunch'},'午餐'),h('option',{value:'dinner'},'晚餐'),h('option',{value:'breakfast'},'早餐'));
  const taste=h('select',{name:'taste',disabled:true},h('option',{value:'all'},'都可以'),h('option',{value:'mild'},'不辣'),h('option',{value:'spicy'},'辣味'));
  const opts=h('div',{class:'demo-options',hidden:true},h('p',{class:'demo-warning'},'菜名、价格、口味与所在食堂均为虚构，不代表在售。'),h('div',{class:'form-grid'},h('label',{},'演示预算 / 元',budget),h('label',{},'餐次',meal),h('label',{},'演示口味',taste)));
  mode.addEventListener('change',()=>{opts.hidden=mode.value!=='demo';for(const el of [budget,meal,taste])el.disabled=mode.value!=='demo';output.replaceChildren();previousId=null;});
  const form=h('form',{class:'recommend-form',onSubmit:async e=>{
    e.preventDefault();submit.disabled=true;submit.textContent='正在挑选…';
    try{
      const fd=new FormData(form),input={mode:fd.get('mode'),canteenId:fd.get('canteenId'),avoid:fd.get('avoid'),previousId};
      if(input.mode==='demo'){input.budget=Number(fd.get('budget'));input.meal=fd.get('meal');input.taste=fd.get('taste');}
      const data=await api('recommendations',{method:'POST',body:input});output.replaceChildren();
      if(!data.result){output.append(h('div',{class:'no-result'},h('h3',{},'这次还不能给出合适结果'),h('p',{},data.reason)));return;}
      const r=data.result;previousId=r.id;const c=data.mode==='canteen'?r:catalog.canteens.find(c=>c.id===r.canteenId);
      output.append(h('div',{class:'recommend-result'},h('span',{class:data.isDemo?'demo-tag':'official-tag'},data.isDemo?'虚构演示样例':'官方目录中的探索目的地'),h('h3',{},r.name),h('p',{class:'result-subtitle'},data.isDemo?'演示合计 ¥'+r.price+' · 假设位于'+c.name:c.subtitle),h('p',{class:'result-notice'},data.notice),h('small',{},data.candidateCount+' 个匹配候选 · '+data.algorithm),h('div',{class:'result-actions'},button('再换一个 ↻',()=>form.requestSubmit(),'button primary compact'),button('查看'+c.name,()=>{close();openCanteen(c);},'button soft compact'))));
    }catch(err){output.replaceChildren(h('div',{class:'no-result'},h('p',{},err.message)));}
    finally{submit.disabled=false;submit.textContent='帮我选一下 ↗';}
  }},h('p',{class:'form-intro'},'先挑一处想去的地方。当前没有已核验的在售菜单。'),h('label',{},'选择方式',mode),h('label',{},'食堂范围',scope),opts,h('label',{},'需要避开的食材（可留空）',h('input',{name:'avoid',maxlength:200,placeholder:'例如花生；信息不足时会说明无法确认'})),h('small',{class:'form-tip'},'配料未核验，系统不会自动放宽明确限制。'));
  const submit=h('button',{type:'submit',class:'button primary wide'},'帮我选一下 ↗');form.append(submit);dialog.append(form,output);
}
async function init(){
  try{token=(await api('config')).token;[catalog,notes,corrections]=await Promise.all([api('catalog'),api('notes'),api('corrections')]);const [userSession,adminSession]=await Promise.all([masterApi('auth/session').catch(()=>({user:null})),masterApi('admin/session').catch(()=>({authenticated:false}))]);user=userSession.user||null;adminAuthenticated=Boolean(adminSession.authenticated);favorites=new Set([...readFavorites(user)].filter(id=>catalog.canteens.some(c=>c.id===id)));render();}
  catch(err){$('#app').replaceChildren(h('main',{class:'initial'},h('h1',{},'暂时没能准备好食堂指南'),h('p',{},err.message),button('重新加载',()=>location.reload(),'button primary')));}
}
init();
