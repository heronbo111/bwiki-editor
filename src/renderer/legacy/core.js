/* ============================================================
   逻辑：普通 JS，没用框架。线上页面、修订记录和数据源都由 live.js 现读现用
   ============================================================ */

/* ---------- 1. 小工具 ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const NOW=new Date();

/* "2026/12/7 04:00" 转成时间；认不出来就返回空 */
function parseT(s){if(!s)return null;const m=String(s).trim().match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/);return m?new Date(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0)):null}
function clock(d){return `${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`}
/* 离结束还有多久，或者已经结束多久 */
function leftText(end){const ms=end-NOW,a=Math.abs(ms),d=Math.floor(a/864e5),h=Math.floor(a/36e5);if(ms<0)return d>=1?`已过期 ${d} 天`:`已过期 ${Math.max(1,h)} 小时`;if(h<48)return `剩 ${Math.max(1,h)} 小时`;return `剩 ${d} 天`}
function relTime(iso){const ms=NOW-new Date(iso);if(ms<6e4)return'刚刚';if(ms<36e5)return`${Math.floor(ms/6e4)} 分钟前`;if(ms<864e5)return`${Math.floor(ms/36e5)} 小时前`;if(ms<1728e5)return'昨天';return `${Math.floor(ms/864e5)} 天前`}

/* ---------- 2. 读 wikitext ---------- */
/* 把一段 wikitext 里的 {{模板|参数=值}} 抠出来。值里还能再套 {{颜色|…}}，所以按花括号配对来切，不按 | 硬切 */
function parseTemplates(text){
  const out=[];let i=0;const n=text.length;
  while(i<n){
    const s=text.indexOf('{{',i);if(s<0)break;
    let d=1,j=s+2;
    while(j<n&&d){if(text.startsWith('{{',j)){d++;j+=2}else if(text.startsWith('}}',j)){d--;j+=2}else j++}
    if(d)break;
    const body=text.slice(s+2,j-2),parts=[];let buf='',k=0,dd=0;
    while(k<body.length){
      if(body.startsWith('{{',k)){dd++;buf+='{{';k+=2}
      else if(body.startsWith('}}',k)){dd--;buf+='}}';k+=2}
      else if(body[k]==='|'&&dd===0){parts.push(buf);buf='';k++}
      else{buf+=body[k];k++}
    }
    parts.push(buf);
    const name=parts[0].trim(),params={},args=[];
    for(let p=1;p<parts.length;p++){const q=parts[p],e=q.indexOf('=');if(e>0)params[q.slice(0,e).trim()]=q.slice(e+1).trim();else args.push(q.trim())}
    out.push({name,params,args,start:s,end:j});
    i=j;
  }
  return out;
}

/* 把参数值渲染成能看的 HTML：{{颜色|属性|字}} 上色，<br> 换行，* 和 <li> 变菱形小点 */
const ELEM={热熔:'fire',冷凝:'ice',导电:'thunder',气动:'wind',衍射:'light',湮灭:'dark',物理:'phys',技能:'skill'};
function rich(v){
  let s=esc(v);
  s=s.replace(/\{\{颜色\|([^|}]+)\|([^{}]*)\}\}/g,(m,a,t)=>`<span class="el c-${ELEM[a]||'skill'}">${t}</span>`);
  s=s.replace(/&lt;br\s*\/?&gt;/gi,'<br>');
  s=s.replace(/&lt;\/?ul&gt;/g,'').replace(/&lt;li&gt;/g,'<i class="li"></i>').replace(/&lt;\/li&gt;/g,'<br>');
  s=s.replace(/(^|\n)\*/g,'$1<i class="li"></i>');
  return s.replace(/\s*\n\s*/g,' ').replace(/<br>\s+/g,'<br>');
}

