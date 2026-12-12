/* YE-C003 deterministic mock regression. No browser, real files, or production data.
 * Node: node tests/event-regression.js
 * Same run() is usable in a V8 sandbox. */
'use strict';
async function run(coreSrc,appSrc){
 const C=new Function(coreSrc+';return globalThis.HaruCore')();
 new Function(appSrc);
 const out=[];
 const assert=(x,m)=>{if(!x)throw Error(m)};
 const eq=(a,b,m)=>assert(JSON.stringify(a)===JSON.stringify(b),m);
 const cp=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const flush=async(n=80)=>{for(let i=0;i<n;i++)await Promise.resolve()};
 const IMG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC', JPG='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==';
 const slide=(name,data=IMG)=>({name,data});
 function fakeDB(){
  const records=new Map();let fail=false;
  const db={records,failNext(){fail=true},objectStoreNames:{contains:()=>true},close(){},transaction(_,mode){
   let pending=0,aborted=false,finished=false;const writes=new Map(),t={error:null,abort(){if(aborted||finished)return;aborted=true;Promise.resolve().then(()=>t.onabort?.())}};
   const end=()=>{if(pending||aborted||finished)return;finished=true;
    if(mode==='readwrite'&&fail){fail=false;t.error=Error('mock quota/abort');t.onabort?.();return}
    for(const [k,v] of writes)records.set(k,cp(v));t.oncomplete?.()};
   const req=(fn)=>{pending++;const r={};Promise.resolve().then(()=>{if(aborted)return;try{r.result=fn();r.onsuccess?.()}catch(e){t.error=e;t.abort()}finally{pending--;Promise.resolve().then(end)}});return r};
   t.objectStore=()=>({get:k=>req(()=>cp(writes.has(k)?writes.get(k):records.get(k))),put:(v,k)=>req(()=>writes.set(k,cp(v)))});
   return t;
  }};
  const api={open(){const r={result:db};Promise.resolve().then(()=>r.onsuccess?.());return r}};
  return {db,api};
 }
 class N{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.id='';this._value='';this.textContent='';this.disabled=false;this.style={};this.attrs={};this.dataset={};this.classList={toggle(){}};if(tag==='img'){this.complete=true;this.naturalWidth=1600;this.naturalHeight=900}}
  async decode(){}
  set value(v){this._value=String(v)}get value(){return this._value}
  append(...x){this.children.push(...x)}
  replaceChildren(...x){this.children=x}
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k];if(k==='value')this._value=''}
  querySelectorAll(q){const tags=q.split(',').map(x=>x.trim().toUpperCase()),r=[];const walk=n=>{if(!n||typeof n!=='object')return;if(tags.includes(n.tagName))r.push(n);n.children.forEach(walk)};this.children.forEach(walk);return r}
 }
 function dom(){
  const ids={},root=new N('div');ids.app=root;
  Object.defineProperty(root,'innerHTML',{set(v){root.children=[];for(const m of v.matchAll(/<([a-z][\w-]*)\b[^>]*\bid="([^"]+)"[^>]*>/gi)){const x=new N(m[1]);x.id=m[2];ids[x.id]=x;root.append(x)}}});
  const listeners={};const document={getElementById:id=>ids[id]||null,createElement:t=>new N(t),addEventListener:(t,f)=>listeners[t]=f,documentElement:{requestFullscreen:async()=>{}},exitFullscreen:async()=>{}};
  return {ids,root,document,listeners};
 }
 function bus(){
  const all=[],messages=[];
  class BC{
   constructor(name){this.name=name;all.push(this)}
   postMessage(m){messages.push(cp(m));for(const b of all)if(b!==this&&b.name===this.name)Promise.resolve().then(()=>b.onmessage?.({data:cp(m)}))}
  }
  return {BC,messages};
 }
 function file(name,{bad=false,wait=null,size=32,format=/\.jpe?g$/i.test(name)?'jpg':'png'}={}){
  const magic=format==='jpg'?[255,216,255,0,0,0,0,0]:format==='pdf'?[37,80,68,70,45,0,0,0]:[137,80,78,71,13,10,26,10];
  return {name,size,bad,wait,format,slice(){return {arrayBuffer:async()=>new Uint8Array(magic).buffer}}};
 }
 function context(store,b,options={}){
  const d=dom(),flags={confirm:true,reads:0,writes:0,csv:null},listeners={};
  const localStorage={getItem(){flags.reads++;if(options.readError)throw Error('legacy blocked');return options.raw??null},setItem(){flags.writes++;throw Error('mock LS quota')}};
  class FR{readAsDataURL(f){this.result=f.format==='jpg'?JPG:IMG;Promise.resolve().then(()=>this.onload?.())}}
  class B{constructor(parts){flags.csv=parts.join('')}}
  const timers=new Map();let timerId=0;
  const oldCreate=d.document.createElement;d.document.createElement=t=>{const x=oldCreate(t);if(t==='a')x.click=()=>{};if(t==='img'&&options.decode)x.decode=options.decode;return x};
  const lock=options.lock||{request:async(_,opts,fn)=>fn({name:'mock-lock'})};
  const nav={locks:lock,storage:{estimate:options.estimate|| (async()=>({quota:10**10,usage:0}))}};
  const env={document:d.document,location:{search:options.audience?'?audience=1':'',pathname:'/'},URLSearchParams:class{constructor(s){this.s=s}has(k){return this.s.includes(k)}},navigator:nav,indexedDB:store.api,localStorage,BroadcastChannel:b.BC,window:{open:()=>({}),addEventListener:(t,f)=>listeners[t]=f},confirm:()=>flags.confirm,FileReader:FR,createImageBitmap:async f=>{if(f.wait)await f.wait;if(f.bad)throw Error('mock decode failure');return {width:1600,height:900,close(){}}},Blob:B,URL:{createObjectURL:()=> 'blob:mock',revokeObjectURL(){}},setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id},clearTimeout:id=>timers.delete(id),setInterval:()=>1};
  new Function(...Object.keys(env),appSrc)(...Object.values(env));
  const btn=t=>d.root.querySelectorAll('button').find(n=>n.textContent===t);
  const click=async t=>{const x=btn(t);assert(x,'button missing: '+t);assert(!x.disabled,'button disabled: '+t);x.onclick();await flush()};
  const input=async(id,v)=>{d.ids[id].value=v;d.ids[id].onchange?.({target:d.ids[id]});await flush()};
  const upload=async files=>{d.ids.upload.onchange({target:{files}});await flush(2000)};
  return {...d,flags,btn,click,input,upload,listeners,timers};
 }
 const check=async(id,fn)=>{try{await fn();out.push({id,result:'PASS'})}catch(e){out.push({id,result:'FAIL',error:e.message})}};
 const store=fakeDB(),b=bus(),legacy=C.defaults('legacy');legacy.players[0].scores=[5,0,5];legacy.answerMap={0:1};
 store.db.records.set('slides',[slide('old1'),slide('old2',JPG)]);
 const h=context(store,b,{raw:JSON.stringify(legacy)});await flush(200);
 const state=()=>store.db.records.get(C.STATE),deck=()=>store.db.records.get(C.DECK);
 const prior=()=>cp([state(),deck()]);
 await check('M01',async()=>{assert(h.ids.saveStatus,'host failed boot');eq(state().players.length,14,'14 default');eq(state().players[0].scores,[5,0,5],'migration scores');eq(state().answerMap,{0:1},'migration map');eq(state().points,[1,1,1],'legacy default points');assert(store.db.records.has('slides'),'legacy retained')});
 await check('M02',async()=>{await h.upload(Array.from({length:52},(_,i)=>file('slide'+(52-i)+'.png')));eq(deck().slides.length,52,'52 mock files');eq(deck().slides.slice(0,3).map(x=>x.name),['slide1.png','slide2.png','slide3.png'],'natural sort');eq(state().players[0].scores,[5,0,5],'score preserved');eq(state().answerMap,{},'approved mapping reset');assert(h.ids.importLabel.textContent.includes('52장 등록 완료'),'completion')});
 await check('M03',async()=>{const before=prior();await h.upload([file('bad.txt')]);eq(prior(),before,'invalid file preserves');assert(h.ids.importLabel.textContent.includes('실패'),'error label')});
 await check('M04',async()=>{const before=prior();await h.upload([file('bad.png',{bad:true})]);eq(prior(),before,'decode failure preserves');assert(h.ids.importLabel.textContent.includes('실패'),'error label')});
 await check('M05',async()=>{const before=prior();await h.upload([file('deck.pdf',{format:'pdf'}),file('1.png')]);eq(prior(),before,'mixed files rejected')});
 await check('M06',async()=>{let release;const wait=new Promise(r=>release=r);h.ids.upload.onchange({target:{files:[file('slow.png',{wait})]}});await flush();assert(h.ids.upload.disabled,'input locked');h.ids.upload.onchange({target:{files:[file('ignored.png')]}});release();await flush(200);eq(deck().slides.map(x=>x.name),['slow.png'],'second upload ignored');assert(!h.ids.upload.disabled,'input unlocked')});
 await check('M07',async()=>{const before=prior();store.db.failNext();await h.upload([file('fail.png')]);eq(prior(),before,'IDB failure atomic');assert(h.ids.importLabel.textContent.includes('저장 실패')&&!h.ids.importLabel.textContent.includes('등록 완료'),'no false completion');assert(h.ids.saveStatus.textContent.includes('저장 실패'),'persistent save error')});
 await check('M08',async()=>{const scores=cp(state().players);await h.upload([file('one.png'),file('two.jpg')]);eq(state().deckId,deck().id,'atomic deck/state version');eq(state().players,scores,'scores unchanged');eq(h.flags.writes,0,'no LS writes even when setItem would fail');const recovered=await C.boot(store.db,()=>{throw Error('LS inaccessible')});eq(recovered.state,state(),'authoritative IDB recovery');eq(recovered.deck,deck(),'coherent deck recovery')});
 await check('M09',async()=>{const s=C.defaults('d');s.players=s.players.slice(0,4);s.players[0].scores=[5,0,0];s.players[1].scores=[5,0,0];s.players[2].scores=[2,0,0];s.players[3].scores=[2,0,0];const r=C.rank(s.players);eq(r.map(p=>[p.id,p.total,p.rank]),[[1,5,1],[2,5,1],[3,2,3],[4,2,3]],'tie ranks');eq(C.topRows(r).length,4,'third-person tie included')});
 await check('M10',async()=>{await h.input('game',1);h.ids.points.value='1.5';await h.click('+ 점수');eq(state().players[0].scores[1],0,'fraction refused');h.ids.points.value='1001';await h.click('+ 점수');eq(state().players[0].scores[1],0,'1001 refused');h.ids.points.value='7';await h.click('배점 저장');await h.click('+ 점수');eq(state().players[0].scores,[5,7,5],'G2 score');await h.click('−');await h.click('−');eq(state().players[0].scores[1],0,'zero floor');await h.click('마지막 점수 실행 취소');eq(state().players[0].scores[1],7,'undo last change');await h.input('game',0);eq(h.ids.points.value,'1','per-game points');await h.input('game',1);eq(h.ids.points.value,'7','persisted points');const s=C.defaults('d');s.players[0].scores=[Number.MAX_SAFE_INTEGER,0,0];let rejected=false;try{C.adjust(s,1,1,1)}catch{rejected=true}assert(rejected,'unsafe score rejected')});
 await check('M11',async()=>{const s=C.defaults('d');s.players[0].name='＝1+1';s.players[1].name='\t=1+1';s.players[2].name='가, "나"';const csv=C.csv(s);assert(csv.charCodeAt(0)===0xfeff,'BOM');assert(csv.includes("\"'＝1+1\"")&&csv.includes("\"'=1+1\""),'formula prefixes guarded');assert(csv.includes('"가, ""나"""'),'quotes');await h.click('CSV 저장');assert(h.flags.csv?.includes('총점'),'CSV actual handler')});
 await check('M12',async()=>{const a=context(store,b,{audience:true});await flush(120);assert(!a.ids.saveStatus,'no host UI');assert(a.root.children[0].children.some(x=>x.textContent.includes('하루')),'audience wait');const messages=b.messages.slice();const before=messages.filter(m=>m.type==='public').length;h.ids.mapping.value='1';await h.click('연결 저장');eq(b.messages.filter(m=>m.type==='public').length,before,'mapping not broadcast');await h.click('준비 슬라이드 송출');const m=b.messages.filter(m=>m.type==='public').at(-1);eq(Object.keys(m.payload).sort(),['data','fit','mode'],'only public image');assert(!JSON.stringify(m).includes('players')&&!JSON.stringify(m).includes('answerMap'),'no private state');await h.click('다음 준비 ▶');const count=b.messages.filter(m=>m.type==='public').length;await h.click('준비 슬라이드 송출');eq(b.messages.filter(m=>m.type==='public').length,count,'mapped answer blocked');await h.click('◀ 이전 준비');await h.click('연결된 정답 공개');eq(b.messages.filter(m=>m.type==='public').at(-1).payload.data,JPG,'explicit answer');await h.click('전체 순위 공개');const snap=cp(b.messages.filter(m=>m.type==='public').at(-1).payload);await h.click('+ 점수');eq(b.messages.filter(m=>m.type==='public').at(-1).payload,snap,'ranking snapshot frozen');context(store,b,{audience:true});await flush(140);eq(b.messages.filter(m=>m.type==='public').at(-1).payload.mode,'wait','reconnect forces wait')});
 await check('X01',async()=>{const before=prior();const second=context(store,b,{lock:{request:async(_,__,fn)=>fn(null)}});await flush();assert(!second.ids.saveStatus,'second host blocked');eq(prior(),before,'second host no write')});
 await check('X02',async()=>{const isolated=fakeDB();let refused=false;try{await C.boot(isolated.db,()=>'{broken')}catch{refused=true}assert(refused&&!isolated.db.records.has(C.STATE),'malformed legacy not overwritten');isolated.db.records.set(C.STATE,C.defaults('wrong'));refused=false;try{await C.boot(isolated.db,()=>null)}catch{refused=true}assert(refused,'half state not initialized')});
 await check('X03',async()=>{const before=prior();const stale=C.clone(state()),next=C.clone(state());stale.rev-=1;let refused=false;try{await C.commit(store.db,stale,next,null,deck())}catch{refused=true}assert(refused,'revision compare-and-swap');eq(prior(),before,'stale writer not stored')});
 await check('X04',async()=>{const before=prior();h.flags.confirm=false;await h.upload([file('cancel.png')]);h.flags.confirm=true;eq(prior(),before,'replacement cancel');let release;const wait=new Promise(r=>release=r);h.ids.upload.onchange({target:{files:[file('slow.png',{wait})]}});await flush();await h.click('변환 취소').catch(()=>{h.ids.cancelImport.onclick()});release();await flush(200);eq(prior(),before,'conversion cancel')});
 await check('X05',async()=>{const before=prior();store.db.failNext();await h.click('+ 점수');eq(prior(),before,'score commit failure no change');assert(h.ids.saveStatus.textContent.includes('저장 실패'),'score error persistent');assert(b.messages.filter(m=>m.type==='public').at(-1).payload.mode==='wait','failure safe TV')});
 await check('X06',async()=>{const s=C.defaults('d');s.players[0].scores=[1,2,3];C.resize(s,1);eq(s.players[0].scores,[1,2,3],'resize retains existing');let refused=false;try{C.undo(s)}catch{refused=true}assert(refused,'barrier undo rejected');C.reset(s);eq(s.players[0].scores,[0,0,0],'reset')});
 await check('X07',async()=>{let rejected=false;try{C.checkInput([file('huge.png',{size:C.LIMITS.imageBytes+1})])}catch{rejected=true}assert(rejected,'file bound');rejected=false;try{C.checkPixels(8192,8192)}catch{rejected=true}assert(rejected,'pixel bound')});
 await check('X08',async()=>{const h2=context(store,b,{audience:true});await flush(120);assert(!h2.ids.saveStatus,'audience has no writer');await h.click('◀ 이전 준비');await h.click('준비 슬라이드 송출');assert(h.ids.connection.textContent.includes('수신 확인'),'image ACK');eq(state().index,0,'last sent question persisted');const restored=await C.boot(store.db,()=>null);eq(restored.state.index,0,'restore selected question')});
 await check('X09',async()=>{const isolated=fakeDB();isolated.db.records.set('slides',[slide('orphan')]);let refused=false;try{await C.boot(isolated.db,()=>null)}catch{refused=true}assert(refused&&!isolated.db.records.has(C.STATE),'legacy slides without state blocked')});
 await check('X10',async()=>{const before=prior();h.ids.batchMap.value='1:2';await h.click('일괄 연결 검토·적용');eq(state().answerMap,{0:1},'batch apply');h.flags.confirm=false;h.ids.batchMap.value='2:1';await h.click('일괄 연결 검토·적용');h.flags.confirm=true;eq(state().answerMap,{0:1},'batch cancel');assert(deck().id===before[1].id,'deck unchanged');await h.click('TOP 3 시작 (3→2→1)');let pub=b.messages.filter(m=>m.type==='public').at(-1).payload;assert(pub.top&&pub.rows.every(x=>x.rank>=3),'rank3 only');await h.click('다음 등수 공개');pub=b.messages.filter(m=>m.type==='public').at(-1).payload;assert(pub.rows.every(x=>x.rank>=2),'rank2 step');await h.click('TOP 3 전체 공개');pub=b.messages.filter(m=>m.type==='public').at(-1).payload;eq(pub.rows,C.projection('ranking',state().fit,{top:true,rows:C.topRows(C.rank(state().players))}).rows,'skip all')});
 await check('D05',async()=>{
  const before=prior();h.flags.confirm=true;h.ids.batchMap.value='1:2\n2:1';await h.click('일괄 연결 검토·적용');eq(prior(),before,'cyclic batch rejected');
  assert(h.ids.status.textContent.includes('역할 중복'),'batch error explained');
  await h.click('다음 준비 ▶');h.ids.mapping.value='0';await h.click('연결 저장');eq(prior(),before,'manual cycle rejected');await h.click('◀ 이전 준비');
  let rejected=false;try{C.validateMap({0:1,1:2},3)}catch{rejected=true}assert(rejected,'role overlap rejected');C.validateMap({0:2,1:2},3);
 });
 await check('D06',async()=>{
  const isolated=fakeDB(),v=C.defaults('legacy'),bad=[slide('bad','data:image/png;base64,A')];isolated.db.records.set('slides',bad);
  let refused=false;try{await C.boot(isolated.db,()=>JSON.stringify(v))}catch{refused=true}
  assert(refused&&!isolated.db.records.has(C.STATE),'invalid base64 migration blocked');eq(isolated.db.records.get('slides'),bad,'original retained');
  assert(!C.safeImage('data:image/png;base64,AAAA')&&!C.safeImage('data:image/jpeg;base64,'+IMG.split(',')[1]),'wrong signatures');
  assert(!C.safeImage('data:image/png;base64,A===')&&!C.safeImage(JPG.slice(0,-3)+'R==')&&!C.safeImage(IMG+'\n'),'invalid padding bits or trailing newline');
 });
 await check('D07',async()=>{
  const before=state().players[0].scores[state().game],input=h.ids.players.querySelectorAll('input')[0],plus=h.btn('+ 점수'),points=state().points[state().game];
  input.value='가상 이름';input.onchange();assert(!plus.disabled,'score target stays enabled during blur save');plus.onclick();await flush(300);
  eq(state().players[0].name,'가상 이름','name saved');eq(state().players[0].scores[state().game],before+points,'immediate score exactly once');
  const beforeFail=prior(),input2=h.ids.players.querySelectorAll('input')[0],plus2=h.btn('+ 점수');store.db.failNext();input2.value='실패 이름';input2.onchange();plus2.onclick();await flush(300);eq(prior(),beforeFail,'failed name cancels queued score');assert(h.ids.status.textContent.includes('미반영'),'explicit non-applied notice');
 });
 await check('D09',async()=>{
  const s=C.defaults('d');s.players[0].name='\u0000=1+1';s.players[1].name='\u0085\u001b＠1';s.players[2].name='한\u0007글, "이름"';const c=C.csv(s);
  assert(!/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(c),'C0/C1 removed');assert(c.includes("\"'=1+1\"")&&c.includes("\"'＠1\""),'control-prefixed formulas escaped');assert(c.includes('"한글, ""이름"""'),'Korean and quotes preserved');
 });
 await check('D06b',async()=>{
  const isolated=fakeDB(),v=C.defaults('legacy');isolated.db.records.set('slides',[slide('valid header')]);const before=cp(isolated.db.records.get('slides'));
  const bad=context(isolated,bus(),{raw:JSON.stringify(v),decode:async()=>{throw Error('mock corrupt image payload')}});await flush(300);
  assert(!bad.ids.saveStatus&&!isolated.db.records.has(C.STATE),'decoder failure blocks migration');eq(isolated.db.records.get('slides'),before,'legacy preserved');
  const fresh=fakeDB(),c=context(fresh,bus(),{decode:async()=>{throw Error('mock output decode failure')}});await flush(200);const prev=cp([fresh.db.records.get(C.STATE),fresh.db.records.get(C.DECK)]);await c.upload([file('bad.png')]);eq([fresh.db.records.get(C.STATE),fresh.db.records.get(C.DECK)],prev,'output decode failure prevents commit');
 });
 await check('Q08',async()=>{
  const isolated=fakeDB(),c=context(isolated,bus(),{estimate:()=>new Promise(()=>{})});await flush(200);const before=cp([isolated.db.records.get(C.STATE),isolated.db.records.get(C.DECK)]);
  c.ids.upload.onchange({target:{files:[file('wait.png')]}});await flush(300);assert(c.ids.importLabel.textContent.includes('저장 공간'),'estimate phase visible');
  const timeout=[...c.timers.values()].find(x=>x.ms===C.LIMITS.estimateMs);assert(timeout,'estimate watchdog installed');timeout.fn();await flush(200);
  eq([isolated.db.records.get(C.STATE),isolated.db.records.get(C.DECK)],before,'estimate timeout preserves data');assert(c.ids.importLabel.textContent.includes('시간 초과')&&!c.ids.upload.disabled,'timeout clear and retry possible');
 });
 await check('Q08b',async()=>{
  // Drive the exact write watchdog with a manual clock; do not resolve until abort is observed.
  const timers=new Map();let count=0;
  const core2=new Function('setTimeout','clearTimeout',coreSrc+';return globalThis.HaruCore')((fn,ms)=>{timers.set(++count,{fn,ms});return count},id=>timers.delete(id));
  const t={objectStore:()=>({get:()=>({})}),abort(){this.abortRequested=true}};
  let outcome='pending';const pending=core2.writeDB({transaction:()=>t},null,core2.defaults('d'),null).then(()=>outcome='success',e=>outcome=e.message);
  const timeout=[...timers.values()].find(x=>x.ms===core2.LIMITS.writeMs);assert(timeout,'write watchdog');timeout.fn();await flush();
  assert(t.abortRequested&&outcome==='pending','request abort without pretending transaction finished');
  t.onabort();await pending;assert(outcome.includes('시간 초과')&&timers.size===0,'abort outcome confirmed');
  globalThis.HaruCore=C;
 });
 await check('K01',async()=>{
 const a=context(store,b,{audience:true});await flush(200);const before=prior(),count=b.messages.filter(m=>m.type==='public').length;
 h.ids.keyword.value='가상 키워드';await flush();eq(b.messages.filter(m=>m.type==='public').length,count,'draft private');
 await h.click('키워드 공개');const msg=b.messages.filter(m=>m.type==='public').at(-1);eq(msg.payload,{mode:'keyword',fit:'contain',text:'가상 키워드'},'keyword-only packet');
 eq(a.root.children[0].children[0].textContent,'가상 키워드','keyword-only DOM');eq(prior(),before,'no storage mutation');
 h.ids.keyword.value=' ';await h.click('키워드 공개');eq(b.messages.filter(m=>m.type==='public').at(-1).payload,msg.payload,'blank rejected');
 h.ids.keyword.value='새 키워드';await h.click('키워드 공개');eq(a.root.children[0].children[0].textContent,'새 키워드','replace keyword');
 await h.click('TV 대기');eq(b.messages.filter(m=>m.type==='public').at(-1).payload.mode,'wait','return to wait');
 assert(!C.validProjection({mode:'keyword',fit:'contain',text:'x'.repeat(61)}),'length check');
 });
 await check('D08',async()=>{
  const before=prior();h.listeners.pagehide();h.listeners.pageshow({persisted:true});
  assert(h.root.children[0].children.some(x=>x.textContent.includes('재시작 필요')),'explicit restart 안내');eq(prior(),before,'page restore no write');
 });
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'..');run(fs.readFileSync(path.join(dir,'event-core.js'),'utf8'),fs.readFileSync(path.join(dir,'event-app.js'),'utf8')).then(r=>{console.table(r);if(r.some(x=>x.result!=='PASS'))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1})}}
