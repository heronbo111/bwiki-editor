/* ---------- 9. 动作：检测、编辑、预览、提交 ---------- */
const VIEWS={dash:'总览',perm:'常驻活动',cal:'活动日历',role:'角色唤取',weapon:'武器唤取',aion:'唤取配置',codex:'图鉴',rev:'修订记录',set:'设置'};
let PENDING=null;

function go(v){S.view=v;$$('.nav-it').forEach(n=>n.classList.toggle('on',n.dataset.view===v));$$('.view').forEach(s=>s.classList.toggle('on',s.id==='view-'+v));$('#tbTitle').textContent=VIEWS[v];$('#view-'+v).scrollTop=0;if(v==='set'){reloadAuto();reloadUpd()}if(window.BG){BG.scene(v==='perm'?MOD_META[S.mod].bg:'');if(v!=='set')BG.state.editing=false}}
/* 重新问一遍无人值守的状态：谁登录着、开关能不能用 */
async function reloadAuto(){try{AUTO=await LIVE.autoGet();renderSet()}catch{}}
window.addEventListener('bwiki:account',reloadAuto);
/* 重新问一遍自动更新的状态：三个开关、上次检查的结果 */
async function reloadUpd(){try{UPD=await LIVE.updateGet();renderSet()}catch{}}
/* 主进程那边自动更新有了动静：带状态来就直接换上，没带就重新问 */
window.addEventListener('bwiki:update',e=>{if(e.detail){UPD=e.detail;renderSet()}else reloadUpd()});
function renderAll(){renderDash();renderPerm();renderCal();renderPool('role');renderPool('weapon');renderAion();renderRev();renderSet();
  const n=buildQueue().filter(x=>x.sev!=='low').length,b=$('#navBadge');
  if(String(n)!==b.textContent){b.textContent=n;b.hidden=!n;if(n){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}}}
/* 提示一条接一条地显示，前一条显示完再出下一条 */
const TOASTS=[];
function toast(msg){TOASTS.push(msg);if(TOASTS.length===1)showToast()}
function showToast(){
  const t=$('#toast');t.firstElementChild.textContent=TOASTS[0];t.classList.add('on');
  clearTimeout(showToast.t);
  showToast.t=setTimeout(()=>{t.classList.remove('on');TOASTS.shift();if(TOASTS.length)setTimeout(showToast,280)},2800);
}

