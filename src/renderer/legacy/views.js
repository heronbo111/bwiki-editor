
/* ---------- 6. 画：活动日历 ---------- */
const CAL_TABS=[['all','全部'],['on','进行中'],['soon','即将结束'],['ended','已过期'],['perm','常驻']];
const CAL_SAY={same:'一致',time:'时间不一致',add:'没录',skip:'已结束'};
function calRowHTML(r){
  const m=r.name.match(/「(.+?)」(.*)/),nm=m?m[1]:r.name,ty=m?(m[2]||''):'';
  const cd=r.en?`<span class="cd ${r.state==='ended'?'gone':r.state==='soon'?'':'calm'}"><span>${leftText(r.en)}</span></span>`:`<span class="cd calm"><span>常驻</span></span>`;
  const kind=ty?`<span class="ty"><span>${esc(ty)}</span></span>`:(r.en?`<span class="ty none"><span>待补类型</span></span>`:'');
  return `<div class="cal-it ${r.state}"><i class="nd"></i><span class="tx"><span class="nm"><span>${esc(nm)}</span></span>${kind}</span><span class="pd"><span>${esc(r.start)}${r.end?' → '+esc(r.end):''}</span></span>${cd}<span class="ops"><button class="linkbtn" data-act="editAct" data-i="${r.i}"><span>修改</span></button><button class="linkbtn" data-act="rmRow" data-i="${r.i}"><span>移除</span></button></span></div>`;
}
function renderCal(){
  const rows=calRows(),cnt={};rows.forEach(r=>{cnt[r.state]=(cnt[r.state]||0)+1});cnt.all=rows.length;
  const list=rows.filter(r=>S.calTab==='all'||r.state===S.calTab);
  const tab=(k,t)=>`<span class="tab ${S.calTab===k?'on':''}" data-ctab="${k}"><span>${t}</span><span class="n">${cnt[k]||0}</span></span>`;
  const cp=CALPLAN,bad=cp?cp.rows.filter(r=>r.state==='add'||r.state==='time').length:0;
  const acts=cp?`<div class="panel mt16"><div class="panel-h"><span class="panel-t">库街区对照</span>${cp.status==='unreadable'?'':`<span class="tag ${bad?'dif':'same'}">${bad?bad+' 处不一致':'一致'}</span>`}${cp.status==='ready'?`<button class="btn pri sm" data-act="calFill"><span>按库街区补上</span></button>`:''}</div><div class="panel-b">${cp.status==='unreadable'?`<div class="empty"><span>${esc(cp.note)}</span></div>`:`<table class="ftab"><thead><tr><th>活动</th><th>线上</th><th>库街区</th><th></th></tr></thead><tbody>${cp.rows.map(r=>`<tr class="${r.state==='same'||r.state==='skip'?'':'diff'}"><td class="k"><span>${esc(r.title)}</span></td><td><span>${r.on?esc(r.on):'<em class="na">—</em>'}</span></td><td><span>${esc(r.src)}</span></td><td><span class="tag ${r.state==='same'?'same':r.state==='skip'?'keep':'dif'}">${CAL_SAY[r.state]}</span></td></tr>`).join('')}</tbody></table>${cp.rows.some(r=>r.state==='add')?'<p class="hint">新补的活动不带类型（库街区没给），补完点那一行的「修改」写上。</p>':''}`}</div></div>`:'';
  $('#view-cal').innerHTML=`<div class="panel"><div class="panel-h"><div class="tabs">${CAL_TABS.map(([k,t])=>tab(k,t)).join('')}</div><button class="btn ghost sm" data-act="addAct"><span>新增活动</span></button><button class="btn sec sm" data-act="rmEnded" ${cnt.ended?'':'disabled'}><span>移除已过期${cnt.ended?'（'+cnt.ended+'）':''}</span></button></div><div class="panel-b"><div class="cal">${list.map(calRowHTML).join('')||'<div class="empty"><span>这一类里没有活动</span></div>'}</div></div></div>
  ${acts}
  <div class="panel mt16"><div class="panel-h"><span class="panel-t">线上原文</span></div><div class="panel-b"><pre class="raw">${esc(S.pages[P_CAL].text)}</pre></div></div>`;
}

