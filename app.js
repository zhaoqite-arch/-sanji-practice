(function(){
'use strict';
const el=id=>document.getElementById(id);
const app=el('app'), layer=el('overlay');
if(!window.QUESTION_BANKS||!window.QuizCore){
  app.innerHTML='<div class="loading">题库未加载成功，请检查网络后刷新。<br><button class="primary" id="reload">重新加载</button></div>';
  el('reload').onclick=()=>location.reload();
  return;
}
const {all,list,names,get,letters,clean,status,mark,stats,query,shuffle,nextIndex,newExam,grade,submit,sanitize}=window.QuizCore;
const storeKey='sanjisanyan.qbank.v1';
let usable=true;
let state=clean();
try{
  const raw=localStorage.getItem(storeKey);
  if(raw) state=sanitize(JSON.parse(raw));
  else localStorage.setItem(storeKey,JSON.stringify(state));
}catch(e){usable=false;}
const paths={
 home:'M3 10.2 12 3l9 7.2V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 book:'M12 6C9.1 4 5.5 3.5 2 4.2v15c3.5-.8 7.1-.2 10 1.6 2.9-1.8 6.5-2.4 10-1.6v-15C18.5 3.5 14.9 4 12 6Zm0 0v14',
 stack:'m12 3 10 5-10 5L2 8 12 3Zm-9.8 9 9.8 5 9.8-5M2.2 16l9.8 5 9.8-5',
 notes:'M6.5 3h12A1.5 1.5 0 0 1 20 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3ZM3 8h4M3 16h4m3.5-6.5 5 5m0-5-5 5',
 star:'M12 2.7a.6.6 0 0 1 .5.3l2.8 5.65 6.25.9a.6.6 0 0 1 .32 1.03l-4.52 4.4 1.07 6.2a.6.6 0 0 1-.87.63L12 18.84l-5.55 2.97a.6.6 0 0 1-.87-.64l1.06-6.2-4.52-4.4a.6.6 0 0 1 .33-1.02l6.24-.9L11.47 3a.6.6 0 0 1 .53-.3Z',
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h2v2h-2zM20.5 14v2m-6.5 4h2m2-2h3v3',
 settings:'M9.2 4.2 9.8 2h4.4l.6 2.2 1.8.8 2.1-1.1 3.1 3.5-1.3 1.9.6 1.9 1.9 1v3.1l-2.3.8-.8 1.6.7 2-3.2 2.1-1.8-1.4-2.1.5-.9 1.7H9.5l-.9-2-1.8-.8-2.1 1-2.6-3.4L3.4 16l-.6-2.2-1.8-.9V9.5l2.2-.9.9-1.7-.6-1.8 3.1-2 1.2 1.5ZM15.7 12a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0Z',
 tune:'M4 7h4m4 0h8M4 17h9m4 0h3M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0Zm5 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
 history:'M3 11a9 9 0 1 1 2.5 7.25M3 5.5V11h5M12 7v5l3.5 2',
 switch:'M3 7h17l-3.5-3.5M21 17H4l3.5 3.5',
 play:'M6 4.6a1.2 1.2 0 0 1 1.8-1L21 11a1.2 1.2 0 0 1 0 2L7.8 20.4a1.2 1.2 0 0 1-1.8-1Z',
 shuffle:'M3 6h2c6 0 8 12 14 12h2m-3.5-3.5L21 18l-3.5 3.5m-14.5-3.5h2c2 0 3.5-1.5 5-3.5M14 9c1.7-2.1 3-3 5-3h2m-3.5-3.5L21 6l-3.5 3.5',
 exam:'M8 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM8 14l2.5 2.5L16 11',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 close:'m6 6 12 12M6 18 18 6',
 check:'m4 12 5 5L20 6',
 tick:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3.5 3.5L17 9',
 cross:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8.6 8.6l6.8 6.8m-6.8 0 6.8-6.8',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M4 5h.4M8 5h12M4 12h.4M8 12h12M4 19h.4M8 19h12',
 down:'m6 9 6 6 6-6',
 back:'m15 5-7 7 7 7',
 time:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20ZM12 6v6l3.5 2',
 copy:'M9 9h11v12H9zM5 16H3V3h12v2',
 retry:'M3 5v5h5M3.1 10a9 9 0 1 1 .8 6',
 info:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20ZM12 11v5m0-9v.5',
 upload:'M4 15v5h16v-5M12 16V3m-5 5 5-5 5 5',
 download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
 eye:'M2 12q10-16 20 0Q12 28 2 12ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
 bulb:'M9 18c0-3-4.2-4.4-4.2-9A7.2 7.2 0 1 1 19.2 9c0 4.6-4.2 6-4.2 9ZM10 21h4',
 clip:'M8 3h8M6 3h-.5A1.5 1.5 0 0 0 4 4.5v16L12 16l8 4.5v-16A1.5 1.5 0 0 0 18.5 3H6Zm6 4v6M9 10h6'
};
const icon=(type,size=20,solid=false)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[type]}"/></svg>`;
const esc=t=>String(t??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pad=n=>String(n).padStart(2,'0');
const dateLabel=n=>{const a=new Date(n);return `${a.getFullYear()}-${pad(a.getMonth()+1)}-${pad(a.getDate())} ${pad(a.getHours())}:${pad(a.getMinutes())}`};
const clock=sec=>`${pad(Math.floor(sec/60))}:${pad(sec%60)}`;
const shortName=(bank)=>bank==='med'?'医师':bank==='tcm'?'中医类':'全部题库';
const bankName=bank=>names[bank]+'题库';
let noteTimer,autoTimer;
let view={page:'home'}, currentSet=[], dialog='', restoreData=null, previousFocus=null;
let config={amount:20,minutes:30};
const screens=[];
const routes=[['home','home','刷题首页','首页'],['library','book','全部题目','题库'],['wrong','notes','错题本','错题本'],['saved','star','我的收藏','收藏']];
const titles={library:'全部题目',wrong:'错题本',saved:'我的收藏',history:'练习记录'};
const tag=(done,value)=>done?value:'—';
function notify(message) {
  const e=el('notice');e.textContent=message;e.classList.add('show');
  clearTimeout(noteTimer);noteTimer=setTimeout(()=>e.classList.remove('show'),2600);
}
function save() {
  if(!usable)return;
  try{localStorage.setItem(storeKey,JSON.stringify(state));}
  catch(e){usable=false;notify('无法保存到本机，请及时导出练习记录。');}
}
function nav(page){
  return `<nav aria-label="主导航" class="tabs">${routes.map(([p,i,title,small])=>`<button data-do="nav" data-id="${p}" ${page===p?'aria-current="page"':''}>${icon(i,21)}<span class="wide">${title}</span><span class="narrow">${small}</span></button>`).join('')}</nav>`;
}
function topbar(){
  return `<header class="site-head"><div class="wrap bar-inner">
    <button class="brand" data-do="nav" data-id="home" aria-label="三基三严刷题首页"><img alt="" width="38" height="38" src="./logo.svg">三基三严<span>刷题</span></button>
    ${nav(view.page)}
    <div class="tools"><button class="tool qr-link" data-do="qr" aria-label="扫码刷题">${icon('qr')}<span class="wide">扫码刷题</span></button>
    <button class="tool" data-do="history" aria-label="练习记录" title="练习记录">${icon('history',22)}</button>
    <button class="tool" data-do="settings" aria-label="设置与备份" title="设置与备份">${icon('tune',23)}</button></div>
  </div></header>`;
}
function statusTag(q){
  const type=status(state,q.id);
  return `<span class="status ${type}">${type==='wrong'?'答错':type==='correct'?'答对':'未做'}</span>`;
}
function searchBox(term=''){
  return `<div class="search">${icon('search',19)}
   <input id="query" placeholder="搜索题干、选项或题号" type="search" aria-label="搜索题干、选项或题号" value="${esc(term)}" enterkeyhint="search" autocomplete="off">
   <button class="clear" aria-label="清除搜索" data-do="clear" ${!term?'hidden':''}>${icon('close',17)}</button></div>`;
}
function star(q,big=false){
  const saved=!!state.stars[q.id], title=saved?'取消收藏':'收藏本题';
  return `<button class="star ${saved?'saved':''}" aria-label="${title}" title="${title}" aria-pressed="${saved}" data-do="star" data-id="${q.id}">${icon('star',big?23:20,saved)}${big?`<span class="wide">${saved?'已收藏':'收藏'}</span>`:''}</button>`;
}
function reviewTag(q){
  return q.review?`<span class="review-tag" title="原题存在疑点，原文与原答案已保留，请核对">${icon('info',12)}待核对</span>`:'';
}
function rows(data,showAnswer=false){
  return data.map(q=>`<div class="qrow ${showAnswer?'revealed':''}">
    <button class="row-open" data-do="open" data-id="${q.id}">
    <span class="row-id">${String(q.n).padStart(3,'0')}</span>
    <span class="row-text">${(view.bank==='all'||view.page==='history')?`<small>${shortName(q.bank)}</small>`:''}${reviewTag(q)}${esc(q.text)}
    ${showAnswer?`<span class="row-answer">答案 ${q.correct}　${esc(q.choices[letters.indexOf(q.correct)])}</span>`:''}</span>
    ${statusTag(q)}</button>${star(q)}</div>`).join('');
}
function smallVisual(name){
  const head='<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">';
  const content={
    shuffle:'<rect x="3" y="10" width="32" height="38" rx="6" fill="#a4caff" transform="rotate(-15 19 29)"/><rect x="14" y="9" width="35" height="40" rx="7" transform="rotate(9 31.5 29)" fill="url(#shuffle)"/><path d="M22 22c10 0 8 13 17 13m-4-4 4 4-4 3m-14-4c3 0 5-2 6-4m6-5q2-2 6-2m-3-3 4 3-4 4" stroke="#fff" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.7" />',
    exam:'<rect x="8" y="8" width="37" height="43" rx="7" fill="url(#exam)"/><rect x="13" y="14" width="27" height="31" rx="3" fill="#f8f6ff"/><rect x="18" y="5" width="17" height="10" rx="4" fill="#ad9dfb"/><path d="M19 23h14m-14 7h9m-9 7h6" fill="none" stroke="#8b7fea" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="39" r="11.5" fill="#6656db"/><path d="m35 39 3.5 3.5L45 36" fill="none" stroke="#fff" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>',
    notes:'<rect x="9" y="6" width="38" height="45" rx="7" fill="url(#notes)"/><path d="M15 43h28v5H15a2.5 2.5 0 0 1 0-5Z" fill="#fff2ee"/><path d="M18 6v14l4.3-3.3L27 20V6" fill="#ffded1"/><circle cx="37" cy="30" r="13.5" fill="#ffe9e3"/><path d="m32.5 25.5 9 9m0-9-9 9" stroke="#f46957" stroke-width="3.5" stroke-linecap="round"/>',
    star:'<path d="M24.2 7a4.2 4.2 0 0 1 7.6 0l5.5 11.2 12.5 1.9a4.2 4.2 0 0 1 2.3 7.1L43 36l2.2 12.4a4.2 4.2 0 0 1-6.1 4.4L28 47l-11 5.8a4.2 4.2 0 0 1-6.1-4.4L13 36l-9-8.8a4.2 4.2 0 0 1 2.3-7.1l12.4-1.9Z" fill="url(#star)" transform="translate(1 0) scale(.96)"/><path d="m9 24 12.2-2.1L27 10.5" stroke="#ffe698" fill="none" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const [from,to]={shuffle:['#7dbdff','#3170ee'],exam:['#b7acff','#7760e4'],notes:['#ffad8a','#fa6453'],star:['#ffdd71','#ff9c17']}[name];
  return head+`<defs><linearGradient id="${name}" x1="0" x2=".75" y1="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`+content[name]+'</svg>';
}
function progress(a){
  return `<div class="progress" role="progressbar" aria-label="练习进度" aria-valuemin="0" aria-valuemax="${a.total}" aria-valuenow="${a.done}"><span style="width:${a.done*100/Math.max(1,a.total)}%"></span></div>`;
}
function home(){
  const b=state.bank,a=stats(state,list(b));
  const cards=[['shuffle','随机练习','随机抽取 20 题','random'],['exam','模拟考试',state.exam?'继续未交卷的考试':'限时答题，交卷评分','exam'],['notes','错题本',a.wrong+' 题待复习','wrong'],['star','我的收藏','已收藏 '+a.saved+' 题','saved']];
  return `<section class="hero">
    <svg class="pulse" viewBox="0 0 660 270" aria-hidden="true" preserveAspectRatio="none"><g fill="none" stroke="#fff"><path d="M0 133h58l13-14 14 23 12-33 15 67 15-113 18 78 17-16 9 8h133m126 0h74l15-27 14 43 11-16h120" stroke-width="2.5" stroke-linejoin="round"/><circle cx="394" cy="130" r="245" stroke-width="1.5" opacity=".55"/><circle cx="394" cy="130" r="215" opacity=".6"/><circle cx="394" cy="130" r="180" fill="#fff" opacity=".15"/></g></svg>
    <img class="hero-art" src="${window.QUIZ_MEDICINE||'./medicine.webp'}" width="1536" height="1024" alt="" fetchpriority="high">
    <div class="hero-panel">
    <div class="bank-line ${b}"><h1>${bankName(b)}</h1><button data-do="banks" class="switch">${icon('switch',16)}切换题库</button></div>
    <div class="stat-line"><span>已练 <b>${a.done}</b> / ${a.total} 题</span><span>正确率 <b>${a.rate}</b></span></div>
    ${progress(a)}
    <div class="actions"><button class="primary" data-do="start">${icon('play',17,true)}${!a.done?'开始练习':a.new?'继续练习':'再练一遍'}</button><button data-do="study" class="secondary">${icon('book',20)}背题模式</button></div>
    </div>
  </section>
  <div class="quick">${cards.map(([i,title,sub,action])=>`<button class="quick-item" data-do="${action}"><span class="art ${i}">${smallVisual(i)}</span><span><b>${title}</b><small>${sub}</small></span></button>`).join('')}</div>
  <section class="index-panel">
    <div class="index-bar"><h2>题目速览</h2>${searchBox(view.term)}<button class="text-link" data-do="more">查看全部</button></div>
    <div id="results"></div>
  </section>`;
}
function chips(items,value,action,cls=''){
  return `<div class="chips ${cls}">${items.map(([id,title])=>`<button data-do="${action}" data-id="${esc(id)}" aria-pressed="${String(value)===String(id)}">${esc(title)}</button>`).join('')}</div>`;
}
function catalogue(){
  const f=view,p=f.page;
  const data=query(state,{page:p,bank:f.bank,category:f.category});
  const a=stats(state,data);
  let filters=[['all','全部 '+a.total],['new','未做 '+a.new],['correct','答对 '+a.right],['wrong','答错 '+a.wrong]];
  if(p==='wrong') filters=[['wrong','待复习 '+a.wrong],['correct','已掌握 '+a.right],['all','全部错题 '+a.total]];
  const categories=[['','全部分类'],...['基本技能','基本理论','基础知识'].map(s=>[s,s])];
  const flagged=list(f.bank).filter(q=>q.review).length;
  const flagNote=flagged?`<p class="catalog-note" role="note">${icon('info',18)}<span>当前范围有 <b>${flagged}</b> 道原题存在答案或解析疑点，题号旁已标注“待核对”。原题号、原答案与原解析均按原样保留，未作改动；点开题目可查看详细说明。</span></p>`:'';
  return `<section class="library">
    <div class="title-line"><h1>${titles[p]}</h1><button class="switch" data-do="banks">${icon('switch',16)}${f.bank==='all'?'全部题库':bankName(f.bank)}</button></div>
    ${flagNote}
    <div class="collection-control">
      <div class="filterbar">${chips(filters,f.filter,'filter')}
      ${searchBox(f.term)}</div>
      ${f.bank==='tcm'?chips(categories,f.category,'category','categories'):''}
    </div>
    <div id="results"></div></section>`;
}
function empty(type,defaultAction=true){
  const [i,title,sub]={
    wrong:['notes','暂无待复习的错题','答错的题会自动收进错题本，答对后可在「已掌握」中查看。'],
    saved:['star','还没有收藏题目','在题目旁点亮星标，就可以在这里集中复习。'],
    history:['history','还没有练习记录','答过的题目和已交卷的模拟考试会显示在这里。'],
    search:['search','没有匹配的题目','试试其他关键词、题号或筛选条件。'],
    exam:['exam','没有考试记录','完成模拟考试后，可以在这里查看成绩和每道题的答案。']
  }[type];
  return `<div class="empty panel">${icon(i,40)}<h3>${title}</h3><p>${sub}</p>
    ${defaultAction?`<button class="secondary" data-do="${type==='search'?'all-filter':type==='exam'?'exam':'start'}">${type==='search'?'查看全部':type==='exam'?'模拟考试':'开始练习'}</button>`:''}</div>`;
}
function fillResults(){
  const target=el('results');if(!target)return;
  const f=view,p=f.page;
  if(p==='home'){
    currentSet=query(state,{bank:state.bank,term:f.term});
    const msg=f.term?`<div class="search-note">找到 ${currentSet.length} 道题${currentSet.length>5?'，点击「查看全部」浏览完整结果':''}</div>`:'';
    target.innerHTML=msg+(currentSet.length?`<div class="rows">${rows(currentSet.slice(0,5))}</div>`:empty('search',false));
    return;
  }
  const data=query(state,f);
  currentSet=data;
  if(!data.length){
    const noData=!query(state,{bank:f.bank,page:p}).length;
    const wrongCleared=p==='wrong'&&f.filter==='wrong'&&!f.term&&!f.category;
    target.innerHTML=empty(wrongCleared||(noData&&p!=='library'&&!f.term)?p:'search');
    return;
  }
  const label=p==='wrong'?'重练错题':'开始练习';
  const pageSize=30, pages=Math.ceil(data.length/pageSize);
  f.part=Math.min(f.part||0,pages-1);
  const start=pageSize*f.part;
  target.innerHTML=`<div class="result-line"><span>共 <strong>${data.length}</strong> 题</span>
    <div class="list-actions"><button class="look ${f.reveal?'on':''}" aria-pressed="${!!f.reveal}" data-do="reveal">${icon('eye',18)}${f.reveal?'隐藏答案':'显示答案'}</button>
    <button class="secondary" data-do="set-study">${icon('book',18)}背题<span class="wide">模式</span></button><button class="primary" data-do="set-practice">${label}</button></div></div>
    <div class="rows">${rows(data.slice(start,start+pageSize),f.reveal)}</div>
    ${pages>1?`<div class="pager"><button class="secondary" data-do="part" data-id="-1" ${f.part===0?'disabled':''}>上一页</button>
      <label class="select-wrap"><select aria-label="切换页码" id="page-choose">${Array.from({length:pages},(_,i)=>`<option value="${i}" ${i===f.part?'selected':''}>${i+1} / ${pages}</option>`).join('')}</select>${icon('down',16)}</label>
      <button class="secondary" data-do="part" data-id="1" ${f.part===pages-1?'disabled':''}>下一页</button></div>`:''}`;
}
function logPage(){
  const f=view;
  const answered=all.filter(q=>state.records[q.id]).sort((a,b)=>state.records[b.id].time-state.records[a.id].time);
  const data=f.log==='exam'?state.history:answered;
  currentSet=answered;
  const part=f.part||0,pages=Math.ceil(data.length/30);
  function recordQuestion(q){
    const r=state.records[q.id];
    return `<div class="qrow log-row"><button class="row-open" data-do="log-question" data-id="${q.id}">
      <span class="row-text"><span class="meta">${shortName(q.bank)} · 第 ${q.n} 题　${dateLabel(r.time)}　练习 ${r.tries} 次</span>${esc(q.text)}</span>${statusTag(q)}</button>${star(q)}</div>`;
  }
  function recordExam(x,i){
    const g=grade(x);
    return `<div class="qrow"><button class="row-open" data-do="score" data-id="${i}">
      <span class="row-text"><span class="meta">${dateLabel(x.finish)}</span>${bankName(x.bank)} · ${x.ids.length} 题</span>
      <strong class="exam-score">${g.score} 分</strong></button></div>`;
  }
  return `<div class="title-line"><h1>练习记录</h1><button class="text-link" data-do="settings">${icon('tune',18)}设置与备份</button></div>
    <div class="logbar">${chips([['recent','最近练习'],['exam','模拟考试']],f.log,'log')}
    <span class="meta">${f.log==='exam'?'保留最近 20 场':'按最后作答时间排序'}</span></div>
    ${data.length?`<div class="rows">${data.slice(part*30,part*30+30).map(f.log==='exam'?recordExam:recordQuestion).join('')}</div>`:empty(f.log==='exam'?'exam':'history')}
    ${pages>1?`<div class="pager"><button class="secondary" data-do="part" data-id="-1" ${part===0?'disabled':''}>上一页</button><span>${part+1} / ${pages}</span><button class="secondary" data-do="part" data-id="1" ${part===pages-1?'disabled':''}>下一页</button></div>`:''}`;
}
function readView(){
  const v=view,id=v.ids[v.pos],q=get(id),n=v.ids.length,rec=state.records[id];
  const exam=v.kind==='exam', review=v.kind==='review',study=v.study||review;
  const picks=exam?state.exam.picks:v.picks;
  const pick=picks[id];
  const shown=!exam&&(study||!!pick);
  const wrong=pick&&q.correct!==pick;
  const label=exam?'模拟考试':review?'试卷回顾':v.label;
  const selectMode=!exam&&!review;
  const badge=`<span class="badge">单选题</span>`;
  const options=q.choices.map((item,i)=>{
    const letter=letters[i],selected=letter===pick,correct=q.correct===letter;
    const markClass=shown?(correct?'yes':selected?'no':''):(selected?'chosen':'');
    const feedback=shown?(correct?'正确答案':selected?'回答错误':''):(selected?'已选':'');
    return `<button class="option ${markClass}" data-id="${letter}" data-do="pick" ${shown?'disabled':''} aria-pressed="${selected}"><span class="letter">${letter}</span><span class="option-text">${esc(item)}</span>${feedback?`<span class="outcome" aria-label="${feedback}">${icon(markClass==='no'?'cross':'tick',22)}</span>`:''}</button>`;
  }).join('');
  let feedback='';
  if(shown){
    const last=review?pick:v.study?(pick || (v.fromWrong?rec?.missedChoice:rec?.last)):pick;
    const resultText=review&&!pick?'未作答':v.study?'正确答案':wrong?'回答错误':'回答正确';
    feedback=`<div id="feedback" class="feedback" role="status">
      <div class="feedback-main">
        <span class="verdict ${!study&&wrong?'red':''}">${icon(!study&&wrong?'cross':study?'book':'tick',20)}${resultText}</span>
        ${v.study&&!review?`<b class="answer-key">${q.correct}</b>`:`<span>正确答案 <b class="answer-key">${q.correct}</b></span>`}
        ${last?`<span>${v.study&&!review?(v.fromWrong&&!pick?'上次错选':'上次选择'):'你的答案'} <b class="${last!==q.correct?'red':'green'}">${last}</b></span>`:''}
        ${!study?`<button class="text-link retry" data-do="retry">${icon('retry',16)}再答一次</button>`:''}
      </div>
      ${q.explanation?`<div class="explain"><strong>${icon('bulb',18)}原题解析</strong><p>${esc(q.explanation)}</p></div>`:''}
    </div>`;
  }
  const atLast=v.pos===n-1;
  const mainLabel=atLast?(exam?'交卷':review?'返回成绩':v.study?'结束背题':'结束练习'):'下一题';
  const count=Object.keys(picks).length;
  const reviewNote=q.review?(shown&&!exam
    ?`<div class="review-alert" role="note"><div class="review-head">${icon('info',19)}<strong>${esc(q.review.title)}</strong></div><p>${esc(q.review.note)}</p><p class="review-keep">原题号 ${q.n}、原答案 ${q.correct} 及原解析均按原文保留，未作改动，请以教材或原卷为准。</p></div>`
    :`<div class="review-alert brief" role="note"><div class="review-head">${icon('info',19)}<strong>${esc(q.review.title)}</strong></div><p>${esc(q.review.brief)}</p><p class="review-keep">原题号、原答案与原解析均按原文保留，未作改动；详细说明见答案解析。</p></div>`):'';
  return `<div class="reader ${state.large?'large':''}">
    <header class="read-head"><div class="read-wrap">
      <button class="return" aria-label="返回" data-do="back">${icon('back',24)}<span class="wide">${label}</span></button>
      ${selectMode?`<div class="mode"><button aria-pressed="${!v.study}" data-do="mode" data-id="practice">练习</button><button aria-pressed="${!!v.study}" data-do="mode" data-id="study">背题</button></div>`:
        exam?`<div class="countdown">${icon('time',18)}<b id="timer">${examClock()}</b></div>`:'<strong>试卷回顾</strong>'}
      <div class="read-tools">${exam?`<button class="text-link" data-do="submit">交卷</button>`:star(q,true)}
      <button data-do="font" class="font-tool" title="调整字号" aria-label="大号字体" aria-pressed="${state.large}">Aa</button></div>
    </div></header>
    <main class="read-wrap">
      <div class="read-caption"><span>${shortName(q.bank)}${q.category?' · '+q.category:''}${exam?' · 已答 '+count+' 题':v.kind!=='seq'?' · 原题 '+q.n:''}</span>
        <button class="counter" data-do="sheet" aria-label="第 ${v.pos+1} 题，共 ${n} 题，打开答题卡"><b>${v.pos+1}</b> / ${n}</button></div>
      ${progress({done:v.pos+1,total:n})}
      <article class="paper">
        <div class="stem"><h1>${badge}${esc(q.text)}</h1></div>
        ${reviewNote}
        <div class="options" role="group" aria-label="选项">${options}</div>
        ${feedback}
      </article>
      ${exam?'<p class="exam-tip">交卷前可以修改答案，交卷后查看对错与解析。</p>':''}
    </main>
    <div class="read-bottom"><div class="read-wrap"><button class="sheet-link" data-do="sheet">${icon('grid',19)}答题卡</button>
      <button class="secondary" data-do="prev" ${v.pos===0?'disabled':''}>上一题</button>
      <button class="primary" data-do="next">${mainLabel}</button></div></div>
  </div>`;
}
function summary(){
  const {result:ex}=view,g=grade(ex),len=ex.ids.length;
  const notRight=ex.ids.filter(id=>ex.picks[id]!==get(id).correct);
  return `<section class="summary"><div class="title-line"><h1>模拟考试成绩</h1><button class="text-link" data-do="history">考试记录</button></div>
    <div class="score-panel panel"><h2>${bankName(ex.bank)}</h2><p class="meta">${dateLabel(ex.finish)}　用时 ${clock(Math.floor((ex.finish-ex.start)/1000))}</p>
    <div class="score"><b>${g.score}</b> 分</div>
    <div class="score-totals"><span>共 ${len} 题</span><span class="green">答对 ${g.right}</span><span class="red">答错 ${g.wrong}</span><span>未答 ${g.blank}</span></div>
    <div class="actions"><button class="secondary" data-do="review">查看试卷</button>
      ${notRight.length?`<button class="primary" data-do="exam-wrong">重练错题与未答题</button>`:`<button class="primary" data-do="exam">再考一次</button>`}</div></div>
    <div class="panel mini-sheet"><h2>答题卡</h2>${grid(ex.ids,ex.picks,'review',-1)}</div>
    <button class="text-link" data-do="nav" data-id="home">返回首页</button></section>`;
}
function render(goTop=false){
  clearTimeout(autoTimer);
  const p=view.page;
  if(p==='reader') app.innerHTML=readView();
  else{
    const body=p==='home'?home():p==='history'?logPage():p==='result'?summary():catalogue();
    app.innerHTML=topbar()+`<main class="wrap main ${p}">${!usable?'<p class="warning">浏览器未开放存储，本次记录仅在当前页面有效。</p>':''}${body}</main>
      <footer class="wrap foot"><span>练习记录保存在当前浏览器</span><button data-do="settings">设置与备份</button></footer>`;
    fillResults();
  }
  document.title=(p==='reader'?(view.study?'背题':view.label)+' · 第 '+(view.pos+1)+' 题':titles[p]||'')+(p==='reader'||titles[p]?' - ':'')+'三基三严刷题';
  if(goTop)window.scrollTo(0,0);
}
function closeModal(refocus=true){
  if(!dialog) return;
  layer.innerHTML='';
  dialog='';
  document.body.classList.remove('show-dialog');
  app.removeAttribute('inert');
  if(refocus&&previousFocus&&previousFocus.isConnected) previousFocus.focus({preventScroll:true});
}
function modal(name,title,body){
  if(!dialog)previousFocus=document.activeElement;
  clearTimeout(autoTimer);
  dialog=name;
  layer.innerHTML=`<div class="shade" data-do="shade"><section class="modal ${name}" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
    <div class="modal-top"><h2 id="dialog-title">${title}</h2><button class="tool" aria-label="关闭" data-do="close">${icon('close',24)}</button></div>
    <div class="modal-body">${body}</div></section></div>`;
  app.setAttribute('inert','');
  document.body.classList.add('show-dialog');
  layer.querySelector('.modal-top button').focus({preventScroll:true});
}
function confirmModal(name,title,body,button,action,danger=false,cancel='取消'){
  modal(name,title,`<p class="description">${body}</p><div class="actions"><button class="secondary" data-do="close">${cancel}</button><button class="primary ${danger?'danger':''}" data-do="${action}">${button}</button></div>`);
}
function bankSwitch(){
  const globalOk=['library','saved','wrong'].includes(view.page);
  const selected=globalOk?view.bank:state.bank;
  const ids=globalOk?['med','tcm','all']:['med','tcm'];
  modal('banks','切换题库',`<div class="bank-list">${ids.map(b=>{
    const a=stats(state,list(b));
    return `<button class="bank-choice" data-do="bank" data-id="${b}" aria-pressed="${selected===b}">
    <span class="bank-symbol ${b}">${icon(b==='all'?'stack':'book',24)}</span><span><b>${bankName(b)}</b><small>共 ${a.total} 题　已练 ${a.done} 题</small></span>${selected===b?icon('tick',22):''}</button>`
  }).join('')}</div>`);
}
function grid(ids,picks,kind,pos){
  const exam=kind==='exam';
  return `<div class="grid-numbers">${ids.map((id,i)=>{
    const label=picks[id]?(exam?'answered':get(id).correct===picks[id]?'correct':'wrong'):(kind==='seq'?status(state,id):'new');
    return `<button data-do="${pos===-1?'review':'jump'}" data-id="${i}" class="num ${label}" ${i===pos?'aria-current="true"':''} aria-label="第 ${i+1} 题，${({new:'未答',correct:'答对',wrong:'答错',answered:'已答'})[label]}">${i+1}</button>`;
  }).join('')}</div>`;
}
function sheet(){
  const v=view,len=v.ids.length;
  const ex=v.kind==='exam';
  const picks=ex?state.exam.picks:v.picks;
  const answered=Object.keys(picks).length;
  modal('sheet','答题卡',`<div class="jumpbar">
    <div class="legend">${ex?'<span class="blue">已答 '+answered+'</span>':'<span class="green">答对</span><span class="red">答错</span>'}<span>未答</span></div>
    <form id="jump-form"><input id="jump-input" type="number" inputmode="numeric" aria-label="跳转题号" min="1" max="${len}" required placeholder="1–${len}"><button class="text-link" type="submit">跳转</button></form>
  </div>
  ${v.kind!=='seq'?'<p class="tiny">此处题号按本次题目顺序排列。</p>':''}
  <div class="grid-scroll">${grid(v.ids,picks,v.kind,v.pos)}</div>
  ${ex?'<button class="primary full" data-do="submit">交卷</button>':''}`);
  const cur=layer.querySelector('.num[aria-current="true"]');
  if(cur)cur.scrollIntoView({block:'center'});
}
function settings(){
  const a=stats(state,all);
  const switcher=(key,title)=>`<button class="setting" role="switch" aria-checked="${state[key]}" data-do="setting" data-id="${key}">${title}<span class="toggle"></span></button>`;
  modal('settings','设置与备份',`<div class="settings-list">
    ${switcher('large','答题时使用大号字体')+switcher('auto','答对后自动进入下一题')}
    <h3>本机记录</h3>
    <p class="description">共练习 ${a.done} 题，收藏 ${a.saved} 题，待复习 ${a.wrong} 题。换设备、切换浏览器或清除缓存前，请先导出备份。</p>
    <div class="actions"><button class="secondary" data-do="export">${icon('download',18)}导出备份</button><button class="secondary" data-do="import">${icon('upload',18)}导入备份</button></div>
    <h3>题库说明</h3>
    <p class="description">医师 429 题，中医、中西医、针推 402 题，共 831 题。答案沿用原题库，中医类题目另附原题解析。其中中医类第 267 题（原解析写“故选 F”，但本题没有选项 F）与第 402 题（原解析提到“血热妄行”，但选项中没有）已醒目标注“待核对”，原题号、原答案与原解析均未改动。仅供考试复习，遇到疑问请核对教材。</p>
    <p class="description">正确率按每道已练题的最近一次作答计算。背题不计分，错题重答正确后移入「已掌握」。</p>
    <button class="text-link reset" data-do="reset">清空本机记录</button></div>`);
}
function examConfig(){
  if(state.exam){
    const x=state.exam;
    modal('resume','有一场考试尚未交卷',`<p class="description">${bankName(x.bank)}，已答 ${Object.keys(x.picks).length} / ${x.ids.length} 题。${x.end?'考试仍在计时。':''}</p>
      <div class="actions"><button class="secondary" data-do="submit">提前交卷</button><button class="primary" data-do="resume">继续考试</button></div>`);
    return;
  }
  const bank=view.page==='result'?view.result.bank:state.bank;
  config.bank=bank;
  modal('start-exam','模拟考试',`<p class="description">从${bankName(bank)}中随机抽题，每题分值相同，满分 100 分。</p>
    <h3>考试题量</h3>${chips([10,20,50,100].map(n=>[n,n+' 题']),config.amount,'amount')}
    <h3>答题时间</h3>${chips([15,30,60,0].map(n=>[n,n?n+' 分钟':'不限时']),config.minutes,'minutes')}
    <p class="tiny">交卷后统一评分。限时考试到时自动交卷，未答题不得分。</p>
    <button class="primary full" data-do="start-exam">开始考试</button>`);
}
function confirmSubmission(){
  const x=state.exam;
  if(!x)return;
  const count=Object.keys(x.picks).length,left=x.ids.length-count;
  confirmModal('submit','确认交卷？',left?`还有 <b class="red">${left}</b> 道题未答。交卷后将无法修改，未答题不得分。`:`已答完全部 ${count} 道题。交卷后可以查看成绩和解析。`,'确认交卷','finish-exam',false,'继续答题');
}
function examClock(){
  const x=state.exam;
  if(!x)return '00:00';
  return x.end?clock(Math.max(0,Math.ceil((x.end-Date.now())/1000))):'不限时';
}
function openExam(){
  const x=state.exam;
  if(!x)return;
  enter({page:'reader',ids:x.ids,pos:x.pos,picks:x.picks,label:'模拟考试',kind:'exam'});
}
function submitExam(timeout=false){
  if(!state.exam)return;
  const result=submit(state);save();
  const showNow=view.kind==='exam'||dialog==='resume'||dialog==='submit';
  if(showNow){
    closeModal(false);
    view={page:'result',result};
    render(true);
  }
  if(timeout)notify(showNow?'考试时间已到，已自动交卷':'已自动交卷，可在练习记录中查看成绩');
  if(!showNow&&view.page!=='reader'&&!dialog) render();
}
function tick(){
  if(!state.exam)return;
  if(state.exam.end&&Date.now()>=state.exam.end){submitExam(true);return;}
  const timer=el('timer');
  if(timer){timer.textContent=examClock();timer.classList.toggle('red',!!state.exam.end&&state.exam.end-Date.now()<60000);}
}
function share(){
  const url=window.QUIZ_PUBLIC_URL || (location.protocol.startsWith('http')?location.origin+location.pathname:'');
  if(!url||!window.qrMatrix){notify('在线入口暂不可用');return;}
  const matrix=window.qrMatrix(url);
  const size=(matrix.length+8)*18;
  const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.fillStyle='#102c31';
  matrix.forEach((row,y)=>row.forEach((on,x)=>{if(on)ctx.fillRect((x+4)*18,(y+4)*18,18,18);}));
  const img=canvas.toDataURL('image/png');
  modal('share','扫码刷题',`<div class="share-center">
    <img src="${img}" alt="三基三严刷题入口二维码" class="qr-code">
    <h3>三基三严刷题</h3><p class="description">扫描或长按识别二维码，无需注册。</p>
    <input id="public-link" aria-label="网页链接" readonly value="${esc(url)}">
    <div class="actions"><button class="secondary" data-do="copy">${icon('copy',17)}复制链接</button><a class="primary" href="${img}" download="三基三严刷题二维码.png">保存二维码</a></div>
  </div>`);
}
async function copyLink(){
  const e=el('public-link');
  try {await navigator.clipboard.writeText(e.value);notify('链接已复制');}
  catch(err){e.select();e.setSelectionRange(0,e.value.length);notify(document.execCommand('copy')?'链接已复制':'请长按复制链接');}
}
function exportProgress(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='三基三严练习记录-'+dateLabel(Date.now()).slice(0,10)+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
el('restore-file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try{
    if(file.size>3000000) throw Error();
    const source=JSON.parse(await file.text());
    restoreData=sanitize(source);
    if(Object.keys(source.records).length!==Object.keys(restoreData.records).length || Object.keys(source.stars).length!==Object.keys(restoreData.stars).length)throw Error();
    const a=stats(restoreData,all);
    confirmModal('import','确认恢复备份？',`备份中有 ${a.done} 道已练题目、${a.saved} 道收藏。导入后将替换本机当前的练习和考试记录。`,'确认导入','replace');
  }catch(e){restoreData=null;notify('无法识别备份，请选择由本软件导出的 JSON 文件。');}
});
let useHistory=true;
try{history.scrollRestoration='manual';history.replaceState({quiz:0},'');}catch(e){useHistory=false}
function enter(next){
  closeModal(false);
  screens.push({route:view,y:window.scrollY});
  if(useHistory)try{history.pushState({quiz:screens.length},'');}catch(e){useHistory=false;}
  view=next;
  render(true);
}
function previous(){
  closeModal(false);
  const last=screens.pop();
  view=last?.route||{page:'home'};
  if(view.kind==='exam'&&!state.exam)view={page:'home'};
  render();
  window.scrollTo(0,last?.y||0);
}
function goBack(){
  closeModal(false);
  if(screens.length&&useHistory)history.back();else previous();
}
window.addEventListener('popstate',e=>{
  if(dialog&&screens.length&&useHistory){
    closeModal();
    history.pushState({quiz:screens.length},'');
    return;
  }
  if(typeof e.state?.quiz==='number'&&e.state.quiz>screens.length){
    history.replaceState({quiz:screens.length},'');
    return;
  }
  previous();
});
function navigate(p,term='',log='recent'){
  const next=p==='home'?{page:p}:p==='history'?{page:p,log,part:0}:
    {page:p,bank:state.bank,term,filter:p==='wrong'?'wrong':'all',category:'',reveal:false,part:0};
  if(view.page===p){
    view=next;render(true);
  }else enter(next);
}
function remember(){
  const v=view;
  if(v.kind==='seq')state.positions[get(v.ids[v.pos]).bank+(v.study?'Study':'Practice')]=v.pos;
  if(v.kind==='exam'&&state.exam)state.exam.pos=v.pos;
  save();
}
function launch(data,study=false,pos=0,kind='set',label='',picks={}){
  if(!data.length){notify('暂无可练习的题目');return;}
  const ids=data.map(q=>q.id);
  const fromWrong=view.page==='wrong' || kind==='missed';
  enter({page:'reader',ids,pos,kind,study,label:label||titles[view.page]||'顺序练习',picks,fromWrong});
  remember();
}
function start(study=false){
  const b=['med','tcm'].includes(view.bank)?view.bank:state.bank;
  const items=list(b);
  const pos=!study&&stats(state,items).new===0?0:nextIndex(state,b,study);
  launch(items,study,pos,'seq','顺序练习');
}
function move(i){
  if(view.page!=='reader'||i<0||i>=view.ids.length)return;
  closeModal(false);
  view.pos=i;
  remember();
  render(true);
}
function pickAnswer(letter){
  const v=view;
  if(v.page!=='reader'||v.study||v.kind==='review')return;
  const id=v.ids[v.pos],q=get(id);
  if(!window.QuizCore.valid(q,letter))return;
  if(v.kind==='exam'){
    if(state.exam.end&&Date.now()>=state.exam.end){submitExam(true);return;}
    state.exam.picks[id]=letter;save();render();return;
  }
  if(v.picks[id])return;
  v.picks[id]=letter;
  mark(state,id,letter);
  state.recent=id;
  save();render();
  const box=el('feedback');
  if(box){
    const y=box.getBoundingClientRect().top;
    const bottom=document.querySelector('.read-bottom').getBoundingClientRect().top;
    if(y>bottom-60)window.scrollBy({top:y-bottom+Math.min(box.offsetHeight+25,bottom*0.44),behavior:'smooth'});
  }
  if(state.auto&&letter===q.correct&&v.pos<v.ids.length-1)autoTimer=setTimeout(()=>move(v.pos+1),800);
}
function endReader(){
  if(view.kind==='exam'){confirmSubmission();return;}
  if(view.kind==='review'||view.study){goBack();return;}
  const data=view.ids.filter(id=>view.picks[id]);
  const len=view.ids.length;
  const correct=data.filter(id=>view.picks[id]===get(id).correct).length;
  const missing=view.ids.findIndex(id=>!view.picks[id]);
  const anyoneWrong=correct<data.length;
  modal('completed','本次练习',`<div class="round-stats"><span>已答 <b>${data.length} / ${len}</b></span><span class="green">答对 <b>${correct}</b></span><span class="red">答错 <b>${data.length-correct}</b></span></div>
    ${missing>=0?'<button class="secondary full" data-do="unfinished">继续未答题</button>':''}
    ${anyoneWrong?'<button class="secondary full" data-do="wrong-again">重练本次错题</button>':''}
    <button class="primary full" data-do="done">完成并返回</button>`);
}
function doNext(){
  const v=view;if(v.page!=='reader')return;
  if(v.pos+1<v.ids.length)move(v.pos+1);else endReader();
}
function setMode(study){
  const v=view;
  if(v.page!=='reader'||['exam','review'].includes(v.kind)||v.study===study)return;
  v.study=study;
  remember();render(true);
}
function onStar(id,target){
  if(state.stars[id])delete state.stars[id];else state.stars[id]=Date.now();
  save();
  if(view.page==='reader'||view.page==='history')target.outerHTML=star(get(id),view.page==='reader');
  else if(view.page==='home')render();else fillResults();
  notify(state.stars[id]?'已加入收藏':'已取消收藏');
}
function changeBank(b){
  closeModal(false);
  if(b!=='all')state.bank=b;
  if(['library','wrong','saved'].includes(view.page)){
    Object.assign(view,{bank:b,term:'',category:'',part:0,filter:view.page==='wrong'?'wrong':'all'});
  }else view={page:'home'};
  save();render(true);
}
function pagePart(part){
  view.part=part;
  render(true);
}
function action(a,k,target){
  const f=view;
  switch(a){
    case 'close':closeModal();break;
    case 'back':
      if(f.kind==='exam')confirmModal('exit','暂时退出考试？',state.exam.end?'本次作答会保存，退出后继续计时。可从首页的「模拟考试」继续。':'本次作答会保存，可从首页的「模拟考试」继续。','保存退出','done',false,'继续考试');
      else goBack();
      break;
    case 'done':goBack();break;
    case 'nav':navigate(k);break;
    case 'banks':bankSwitch();break;
    case 'bank':changeBank(k);break;
    case 'qr':share();break;
    case 'copy':copyLink();break;
    case 'history':navigate('history','',view.page==='result'?'exam':'recent');break;
    case 'log':f.log=k;f.part=0;render();break;
    case 'settings':settings();break;
    case 'setting':state[k]=!state[k];target.setAttribute('aria-checked',String(state[k]));save();break;
    case 'font':state.large=!state.large;save();render();break;
    case 'reset':confirmModal('reset','清空本机记录？','两套题库的进度、错题、收藏和考试记录都将清空，无法撤销。建议先导出备份。','确认清空','erase',true);break;
    case 'export':exportProgress();break;
    case 'import':el('restore-file').click();break;
    case 'replace':case 'erase':
      if(a==='replace'&&!restoreData)break;
      state=a==='replace'?restoreData:clean();restoreData=null;
      closeModal(false);save();screens.length=0;view={page:'home'};render(true);tick();
      notify(a==='replace'?'已导入备份':'本机记录已清空');
      break;
    case 'wrong':case 'saved':navigate(a);break;
    case 'more':navigate('library',view.term||'');break;
    case 'clear':f.term='';f.part=0;el('query').value='';target.hidden=true;fillResults();el('query').focus();break;
    case 'filter':case 'category':f[a]=k;f.part=0;render();break;
    case 'all-filter':Object.assign(f,{term:'',category:'',part:0,filter:'all'});render();break;
    case 'part':pagePart(f.part+Number(k));break;
    case 'reveal':f.reveal=!f.reveal;fillResults();break;
    case 'star':onStar(k,target);break;
    case 'start':case 'study':start(a==='study');break;
    case 'random':launch(shuffle(list(state.bank)).slice(0,20),false,0,'random','随机练习');break;
    case 'set-study':case 'set-practice':launch(currentSet,a==='set-study');break;
    case 'log-question':
    case 'open':{
      const show=!!f.reveal||['wrong','saved','history'].includes(f.page);
      const inOrder=(f.page==='home'&&!f.term)||(f.page==='library'&&f.filter==='all'&&!f.category&&!f.term&&f.bank!=='all');
      launch(currentSet,show,currentSet.findIndex(q=>q.id===k),inOrder?'seq':'set',titles[f.page]);break;}
    case 'mode':setMode(k==='study');break;
    case 'pick':pickAnswer(k);break;
    case 'retry':delete f.picks[f.ids[f.pos]];render(true);break;
    case 'prev':move(f.pos-1);break;
    case 'next':doNext();break;
    case 'sheet':sheet();break;
    case 'jump':move(Number(k));break;
    case 'unfinished':move(f.ids.findIndex(id=>!f.picks[id]));break;
    case 'wrong-again':{
      const ids=f.ids.filter(id=>f.picks[id]&&f.picks[id]!==get(id).correct);
      closeModal(false);
      view={page:'reader',ids,pos:0,study:false,picks:{},kind:'missed',fromWrong:true,label:'错题重练'};
      render(true);break;}
    case 'exam':examConfig();break;
    case 'amount':case 'minutes':config[a]=Number(k);examConfig();break;
    case 'start-exam':state.exam=newExam(config.bank,config.amount,config.minutes);save();openExam();break;
    case 'resume':openExam();break;
    case 'submit':confirmSubmission();break;
    case 'finish-exam':{
      const goToResult=f.kind!=='exam';
      const result=submit(state);if(!result)break;
      save();closeModal(false);
      if(goToResult)enter({page:'result',result});else{view={page:'result',result};render(true);}
      break;}
    case 'score':enter({page:'result',result:state.history[Number(k)]});break;
    case 'review':launch(f.result.ids.map(get),false,Number(k||0),'review','试卷回顾',f.result.picks);break;
    case 'exam-wrong':launch(f.result.ids.filter(id=>f.result.picks[id]!==get(id).correct).map(get),false,0,'missed','错题与未答题');break;
  }
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-do]');
  if(!target||target.disabled)return;
  if(target.dataset.do==='shade'){
    if(e.target===target)closeModal();
    return;
  }
  if(dialog&&!layer.contains(target))return;
  action(target.dataset.do,target.dataset.id,target);
});
document.addEventListener('input',e=>{
  if(e.target.id!=='query')return;
  view.term=e.target.value;view.part=0;
  document.querySelector('.search .clear').hidden=!view.term;
  fillResults();
});
document.addEventListener('change',e=>{if(e.target.id==='page-choose')pagePart(Number(e.target.value));});
document.addEventListener('submit',e=>{
  if(e.target.id==='jump-form'){
    e.preventDefault();const num=Number(el('jump-input').value);if(Number.isInteger(num))move(num-1);
  }
});
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  if(e.key==='Escape'){
    if(dialog){closeModal();e.preventDefault();}
    else if(view.page==='reader')action('back');
    return;
  }
  if(dialog){
    if(e.key==='Tab'){
      const nodes=layer.querySelectorAll('button:not([disabled]),input,a[href]');
      if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes[nodes.length-1].focus();}
      else if(!e.shiftKey&&document.activeElement===nodes[nodes.length-1]){e.preventDefault();nodes[0].focus();}
    }
    return;
  }
  if(e.target.matches('input,select,textarea')){
    if(e.target.id==='query'&&e.key==='Enter'){
      if(view.page==='home')navigate('library',view.term||'');else e.target.blur();
    }
    return;
  }
  const key=e.key;
  if(view.page==='reader'){
    if(key==='ArrowRight'){e.preventDefault();doNext();}
    if(key==='ArrowLeft'){e.preventDefault();move(view.pos-1);}
    if(/^[a-fA-F1-6]$/.test(key)&&!e.repeat)pickAnswer(/[1-6]/.test(key)?letters[Number(key)-1]:key.toUpperCase());
  }else if(key==='/'&&el('query')){e.preventDefault();el('query').focus();}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
window.addEventListener('pageshow',tick);
window.addEventListener('storage',e=>{
  if(e.key!==storeKey||!e.newValue)return;
  try{
    const updated=sanitize(JSON.parse(e.newValue));
    if(view.kind==='exam'){
      if(!updated.exam||updated.exam.start!==state.exam.start){
        view=updated.history[0]?{page:'result',result:updated.history[0]}:{page:'home'};
      }else{
        view.picks=updated.exam.picks;updated.exam.pos=view.pos;
      }
    }
    state=updated;closeModal(false);render();
  }catch{}
});
render();tick();setInterval(tick,1000);
})();