/* 上次读到的东西在本机存一份：打开时先摆出来，不用干等线上 */
const CACHE_KEY='bwiki.cache.v1';
/* 上次补齐的修订记录单独存一份：正文请求只带回最新一条，垫着的旧记录从这里来 */
let REVS_CACHE={};
try{REVS_CACHE=JSON.parse(localStorage.getItem('bwiki.revs.v1')||'{}')||{}}catch{}
/* 把主进程给的下一期预存填进页面状态 */
function keepNext(r){NEXT.role=r.role;NEXT.weapon=r.weapon;NEXT.source=r.source;NEXT.savedAt=r.savedAt;NEXT.warnings=r.warnings||[];NEXT.checked=!!r.checked}
/* 把读到的一整套数据填进页面状态 */
function apply(d){
  for(const k of PAGES){
    const v=d.pages[k],seen=new Set();
    const revs=[...(v.revisions||[]),...(S.pages[k]?S.pages[k].revs:[]),...(REVS_CACHE[k]||[])].filter(r=>!seen.has(r.revid)&&seen.add(r.revid));
    S.pages[k]={key:k,revid:v.revid,text:v.text,revs};
  }
  ENCORE.modules=d.encore.modules;LISTS.roles=d.lists.roles;LISTS.weapons=d.lists.weapons;META.user=d.account?d.account.name:'';
  KURO.role=d.kuro.role;KURO.weapon=d.kuro.weapon;KURO.activities=d.kuro.activities;KURO.warnings=d.kuro.warnings;
  if(d.next)keepNext(d.next);
  /* 缓存里带着上次的头像就用上；这次读回来没带就先留着，等主进程取到新的再换 */
  if(d.poolImg){POOLIMG.role=d.poolImg.role||{};POOLIMG.weapon=d.poolImg.weapon||{}}
  AION.page=d.aionPage;AION.plan=d.aion?d.aion.plan:null;AION.error=d.aionError;
  CALPLAN=d.cal??null;
  if(d.auto)AUTO=d.auto;
}
/* 把线上的四个页面、数据源和名单读一遍，填进页面状态 */
async function refresh(){
  const d=await LIVE.loadAll();
  apply(d);
  try{CALPLAN=await LIVE.calText(S.pages[P_CAL].text)}catch{CALPLAN=null}
  d.cal=CALPLAN;
  try{localStorage.setItem(CACHE_KEY,JSON.stringify(d))}catch{}
  fillPoolImgs(d);
  fillRevs();
}
/* 卡池页在用的头像排在正文后面补：到了就把两张唤取页重画一遍，没取到就还留着原来的 */
async function fillPoolImgs(d){
  try{
    const r=await LIVE.poolImages({role:{revid:S.pages[P_ROLE].revid,text:S.pages[P_ROLE].text},weapon:{revid:S.pages[P_WPN].revid,text:S.pages[P_WPN].text}});
    const same=JSON.stringify(r)===JSON.stringify({role:POOLIMG.role,weapon:POOLIMG.weapon});
    POOLIMG.role=r.role||{};POOLIMG.weapon=r.weapon||{};
    d.poolImg={role:POOLIMG.role,weapon:POOLIMG.weapon};
    try{localStorage.setItem(CACHE_KEY,JSON.stringify(d))}catch{}
    if(!same){renderPool('role');renderPool('weapon')}
  }catch{}
}
/* 修订记录排在正文后面补：到了就把总览和修订记录两页重画一遍 */
async function fillRevs(){
  try{
    const r=await LIVE.revs();
    for(const k of PAGES)if(r[k]&&r[k].length)S.pages[k].revs=r[k];
    REVS_CACHE=r;
    try{localStorage.setItem('bwiki.revs.v1',JSON.stringify(r))}catch{}
    renderDash();renderRev();
  }catch{}
}
/* 检测：重新读一遍线上数据，再比出哪些不一致、有哪些待办 */
async function runDetect(){
  if(S.busy)return;
  S.busy=true;$('#scan').classList.add('on');
  try{
    await refresh();
    const n=diffTotal(),k=buildQueue().length;
    toast(`检测完毕，常驻活动${n?'存在差异版本':'均为最新版本'}，目前待办事项${k}条`);
  }catch(e){toast('检测没成功：'+e.message)}
  finally{S.busy=false;$('#scan').classList.remove('on');renderAll()}
}

function openDrawer(title,body,foot){$('#drawer').innerHTML=`<div class="dw-h"><span class="dw-t">${title}</span><button class="xbtn" data-act="closeDrawer"><i class="ico i-close"></i></button></div><div class="dw-b">${body}</div><div class="dw-f">${foot}</div>`;$('#drawer').classList.add('on');$('#dmask').classList.add('on')}
function closeDrawer(){$('#drawer').classList.remove('on');$('#dmask').classList.remove('on')}
function openModal(html,narrow){$('#dlg').className='dlg'+(narrow?' narrow':'');$('#dlg').innerHTML=html;$('#mask').classList.add('on')}
function closeModal(){$('#mask').classList.remove('on');PENDING=null}

/* 活动日历：外面的 <bstyle> 和 <div> 包装原样留着，只换里面的活动行 */
function calText(rows){
  const text=S.pages[P_CAL].text,t=tpls(P_CAL).filter(x=>x.name==='活动日历');
  if(!t.length)return text;
  const a=t[0].start,b=t[t.length-1].end;
  // 活动行后面原本有没有换行就照原样留着，免得内容没变也算出差异
  const tail=text.slice(a,b).match(/\n*$/)[0];
  return text.slice(0,a)+rows.map(r=>`{{活动日历|${r.name}|${r.start}${r.end?'|'+r.end:''}}}`).join('\n')+tail+text.slice(b);
}
function actForm(r){
  const body=`<label class="field"><span>活动名</span><input class="inp" id="a-name" value="${esc(r?r.name:'')}" placeholder="「活动名」类型"></label>
  <div class="row g2f mt16"><label class="field"><span>开始时间</span><input class="inp" id="a-start" value="${esc(r?r.start:'')}" placeholder="2026/12/12 11:00"></label><label class="field"><span>结束时间</span><input class="inp" id="a-end" value="${esc(r?r.end:'')}" placeholder="2026/12/21 3:59"></label></div>`;
  const foot=`<button class="btn ghost" data-act="closeDrawer"><span>取消</span></button><button class="btn pri" data-act="actPreview" data-i="${r?r.i:-1}"><i class="ico i-eye"></i><span>生成预览</span></button>`;
  openDrawer(r?'修改活动':'新增活动',body,foot);
}
function actPreview(t){
  const name=$('#a-name').value.trim(),start=$('#a-start').value.trim(),end=$('#a-end').value.trim(),i=+t.dataset.i;
  if(!name||!start)return toast('活动名和开始时间还没填');
  if(!parseT(start))return toast('开始时间填得不对，照这个写：2026/12/12 11:00');
  if(end&&!parseT(end))return toast('结束时间填得不对，照这个写：2026/12/21 3:59');
  const rows=calRows(),next=i<0?[...rows,{i:rows.length,name,start,end}]:rows.map(r=>r.i===i?{...r,name,start,end}:r);
  openDiff(P_CAL,calText(next),i<0?'新增活动：'+name:'修改活动：'+name);
}