/* ---------- 7. 画：角色 / 武器唤取 ---------- */
/* 头像用 BWiki 卡池页上实际在用的那张；页面上没有这个名字就显示名字首字 */
function ph(kind,name){const u=(POOLIMG[kind]||{})[name];return u?`<i class="ph"><img src="${esc(u)}" alt="" referrerpolicy="no-referrer"></i>`:`<i class="ph ph-none"><b>${esc((name||'?').slice(0,1))}</b></i>`}
/* 线上和库街区逐项对照的表 */
function cmpTable(rows){
  return `<table class="ftab"><thead><tr><th>字段</th><th>线上</th><th>库街区</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.same?'':'diff'}"><td class="k"><span>${esc(r.k)}</span></td><td><span>${r.on?esc(r.on):'<em class="na">—</em>'}</span></td><td><span>${esc(r.src)}</span></td><td><span class="tag ${r.keep?'keep':r.same?'same':'dif'}">${r.keep?'沿用线上':r.same?'一致':'不一致'}</span></td></tr>`).join('')}</tbody></table>`;
}
/* 下一期预存：前瞻出来就能先填，没公布的部分留空，官方公告开池前一天发出来再补齐 */
function renderNext(kind){
  const f=nextFields(kind),lack=nextMissing(kind),cell=v=>v?esc(v):'<em class="na">—</em>';
  const btns=f
    ?`${lack.length?'':`<button class="btn pri sm" data-act="nextFill" data-kind="${kind}"><span>换成这一期</span></button>`}<button class="btn sec sm" data-act="nextEdit" data-kind="${kind}"><span>改一下</span></button><button class="btn ghost sm" data-act="nextClear" data-kind="${kind}"><span>删掉</span></button>`
    :`<button class="btn sec sm" data-act="nextEdit" data-kind="${kind}"><span>手动预存</span></button>`;
  const body=f
    ?`<p class="hint"><span>${f.start?esc(f.start):'开始时间还没填'} → ${f.end?esc(f.end):'结束时间还没公布'}</span>　<span class="tag ${NEXT.source[kind]==='notice'?'same':'keep'}">${NEXT.source[kind]==='notice'?'来自官方公告':'自己填的'}</span></p>
    <table class="ftab"><thead><tr><th>池名</th><th>五星</th><th>四星</th></tr></thead><tbody>${f.pools.map((p,i)=>`<tr><td class="k"><span>${cell(p.name)}</span></td><td><span>${cell(p.five)}</span></td><td><span${i?' class="na"':''}>${i?'同上':f.four.map(x=>x?esc(x):'—').join(' / ')}</span></td></tr>`).join('')}</tbody></table>
    ${lack.length?`<p class="hint"><span class="tag dif">还缺 ${esc(lack.join('、'))}</span>　<span>补齐之前不会拿去换期。官方公告开池前一天发出来，点「去官方公告找」会自动补齐。</span></p>`:`<p class="hint">到点以后，线上这一期过期了，无人值守开着就会自动换上；也可以现在就点「换成这一期」。</p>`}`
    :`<div class="empty"><span>还没预存。前瞻出来以后点「手动预存」把已知的填上，没公布的留空；官方公告开池前一天发出来，点「去官方公告找」会自动补齐。</span></div>`;
  return `<div class="panel mt16"><div class="panel-h"><span class="panel-t">下一期预存</span><button class="btn ghost sm" data-act="nextCheck" data-kind="${kind}"><span>去官方公告找</span></button>${btns}</div><div class="panel-b">${body}${NEXT.warnings.length?`<p class="hint"><span class="tag dif">${esc(NEXT.warnings.join('；'))}</span></p>`:''}</div></div>`;
}
function renderPool(kind){
  const v=poolView(kind),en=parseT(v.end),expired=!!(en&&en<NOW),w=kind==='weapon'?' w':'',cmp=poolCmp(kind);
  const fill=cmp&&cmp.diff?`<button class="btn pri sm" data-act="poolFill" data-kind="${kind}"><span>按库街区换上</span></button>`:'';
  const banner=expired
    ?`<div class="banner bad"><i class="ico i-warn"></i><span>已过期 ${Math.floor((NOW-en)/864e5)} 天（结束于 ${esc(v.end)}）</span>${fill}<button class="btn ${fill?'sec':'pri'} sm" data-act="editPool" data-kind="${kind}"><span>手动更新</span></button></div>`
    :`<div class="banner"><i class="ico i-check"></i><span>${esc(v.start)} → ${esc(v.end)}${en?' · '+leftText(en):''}</span>${fill}<button class="btn sec sm" data-act="editPool" data-kind="${kind}"><span>修改</span></button></div>`;
  const cards=v.pools.map(p=>`<article class="pool${w}">
    <div class="art"><i class="ring"></i>${ph(kind,p.five)}</div>
    <div class="bar"><span class="nm"><span>${esc(p.name)}</span></span><span class="up"><b>UP</b><span>${esc(p.five)}</span></span><span class="stars">${'<i></i>'.repeat(5)}</span></div>
    <div class="four"><span class="lb"><span>四星</span></span>${v.four.map(n=>`<span class="it">${ph(kind,n)}<span class="nm"><span>${esc(n)}</span></span></span>`).join('')}</div>
  </article>`).join('');
  const why=!KURO[kind]?(KURO.warnings[0]||'还没取到库街区的数据'):'库街区上也还是上一期，等它更新';
  const src=cmp
    ?`<div class="panel"><div class="panel-h"><span class="panel-t">库街区对照</span><span class="tag ${cmp.diff?'dif':'same'}">${cmp.diff?cmp.diff+' 处不一致':'一致'}</span></div><div class="panel-b">${cmpTable(cmp.rows)}</div></div>`
    :`<div class="panel"><div class="panel-h"><span class="panel-t">库街区对照</span></div><div class="panel-b"><div class="empty"><span>${esc(why)}</span></div></div></div>`;
  $('#view-'+kind).innerHTML=`${banner}<div class="pools">${cards}</div>
  ${renderNext(kind)}
  <div class="row g2 mt16">${src}<div class="panel"><div class="panel-h"><span class="panel-t">线上原文</span></div><div class="panel-b"><pre class="raw">${esc(S.pages[v.key].text)}</pre></div></div></div>`;
}

/* ---------- 8. 画：Aion 首页的活动唤取配置 ---------- */
function renderAion(){
  const a=AION,el=$('#view-aion');
  if(!a.page){el.innerHTML=`<div class="panel"><div class="panel-h"><span class="panel-t">活动唤取配置</span></div><div class="panel-b"><div class="empty"><span>${esc(a.error||'还没读到「首页（Aion测试）/活动唤取配置」')}</span></div></div></div>`;return}
  const p=a.plan,r=a.page.revisions[0],bad=p.status==='missing'||p.status==='blocked'||p.status==='unreadable';
  const say={same:'和库街区一致',ready:'有能自动改的地方',missing:`换期要用的图还缺 ${p.missing.length} 个`,blocked:'需要手动整理',unreadable:'页面里的配置读不了'}[p.status];
  const head=`<div class="panel-h"><span class="panel-t">首页（Aion测试）/活动唤取配置</span>${r?`<span class="pg-meta">版本 #${a.page.revid} · ${relTime(r.time)}修改</span>`:''}<a class="btn ghost sm lk" href="${wikiPage(a.page.title)}" target="_blank" rel="noopener"><span>在 BWiki 打开</span></a>${p.status==='ready'?`<button class="btn pri sm" data-act="aionFill"><i class="ico i-eye"></i><span>按库街区换上</span></button>`:''}</div>`;
  const parts=[`<div class="banner ${bad?'bad':''}"><i class="ico ${p.status==='same'?'i-check':'i-warn'}"></i><span>${say}</span></div>`];
  if(p.rows.length)parts.push(`<div class="panel mt16"><div class="panel-h"><span class="panel-t">和库街区对照</span></div><div class="panel-b">${cmpTable(p.rows.map(x=>({k:x.label,on:x.on,src:x.src,same:x.same,keep:x.keep})))}</div></div>`);
  if(p.missing.length)parts.push(`<div class="panel mt16"><div class="panel-h"><span class="panel-t">还缺这些图</span></div><div class="panel-b"><div class="chips">${p.missing.map(m=>`<span class="chip">${esc(m)}</span>`).join('')}</div><p class="hint">传到 BWiki 上以后点一次「立即检测」，齐了就能一键换上。</p></div></div>`);
  if(p.notes.length||p.hints.length)parts.push(`<div class="panel mt16"><div class="panel-h"><span class="panel-t">要人来处理的事</span></div><div class="panel-b"><dl class="kv">${p.notes.map(n=>`<dt>提醒</dt><dd>${esc(n)}</dd>`).join('')}${p.hints.map(n=>`<dt>说明</dt><dd>${esc(n)}</dd>`).join('')}</dl></div></div>`);
  el.innerHTML=head+parts.join('');
}

/* ---------- 8. 画：修订记录、设置 ---------- */
function revHTML(r,page){
  const w=who(r);
  return `<div class="rev"><span class="rev-id">${revIdHTML(r,page)}</span><span class="who ${w.cls}">${w.label}</span><span class="rev-c"><span>${esc(r.comment||'（没写说明）')}</span></span><span class="rev-t"><span>${clock(new Date(r.time))} · ${relTime(r.time)}</span></span></div>`;
}
function renderRev(){
  const k=PAGES[S.revTab],p=S.pages[k];
  const tabs=PAGES.map((k,i)=>`<span class="tab ${i===S.revTab?'on':''}" data-rtab="${i}"><span>${k.replace('首页/','')}</span><span class="n">${S.pages[k].revs.length}</span></span>`).join('');
  $('#view-rev').innerHTML=`<div class="panel"><div class="panel-h"><div class="tabs">${tabs}</div><a class="btn ghost sm lk" href="${wikiPage(k)}" target="_blank" rel="noopener"><span>在 BWiki 打开</span></a></div><div class="panel-b">${p.revs.map(r=>revHTML(r,k)).join('')}</div></div>`;
}
/* 背景：自带几张 + 库街区壁纸合集里新出的图（自动加的）+ 自己加的。点一下换当前图，点「编辑」后图上才出现删除的小叉 */
function bgPanel(){
  if(!window.BG)return '';
  const st=BG.state,cur=BG.cur().id;
  const seg=[10,30,60].map(s=>`<span class="seg-it${st.sec===s?' on':''}" data-bsec="${s}"><span>${s<60?s+' 秒':s/60+' 分钟'}</span></span>`).join('');
  const items=BG.list().map(x=>`<div class="bg-it${x.id===cur?' on':''}" data-bgid="${x.id}" style="background-image:url(&quot;${esc(x.src)}&quot;)"><span class="nm"><span>${esc(x.name)}</span></span>${st.editing&&(x.custom||x.auto)?`<button class="xbtn" data-act="bgDel" data-bid="${x.id}" aria-label="删掉这张"><i class="ico i-close"></i></button>`:''}</div>`).join('');
  return `<div class="panel bg-set"><div class="panel-h"><span class="panel-t">背景</span><button class="btn ghost sm" data-act="bgEdit"><span>${st.editing?'完成':'编辑'}</span></button><button class="btn ghost sm" data-act="bgAdd"><span>添加图片</span></button></div><div class="panel-b">
    <div class="sw"><span>自动轮播</span><button class="tog${st.carousel?' on':''}" data-act="bgCarousel"></button></div>
    <div class="sw"><span>轮播间隔</span><span class="seg">${seg}</span></div>
    <div class="bg-list">${items}</div>
    <div class="bg-add"><input class="inp" id="bgUrl" placeholder="或者贴一个图片地址"><button class="btn sec sm" data-act="bgAddUrl"><span>添加</span></button></div>
    <p class="hint">背景图均来源于库街区 WIKI，版权归库洛游戏所有，仅供个人学习交流使用，不得用于任何商业用途。</p>
  </div></div>`;
}
/* 自动更新：三个开关 + 手动查一次。开关随时能拨；没打安装包时自动下载和自动安装不会真的发生，拨好的状态留着，装了安装版就按它来 */
function updatePanel(){
  if(!UPD)return '';
  const sw=(k,t)=>`<div class="sw"><span>${t}</span><button class="tog${UPD[k]?' on':''}" data-act="updSet" data-k="${k}"></button></div>`;
  const last=UPD.lastCheck?`${clock(new Date(UPD.lastCheck))} · ${relTime(UPD.lastCheck)}`:'还没查过';
  return `<div class="panel"><div class="panel-h"><span class="panel-t">自动更新</span></div><div class="panel-b">
    ${sw('startup','启动时检查新版本')}
    ${sw('autoDownload','有新版本自动下载')}
    ${sw('idleInstall','空闲时自动安装')}
    <div class="mt16"><button class="btn pri sm" data-live="checkUpdate"><i class="ico i-download"></i><span>检查更新</span></button>${UPD.ready?`<button class="btn sec sm" data-live="installReady"><span>现在安装</span></button>`:''}</div>
    <dl class="kv mt16"><dt>上次检查</dt><dd>${last}</dd><dt>结果</dt><dd>${esc(UPD.lastResult||'—')}</dd></dl>
  </div></div>`;
}
/* 无人值守：只有指定账号能开关；关着的时候也能点「现在查一次」看看会改什么 */
function autoPanel(){
  if(!AUTO)return '';
  const st=AUTO.state,on=st.enabled,who=AUTO.allowed?'':'disabled';
  const last=st.lastCheck?`${clock(new Date(st.lastCheck))} · ${relTime(st.lastCheck)}`:'还没查过';
  const next=on&&st.due?clock(new Date(st.due))+(st.dueWhy?`（${st.dueWhy}）`:''):'—';
  return `<div class="panel"><div class="panel-h"><span class="panel-t">无人值守换期</span></div><div class="panel-b">
    <div class="sw"><span>到点自己换期</span><button class="tog${on?' on':''}" data-act="autoToggle" ${who}></button></div>
    <div class="mt16"><button class="btn sec sm" data-act="autoRun"><span>现在查一次（只看不提交）</span></button></div>
    <dl class="kv mt16"><dt>谁开的</dt><dd>${st.owner?esc(st.owner):'—'}</dd><dt>下次换期</dt><dd>${next}</dd><dt>上次检查</dt><dd>${last}</dd><dt>结果</dt><dd>${esc(st.lastResult||'—')}</dd></dl>
    ${st.log.length?`<div class="auto-log">${st.log.slice(0,6).map(l=>`<div>${esc(l)}</div>`).join('')}</div>`:''}
  </div></div>`;
}
/* 设置页的排布：短的（登录、数据源）放第一排，长的（自动更新、无人值守）放第二排，两两等高；关于内容少，横跨整行 */
function renderSet(){
  $('#view-set').innerHTML=`<div class="set">
    ${LIVE.accountPanel()}
    <div class="panel"><div class="panel-h"><span class="panel-t">数据源</span></div><div class="panel-b"><dl class="kv wide"><dt>常驻活动</dt><dd>encore.moe 数据站</dd><dt>卡池、版本活动、活动日历、背景图</dt><dd>库街区官方 WIKI（wiki.kurobbs.com）</dd><dt>下一期卡池预存</dt><dd>官方游戏内公告（开池前一天发布）；前瞻出来以后没公布的可以先自己填</dd></dl></div></div>
    ${updatePanel()}
    ${autoPanel()}
    <div class="panel span2"><div class="panel-h"><span class="panel-t">关于</span></div><div class="panel-b"><dl class="kv row"><dt>版本</dt><dd>${esc(LIVE.version)}</dd><dt>贴图</dt><dd>鸣潮解包 UI，版权归库洛游戏所有</dd></dl></div></div>
    ${bgPanel()}
  </div>`;
}
