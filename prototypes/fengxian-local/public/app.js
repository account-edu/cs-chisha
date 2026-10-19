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
const navs={discover:['◈','发现'],canteens:['▦','校园食堂'],notes:['✎','用餐笔记'],saved:['♡','我的收藏'],contribute:['⊕','资料共建'],sources:['↗','调研来源']};
const cats=[['all','全部食堂'],['breakfast','早餐面食'],['setmeal','大众快餐'],['regional','地方风味'],['social','聚会空间']];
let token='',catalog,notes=[],corrections=[],view='discover',category='all',query='',favorites=new Set(),timer;
try{const a=JSON.parse(localStorage.getItem('chisha.favorites')||'[]');if(Array.isArray(a))favorites=new Set(a.filter(x=>typeof x==='string'));}catch{}
function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('visible'),3500);}
async function api(path,{method='GET',body}={}){
  const headers={'Content-Type':'application/json'};
  if(method!=='GET')headers['X-Chisha-Token']=token;
  const res=await fetch('/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const value=await res.json();if(!res.ok)throw new Error(value.error||'请求失败');return value;
}
const button=(text,fn,cls='button')=>h('button',{type:'button',class:cls,onClick:fn},text);
function go(next){view=next;category='all';query='';render();window.scrollTo({top:0,behavior:'smooth'});$('#main').focus({preventScroll:true});}
function save(id){favorites.has(id)?favorites.delete(id):favorites.add(id);try{localStorage.setItem('chisha.favorites',JSON.stringify([...favorites]));}catch{toast('浏览器存储不可用，收藏仅本次会话有效');}render();}
function sourceLink(id){const s=catalog.sources.find(s=>s.id===id);return h('a',{href:s.url,target:'_blank',rel:'noopener noreferrer',class:'source-link'},s.title+' ↗');}
function render(){
  const sidebar=h('aside',{class:'sidebar'},
    h('a',{href:'#',class:'brand',onClick:e=>{e.preventDefault();go('discover');}},h('span',{class:'brand-icon'},h('img',{src:'/assets/bowl.svg',alt:''})),h('span',{},'吃啥',h('small',{},'一顿饭的小幸福'))),
    h('div',{class:'sidebar-label'},'CAMPUS FOOD CLUB'),
    h('nav',{'aria-label':'主要导航'},Object.entries(navs).map(([id,[icon,title]])=>h('button',{type:'button',class:'nav-item '+(view===id?'active':''),'aria-current':view===id?'page':null,onClick:()=>go(id)},h('span',{class:'nav-icon','aria-hidden':'true'},icon),title,id==='saved'?h('span',{class:'nav-count'},favorites.size):null))),
    h('div',{class:'sidebar-bottom'},h('div',{class:'side-note'},h('span',{class:'sprout'},'❋'),h('p',{},'三餐有着落，',h('br'),'日子有滋味。'),h('small',{},'从奉贤的这一顿开始')),
      h('div',{class:'local-badge'},h('span',{class:'status-dot'}),'本机试用 · v0.1'),h('small',{class:'sidebar-foot'},'笔记与线索保存于本机，',h('br'),'尚未提交学校或窗口。')));
  const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'}).format(new Date());
  const header=h('header',{class:'topbar'},h('div',{class:'breadcrumb'},'吃啥',h('span',{},'/'),navs[view][1]),h('div',{class:'header-meta'},h('span',{class:'date'},date),h('span',{class:'campus-chip'},'⌖ 上海师范大学 · 奉贤'),h('span',{class:'avatar','aria-label':'本机体验用户'},'吃')));
  const main=h('main',{id:'main',class:'main',tabindex:'-1'});
  ({discover:discover,canteens:directory,saved:savedView,notes:notesView,contribute:contribute,sources:sourcesView})[view](main);
  $('#app').replaceChildren(sidebar,h('div',{class:'workspace'},header,main,h('footer',{class:'footer'},'吃啥 CHISHA',h('span',{},'上海师范大学奉贤校区 · 独立开发试用版，非校方官方平台'))));
}
function title(first,second,eyebrow,desc){return h('section',{class:'page-title'},h('div',{class:'eyebrow'},eyebrow),h('h1',{},first,h('span',{},second)),h('p',{},desc));}
function discover(main){
  main.append(h('section',{class:'hero'},h('div',{class:'hero-copy'},h('div',{class:'eyebrow'},'一日三餐，认真对待'),h('h1',{},'今天，',h('br'),'也要',h('span',{},'好好吃饭。')),h('p',{},'从奉贤的四处食堂，找到这一顿的小期待。',h('br'),'少一点纠结，多一点好滋味。'),h('div',{class:'hero-actions'},button('帮我选一处 ↗',openRecommend,'button primary'),button('逛逛食堂 →',()=>go('canteens'),'button text-button')),h('small',{class:'hero-caption'},'✦ 先选目的地，再到窗口确认今日供应')),
    h('div',{class:'hero-art','aria-hidden':'true'},h('span',{class:'orbit'}),h('span',{class:'art-word'},'ENJOY',h('br'),'YOUR MEAL'),h('img',{src:'/assets/bowl.svg',alt:''}),h('span',{class:'art-label'},'饭要一口一口吃',h('small',{},'TAKE YOUR TIME.')),h('span',{class:'art-star'},'✳'))));
  main.append(h('div',{class:'intro-strip'},h('div',{},h('strong',{},'04'),h('span',{},'处奉贤食堂')),h('div',{},h('strong',{},'03'),h('span',{},'条官方资料')),h('div',{},h('strong',{class:'status-value'},'待采集'),h('span',{},'当前菜单与价格')),h('p',{},'每条信息，都有出处。',h('br'),h('small',{},'目录查阅于 2026.10.15 · 营业状态待核验'))));
  const left=h('section',{},h('div',{class:'section-heading'},h('div',{},h('div',{class:'eyebrow muted'},'CAMPUS CANTEENS'),h('h2',{},'从这里，开启一顿好饭')),button('全部食堂 ↗',()=>go('canteens'),'inline-link')),filters(),h('div',{class:'canteen-grid',id:'canteen-cards'}));
  const rail=h('aside',{class:'right-rail'},h('section',{class:'random-card'},h('div',{class:'rail-eyebrow'},'A LITTLE SURPRISE'),h('span',{class:'dice','aria-hidden':'true'},'⚄'),h('h2',{},'选择困难？',h('br'),'让随机来帮忙。'),h('p',{},'在真实目录里选一处，',h('br'),'也许会遇到新的喜欢。'),button('抽一个目的地 →',openRecommend,'button dark')),
    h('section',{class:'progress-card'},h('div',{class:'rail-eyebrow'},'一起让信息更完整'),h('h3',{},'奉贤资料进度'),h('div',{class:'progress-row'},'食堂目录',h('strong',{},'4 / 4')),h('div',{class:'progress-track'},h('span')),h('div',{class:'progress-row'},'现场核验菜单',h('strong',{},'0 份')),h('p',{},'当前菜单、价格和过敏原信息仍需到店核验。'),button('查看调研记录 →',()=>go('sources'),'inline-link')),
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
  return h('article',{class:'canteen-card'},h('div',{class:'card-visual '+c.accent},h('span',{class:'card-number'},String(catalog.canteens.indexOf(c)+1).padStart(2,'0')),h('span',{class:'visual-caption'},'FENGXIAN',h('br'),'CANTEEN'),h('img',{src:'/assets/bowl.svg',alt:'餐食插画，非'+c.name+'实拍',loading:'lazy'}),h('span',{class:'directory-tag'},'官方目录'),h('button',{type:'button',class:'favorite '+(saved?'selected':''),'aria-label':(saved?'取消收藏':'收藏')+c.name,'aria-pressed':saved,onClick:()=>save(c.id)},saved?'♥':'♡')),
    h('div',{class:'card-body'},h('div',{class:'card-title-row'},h('h3',{},c.name),h('span',{class:'unknown-badge'},'营业待确认')),h('p',{class:'card-subtitle'},c.subtitle),h('div',{class:'tags'},c.tags.map(t=>h('span',{},t))),h('div',{class:'card-bottom'},h('small',{},'奉贤校区 · '+c.floors.length+'层目录'),button('看看这里 ↗',()=>openCanteen(c),'card-link'))));
}
function directory(main){
  main.append(title('食堂不止一处，','喜欢可以慢慢发现。','FENGXIAN FOOD GUIDE','从四处官方食堂目录开始探索。营业、准入和菜单请向现场确认。'));
  const section=h('section',{},h('div',{class:'directory-toolbar'},h('label',{class:'search-box'},h('span',{'aria-hidden':'true'},'⌕'),h('input',{type:'search',placeholder:'搜索食堂、面食、小份菜…','aria-label':'搜索食堂',onInput:e=>{query=e.target.value.trim();renderCards(section);}})),button('随机选一处 ↗',openRecommend,'button primary compact')),filters(),h('p',{class:'directory-hint'},'目录来自学校后勤官网。插画为视觉示意，未提供实时营业或排队信息。'),h('div',{class:'canteen-grid full-grid',id:'canteen-cards'}));
  main.append(section);renderCards(section);
}
function savedView(main){
  main.append(title('把喜欢的地方，','留给下一顿。','YOUR LITTLE COLLECTION','收藏保存在当前浏览器，可随时取消。'));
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
      h('aside',{class:'callout'},'出发前请确认当前营业与餐厅准入；插画为视觉示意，非实拍。'),h('div',{class:'detail-actions'},button(favorites.has(c.id)?'取消收藏':'收藏这处食堂',()=>{save(c.id);close();toast(favorites.has(c.id)?'已收藏':'已取消收藏');},'button primary compact'),button('补充信息 →',()=>{close();go('contribute');$('select[name=canteenId]').value=c.id;},'button soft compact'))));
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
  try{token=(await api('config')).token;[catalog,notes,corrections]=await Promise.all([api('catalog'),api('notes'),api('corrections')]);favorites=new Set([...favorites].filter(id=>catalog.canteens.some(c=>c.id===id)));render();}
  catch(err){$('#app').replaceChildren(h('main',{class:'initial'},h('h1',{},'暂时没能准备好食堂指南'),h('p',{},err.message),button('重新加载',()=>location.reload(),'button primary')));}
}
init();