/* 唤取：按线上的排版习惯生成 wikitext（每行一个参数，组和组之间空一行） */
/* 名字输入框右边带个三角：点开是带筛选框的候选列表 */
const combo=(id,kind,val)=>`<div class="combo"><input class="inp" id="${id}" value="${esc(val)}" autocomplete="off"><button class="combo-tri" type="button" data-pick="${kind}" aria-label="挑候选"><i></i></button></div>`;
/* 唤取的表单：起止时间、三个池子、三个四星 */
function poolForm(kind,v){
  const lb5=kind==='role'?'五星角色':'五星武器',lb4=kind==='role'?'四星角色':'四星武器';
  return `<div class="row g2f"><label class="field"><span>UP 开始时间</span><input class="inp" id="f-start" value="${esc(v.start)}" placeholder="2026/12/12 11:00"></label><label class="field"><span>UP 结束时间</span><input class="inp" id="f-end" value="${esc(v.end)}" placeholder="2027/1/3 9:59"></label></div>
  ${v.pools.map(p=>`<div class="fset"><div class="fset-t"><span>池 ${p.i}</span></div><label class="field"><span>池名</span><input class="inp" id="f-name${p.i}" value="${esc(p.name)}"></label><label class="field"><span>${lb5}</span>${combo('f-five'+p.i,kind,p.five)}</label></div>`).join('')}
  <div class="fset"><div class="fset-t"><span>四星 UP</span></div><div class="row g2f">${[0,1,2].map(j=>`<label class="field"><span>${lb4} ${j+1}</span>${combo('f-four'+j,kind,v.four[j])}</label>`).join('')}</div></div>`;
}
/* 表单里填的东西读出来；缺东西、时间写不对就提示一声返回空 */
function poolFormRead(){
  const f={start:$('#f-start').value.trim(),end:$('#f-end').value.trim(),pools:[1,2,3].map(i=>({i,name:$('#f-name'+i).value.trim(),five:$('#f-five'+i).value.trim()})),four:[0,1,2].map(j=>$('#f-four'+j).value.trim())};
  if(!f.start||!f.end||f.pools.some(p=>!p.name||!p.five)||f.four.some(x=>!x))return toast('还有没填的：时间、池名、五星、四星都要填');
  const a=parseT(f.start),b=parseT(f.end);
  if(!a||!b)return toast('时间填得不对，照这个写：2026/12/12 11:00');
  if(b<=a)return toast('结束时间要晚于开始时间');
  return f;
}
function openPoolEdit(kind){
  const foot=`<button class="btn ghost" data-act="closeDrawer"><span>取消</span></button><button class="btn pri" data-act="poolPreview" data-kind="${kind}"><i class="ico i-eye"></i><span>生成预览</span></button>`;
  openDrawer('更新'+(kind==='role'?'角色':'武器')+'唤取',poolForm(kind,poolView(kind)),foot);
}
function poolPreview(t){
  const kind=t.dataset.kind,v=poolView(kind),f=poolFormRead();
  if(!f)return;
  let s=`{{${kind==='role'?'角色轮换池':'武器轮换池'}\n|UP开始时间=${f.start}\n|UP结束时间=${f.end}\n`;
  for(const p of f.pools)s+=`\n|UP池${p.i}=${p.name}\n|${v.k5}${p.i}=${p.five}\n`;
  s+='\n';for(let j=0;j<3;j++)s+=`|${v.k4}${j+1}=${f.four[j]}\n`;
  openDiff(v.key,s+'}}','更新'+(kind==='role'?'角色':'武器')+'唤取：'+f.pools.map(p=>p.five).join(' / '));
}
/* 预存的表单读出来：前瞻阶段没公布的可以留空，时间写不对才提示一声返回空 */
function nextFormRead(){
  const f={start:$('#f-start').value.trim(),end:$('#f-end').value.trim(),pools:[1,2,3].map(i=>({i,name:$('#f-name'+i).value.trim(),five:$('#f-five'+i).value.trim()})),four:[0,1,2].map(j=>$('#f-four'+j).value.trim())};
  if(f.start&&!parseT(f.start))return toast('开始时间填得不对，照这个写：2026/12/22 10:00');
  if(f.end&&!parseT(f.end))return toast('结束时间填得不对，照这个写：2027/1/13 11:59');
  if(f.start&&f.end&&parseT(f.end)<=parseT(f.start))return toast('结束时间要晚于开始时间');
  if(!f.start&&f.pools.every(p=>!p.five))return toast('至少填上开始时间或者五星');
  return f;
}
/* 预存下一期：填好存本机，到点换期时用 */
function openNextEdit(kind){
  const f=nextFields(kind),v=f||{start:'',end:'',pools:[1,2,3].map(i=>({i,name:'',five:''})),four:['','','']};
  const foot=`<button class="btn ghost" data-act="closeDrawer"><span>取消</span></button><button class="btn pri" data-act="nextSave" data-kind="${kind}"><i class="ico i-save"></i><span>存进预存</span></button>`;
  openDrawer('预存下一期'+(kind==='role'?'角色':'武器')+'唤取',`<p class="hint">没公布的可以留空，官方公告出来以后会自动补齐。</p>`+poolForm(kind,v),foot);
}
async function nextSave(t){
  const kind=t.dataset.kind,f=nextFormRead();
  if(!f)return;
  try{
    keepNext(await LIVE.nextSet(kind,{start:f.start,end:f.end,pools:f.pools.map(p=>({title:p.name,five:p.five})),four:f.four}));
    closeDrawer();renderPool(kind);toast('下一期存好了');
  }catch(e){toast(e.message)}
}
/* 拿预存的下一期填进页面，先看差异再提交 */
async function nextFill(t){
  const kind=t.dataset.kind,f=nextFields(kind),page=S.pages[kind==='role'?P_ROLE:P_WPN];
  if(!f)return toast('还没有预存下一期');
  const lack=nextMissing(kind);
  if(lack.length)return toast('预存还缺 '+lack.join('、')+'，补齐了才能换');
  try{
    const text=await LIVE.poolText(kind,page.text,f);
    openDiff(page.key,text,`更新${kind==='role'?'角色':'武器'}唤取：${f.pools.map(p=>p.five).join(' / ')}（预存）`);
  }catch(e){toast(e.message)}
}