/* ---------- 3. 数据模型 ---------- */
const P_PERM='首页/常驻活动',P_CAL='首页/活动日历',P_ROLE='首页/角色轮换池',P_WPN='首页/武器轮换池';
const PAGES=[P_PERM,P_CAL,P_ROLE,P_WPN];
/* 跳到 BWiki：页面本身，或某次修订相对上一版改了什么 */
const WIKI_BASE='https://wiki.biligame.com/wutheringwaves/';
const wikiPage=page=>WIKI_BASE+encodeURIComponent(page);
const wikiDiff=(page,revid)=>WIKI_BASE+'index.php?title='+encodeURIComponent(page)+'&diff='+revid+'&oldid=prev';
const revIdHTML=(r,page)=>`<a class="lk" href="${wikiDiff(page,r.revid)}" target="_blank" rel="noopener" title="去 BWiki 看这次改了什么">#${r.revid}</a>`;
const MODS=['逆境深塔','冥歌海墟','千道门扉的异想','终焉矩阵'];
const MOD_META={逆境深塔:{ic:'e-tower',short:'深塔',bg:'assets/aion_tower.jpg'},冥歌海墟:{ic:'e-sea',short:'海墟',bg:'assets/aion_sea.jpg'},千道门扉的异想:{ic:'e-door',short:'门扉',bg:'assets/door_rogue.jpg'},终焉矩阵:{ic:'e-matrix',short:'矩阵',bg:'assets/matrix_double.jpg'}};
const EID={0:'物理',1:'冷凝',2:'热熔',3:'导电',4:'气动',5:'衍射',6:'湮灭'};

const ENCORE={modules:{}},LISTS={roles:[],weapons:[]},META={user:''};
/* 页面状态：{ key, revid, text（线上原文）, revs（修订记录，新的在前） }，启动时由 live.js 填进来 */
const S={view:'dash',mod:MODS[0],permTab:'cmp',calTab:'all',revTab:0,pages:{},busy:false};
for(const k of PAGES)S.pages[k]={key:k,revid:0,text:'',revs:[]};

const tpls=key=>parseTemplates(S.pages[key].text);
function permOnline(){const m={};for(const t of tpls(P_PERM))if(MODS.includes(t.name))m[t.name]=t.params;return m}
function pool(kind){const t=tpls(kind==='role'?P_ROLE:P_WPN)[0];return t?t.params:{}}
function poolView(kind){
  const key=kind==='role'?P_ROLE:P_WPN,p=pool(kind),k5=kind==='role'?'UP五星角色':'UP五星武器',k4=kind==='role'?'UP四星角色':'UP四星武器',pools=[];
  for(let i=1;i<=3;i++)pools.push({i,name:p['UP池'+i]||'',five:p[k5+i]||''});
  return {key,start:p.UP开始时间||'',end:p.UP结束时间||'',pools,four:[1,2,3].map(j=>p[k4+j]||''),k5,k4};
}
/* 库街区给的当期池子、Aion 配置页的对照结果、无人值守状态：启动时由 live.js 填进来 */
const KURO={role:null,weapon:null,activities:[],warnings:[]},AION={page:null,plan:null,error:''};
/* 卡池页上实际在用的头像：名字 → 图片地址，由主进程读卡池页给过来 */
const POOLIMG={role:{},weapon:{}};
/* 活动日历和库街区的对照结果：主进程比好给过来 */
let CALPLAN=null;
let AUTO=null;
/* 自动更新的三个开关和上次检查的结果：进设置页时问主进程 */
let UPD=null;
/* 下一期卡池的预存：官方公告或手动填，启动时由 live.js 填进来 */
const NEXT={role:null,weapon:null,source:{role:'',weapon:''},savedAt:{role:'',weapon:''},warnings:[],checked:false};
/* 库街区的时间写法换成页面上的写法 */
function slashTime(s){const m=String(s||'').match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})$/);return m?`${m[1]}/${+m[2]}/${+m[3]} ${+m[4]}:${m[5]}`:''}
/* 库街区这一期换成页面上要填的字段；它也结束了或者没取到就返回空 */
function srcFields(kind){
  const p=KURO[kind];if(!p||p.ended)return null;
  return{start:slashTime(p.start),end:slashTime(p.end),pools:p.pools.map(x=>({name:kind==='role'?x.title:x.five,five:x.five})),four:p.four.slice()};
}
/* 预存的下一期换成页面上要填的字段 */
function nextFields(kind){
  const p=NEXT[kind];if(!p)return null;
  return{start:slashTime(p.start),end:slashTime(p.end),pools:p.pools.map(x=>({name:kind==='role'?x.title:x.five,five:x.five})),four:p.four.slice()};
}
/* 预存的下一期还缺什么；齐了返回空。武器池的池名就是武器名，所以只看五星 */
function nextMissing(kind){
  const f=nextFields(kind);if(!f)return [];
  const out=[];
  if(!f.start)out.push('开始时间');
  if(!f.end)out.push('结束时间');
  if(kind==='role'&&f.pools.some(p=>!p.name))out.push('池名');
  if(f.pools.some(p=>!p.five))out.push('五星');
  if(f.four.some(x=>!x))out.push('四星');
  return out;
}
/* 线上页面和库街区逐项比 */
function poolCmp(kind){
  const f=srcFields(kind);if(!f)return null;
  const v=poolView(kind),rows=[{k:'开始时间',on:v.start,src:f.start},{k:'结束时间',on:v.end,src:f.end}];
  for(let i=0;i<3;i++){rows.push({k:`池 ${i+1} 池名`,on:v.pools[i].name,src:f.pools[i].name});rows.push({k:`池 ${i+1} 五星`,on:v.pools[i].five,src:f.pools[i].five})}
  for(let j=0;j<3;j++)rows.push({k:`四星 ${j+1}`,on:v.four[j],src:f.four[j]});
  rows.forEach(r=>{r.same=r.on===r.src});
  return{rows,fields:f,diff:rows.filter(r=>!r.same).length};
}
function calRows(){
  return tpls(P_CAL).filter(t=>t.name==='活动日历').map((t,i)=>{
    const a=t.args,st=parseT(a[1]),en=a[2]?parseT(a[2]):null;let state='perm';
    if(en)state=en<NOW?'ended':((en-NOW)/864e5<=7?'soon':'on');else if(st&&st>NOW)state='future';
    return {i,name:a[0]||'',start:a[1]||'',end:a[2]||'',st,en,state};
  });
}
/* 拿线上某个模块的参数和数据源逐字段比。空格换行不算差异，接口不给的字段算「沿用线上」 */
function cmpModule(name){
  const on=permOnline()[name]||{},src=ENCORE.modules[name]||{},rows=[];
  for(const k of Object.keys(src)){const o=on[k],same=o!=null&&o.replace(/\s+/g,'')===src[k].replace(/\s+/g,'');rows.push({k,on:o??null,src:src[k],same})}
  return {rows,keep:Object.keys(on).filter(k=>!(k in src)),on,diff:rows.filter(r=>!r.same).length};
}
function modInfo(name){
  const c=cmpModule(name),st=parseT(c.on.开始时间),en=parseT(c.on.结束时间);
  return {name,...MOD_META[name],start:c.on.开始时间||'',end:c.on.结束时间||'',st,en,left:en?leftText(en):'—',urgent:!!(en&&en>NOW&&(en-NOW)/36e5<=72),diff:c.diff,keep:c.keep.length,keepKeys:c.keep,rows:c.rows,on:c.on};
}
function diffTotal(){return MODS.reduce((a,m)=>a+cmpModule(m).diff,0)}
function who(r){if((r.comment||'').startsWith('Bot:'))return{label:'机器人',cls:'bot'};if(String(r.user)===META.user)return{label:'我',cls:'me'};return{label:'编辑组',cls:'grp'}}
function pageState(k){
  if(!S.pages[k].revs.length)return{cls:'',txt:'没读到'}
  if(k===P_PERM){const d=diffTotal();return d?{cls:'bad',txt:`${d} 处不一致`}:{cls:'good',txt:'已同步'}}
  if(k===P_CAL){const n=calRows().filter(r=>r.state==='ended').length;return n?{cls:'bad',txt:`${n} 条已过期`}:{cls:'good',txt:'干净'}}
  const e=parseT(pool(k===P_ROLE?'role':'weapon').UP结束时间);return e&&e<NOW?{cls:'bad',txt:'已过期'}:{cls:'good',txt:'进行中'}
}

