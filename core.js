/* Data, progress and quiz rules. No network or device storage dependency. */
(function(global) {
'use strict';
const banks = global.QUESTION_BANKS;
const names = {med:'医师',tcm:'中医、中西医、针推',all:'全部'};
const all = [...banks.med, ...banks.tcm];
const byId = new Map(all.map(q=>[q.id,q]));
const get = id => byId.get(id);
const list = bank => bank === 'all' ? all : banks[bank] || [];
const letters = 'ABCDEF';
function valid(q,value) {
  return !!q && typeof value==='string' && value.length===1 && letters.slice(0,q.choices.length).includes(value);
}
function clean() {
  return {version:1, bank:'med', records:{}, stars:{}, positions:{}, recent:null, exam:null, history:[], large:false, auto:false};
}
function status(s,id) {
  const item=s.records[id];
  return !item ? 'new' : item.last===get(id).correct ? 'correct':'wrong';
}
function mark(s,id,choice,now=Date.now()) {
  const q=get(id);
  if(!valid(q,choice)) return false;
  const old=s.records[id]||{tries:0,mistakes:0};
  const result={...old,tries:old.tries+1,last:choice,time:now};
  if(choice!==q.correct){
    result.mistakes++;
    result.missedAt=now;
    result.missedChoice=choice;
  }
  s.records[id]=result;
  return true;
}
function stats(s,items) {
  const a={total:items.length,done:0,right:0,wrong:0,saved:0,ever:0};
  for(const q of items){
    const t=status(s,q.id);
    if(t!=='new') a.done++;
    if(t==='correct') a.right++;
    if(t==='wrong') a.wrong++;
    if(s.stars[q.id]) a.saved++;
    if(s.records[q.id]?.mistakes) a.ever++;
  }
  a.new=a.total-a.done;
  a.rate=a.done?Math.round(a.right*100/a.done)+'%':'—';
  a.percent=a.total?Math.round(100*a.done/a.total):0;
  return a;
}
function normalize(text) {
  return String(text).normalize('NFKC').toLowerCase().replace(/[\s，。？、,?（）()：:“”"‘’']/g,'');
}
const index=new Map(all.map(q=>[q.id,normalize([q.text,...q.choices].join('|'))]));
function query(s,f) {
  const needle=normalize(f.term||'');
  const num=needle.match(/^(?:第|#)?(\d+)(?:题)?$/);
  let data=list(f.bank).filter(q=>{
    const r=s.records[q.id], t=status(s,q.id);
    if(f.page==='wrong'&&!r?.mistakes) return false;
    if(f.page==='saved'&&!s.stars[q.id])return false;
    if(f.category&&q.category!==f.category)return false;
    if(f.filter && f.filter!=='all' && f.filter!==t) return false;
    if(num) return q.n===Number(num[1]);
    return !needle||index.get(q.id).includes(needle);
  });
  if(f.page==='wrong') data.sort((a,b)=>s.records[b.id].missedAt-s.records[a.id].missedAt);
  if(f.page==='saved') data.sort((a,b)=>s.stars[b.id]-s.stars[a.id]);
  return data;
}
function shuffle(input) {
  const res=input.slice();
  for(let i=res.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [res[i],res[j]]=[res[j],res[i]];
  }
  return res;
}
function nextIndex(s,bank,study=false) {
  const qs=list(bank);
  const old=s.positions[bank+(study?'Study':'Practice')];
  if(study) return old!==undefined?old:0;
  let pos=old!==undefined?old:0;
  for(let j=0;j<qs.length;j++){
    const i=(pos+j)%qs.length;
    if(!s.records[qs[i].id]) return i;
  }
  return pos;
}
function newExam(bank,amount,minutes,now=Date.now()){
  const ids=shuffle(list(bank)).slice(0,amount).map(q=>q.id);
  return {bank,ids,picks:{},pos:0,start:now,end:minutes?now+minutes*60000:0};
}
function grade(exam) {
  const {picks,ids}=exam;
  const right=ids.filter(id=>picks[id]===get(id).correct).length;
  const blank=ids.filter(id=>!picks[id]).length;
  return {right,wrong:ids.length-right-blank,blank,score:Math.round(right*100/ids.length)};
}
function submit(s,now=Date.now()){
  const exam=s.exam;
  if(!exam) return null;
  const finish=exam.end ? Math.min(now,exam.end) : now;
  const entry={...exam,finish};
  exam.ids.forEach(id=>{if(exam.picks[id])mark(s,id,exam.picks[id],finish)});
  s.history=[entry,...s.history].slice(0,20);
  s.exam=null;
  return entry;
}
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=Number.MAX_SAFE_INTEGER;
const time=x=>count(x)&&x<8640000000000000;
function sanitize(src) {
  if(!src || src.version!==1 || typeof src.records!=='object'||!src.records || Array.isArray(src.records) || !src.stars || typeof src.stars!=='object' || Array.isArray(src.stars)) throw Error('不支持的备份格式');
  const out=clean();
  out.bank=src.bank==='tcm'?'tcm':'med';
  out.large=src.large===true;
  out.auto=src.auto===true;
  for(const q of all){
    const r=src.records[q.id];
    if(r && count(r.tries) && r.tries>0 && count(r.mistakes) && r.mistakes<=r.tries && valid(q,r.last)&&time(r.time)){
      const rec={tries:r.tries,mistakes:r.mistakes,last:r.last,time:r.time};
      if(r.mistakes){
        if(!valid(q,r.missedChoice)||!time(r.missedAt))continue;
        rec.missedAt=r.missedAt;
        rec.missedChoice=r.missedChoice;
      }
      out.records[q.id]=rec;
    }
    if(time(src.stars[q.id])&&src.stars[q.id]) out.stars[q.id]=src.stars[q.id];
  }
  for(const bank of ['med','tcm']){
    for(const key of [bank+'Practice',bank+'Study']){
      const n=src.positions?.[key];
      if(count(n)&&n<banks[bank].length) out.positions[key]=n;
    }
  }
  if(get(src.recent))out.recent=src.recent;
  function readExam(x,completed){
    if(!x||!['med','tcm'].includes(x.bank)||!Array.isArray(x.ids)||!x.ids.length||x.ids.length>100||!x.picks||!time(x.start)||!time(x.end)||!count(x.pos)||x.pos>=x.ids.length)return null;
    if(completed&&!time(x.finish))return null;
    if(new Set(x.ids).size!==x.ids.length || x.ids.some(id=>get(id)?.bank!==x.bank))return null;
    const picks={};
    for(const id of x.ids) if(valid(get(id),x.picks[id])) picks[id]=x.picks[id];
    return {bank:x.bank,ids:x.ids.slice(),pos:x.pos,start:x.start,end:x.end,picks,...(completed?{finish:x.finish}:{})};
  }
  out.exam=readExam(src.exam,false);
  if(Array.isArray(src.history))out.history=src.history.slice(0,20).map(h=>readExam(h,true)).filter(Boolean);
  return out;
}
global.QuizCore={banks,all,names,get,list,letters,valid,clean,status,mark,stats,query,shuffle,nextIndex,newExam,grade,submit,sanitize};
})(globalThis);