/* 逐行比两份文本：一样的行不动，不一样的标出删和加 */
function diffLines(a,b){
  const n=a.length,m=b.length,dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const out=[];let i=0,j=0;
  while(i<n&&j<m){if(a[i]===b[j]){out.push({t:'=',s:a[i]});i++;j++}else if(dp[i+1][j]>=dp[i][j+1])out.push({t:'-',s:a[i++]});else out.push({t:'+',s:b[j++]})}
  while(i<n)out.push({t:'-',s:a[i++]});while(j<m)out.push({t:'+',s:b[j++]});
  return out;
}
/* 改动周围留两行上下文，中间没动的折叠成一行 */
function fold(d){
  const keep=d.map(l=>l.t!=='=');
  d.forEach((l,i)=>{if(l.t==='='&&(keep[i-1]||keep[i-2]||keep[i+1]||keep[i+2]))keep[i]=true});
  const out=[];let gap=0;
  d.forEach((l,i)=>{if(keep[i]){if(gap){out.push({gap});gap=0}out.push(l)}else gap++});
  if(gap)out.push({gap});
  return out;
}
/* 提交预览：page 是要改的那一页（标题、版本号、线上原文），reload 是提交后怎么把线上最新内容读回来 */
function openDiffFor(page,newText,summary,reload){
  if(newText===page.text)return toast('和线上一模一样，不用提交');
  const d=fold(diffLines(page.text.split('\n'),newText.split('\n')));
  const add=d.filter(l=>l.t==='+').length,del=d.filter(l=>l.t==='-').length;
  const body=d.map(l=>l.gap?`<div class="ln gap"><span class="no">⋯</span><span>${l.gap} 行没动</span></div>`:`<div class="ln ${l.t==='+'?'add':l.t==='-'?'del':''}"><span class="no">${l.t==='='?'':l.t}</span><span>${esc(l.s)||' '}</span></div>`).join('');
  PENDING={page,newText,reload};
  openModal(`<div class="dlg-h"><span class="dlg-t">提交预览 · ${page.title.replace('首页/','')}</span><button class="xbtn" data-act="closeModal"><i class="ico i-close"></i></button></div>
  <div class="dlg-b"><label class="sum"><span>修改说明</span><input class="inp" id="m-sum" value="${esc(summary)}"></label><div class="diff">${body}</div></div>
  <div class="dlg-f"><span class="dlg-stat">${add} 行新增，${del} 行删除</span><button class="btn ghost" data-act="closeModal"><span>取消</span></button><button class="btn pri" data-act="commit"><i class="ico i-save"></i><span>确认提交</span></button></div>`);
}
function openDiff(key,newText,summary){openDiffFor({title:key,revid:S.pages[key].revid,text:S.pages[key].text},newText,summary,refresh)}
/* 提交：把读到的版本号一起交上去，线上要是被别人先改了，BWiki 会拒掉，这里重新读一遍再让人看预览 */
async function commit(){
  if(!PENDING)return;
  const {page,newText,reload}=PENDING,sum=$('#m-sum').value.trim()||'更新',btn=$('#dlg [data-act=commit]');
  if(!LIVE.account)return LIVE.openLogin();
  btn.disabled=true;
  try{
    const r=await LIVE.edit({title:page.title,text:newText,baserevid:page.revid,summary:sum});
    closeModal();closeDrawer();
    await reload();
    // 页面被别人先改了：已经重新读了一遍，让人对着新内容再改一次
    if(r.conflict)toast('页面刚被别人改过，已经重新读了一遍，请重新改一次再提交');
    else toast('已经提交到 BWiki');
  }catch(e){
    try{await reload()}catch{}
    toast(e.message);
  }finally{btn.disabled=false;renderAll()}
}