/* 待办：过期的卡池、残留的活动、快换期的模块 */
function buildQueue(){
  const q=[];
  for(const kind of ['role','weapon']){
    const p=pool(kind),en=parseT(p.UP结束时间),lb=kind==='role'?'角色':'武器';
    if(en&&en<NOW)q.push({sev:'high',tt:`${lb}轮换池已过期仍未修改`,act:'去更新',go:kind});
    else{const c=poolCmp(kind);if(c&&c.diff)q.push({sev:'mid',tt:`${lb}轮换池和库街区不一致 ${c.diff} 处`,act:'去核对',go:kind})}
  }
  const ended=calRows().filter(r=>r.state==='ended');
  if(ended.length)q.push({sev:'mid',tt:`活动日历存在已过期内容 ${ended.length} 条`,act:'去清理',go:'cal'});
  if(CALPLAN&&CALPLAN.status==='ready')q.push({sev:'mid',tt:`活动日历和库街区不一致 ${CALPLAN.rows.filter(r=>r.state==='add'||r.state==='time').length} 处`,act:'去核对',go:'cal'});
  for(const m of MODS){
    const i=modInfo(m);
    if(i.en&&i.en<NOW&&i.diff)q.push({sev:'mid',tt:`${m} 已结束，线上还是上一期`,act:'去更新',go:'perm',mod:m});
    else if(i.urgent)q.push({sev:'low',tt:`${m} 即将轮换`,act:'看模块',go:'perm',mod:m});
  }
  const a=AION.plan;
  if(a){
    if(a.status==='missing')q.push({sev:'mid',tt:`唤取配置页换期还缺 ${a.missing.length} 个素材`,act:'去查看',go:'aion'});
    else if(a.status==='ready')q.push({sev:'mid',tt:'唤取配置页和库街区不一致',act:'去核对',go:'aion'});
    else if(a.status==='blocked'||a.status==='unreadable')q.push({sev:'mid',tt:a.notes[0]||'唤取配置页需要手动整理',act:'去查看',go:'aion'});
  }
  return q;
}

