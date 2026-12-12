/* YE-C003: pure model and atomic storage adapter; browser + Node testable. */
(function(root){
'use strict';
const KEY='haru-year-end-v1', STATE='event-state-v3', DECK='event-deck-v3';
const GAMES=['장소 맞히기','렌즈 맞히기','키워드 사진 찾기'];
const LIMITS=Object.freeze({pages:120,docBytes:80*1024**2,imageBytes:24*1024**2,inputBytes:120*1024**2,dataChars:160*1024**2,pixels:12000000,side:8192,expandedBytes:512*1024**2,zipEntries:10000,timeoutMs:180000,decodeMs:15000,estimateMs:10000,openMs:15000,readMs:30000,writeMs:45000,history:20000});
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=m=>{throw new Error(m)};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const text=(v,max=500)=>typeof v==='string'&&v.length<=max;
const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const player=i=>({id:i,name:'',scores:[0,0,0]});
const total=p=>p.scores.reduce((a,b)=>a+b,0);
const validScore=n=>int(n,0,Number.MAX_SAFE_INTEGER);
const validPoints=n=>int(n,1,1000);
const safeSum=a=>Array.isArray(a)&&a.length===3&&a.every(validScore)&&Number.isSafeInteger(a.reduce((x,y)=>x+y,0));
// Canonical Base64 and declared raster signature, without decoding the whole string.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function safeImage(v){
 if(typeof v!=='string'||v.length>LIMITS.dataChars)return false;
 const m=/^data:image\/(png|jpeg|jpg|gif|webp|bmp|avif);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(v);
 if(!m||m[0].length!==v.length)return false;const b=m[2],n=b.length;if(n%4)return false;
 const pad=b.endsWith('==')?2:b.endsWith('=')?1:0;
 if(pad&&(alphabet.indexOf(b[n-pad-1])&(pad===2?15:3)))return false;
 const head=[];for(let i=0;i<Math.min(n,64);i+=4){const a=alphabet.indexOf(b[i]),c=alphabet.indexOf(b[i+1]),d=alphabet.indexOf(b[i+2]),e=alphabet.indexOf(b[i+3]);head.push((a<<2)|(c>>4));if(d>=0)head.push(((c&15)<<4)|(d>>2));if(e>=0)head.push(((d&3)<<6)|e)}
 const starts=(bytes,at=0)=>bytes.every((x,i)=>head[at+i]===x),ascii=(s,at=0)=>starts([...s].map(c=>c.charCodeAt(0)),at);
 switch(m[1].toLowerCase()){
  case 'png':return starts([137,80,78,71,13,10,26,10,0,0,0,13])&&ascii('IHDR',12);
  case 'jpeg':case 'jpg':return starts([255,216,255]);
  case 'gif':return ascii('GIF87a')||ascii('GIF89a');
  case 'webp':return ascii('RIFF')&&ascii('WEBP',8);
  case 'bmp':return ascii('BM');
  case 'avif':return ascii('ftyp',4)&&(ascii('avif',8)||ascii('avis',8)||[16,20,24,28,32,36,40,44].some(i=>ascii('avif',i)||ascii('avis',i)));
  default:return false;
 }
}
function validateSlides(slides){
 if(!Array.isArray(slides)||slides.some(x=>!x||!text(x.name,1000)||!safeImage(x.data)))fail('슬라이드 Base64 또는 이미지 서명 오류 (원본 보존)');
 return slides;
}
function defaults(deckId=id()){return {schema:3,rev:0,deckId,players:Array.from({length:14},(_,i)=>player(i+1)),game:0,points:[1,1,1],index:0,fit:'contain',answerMap:{},answer:'',history:[]}}
function validateMap(m,n){
 if(!m||typeof m!=='object'||Array.isArray(m)||Object.entries(m).some(([k,v])=>!/^(0|[1-9]\d*)$/.test(k)||!int(Number(k),0,n-1)||!int(v,0,n-1)||Number(k)===v))fail('정답 연결 범위 또는 형식 오류');
 const questions=new Set(Object.keys(m).map(Number));
 if(Object.values(m).some(v=>questions.has(v)))fail('정답 연결 오류: 문제·정답 역할 중복 또는 순환 연결은 허용되지 않습니다');
 return m;
}
function validate(s,n){
 if(!s||s.schema!==3||!int(s.rev,0,Number.MAX_SAFE_INTEGER)||!text(s.deckId,100)||!s.deckId)fail('상태 버전 오류');
 if(!Array.isArray(s.players)||!int(s.players.length,1,100)||s.players.some((p,i)=>!p||p.id!==i+1||!text(p.name,500)||!safeSum(p.scores)))fail('참가자 또는 점수 형식 오류');
 if(!int(s.game,0,2)||!Array.isArray(s.points)||s.points.length!==3||!s.points.every(validPoints)||!int(s.index,0,Math.max(0,n-1))||!['contain','cover'].includes(s.fit)||!text(s.answer,2000))fail('설정 형식 오류');
 validateMap(s.answerMap,n);
 if(!Array.isArray(s.history)||s.history.length>LIMITS.history||s.history.some(h=>!h||!['score','undo','barrier'].includes(h.type)||!int(h.at,0,Number.MAX_SAFE_INTEGER)||(h.type!=='barrier'&&(!int(h.playerId,1,100)||!int(h.game,0,2)||!validScore(h.before)||!validScore(h.after)))))fail('점수 이력 오류');
 return s;
}
function migrate(raw,slides,deckId=id()){
 validateSlides(slides);const d=defaults(deckId);
 if((raw===null||raw===undefined)&&slides.length)fail('기존 슬라이드는 있으나 상태가 누락됨 — 자동 초기화 금지');
 if(raw!==null&&raw!==undefined){
  let v;try{v=JSON.parse(raw)}catch{fail('기존 LocalStorage JSON 손상 — 기존 데이터 보존')}
  if(!v||typeof v!=='object'||Array.isArray(v)||!Array.isArray(v.players))fail('기존 저장 상태 손상 — 기존 데이터 보존');
  Object.assign(d,{players:v.players,game:v.game,index:v.index,fit:v.fit,answerMap:v.answerMap===undefined?{}:v.answerMap,answer:v.answer===undefined?'':v.answer});
 }
 validate(d,slides.length);return d;
}
function rank(players){
 const sorted=[...players].sort((a,b)=>total(b)-total(a)||a.id-b.id);
 return sorted.map(p=>({id:p.id,name:p.name.trim()||p.id+'번 참가자',total:total(p),rank:sorted.findIndex(x=>total(x)===total(p))+1}));
}
function topRows(rows){return rows.slice(0).filter((p,i)=>i<3||p.total===rows[2]?.total)}
function addHistory(s,h){if(s.history.length>=LIMITS.history)fail('점수 이력 한도 도달 — 추가 조작 중지');s.history.push(h)}
function adjust(s,playerId,sign,points=s.points[s.game],at=Date.now()){
 if(!validPoints(points)||![-1,1].includes(sign)||!int(s.game,0,2))fail('배점은 1~1000 정수만 가능합니다');
 const p=s.players.find(x=>x.id===playerId);if(!p)fail('참가자 없음');
 const before=p.scores[s.game], after=Math.max(0,before+sign*points);
 if(!validScore(after))fail('안전 정수 범위 초과');
 const a=p.scores.slice();a[s.game]=after;if(!safeSum(a))fail('총점 안전 정수 범위 초과');
 if(before===after)return false;
 addHistory(s,{type:'score',playerId,game:s.game,before,after,at});p.scores=a;return true;
}
function undo(s,at=Date.now()){
 const h=s.history.at(-1);if(!h||h.type!=='score')fail('되돌릴 마지막 점수 변경이 없습니다');
 const p=s.players.find(x=>x.id===h.playerId);if(!p||p.scores[h.game]!==h.after)fail('이력과 현재 점수 불일치');
 const a=p.scores.slice();a[h.game]=h.before;if(!safeSum(a))fail('총점 오류');
 addHistory(s,{type:'undo',playerId:h.playerId,game:h.game,before:h.after,after:h.before,at});p.scores=a;
}
function resize(s,n){if(!int(n,1,100))fail('인원은 1~100 정수');if(n<s.players.length)addHistory(s,{type:'barrier',at:Date.now()});s.players=Array.from({length:n},(_,i)=>s.players[i]||player(i+1))}
function reset(s){addHistory(s,{type:'barrier',at:Date.now()});s.players.forEach(p=>p.scores=[0,0,0])}
function isAnswer(s,index){return Object.values(s.answerMap).includes(index)}
function replacement(s,deckId){const x=clone(s);x.deckId=deckId;x.index=0;x.answerMap={};x.answer='';return x}
function csvCell(x){
 let v=String(x);
 if(typeof x==='string'){
  v=v.replace(/[\u0000-\u001f\u007f-\u009f]/g,'');
  if(/^[=+\-@]/.test(v.normalize('NFKC').replace(/^[\s\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]+/u,'')))v="'"+v;
 }
 return '"'+v.replace(/"/g,'""')+'"';
}
function csv(s){
 const rows=[['번호','이름',...GAMES,'총점'],...rank(s.players).map(r=>{const p=s.players.find(x=>x.id===r.id);return [p.id,r.name,...p.scores,r.total]})];
 return '\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
}
function projection(mode,fit,detail={}){
 if(mode==='slide'){if(!safeImage(detail.data))fail('공개 이미지 오류');return {mode,fit,data:detail.data}}
 if(mode==='keyword'){const v=detail.text;if(typeof v!=='string'||!v.trim()||v.length>60)fail('키워드는 1~60자');return {mode,fit:'contain',text:v.trim()}}
 if(mode==='answer')return {mode,fit,text:String(detail.text||'')};
 if(mode==='ranking')return {mode,fit,top:!!detail.top,rows:detail.rows.map(r=>({name:r.name,total:r.total,rank:r.rank}))};
 return {mode:'wait',fit:'contain'};
}
function validProjection(p){
 if(!p||!['contain','cover'].includes(p.fit))return false;
 if(p.mode==='wait')return true;
 if(p.mode==='slide')return safeImage(p.data);
 if(p.mode==='keyword')return text(p.text,60)&&!!p.text.trim();
 if(p.mode==='answer')return text(p.text,2000);
 return p.mode==='ranking'&&typeof p.top==='boolean'&&Array.isArray(p.rows)&&p.rows.length<=100&&p.rows.every(r=>r&&text(r.name,500)&&validScore(r.total)&&int(r.rank,1,100));
}
function checkInput(files){
 if(!Array.isArray(files)||!files.length||files.length>LIMITS.pages)fail('파일 수 1~'+LIMITS.pages+'개');
 const docs=files.filter(f=>/\.(pptx|pdf)$/i.test(f.name));
 if(docs.length&&files.length!==1)fail('PPTX 또는 PDF는 한 개만 선택하세요');
 if(!docs.length&&files.some(f=>!/\.(png|jpe?g)$/i.test(f.name)))fail('PNG/JPG, PPTX 또는 PDF만 지원합니다');
 if(files.some(f=>!int(f.size,1,docs.length?LIMITS.docBytes:LIMITS.imageBytes))||files.reduce((a,f)=>a+f.size,0)>LIMITS.inputBytes)fail('파일 크기 한도 초과');
 return docs.length?{kind:/\.pdf$/i.test(files[0].name)?'PDF':'PPTX',files}:{kind:'IMAGE',files:[...files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))};
}
function checkPixels(w,h){if(!int(w,1,LIMITS.side)||!int(h,1,LIMITS.side)||w*h>LIMITS.pixels)fail('페이지 해상도 한도 초과')}
function openDB(api){
 return new Promise((ok,no)=>{
  const r=api.open(KEY,1);let finished=false;
  const failOpen=e=>{if(finished)return;finished=true;clearTimeout(timer);no(e)};
  const timer=setTimeout(()=>failOpen(Error('저장소 열기 시간 초과 — 다른 창을 닫고 새로고침하세요')),LIMITS.openMs);
  r.onupgradeneeded=()=>{if(finished){r.transaction?.abort();return}if(!r.result.objectStoreNames.contains('files'))r.result.createObjectStore('files')};
  r.onsuccess=()=>{if(finished){r.result.close();return}finished=true;clearTimeout(timer);ok(r.result)};
  r.onerror=()=>failOpen(r.error||Error('DB 열기 실패'));r.onblocked=()=>failOpen(Error('다른 창이 저장소를 점유 중입니다'));
 });
}
function readDB(db){
 return new Promise((ok,no)=>{
  const t=db.transaction('files','readonly'),os=t.objectStore('files'),a=os.get(STATE),b=os.get(DECK);let c,done=0;
  function check(){if(++done===2&&a.result===undefined&&b.result===undefined)c=os.get('slides')}
  a.onsuccess=check;b.onsuccess=check;
  let reason;const timer=setTimeout(()=>{reason=Error('저장소 읽기 시간 초과');try{t.abort()}catch{}},LIMITS.readMs);
  t.oncomplete=()=>{clearTimeout(timer);ok({state:a.result,deck:b.result,legacy:c?.result})};
  t.onerror=()=>{reason=reason||t.error||Error('저장소 읽기 실패')};
  t.onabort=()=>{clearTimeout(timer);no(reason||t.error||Error('저장소 읽기 취소'))};
 });
}
function writeDB(db,expected,next,deck){
 return new Promise((ok,no)=>{
  const t=db.transaction('files','readwrite'),os=t.objectStore('files'),r=os.get(STATE);let reason;
  // Request abort on delay; wait for the real transaction outcome.
  const timer=setTimeout(()=>{reason=Error('저장 시간 초과 — 트랜잭션 취소');try{t.abort()}catch{}},LIMITS.writeMs);
  t.oncomplete=()=>{clearTimeout(timer);ok()};t.onerror=()=>{reason=reason||t.error||Error('저장 실패')};t.onabort=()=>{clearTimeout(timer);no(reason||t.error||Error('저장 취소'))};
  r.onsuccess=()=>{try{
   const current=r.result;
   if(expected===null?current!==undefined:(!current||current.rev!==expected.rev||current.deckId!==expected.deckId))fail('저장 상태 충돌 — 다른 진행자 창을 닫으세요');
   if(deck)os.put(deck,DECK);os.put(next,STATE);
  }catch(e){reason=e;try{t.abort()}catch{no(e)}}};
 });
}
async function boot(db,legacyRead,checkImages=async()=>{}){
 const x=await readDB(db);
 if(x.state!==undefined||x.deck!==undefined){
  if(!x.state||!x.deck||x.state.deckId!==x.deck.id)fail('저장 자료/상태 불일치 — 자동 초기화 금지');
  validateSlides(x.deck.slides);validate(x.state,x.deck.slides.length);await checkImages(x.deck.slides);return {state:x.state,deck:x.deck};
 }
 const slides=x.legacy===undefined?[]:x.legacy;
 const state=migrate(legacyRead(),slides),deck={id:state.deckId,slides};
 await checkImages(slides);
 await writeDB(db,null,state,deck);return {state,deck};
}
async function commit(db,current,next,deck,oldDeck){
 const nextDeck=deck||oldDeck;
 if(!nextDeck||next.deckId!==nextDeck.id)fail('자료 버전 불일치');
 next.rev=current.rev+1;validate(next,nextDeck.slides.length);if(deck)validateSlides(deck.slides);
 await writeDB(db,current,next,deck);return next;
}
const api={KEY,STATE,DECK,GAMES,LIMITS,clone,id,int,validPoints,validScore,safeImage,validateSlides,validateMap,validate,defaults,migrate,rank,topRows,adjust,undo,resize,reset,isAnswer,replacement,csvCell,csv,projection,validProjection,checkInput,checkPixels,openDB,readDB,writeDB,boot,commit};
root.HaruCore=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