/* ---------- 唤取编辑里的候选下拉：点三角展开，上面带筛选框 ---------- */
const PICK={el:null,input:null,kind:'',q:'',view:[],hi:-1};
function pickMeta(kind,x){return kind==='role'?(EID[x[2]]||''):(x[2]||'')}
function pickDraw(){
  const q=PICK.q.trim().toLowerCase(),cur=PICK.input.value.trim();
  /* 名字、属性（武器是类型）、星级，哪样都能拿来筛 */
  PICK.view=(PICK.kind==='role'?LISTS.roles:LISTS.weapons).map(x=>({x})).filter(({x})=>!q||String(x[0]).toLowerCase().includes(q)||pickMeta(PICK.kind,x).toLowerCase().includes(q)||(x[1]===5?'5五星':'4四星').includes(q));
  PICK.hi=PICK.view.findIndex(o=>o.x[0]===cur);
  $('#pickList').innerHTML=PICK.view.length?PICK.view.map((o,k)=>{const lb=pickMeta(PICK.kind,o.x),ec=PICK.kind==='role'&&ELEM[lb]?' c-'+ELEM[lb]:'';return `<div class="pick-it${k===PICK.hi?' on':''}" data-k="${k}"><span class="nm"><span>${esc(o.x[0])}</span></span><span class="stars">${'<i></i>'.repeat(o.x[1])}</span><span class="lb${ec}"><span>${esc(lb)}</span></span></div>`}).join(''):'<div class="pick-none"><span>没有符合条件的</span></div>';
  const on=$('#pickList .pick-it.on');if(on)on.scrollIntoView({block:'nearest'});
}
function pickPlace(){
  const r=PICK.input.getBoundingClientRect(),el=PICK.el,h=el.offsetHeight;
  let top=r.bottom+4;if(top+h>window.innerHeight-8)top=Math.max(8,r.top-h-4);
  el.style.left=Math.max(8,Math.min(r.left,window.innerWidth-el.offsetWidth-8))+'px';
  el.style.top=top+'px';
  el.style.width=Math.max(r.width,260)+'px';
}
function pickChoose(k){
  const o=PICK.view[k];if(!o)return;
  const inp=PICK.input;inp.value=o.x[0];closePick();inp.focus();
}
function openPick(input,kind){
  if(PICK.input===input){closePick();return}
  closePick();
  PICK.input=input;PICK.kind=kind;PICK.q='';
  const el=document.createElement('div');el.className='pick';
  el.innerHTML='<div class="pick-q"><input class="inp" placeholder="输入名字或属性筛选" autocomplete="off"></div><div class="pick-list" id="pickList"></div>';
  document.body.appendChild(el);PICK.el=el;
  input.closest('.combo').classList.add('open');
  const q=el.querySelector('.pick-q input');
  q.addEventListener('input',()=>{PICK.q=q.value;pickDraw()});
  q.addEventListener('keydown',e=>{
    const n=PICK.view.length;if(!n)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      PICK.hi=PICK.hi<0?(e.key==='ArrowDown'?0:n-1):(PICK.hi+(e.key==='ArrowDown'?1:-1)+n)%n;
      $$('.pick-it',el).forEach((it,k)=>it.classList.toggle('on',k===PICK.hi));
      const on=$('.pick-it.on',el);if(on)on.scrollIntoView({block:'nearest'});
    }else if(e.key==='Enter'){e.preventDefault();if(PICK.hi>=0)pickChoose(PICK.hi)}
  });
  el.addEventListener('click',e=>{const it=e.target.closest('.pick-it');if(it)pickChoose(+it.dataset.k)});
  pickDraw();
  el.classList.add('on');
  pickPlace();
  q.focus();
}
function closePick(){
  if(!PICK.el)return;
  PICK.el.remove();PICK.el=null;PICK.input=null;
  $$('.combo.open').forEach(c=>c.classList.remove('open'));
}
/* 下拉开着的时候，Esc 只关下拉，不顺手把抽屉也关了 */
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&PICK.el){e.stopPropagation();closePick()}},true);
window.addEventListener('scroll',()=>{if(PICK.el)pickPlace()},true);
window.addEventListener('resize',()=>{if(PICK.el)pickPlace()});