/* ---------- 4. 画：总览 ---------- */
function tileHTML(k){
  const p=S.pages[k],r=p.revs[0],st=pageState(k);
  const rv=r?`<span>版本 </span><b>#${p.revid}</b><span> · ${relTime(r.time)}修改</span>`:'<span>还没读到线上数据</span>';
  const by=r?`<span class="who ${who(r).cls}">${who(r).label}</span>`:'';
  return `<div class="panel tile ${st.cls}"><div class="nm"><span>${k.replace('首页/','')}</span></div><div class="rv">${rv}</div><div class="ft">${by}<span class="st ${st.cls}"><i></i><span>${st.txt}</span></span></div></div>`;
}
function qHTML(x){
  return `<div class="q ${x.sev}"><i class="sev"></i><span class="tx"><span class="tt">${x.tt}</span></span><span class="act"><button class="btn sec sm" data-go="${x.go}"${x.mod?` data-mod="${x.mod}"`:''}><span>${x.act}</span></button></span></div>`;
}
/* 近期节点：快到的排前面，已经过期的排后面。同一天结束的多条活动合成一条 */
function nodes(){
  const up=[],past=[],byDay={};
  const push=(en,nm,sub)=>{(en<NOW?past:up).push({en,nm,sub})};
  for(const m of MODS){const i=modInfo(m);if(i.en)push(i.en,m,'常驻模块')}
  for(const r of calRows()){
    if(!r.en)continue;
    const mm=r.name.match(/「(.+?)」/),nm=mm?mm[1]:r.name,k=(r.en<NOW?'p':'u')+r.en.toDateString();
    if(byDay[k])byDay[k].nm.push(nm);else{byDay[k]={en:r.en,nm:[nm],sub:'活动'};(r.en<NOW?past:up).push(byDay[k])}
  }
  for(const kind of ['role','weapon']){
    const en=parseT(pool(kind).UP结束时间);if(en)push(en,kind==='role'?'角色轮换池':'武器轮换池','唤取');
    const nx=nextFields(kind),st=nx&&parseT(nx.start);
    if(st){
      const lack=nextMissing(kind),five=nx.pools.map(p=>p.five).filter(Boolean).join(' / ');
      push(st,kind==='role'?'下一期角色池开池':'下一期武器池开池',lack.length?`已预存，还缺${lack.join('、')}`:`已预存：${five}`);
    }
  }
  const fix=n=>{const g=Array.isArray(n.nm);return{en:n.en,nm:g?(n.nm.length>1?`${n.nm.length} 条活动同一天结束`:n.nm[0]):n.nm,sub:g?n.nm.join('、'):n.sub}};
  up.sort((a,b)=>a.en-b.en);past.sort((a,b)=>b.en-a.en);
  return [...up.map(fix),...past.filter(n=>NOW-n.en<15*864e5).map(fix)];
}
function nodeHTML(n){
  const past=n.en<NOW;
  return `<div class="tl-it ${past?'past':''}"><span class="dt"><span>${clock(n.en)}</span></span><i class="nd"></i><span class="nm"><span>${esc(n.nm)}</span><small>${esc(n.sub)}</small></span><span class="cd ${past?'gone':(n.en-NOW)/36e5<=72?'':'calm'}"><span>${leftText(n.en)}</span></span></div>`;
}
function recentRevs(n){
  const all=[];
  for(const k of PAGES)for(const r of S.pages[k].revs)all.push({...r,page:k});
  all.sort((a,b)=>new Date(b.time)-new Date(a.time));
  return all.slice(0,n).map(r=>`<div class="rev"><span class="rev-id">${revIdHTML(r,r.page)}</span><span class="who ${who(r).cls}">${who(r).label}</span><span class="rev-c"><a class="pg lk" href="${wikiPage(r.page)}" target="_blank" rel="noopener" title="去 BWiki 看这个页面">${r.page.replace('首页/','')}</a><span>${esc(r.comment||'（没写说明）')}</span></span><span class="rev-t"><span>${clock(new Date(r.time))} · ${relTime(r.time)}</span></span></div>`).join('');
}
function renderDash(){
  const q=buildQueue();
  $('#view-dash').innerHTML=`
  <div class="row g4">${PAGES.map(tileHTML).join('')}</div>
  <div class="row g2 mt16">
    <section class="panel">
      <div class="panel-h"><span class="panel-t">待处理</span><button class="btn sec sm" data-act="detect"><i class="ico i-refresh"></i><span>重新检测</span></button></div>
      <div class="panel-b q-list">${q.length?q.map(qHTML).join(''):'<div class="empty"><span>暂无待处理事项，您做的很好！</span></div>'}</div>
    </section>
    <section class="panel">
      <div class="panel-h"><span class="panel-t">近期节点</span></div>
      <div class="panel-b"><div class="tl">${nodes().map(nodeHTML).join('')}</div></div>
    </section>
  </div>
  <section class="panel mt16"><div class="panel-h"><span class="panel-t">最近修订</span></div><div class="panel-b">${recentRevs(7)}</div></section>`;
}

