/* YE-C003 event candidate — private state is IDB-only; broadcast public projection only. */
'use strict';
(async function(){
const C=globalThis.HaruCore,app=document.getElementById('app'),audience=new URLSearchParams(location.search).has('audience');
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const button=(t,fn,primary=false)=>{const b=el('button',t,primary?'primary':'');b.type='button';b.onclick=fn;return b};
const err=e=>e?.message||String(e);
const image=(data,fit)=>{const x=el('img');x.src=data;x.alt='발표 슬라이드';x.style.objectFit=fit||'contain';return x};
const wait=()=>C.projection('wait','contain');
const channelName=C.KEY+'-public-v3';
let channel;
try{channel=new BroadcastChannel(channelName)}catch(e){app.append(el('h1','동기화 기능을 사용할 수 없습니다'),el('p','Chrome 또는 Edge 일반 창에서 다시 실행하세요. 기존 저장 데이터는 변경하지 않았습니다.'));return}
function full(){
 if(document.fullscreenElement)return document.exitFullscreen();
 if(!document.documentElement.requestFullscreen)return Promise.reject(Error('전체화면 미지원'));
 return document.documentElement.requestFullscreen();
}
function stage(title,body){const x=el('div',undefined,'stage');x.append(el('small','2026 YEAR-END GATHERING'),el('h1',title),el('p',body||''));return x}
function rankView(p){
 if(!p.top){
  const x=stage('최종 순위',''),r=el('div',undefined,'ranking');
  p.rows.forEach(q=>{const d=el('div');d.append(el('span',q.rank+'위 · '+q.name),el('strong',q.total+'점'));r.append(d)});x.append(r);return x;
 }
 const x=el('div',undefined,'podium');x.append(el('small','2026 YEAR-END GATHERING · AWARDS'),el('h1','오늘의 TOP 3'));
 const g=el('div',undefined,'podium-grid');
 [2,1,3].forEach(n=>{const col=el('div',undefined,'podium-col place'+n),rows=p.rows.filter(q=>q.rank===n);
  if(rows.length){col.append(el('div',['🏆','🥈','🥉'][n-1],'medal'));rows.forEach(q=>col.append(el('h2',q.name),el('strong',q.total+'점')));col.append(el('div',n+'위','pedestal'))}
  else col.append(el('div','—','pedestal'));g.append(col)});
 x.append(g);return x;
}
function view(p){if(p.mode==='keyword'){const x=el('div',undefined,'keyword-screen');const n=Array.from(p.text).length;const label=el('div',p.text,'keyword-text');label.style.fontSize='clamp(24px, '+Math.min(18,Math.max(3,150/n))+'vw, 220px)';x.append(label);return x}if(p.mode==='slide')return image(p.data,p.fit);if(p.mode==='answer')return stage('정답 공개',p.text||'정답');if(p.mode==='ranking')return rankView(p);return stage('하루, 이야기 송년회','잠시만 기다려 주세요.')}
function packet(p){return C.validProjection(p)}
function bounded(p,ms,message){
 let timer;return Promise.race([p,new Promise((_,no)=>{timer=setTimeout(()=>no(Error(message)),ms)})]).finally(()=>clearTimeout(timer));
}
async function decodeStored(data){
 if(!C.safeImage(data))throw Error('Base64/이미지 서명 오류');
 const img=el('img');try{img.src=data;await bounded(img.decode(),C.LIMITS.decodeMs,'이미지 디코딩 시간 초과');C.checkPixels(img.naturalWidth,img.naturalHeight)}
 finally{img.removeAttribute('src')}
}
async function checkImages(slides,onProgress=()=>{},check=()=>{}){
 const start=Date.now();for(let i=0;i<slides.length;i++){
  check();if(Date.now()-start>C.LIMITS.timeoutMs)throw Error('전체 이미지 검증 시간 초과');
  onProgress(i,slides.length);try{await decodeStored(slides[i].data)}catch(e){throw Error((i+1)+'번 슬라이드 이미지 오류: '+err(e))}check();
 }
}
if(audience){
 const client=C.id();let epoch=null,seq=-1,last=0,connected=false,renderedSeq=-1,generation=0,suspended=false;
 app.className='audience';
 function ack(){channel.postMessage({type:'ack',client,epoch,seq})}
 function render(p,shouldAck=false){
  const g=++generation,node=view(p);app.replaceChildren(node);const b=button('전체화면',()=>full().catch(e=>{b.textContent='전체화면 실패 · 창 최대화';b.title=err(e)}));b.className='fullscreen';app.append(b);
  if(!shouldAck)return;
  const ready=()=>{if(g!==generation||!connected||renderedSeq===seq)return;renderedSeq=seq;ack()};
  const bad=()=>{if(g!==generation||!connected)return;renderedSeq=-1;render(wait());channel.postMessage({type:'outputError',client,epoch,seq})};
  if(p.mode==='slide'){node.onload=ready;node.onerror=bad;if(node.complete){if(node.naturalWidth>0)ready();else bad()}}
  else ready();
 }
 function hello(){channel.postMessage({type:'hello',client})}
 function safe(){connected=false;epoch=null;seq=-1;renderedSeq=-1;render(wait());hello()}
 render(wait());
 channel.onmessage=e=>{
  const m=e.data;if(suspended||!m||typeof m!=='object')return;
  if(m.type==='welcome'&&m.client===client&&typeof m.epoch==='string'&&C.int(m.seq,0,Number.MAX_SAFE_INTEGER)){
   epoch=m.epoch;seq=m.seq;renderedSeq=-1;connected=true;last=Date.now();render(wait(),true);return;
  }
  if(!connected||m.epoch!==epoch)return;
  if(m.type==='public'&&C.int(m.seq,0,Number.MAX_SAFE_INTEGER)&&m.seq>seq&&packet(m.payload)){
   seq=m.seq;last=Date.now();render(m.payload,true);
  }else if(m.type==='heartbeat'){
   if(m.seq!==seq){safe();return}last=Date.now();if(renderedSeq===seq)ack();
  }else if(m.type==='closed')safe();
 };
 setInterval(()=>{if(!suspended&&(!connected||Date.now()-last>8000))safe()},2500);
 window.addEventListener('pagehide',()=>{suspended=true;connected=false;render(wait())});
 window.addEventListener('pageshow',e=>{if(e.persisted||suspended){suspended=false;safe()}});
 document.addEventListener('dblclick',()=>full().catch(()=>{}));
 document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f')full().catch(()=>{})});
 hello();return;
}
// Host only. Web Locks deliberately fail closed; v0.2/old dev must not run concurrently.
if(!navigator.locks?.request){app.append(stage('진행자 사용 불가','Web Locks 지원 Chrome/Edge 일반 창이 필요합니다. 기존 자료는 변경하지 않았습니다.'));return}
app.append(stage('저장소 확인 중','초기 로딩이 끝날 때까지 조작할 수 없습니다.'));
const epoch=C.id();let seq=0,live=wait(),ack=0,ackSeq=-1,client=null,db,s,deck,preview=0,busy=false,importing=false,importToken=null,importBlocked=false,popup=null,closed=false;
let awardRows=null,awardStep=0,namePending=null,nameBusy=false,scoreQueued=false,releaseLock=null;
function status(t){if($('status'))$('status').textContent=t}
function saveStatus(t,bad=false){if($('saveStatus')){$('saveStatus').textContent=t;$('saveStatus').classList.toggle('error',bad)}}
function connectStatus(){if(!$('connection'))return;$('connection').textContent=client&&Date.now()-ack<8000&&ackSeq===seq?'TV 수신 확인 · '+liveLabel():client&&Date.now()-ack<8000?'TV 수신 대기 · '+liveLabel():'TV 연결 미확인 · '+liveLabel()}
function liveLabel(){return live.mode==='wait'?'대기':live.mode==='slide'?'슬라이드':live.mode==='answer'?'정답':live.mode==='keyword'?'키워드':'순위'}
function announce(p){live=p;seq++;ackSeq=-1;channel.postMessage({type:'public',epoch,seq,deckId:deck?.id||null,payload:p});connectStatus()}
function safeTV(){awardRows=null;awardStep=0;try{announce(wait())}catch(e){status('TV 대기 송출 실패: '+err(e))}}
function controls(){
 const blocked=busy||importing||closed;
 app.querySelectorAll('button,input,select,textarea').forEach(x=>{
  if(x.id==='cancelImport'){x.disabled=!importing||!importToken||importToken.committing;return}
  if(x.id==='openAudience'||x.id==='waitTV'){x.disabled=closed;return}
  if(x.id==='upload'){x.disabled=blocked||importBlocked;return}
  if(x.dataset?.scoreButton==='1'&&nameBusy&&!closed&&!importing){x.disabled=scoreQueued;return}
  x.disabled=blocked;
 });
}
async function change(mut,{newDeck=null,redraw=true,success='저장 완료'}={}){
 if(busy||closed||importing&&!newDeck)return false;
 busy=true;controls();saveStatus('저장 중…');
 const slow=setTimeout(()=>saveStatus('저장 지연 — 결과 확인 중. 재시도/창 닫기 금지',true),10000);
 try{
  const n=C.clone(s);mut(n);await C.commit(db,s,n,newDeck,deck);
  s=n;if(newDeck)deck=newDeck;
  if(closed){saveStatus('페이지 복귀/종료 중 저장 결과 확인 필요 — 새로고침하세요',true);return false}
  saveStatus(success);
  if(redraw){try{drawData()}catch(e){closed=true;safeTV();saveStatus('저장은 완료되었으나 화면 갱신 실패 — 새로고침하여 확인: '+err(e),true);return false}}
  return true;
 }catch(e){safeTV();saveStatus('저장 실패 — 이전 확정 상태 유지: '+err(e),true);return false}
 finally{clearTimeout(slow);busy=false;controls()}
}
function show(p){if(busy||importing||closed)return;try{announce(p)}catch(e){safeTV();status('송출 실패: '+err(e))}}
function openAudience(){
 try{popup=window.open(location.pathname+'?audience=1','haruAudience','popup,width=1100,height=700');if(!popup)status('팝업 차단: 같은 주소에 ?audience=1을 붙여 새 창으로 열어 주세요.')}catch(e){status('참가자 창 오류: '+err(e))}
}
function move(d){if(closed||busy||importing)return;preview=Math.max(0,Math.min(deck.slides.length-1,preview+d));drawPreview()}
function drawPreview(){
 const f=deck.slides[preview],box=$('preview');box.replaceChildren(f?image(f.data,s.fit):el('div','발표 자료를 등록해 주세요'));
 $('slideNo').textContent=(deck.slides.length?preview+1:0)+' / '+deck.slides.length+(C.isAnswer(s,preview)?' · 정답(일반 송출 차단)':' · 준비');
 $('slideList').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===preview));
 const select=$('mapping');select.replaceChildren();const o=el('option','정답 연결 없음');o.value='';select.append(o);
 deck.slides.forEach((x,i)=>{if(i!==preview){const opt=el('option',(i+1)+'번 · '+x.name);opt.value=i;select.append(opt)}});
 select.value=String(s.answerMap[preview]??'');
}
function drawList(){
 const box=$('slideList');box.replaceChildren();
 deck.slides.forEach((f,i)=>{const b=button((i+1)+'. '+f.name+(C.isAnswer(s,i)?' [정답]':''),()=>{if(!busy&&!importing){preview=i;drawPreview()}});box.append(b)});drawPreview();
}
function drawRanks(){
 const box=$('ranks');box.replaceChildren();
 C.rank(s.players).forEach(p=>{const d=el('div');d.append(el('span',p.rank+'위 · '+p.name),el('strong',p.total+'점'));box.append(d)});
}
function drawPlayers(){
 const box=$('players');box.replaceChildren();
 s.players.forEach(p=>{
  const card=el('div',undefined,'player'),name=el('input');name.value=p.name;name.maxLength=500;name.setAttribute('aria-label',p.id+'번 이름');
  name.onchange=()=>{
   if(busy||closed||importing){status('이름 저장 대기 중 — 저장 완료 후 다시 입력하세요');return}
   const value=name.value;nameBusy=true;
   // Preserve score button DOM during blur; queue the next score intent after name commit.
   namePending=(async()=>{const ok=await change(n=>{n.players.find(q=>q.id===p.id).name=value},{redraw:false});
    if(ok)drawRanks();else name.value=s.players.find(q=>q.id===p.id).name;return ok
   })().finally(()=>{nameBusy=false;namePending=null;controls()});
  };
  const score=el('strong',p.scores.reduce((a,b)=>a+b,0)+'점'),bar=el('div',undefined,'bar');
  async function adj(sign){
   const v=Number($('points').value),game=s.game;if(!C.validPoints(v)){status('배점은 1~1000 정수만 가능합니다');return}
   if(closed||importing||scoreQueued||busy&&!namePending){status('점수 미반영 — 저장/처리 완료 후 다시 입력하세요');return}
   const pending=namePending;
   if(pending){scoreQueued=true;controls();status('이름 저장 후 요청한 점수 1건을 처리합니다');
    try{if(!await pending||closed){status('이름 저장 실패/중단 — 요청 점수 미반영, 다시 확인하세요');return}}
    finally{scoreQueued=false;controls()}
   }
   if(closed||busy||importing||s.game!==game){status('점수 미반영 — 현재 게임 및 저장 상태를 확인하세요');return}
   if(await change(n=>{n.points[game]=v;C.adjust(n,p.id,sign,v)}))status('점수 저장 완료 · '+p.id+'번 참가자');
  }
  const minus=button('−',()=>adj(-1)),plus=button('+ 점수',()=>adj(1),true);
  minus.dataset.scoreButton=plus.dataset.scoreButton='1';
  bar.append(el('small',p.scores[s.game]+'점'),minus,plus);
  card.append(el('small',String(p.id).padStart(2,'0')),name,score,bar);box.append(card);
 });
}
function drawHistory(){
 const h=$('history');h.replaceChildren();
 s.history.slice(-12).reverse().forEach(x=>{const line=x.type==='barrier'?'인원 축소/초기화':(x.type==='undo'?'실행 취소 · ':'')+x.playerId+'번 / GAME '+(x.game+1)+' / '+x.before+' → '+x.after;
 h.append(el('p',new Date(x.at).toLocaleTimeString('ko-KR')+' · '+line))});
}
function drawData(){ $('count').value=s.players.length;$('game').value=s.game;$('points').value=s.points[s.game];drawPlayers();drawRanks();drawList();drawHistory();connectStatus();controls()}
function doCSV(){
 const a=el('a');a.href=URL.createObjectURL(new Blob([C.csv(s)],{type:'text/csv;charset=utf-8'}));a.download='haru-scores.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function publishSlide(){
 if(!deck.slides[preview])return status('자료가 없습니다');
 if(C.isAnswer(s,preview))return status('정답 슬라이드는 일반 송출할 수 없습니다. 연결된 문제의 정답 공개를 사용하세요.');
 const i=preview,intent=seq;
 if(await change(n=>n.index=i,{redraw:false})){
  if(seq!==intent)return status('공개 요청 취소 — TV 대기/재연결 이후 다시 공개하세요.');
  awardRows=null;awardStep=0;show(C.projection('slide',s.fit,{data:deck.slides[i].data}));
 }
}
function publishAnswer(){
 const i=s.answerMap[preview];
 if(!Number.isInteger(i)||!deck.slides[i])return status('현재 준비 문제의 정답 연결을 먼저 저장하세요.');
 if(confirm('연결된 '+(i+1)+'번 정답을 TV에 공개할까요?')){awardRows=null;awardStep=0;show(C.projection('slide',s.fit,{data:deck.slides[i].data}))}
}
function startAwards(){
 awardRows=C.topRows(C.rank(s.players));awardStep=0;nextAward();
}
function nextAward(skip=false){
 if(!awardRows)return status('TOP 3 순차 공개를 먼저 시작하세요');
 awardStep=skip?3:Math.min(3,awardStep+1);
 // Competition ranks: skipped rank slots remain empty; ties share the same podium.
 const shown=awardRows.filter(r=>r.rank>=4-awardStep);
 show(C.projection('ranking',s.fit,{top:true,rows:shown}));
 status(awardStep===3?'TOP 3 공개 완료':'TOP 3 · '+(4-awardStep)+'위 단계 공개');
}
function drawHost(){
 app.innerHTML='<header><div><small>2026 YEAR-END GATHERING · v0.3 행사 안정화 후보</small><h1>하루, 이야기 송년회 운영</h1></div><div id="head" class="bar"></div><div class="state-panel"><strong id="saveStatus" role="status">저장소 확인 완료</strong><strong id="connection" role="status">TV 연결 미확인</strong></div></header><main><section><h2>발표 준비 (TV 미송출)</h2><div class="preview" id="preview"></div><div class="bar" id="nav"><strong id="slideNo"></strong></div><div class="bar" id="liveButtons"></div><details><summary>발표 자료 등록 · 정답 연결</summary><label>PDF / PPTX / PNG·JPG<input id="upload" type="file" accept=".pdf,.pptx,.png,.jpg,.jpeg" multiple></label><progress id="importProgress" hidden max="1" value="0"></progress><p id="importLabel" role="status" aria-live="polite"></p><button id="cancelImport" type="button" disabled>변환 취소</button><div class="list" id="slideList"></div><h3>현재 문제 → 정답 슬라이드 연결</h3><div class="bar"><select id="mapping" aria-label="정답 슬라이드"></select><span id="mapSave"></span></div><label>일괄 연결 (한 줄에 문제번호:정답번호, 1부터)<textarea id="batchMap" rows="3" placeholder="1:2&#10;3:4"></textarea></label><span id="batchSave"></span></details><hr><h3>명시 공개</h3><div class="bar"><input id="answer" maxlength="2000" placeholder="공개할 정답 텍스트"><span id="reveal"></span></div><div class="bar"><label for="keyword">키워드</label><input id="keyword" maxlength="60" placeholder="키워드 입력"><span id="keywordPublish"></span></div><div class="bar" id="modes"></div><h3>실시간 순위 (진행자 전용)</h3><div class="ranking" id="ranks"></div></section><section><h2>참가자 점수 관리</h2><div class="bar"><label>인원 <input id="count" type="number" min="1" max="100" style="width:75px"></label><span id="apply"></span><label>게임 <select id="game"></select></label><label>배점 <input id="points" type="number" min="1" max="1000" step="1" style="width:75px"></label><span id="pointSave"></span></div><div class="players" id="players"></div><div class="bar" id="actions"></div><details><summary>최근 점수 이력</summary><div id="history"></div></details><p id="status" role="status" aria-live="polite">저장소 준비 완료 · TV는 명시 공개 전 대기</p></section></main>';
 const open=button('참가자 화면 열기',openAudience,true);open.id='openAudience';
 const w=button('TV 대기',safeTV);w.id='waitTV';
 $('head').append(open,w,button('CSV 저장',doCSV),button('맞춤 / 채우기',async()=>{if(await change(n=>{n.fit=n.fit==='cover'?'contain':'cover'}))status('준비 화면 비율 변경. 다음 송출부터 반영됩니다.')}));
 $('nav').append(button('◀ 이전 준비',()=>move(-1)),button('다음 준비 ▶',()=>move(1)));
 $('liveButtons').append(button('준비 슬라이드 송출',publishSlide,true),button('연결된 정답 공개',publishAnswer,true));
 $('upload').onchange=e=>upload(Array.from(e.target.files));
 $('cancelImport').onclick=()=>{if(importToken&&!importToken.committing){importToken.cancelled=true;importToken.reject?.(Error('사용자 변환 취소'))}};
 $('mapSave').append(button('연결 저장',()=>{const i=preview,v=$('mapping').value;if(!deck.slides[i])return;
  try{const map={...s.answerMap};if(v==='')delete map[i];else map[i]=Number(v);C.validateMap(map,deck.slides.length);change(n=>{n.answerMap=map})}
  catch(e){status(err(e)+' — 기존 연결 유지');drawPreview()}
 }));
 $('batchSave').append(button('일괄 연결 검토·적용',()=>{
  try{const pairs=$('batchMap').value.trim().split(/\n+/).map(x=>{const m=/^\s*(\d+)\s*:\s*(\d+)\s*$/.exec(x);if(!m)throw Error('문제번호:정답번호 형식으로 입력하세요');return [Number(m[1])-1,Number(m[2])-1]});
   if(pairs.length>C.LIMITS.pages||new Set(pairs.map(x=>x[0])).size!==pairs.length||pairs.some(([a,b])=>!C.int(a,0,deck.slides.length-1)||!C.int(b,0,deck.slides.length-1)||a===b))throw Error('중복 문제번호/범위/자기 연결을 확인하세요');
   const map={...s.answerMap};pairs.forEach(([a,b])=>map[a]=b);C.validateMap(map,deck.slides.length);
   if(confirm('다음 연결 '+pairs.length+'건을 기존 연결에 적용할까요?\n'+pairs.map(([a,b])=>(a+1)+' → '+(b+1)).join('\n')))change(n=>{n.answerMap=map});
  }catch(e){status(err(e)+' — 기존 연결 유지')}
 }));
 $('answer').value=s.answer;
 $('reveal').append(button('텍스트 정답 공개',async()=>{const v=$('answer').value;if(!v.trim())return status('정답 텍스트를 입력하세요');if(!confirm('텍스트 정답을 TV에 공개할까요?'))return;const intent=seq;if(await change(n=>n.answer=v,{redraw:false})){if(seq!==intent)return status('공개 요청 취소 — 다시 명시 공개하세요.');awardRows=null;awardStep=0;show(C.projection('answer',s.fit,{text:v}))}},true));
 $('keywordPublish').append(button('키워드 공개',()=>{if(busy||importing||closed)return;try{const packet=C.projection('keyword','contain',{text:$('keyword').value});awardRows=null;awardStep=0;show(packet)}catch(e){status(err(e))}},true));
 $('modes').append(button('슬라이드 복귀(명시 송출)',publishSlide),button('전체 순위 공개',()=>{awardRows=null;show(C.projection('ranking',s.fit,{top:false,rows:C.rank(s.players)}))},true),button('TOP 3 시작 (3→2→1)',startAwards,true),button('다음 등수 공개',()=>nextAward()),button('TOP 3 전체 공개',()=>{if(!awardRows)awardRows=C.topRows(C.rank(s.players));nextAward(true)}));
 $('apply').append(button('인원 적용',()=>{const n=Number($('count').value);if(n<s.players.length&&!confirm('제외되는 참가자의 점수가 삭제됩니다. 계속할까요?'))return;change(x=>C.resize(x,n))}));
 C.GAMES.forEach((g,i)=>{const o=el('option',g);o.value=i;$('game').append(o)});
 $('game').onchange=e=>change(n=>{n.game=Number(e.target.value)});
 $('pointSave').append(button('배점 저장',()=>{const v=Number($('points').value);if(!C.validPoints(v))return status('배점은 1~1000 정수만 가능합니다');change(n=>n.points[n.game]=v)}));
 $('actions').append(button('마지막 점수 실행 취소',()=>change(n=>C.undo(n)),true),button('점수 초기화',()=>{if(confirm('모든 게임 점수를 0으로 초기화할까요? 되돌릴 수 없습니다.'))change(n=>C.reset(n))}));
 drawData();
 document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA','BUTTON','SUMMARY'].includes(e.target.tagName))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}});
}
function progress(done,total,message){
 const p=$('importProgress');if(closed||!p||!$('importLabel'))return;p.hidden=false;if(total){p.max=total;p.value=done}else p.removeAttribute('value');$('importLabel').textContent=message;
}
function guard(t){if(closed||t.cancelled)throw Error('변환 취소/시간 초과 — 기존 자료 유지')}
function push(next,name,data,t){
 guard(t);if(!C.safeImage(data))throw Error('유효한 이미지 생성 실패');
 t.chars+=data.length;if(t.chars>C.LIMITS.dataChars)throw Error('변환 자료 총량 한도 초과');
 next.push({name,data});
}
async function signature(f,kind){
 const bytes=new Uint8Array(await f.slice(0,8).arrayBuffer());
 if(kind==='PDF'&&String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('PDF 서명 오류');
 if(kind==='PPTX'&&!(bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4))throw Error('PPTX ZIP 서명 오류');
 if(kind==='IMAGE'){
  const png=bytes.length===8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(/\.png$/i.test(f.name)?!png:!jpg)throw Error('이미지 서명과 확장자 불일치: '+f.name);
 }
}
// ZIP central directory preflight, no decompression here. ZIP64/encryption unsupported.
async function preflightPptx(file){
 const buf=await file.arrayBuffer(),v=new DataView(buf);let end=-1;
 for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===buf.byteLength){end=i;break}
 if(end<0)throw Error('PPTX ZIP 중앙 디렉터리 오류');
 const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),offset=v.getUint32(end+16,true);
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+8,true)!==count||!C.int(count,1,C.LIMITS.zipEntries)||offset+size>end)throw Error('PPTX ZIP 구조/항목 한도 오류');
 let p=offset,expanded=0,manifest=false,presentation=false;
 for(let i=0;i<count;i++){
  if(p+46>offset+size||v.getUint32(p,true)!==0x02014b50)throw Error('PPTX ZIP 항목 오류');
  const flag=v.getUint16(p+8,true),comp=v.getUint32(p+20,true),uncomp=v.getUint32(p+24,true),n=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true);
  if(flag&1||comp===0xffffffff||uncomp===0xffffffff||p+46+n+extra+comment>offset+size)throw Error('암호/ZIP64/비정상 PPTX 미지원');
  expanded+=uncomp;if(expanded>C.LIMITS.expandedBytes)throw Error('PPTX 예상 압축 해제 용량 한도 초과');
  const name=new TextDecoder().decode(new Uint8Array(buf,p+46,n));if(name==='[Content_Types].xml')manifest=true;if(name==='ppt/presentation.xml')presentation=true;
  p+=46+n+extra+comment;
 }
 if(!manifest||!presentation)throw Error('PPTX 필수 구성 없음');
}
async function readImage(f){
 await signature(f,'IMAGE');const bitmap=await createImageBitmap(f);
 try{C.checkPixels(bitmap.width,bitmap.height)}finally{bitmap.close()}
 return new Promise((ok,no)=>{const r=new FileReader();r.onerror=()=>no(Error('이미지 읽기 실패: '+f.name));r.onload=()=>ok(r.result);r.readAsDataURL(f)});
}
async function importDeck(file,kind,next,t){
 let renderer,task,pdf;
 try{
  await signature(file,kind);guard(t);progress(0,0,kind+' 변환기 불러오는 중…');
  if(kind==='PPTX'){
   await preflightPptx(file);guard(t);
   const {PptxRenderer}=await import('https://esm.sh/pptx-browser@4.1.5');guard(t);
   renderer=new PptxRenderer();await renderer.load(file);guard(t);
   const count=renderer.slideCount;if(!C.int(count,1,C.LIMITS.pages))throw Error('PPTX 페이지 한도 1~'+C.LIMITS.pages);
   for(let i=0;i<count;i++){
    guard(t);progress(i,count,'PPTX 변환 '+(i+1)+' / '+count);const canvas=document.createElement('canvas');
    try{await renderer.renderSlide(i,canvas,1600);C.checkPixels(canvas.width,canvas.height);push(next,'슬라이드 '+(i+1),canvas.toDataURL('image/png'),t)}
    catch(e){throw Error('PPTX '+(i+1)+'번: '+err(e))}
    finally{canvas.width=0;canvas.height=0}
    await new Promise(r=>setTimeout(r,0));
   }
  }else{
   const lib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');guard(t);
   lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
   task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,cMapUrl:'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',cMapPacked:true,standardFontDataUrl:'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/'});
   task.onPassword=()=>{t.cancelled=true;t.reject?.(Error('암호 PDF는 암호 해제한 사본 또는 PNG/JPG를 사용하세요'));task.destroy().catch(()=>{})};
   pdf=await task.promise;guard(t);if(!C.int(pdf.numPages,1,C.LIMITS.pages))throw Error('PDF 페이지 한도 1~'+C.LIMITS.pages);
   for(let i=1;i<=pdf.numPages;i++){
    guard(t);progress(i-1,pdf.numPages,'PDF 변환 '+i+' / '+pdf.numPages);let page;const canvas=document.createElement('canvas');
    try{page=await pdf.getPage(i);const base=page.getViewport({scale:1}),vp=page.getViewport({scale:1600/base.width});C.checkPixels(Math.ceil(vp.width),Math.ceil(vp.height));canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
     await page.render({canvasContext:canvas.getContext('2d'),viewport:vp,background:'white'}).promise;push(next,'슬라이드 '+i,canvas.toDataURL('image/png'),t)}
    catch(e){throw Error('PDF '+i+'번: '+err(e))}
    finally{page?.cleanup();canvas.width=0;canvas.height=0}
    await new Promise(r=>setTimeout(r,0));
   }
  }
 }finally{try{renderer?.destroy()}catch{}try{if(task)await task.destroy()}catch{}}
}
async function upload(files){
 if(importing||busy||closed||importBlocked||!files.length)return;
 importing=true;const t={cancelled:false,committing:false,chars:0};importToken=t;controls();let timer,work,settled=false;
 try{
  const selected=C.checkInput(files);
  if(deck.slides.length&&!confirm('새 자료 저장 성공 시 기존 슬라이드와 정답 연결이 교체됩니다. 참가자·점수는 유지합니다. 실패 시 이전 자료를 유지합니다. 계속할까요?')){progress(0,1,'등록 취소 — 기존 자료 유지');return}
  const next=[];
  const stop=new Promise((_,reject)=>{t.reject=reject;timer=setTimeout(()=>{t.cancelled=true;reject(Error('변환 시간 한도 초과'))},C.LIMITS.timeoutMs)});
  work=(async()=>{if(selected.kind==='IMAGE'){for(let i=0;i<selected.files.length;i++){guard(t);progress(i,selected.files.length,'이미지 처리 '+(i+1)+' / '+selected.files.length);const f=selected.files[i];push(next,f.name,await readImage(f),t)}}else await importDeck(selected.files[0],selected.kind,next,t)})();
  work.then(()=>settled=true,()=>settled=true);await Promise.race([work,stop]);guard(t);
  if(!next.length)throw Error('등록할 자료 없음');
  settled=false;work=checkImages(next,(i,n)=>progress(i,n,'이미지 무결성 확인 '+(i+1)+' / '+n),()=>guard(t));
  work.then(()=>settled=true,()=>settled=true);await Promise.race([work,stop]);guard(t);
  if(navigator.storage?.estimate){
   progress(0,0,'저장 공간 확인 중…');
   const q=await Promise.race([bounded(navigator.storage.estimate(),C.LIMITS.estimateMs,'저장 공간 확인 시간 초과'),stop]);
   if(Number.isFinite(q.quota)&&Number.isFinite(q.usage)&&q.quota-q.usage<t.chars*2)throw Error('저장 공간 사전 검사: 여유 부족');
  }
  guard(t);clearTimeout(timer);t.committing=true;controls();progress(0,0,'자료와 상태를 원자 저장 중… 결과 확인 전 재시도 금지');
  const nd={id:C.id(),slides:next};
  const ok=await change(n=>Object.assign(n,C.replacement(n,nd.id)),{newDeck:nd,redraw:false,success:'자료 및 상태 저장 완료'});
  if(!ok){progress(0,1,closed?'페이지 종료/복귀 — 새로고침 후 저장 결과를 확인하세요':'저장 실패 — 기존 자료 및 정답 연결 유지');return}
  preview=0;$('answer').value='';safeTV();
  try{drawData();progress(next.length,next.length,next.length+'장 등록 완료 — TV 대기, 원본 비교 필요')}
  catch(e){closed=true;saveStatus('자료 저장 완료 후 화면 갱신 실패 — 새로고침하여 확인',true);progress(0,1,'저장 후 화면 오류: '+err(e));}
 }catch(e){
  progress(0,1,'자료 등록 실패/취소 — 기존 자료 유지: '+err(e)+' · PDF/PNG/JPG 대체 경로를 확인하세요.');
  if(work&&!settled){importBlocked=true;work.then(()=>{},()=>{}).finally(()=>{importBlocked=false;controls()});status('변환 작업 정리 중에는 재등록할 수 없습니다. 계속 멈추면 새로고침하세요.')}
 }finally{clearTimeout(timer);importing=false;importToken=null;if($('upload'))$('upload').value='';controls()}
}
async function host(lock){
 if(!lock){app.replaceChildren(stage('다른 진행자 창이 열려 있습니다','기존 진행자 창을 닫은 뒤 새로고침하세요. 이 창은 저장하지 않습니다.'));return}
 try{
  db=await C.openDB(indexedDB);if(closed){db.close();return}db.onversionchange=()=>{closed=true;db.close();safeTV();saveStatus('저장소 버전 변경 — 창을 닫고 다시 실행',true);controls()};
  const initial=await C.boot(db,()=>localStorage.getItem(C.KEY),slides=>checkImages(slides,(i,n)=>{if(!closed)app.replaceChildren(stage('기존 자료 검증 중',(i+1)+' / '+n+' · 종료/초기화하지 마세요'))},()=>{if(closed)throw Error('페이지 종료')}));
  if(closed)return;s=initial.state;deck=initial.deck;preview=s.index;drawHost();
 }catch(e){if(!closed)app.replaceChildren(stage('저장 데이터 확인 실패',err(e)+' · 기존 자료를 삭제하거나 초기화하지 마세요.'));return}
 channel.onmessage=e=>{
  const m=e.data;if(!m||typeof m!=='object'||closed)return;
  if(m.type==='hello'&&typeof m.client==='string'&&m.client.length<=100){
   client=m.client;ack=Date.now();safeTV();channel.postMessage({type:'welcome',client,epoch,seq});connectStatus();
  }else if(m.type==='ack'&&m.client===client&&m.epoch===epoch&&m.seq===seq){ack=Date.now();ackSeq=seq;connectStatus()}
  else if(m.type==='outputError'&&m.client===client&&m.epoch===epoch&&m.seq===seq){safeTV();status('참가자 이미지 출력 오류 — TV 대기. 원본과 자료를 확인하세요.')}
 };
 setInterval(()=>{if(closed)return;try{channel.postMessage({type:'heartbeat',epoch,seq});connectStatus()}catch{}},2000);
 // BFCache must not reuse a closed DB or released writer lock.
 await new Promise(resolve=>{releaseLock=resolve});
}
window.addEventListener('pagehide',()=>{
 closed=true;if(importToken&&!importToken.committing){importToken.cancelled=true;importToken.reject?.(Error('페이지 종료'))}
 try{channel.postMessage({type:'closed',epoch});channel.close?.()}catch{};db?.close();releaseLock?.();controls();
});
window.addEventListener('pageshow',e=>{
 if(e.persisted||closed){closed=true;controls();app.replaceChildren(stage('안전한 재시작 필요','뒤로가기/앞으로가기 복귀: 새로고침(F5) 후 저장 자료를 확인하고 다시 명시 송출하세요. 기존 데이터는 삭제하지 마세요.'))}
});
try{await navigator.locks.request(C.KEY+'-writer-v3',{ifAvailable:true,mode:'exclusive'},host)}catch(e){app.replaceChildren(stage('진행자 초기화 실패',err(e)+' · 기존 자료는 초기화하지 마세요.'))}
})();