/* ---------- 背景：自己加图片 ---------- */
/* 先缩到 1920×1080 以内再转成 JPG，存本机 localStorage，几张图也放得下 */
function readImage(file){
  return new Promise((res,rej)=>{
    const im=new Image(),u=URL.createObjectURL(file);
    im.onload=()=>{
      URL.revokeObjectURL(u);
      const s=Math.min(1,1920/im.naturalWidth,1080/im.naturalHeight),c=document.createElement('canvas');
      c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      res(c.toDataURL('image/jpeg',.82));
    };
    im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('读不了'))};
    im.src=u;
  });
}
async function bgFiles(e){
  const files=[...e.target.files];e.target.value='';
  let ok=0,full=false;
  for(const f of files){
    if(!f.type.startsWith('image/'))continue;
    let src;try{src=await readImage(f)}catch{toast('这张图打不开：'+f.name);continue}
    if(BG.add((f.name.replace(/\.[^.]+$/,'')||'自选图片').slice(0,24),src))ok++;else{full=true;break}
  }
  if(ok)renderSet();
  toast(full?'存不下了，先到背景里删掉几张再试':ok?`加了 ${ok} 张，已经换成最后一张`:'没挑到图片文件');
}

const ACT={
  detect(){runDetect()},
  rmEnded(){const rows=calRows(),gone=rows.filter(r=>r.state==='ended');if(!gone.length)return toast('没有已过期的活动');openDiff(P_CAL,calText(rows.filter(r=>r.state!=='ended')),'移除已过期活动：'+gone.map(r=>r.name).join('、'))},
  rmRow(t){const rows=calRows(),r=rows[+t.dataset.i];openDiff(P_CAL,calText(rows.filter(x=>x.i!==r.i)),'移除活动：'+r.name)},
  addAct(){actForm(null)},
  editAct(t){actForm(calRows()[+t.dataset.i])},
  actPreview(t){actPreview(t)},
  editPool(t){openPoolEdit(t.dataset.kind)},
  poolPreview(t){poolPreview(t)},
  nextEdit(t){openNextEdit(t.dataset.kind)},
  nextSave(t){nextSave(t)},
  nextFill(t){nextFill(t)},
  async nextClear(t){
    const kind=t.dataset.kind;
    try{keepNext(await LIVE.nextClear(kind));renderPool(kind);toast('预存删掉了')}catch(e){toast(e.message)}
  },
  /* 去官方公告找下一期：开池前一天公告里才有 */
  async nextCheck(t){
    const kind=t.dataset.kind;t.disabled=true;
    try{
      keepNext(await LIVE.nextRefresh(KURO));
      const f=nextFields(kind),lack=nextMissing(kind);
      toast(NEXT.warnings.length?NEXT.warnings.join('；'):NEXT.source[kind]==='notice'?`找到了下一期：${f.pools.map(p=>p.five).join(' / ')}`:f?(lack.length?`官方公告里还没有下一期，预存还缺${lack.join('、')}`:'官方公告里还没有下一期，先用着你预存的'):'官方公告里还没有下一期，开池前一天才发');
    }catch(e){toast(e.message)}
    finally{t.disabled=false;renderPool(kind)}
  },
  /* 拿库街区这一期填进页面，先看差异再提交 */
  async poolFill(t){
    const kind=t.dataset.kind,cmp=poolCmp(kind);
    if(!cmp||!cmp.diff)return toast('和库街区一致，不用换');
    const page=S.pages[kind==='role'?P_ROLE:P_WPN];
    try{
      const text=await LIVE.poolText(kind,page.text,cmp.fields);
      openDiff(page.key,text,`更新${kind==='role'?'角色':'武器'}唤取：${cmp.fields.pools.map(p=>p.five).join(' / ')}（库街区）`);
    }catch(e){toast(e.message)}
  },
  /* Aion 配置页按库街区改：同一期只对齐时间，换期时把新池子放回原位置 */
  aionFill(){
    const a=AION;
    if(!a.page||!a.plan||a.plan.status!=='ready')return;
    openDiffFor(a.page,a.plan.newText,a.plan.summary,refresh);
  },
  /* 活动日历按库街区补：时间对不上就改时间，页面上没有的补一行 */
  async calFill(){
    if(!CALPLAN||CALPLAN.status!=='ready')return toast('和库街区一致，不用补');
    try{
      const p=await LIVE.calText(S.pages[P_CAL].text);
      CALPLAN=p;
      if(p.status!=='ready'){renderCal();return toast(p.status==='same'?'和库街区一致，不用补':p.note)}
      openDiff(P_CAL,p.newText,p.summary);
    }catch(e){toast(e.message)}
  },
  /* 常驻活动按数据站更新：先看差异再提交 */
  async modFill(t){
    const name=t.dataset.mod,src=ENCORE.modules[name];
    if(!src)return toast('数据站还没给出这一期');
    if(!cmpModule(name).diff)return toast('和数据站一致，不用换');
    try{
      const text=await LIVE.permText(name,S.pages[P_PERM].text,src);
      openDiff(P_PERM,text,`更新${name}（数据站）`);
    }catch(e){toast(e.message)}
  },
  async autoToggle(){
    try{AUTO=await LIVE.autoSet(!AUTO.state.enabled);toast(AUTO.state.enabled?'无人值守开了，现在就去查一遍':'无人值守关了')}
    catch(e){toast(e.message)}
    renderSet();
  },
  /* 自动更新的三个开关：点一下就翻过来，存到主进程那边 */
  async updSet(t){
    const k=t.dataset.k;
    try{UPD=await LIVE.updateSet({[k]:!t.classList.contains('on')})}catch(e){toast(e.message)}
    renderSet();
  },
  async autoRun(t){
    t.disabled=true;
    try{
      const r=await LIVE.autoRun();
      AUTO=await LIVE.autoGet();
      openModal(`<div class="dlg-h"><span class="dlg-t">查了一遍，没提交</span><button class="xbtn" data-act="closeModal"><i class="ico i-close"></i></button></div>
      <div class="dlg-b"><div class="auto-log">${r.lines.map(l=>`<div>${esc(l)}</div>`).join('')}</div></div>
      <div class="dlg-f"><span class="dlg-stat"></span><button class="btn pri" data-act="closeModal"><span>知道了</span></button></div>`);
    }catch(e){toast(e.message)}
    finally{t.disabled=false;renderSet()}
  },
  closeDrawer(){closeDrawer()},
  closeModal(){closeModal()},
  commit(){commit()},
  bgCarousel(t){const on=!t.classList.contains('on');t.classList.toggle('on',on);BG.carousel(on)},
  bgSec(t){BG.sec(+t.dataset.bsec);renderSet()},
  bgPick(t){BG.pick(t.dataset.bgid);renderSet()},
  /* 编辑模式：图上才出现删除的小叉 */
  bgEdit(){BG.state.editing=!BG.state.editing;renderSet()},
  bgAdd(){$('#bgFile').click()},
  bgAddUrl(){
    const v=$('#bgUrl').value.trim();
    if(!/^(https?:\/\/|data:image\/|\.?\/?assets\/)/i.test(v))return toast('贴一个图片地址进来');
    const nm=v.startsWith('data:')?'粘贴的图片':decodeURIComponent(v.split(/[?#]/)[0].split('/').pop()||'网络图片').slice(0,24);
    if(!BG.add(nm,v))return toast('存不下了，先到背景里删掉几张再试');
    renderSet();toast('已经加上并换成这张');
  },
  /* 自动加进来的图要连本机存的文件一起删 */
  async bgDel(t){
    const id=t.dataset.bid;
    if(BG.state.auto.some(x=>x.id===id)){
      try{await LIVE.wallpaperRemove(id)}catch(e){toast('没删掉：'+e.message);return}
    }
    BG.del(id);renderSet();
  }
};
document.addEventListener('click',e=>{
  if(PICK.el&&e.target.closest&&!e.target.closest('.pick,.combo'))closePick();
  if(e.target.id==='mask'||e.target.id==='dmask'){closeModal();closeDrawer();return}
  const t=e.target.closest('[data-act],[data-view],[data-go],[data-mod],[data-ptab],[data-ctab],[data-rtab],[data-pick],[data-bsec],[data-bgid]');
  if(!t)return;
  const d=t.dataset;
  if(d.act){if(ACT[d.act])ACT[d.act](t);return}
  if(d.pick){openPick(t.closest('.combo').querySelector('input'),d.pick);return}
  if(d.bsec){ACT.bgSec(t);return}
  if(d.bgid){ACT.bgPick(t);return}
  if(d.view){go(d.view);return}
  if(d.mod){S.mod=d.mod;if(d.ptab)S.permTab=d.ptab;go(d.go||'perm');renderAll();return}
  if(d.ptab){S.permTab=d.ptab;renderPerm();return}
  if(d.ctab){S.calTab=d.ctab;renderCal();return}
  if(d.rtab){S.revTab=+d.rtab;renderRev();return}
  if(d.go)go(d.go);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();closeDrawer()}});

/* ---------- 窗口按钮 ---------- */
/* 最小化、全屏/窗口化、关闭点一下就办；顶栏空白处双击切换最大化；F11 切全屏 */
function winState(s){document.body.classList.toggle('full',!!s.fullscreen);const b=document.querySelector('[data-win=full]');if(b)b.title=s.fullscreen?'窗口化（F11）':'全屏（F11）'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-win]');if(b)LIVE.win(b.dataset.win).then(winState).catch(()=>{})});
document.querySelector('.topbar').addEventListener('dblclick',e=>{if(e.target.closest('.tb-right,.winctl'))return;LIVE.win('max')});
document.addEventListener('keydown',e=>{if(e.key==='F11'){e.preventDefault();LIVE.win('full').then(winState).catch(()=>{})}});
LIVE.onWinState(winState);
LIVE.win('state').then(winState).catch(()=>{});

/* ---------- 10. 启动 ---------- */
(async function init(){
  document.body.insertAdjacentHTML('beforeend','<input type="file" id="bgFile" accept="image/*" multiple hidden>');
  $('#bgFile').addEventListener('change',bgFiles);
  // 无人值守在后台查完一遍：把结果一条条报出来，再把页面刷新成最新的
  LIVE.onAuto(async r=>{
    r.lines.forEach(l=>toast(l));
    try{await refresh()}catch{}
    await reloadAuto();
    renderAll();
  });
  go('dash');
  // 先把上次读到的东西摆出来，线上数据到了再整体换一遍
  let cached=null;
  try{cached=JSON.parse(localStorage.getItem(CACHE_KEY)||'null')}catch{}
  if(cached){try{apply(cached);LIVE.showAccount(cached.account);renderAll()}catch(e){console.error('缓存渲染失败',e)}}
  $('#scan').classList.add('on');
  try{await refresh()}catch(e){toast('没读到线上数据：'+e.message)}
  finally{$('#scan').classList.remove('on');renderAll()}
})();