/* ---------- 5. 画：常驻活动 ---------- */
function modCard(i){
  return `<div class="dock-it ${i.name===S.mod?'on':''}" data-mod="${i.name}"><i class="emb ${i.ic}"></i><span class="dk"><span class="dk-n"><span>${i.name}</span></span><span class="dk-b"><span class="cd ${i.en&&i.en<NOW?'gone':i.urgent?'':'calm'}"><span>${i.left}</span></span></span></span></div>`;
}
function permBody(i){
  if(S.permTab==='raw'){const t=tpls(P_PERM).find(x=>x.name===i.name);return t?`<pre class="raw">${esc(S.pages[P_PERM].text.slice(t.start,t.end))}</pre>`:'<div class="empty"><span>线上原文里没有这个模块</span></div>'}
  const rows=i.rows.map(r=>`<tr class="${r.same?'':'diff'}"><td class="k"><span>${esc(r.k)}</span></td><td><span>${r.on==null?'<em class="na">—</em>':rich(r.on)}</span></td><td><span>${rich(r.src)}</span></td><td><span class="tag ${r.same?'same':'dif'}">${r.same?'一致':'不一致'}</span></td></tr>`).join('');
  const keep=i.keepKeys.map(k=>`<tr><td class="k"><span>${esc(k)}</span></td><td><span>${rich(i.on[k])}</span></td><td><span><em class="na">—</em></span></td><td><span class="tag keep">沿用线上</span></td></tr>`).join('');
  return `<table class="ftab"><thead><tr><th>字段</th><th>线上</th><th>数据源</th><th></th></tr></thead><tbody>${rows}${keep}</tbody></table>`;
}
function renderPerm(){
  const infos=MODS.map(modInfo),i=infos.find(x=>x.name===S.mod)||infos[0];
  const rec=i.rows.filter(r=>/^推荐/.test(r.k)).flatMap(r=>r.src.split(/[,，]/).map(s=>s.trim()).filter(Boolean));
  const side=`<div class="panel"><div class="panel-h"><span class="panel-t">${i.name}</span></div><div class="panel-b">
    <dl class="kv"><dt>本期</dt><dd>${esc(i.start||'—')} → ${esc(i.end||'—')}（${i.left}）</dd><dt>字段</dt><dd>${i.rows.length} 个，另有 ${i.keep} 个沿用线上</dd>${rec.length?`<dt>推荐</dt><dd><span class="elemrow">${rec.map(e=>`<span class="e">${ELEM[e]?`<i class="elico el-${ELEM[e]}"></i>`:''}<span>${esc(e)}</span></span>`).join('')}</span></dd>`:''}</dl></div></div>`;
  const tab=(k,t)=>`<span class="tab ${S.permTab===k?'on':''}" data-ptab="${k}"><span>${t}</span></span>`;
  $('#view-perm').innerHTML=`<div class="dock">${infos.map(modCard).join('')}</div>
  <div class="row g2 mt16"><div class="panel"><div class="panel-h"><div class="tabs">${tab('cmp','字段对照')}${tab('raw','线上原文')}</div>${i.diff?`<button class="btn pri sm" data-act="modFill" data-mod="${esc(i.name)}"><span>按数据站更新</span></button>`:''}</div><div class="panel-b">${permBody(i)}</div></div>${side}</div>`;
}
