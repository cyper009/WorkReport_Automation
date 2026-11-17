import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const manifest=JSON.parse(fs.readFileSync('apps-script/appsscript.json','utf8'));
const services=manifest.dependencies.enabledAdvancedServices;
assert.equal(new Set(services.map(x=>x.userSymbol)).size,services.length);
assert.equal(services.find(x=>x.userSymbol==='Drive').version,'v3');
assert.equal(services.find(x=>x.userSymbol==='Chat').version,'v1');
assert(manifest.oauthScopes.includes('https://www.googleapis.com/auth/script.send_mail'));
assert(manifest.oauthScopes.includes('https://www.googleapis.com/auth/chat.messages.readonly'));
assert(!manifest.oauthScopes.includes('https://www.googleapis.com/auth/chat.messages'));
const ctx=vm.createContext({console,Date,Utilities:{formatDate(d){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);},sleep(){}}});
for(const f of ['Code.gs','Wbs.gs','ChatInput.gs','ProjectInput.gs'])vm.runInContext(fs.readFileSync('apps-script/'+f,'utf8'),ctx);
const settings={CHAT_SPACE_IDS:'spaces/AAAA,spaces/AAAA',CHAT_MAX_MESSAGES:'10'},work=[],events=[];let calls=[];
ctx.cfg=()=>settings;ctx.rows=()=>work;ctx.log=(...x)=>events.push(x);ctx.addWork=(...x)=>work.push(x);
ctx.projectInputRules=()=>[{project:"Pilot",emails:[],titles:["dy파워","pilot"]}];let props={};ctx.PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k]??null})};
const message=(id,createTime,text)=>({name:'spaces/AAAA/messages/'+id,createTime,text,sender:{name:'users/123'},thread:{name:'spaces/AAAA/threads/T'}});
ctx.Chat={Spaces:{get:n=>({name:n,displayName:'DY파워',spaceUri:'https://chat.google.com/room/AAAA'}),Messages:{list(n,o){calls.push(o);return o.pageToken?{messages:[message('B','2026-11-17T10:00:00Z','설계 검토'),message('empty','2026-11-17T10:00:00Z','')]}:{messages:[message('A','2026-11-16T15:00:00Z','일 시작'),message('old','2026-11-16T14:59:59.999Z','이전일'),{...message('gone','2026-11-17T10:00:00Z','삭제'),deleteTime:'2026-11-17T11:00:00Z'}],nextPageToken:'next'};}}}};
assert(ctx.chatDateFilter('2026-11-17','2026-11-17').includes('2026-11-16T14:59:59.999Z'));
assert.throws(()=>ctx.chatSpaceNames({CHAT_SPACE_IDS:'https://chat.google.com/room/AAAA'}));
assert.equal(ctx.collectChat('2026-11-17','2026-11-17'),2);assert.equal(work.length,2);assert.equal(work[0][1],'2026-11-17');assert.equal(work[0][2],'Google Chat');assert.equal(work[0][4],'users/123');assert.equal(calls[1].pageToken,'next');assert.equal(calls[0].filter,calls[1].filter);
assert.equal(ctx.collectChat('2026-11-17','2026-11-17'),0); // persisted message resource name dedup
work.length=0;settings.CHAT_MAX_MESSAGES='1';assert.throws(()=>ctx.collectChat('2026-11-17','2026-11-17'),/상한/);assert.equal(work.length,1);settings.CHAT_MAX_MESSAGES='10';assert.equal(ctx.collectChat('2026-11-17','2026-11-17'),1);
ctx.Chat.Spaces.get=()=>{throw Error('403 PERMISSION_DENIED');};assert.throws(()=>ctx.collectChat('2026-11-17','2026-11-17'),/403/);assert.equal(events.at(-1)[0],'Chat 수집 오류');
// Missing Script Property and missing Sheet key must discover all spaces (including pagination).
delete settings.CHAT_SPACE_IDS;work.length=0;calls=[];let spaceCalls=[];
ctx.Chat.Spaces.list=o=>{spaceCalls.push(o);return o.pageToken?{spaces:[{name:'spaces/BBBB',displayName:'Pilot P2',spaceType:'DIRECT_MESSAGE'},{name:'spaces/AAAA'}]}:{spaces:[{name:'spaces/AAAA',displayName:'Pilot'}],nextPageToken:'spaces-next'};};
ctx.Chat.Spaces.Messages.list=(n,o)=>{calls.push({n,...o});return {messages:[{...message(n.endsWith('AAAA')?'all-A':'all-B','2026-11-17T10:00:00Z','업무'),name:n+'/messages/1'}]};};
assert.equal(ctx.collectChat('2026-11-17','2026-11-17'),2);assert.equal(spaceCalls.length,2);assert.equal(spaceCalls[1].pageToken,'spaces-next');assert.equal(calls.length,2);assert.equal(ctx.collectChat('2026-11-17','2026-11-17'),0);
// Whitespace IDs also select all. Explicit SELECTED prevents accidental fallback.
settings.CHAT_SPACE_IDS='  , ';assert.equal(ctx.chatSpaceNames(ctx.chatInputConfig()).length,0);
settings.CHAT_SCOPE='SELECTED';assert.throws(()=>ctx.chatSpaceNames(ctx.chatInputConfig()),/SELECTED/);
props={CHAT_SPACE_IDS:'spaces/PROPERTY'};assert.equal(ctx.chatSpaceNames(ctx.chatInputConfig())[0],'spaces/PROPERTY');
settings.CHAT_SPACE_IDS='spaces/SHEET';props={CHAT_SPACE_IDS:'  '};assert.equal(ctx.chatSpaceNames(ctx.chatInputConfig())[0],'spaces/SHEET');
props={CHAT_SCOPE:'ALL_JOINED',CHAT_SPACE_IDS:'spaces/PROPERTY'};assert.equal(ctx.chatSpaceNames(ctx.chatInputConfig()).length,0);
props={CHAT_SCOPE:'INVALID'};assert.throws(()=>ctx.chatInputConfig(),/CHAT_SCOPE/);
props={};settings.CHAT_SCOPE='AUTO';delete settings.CHAT_SPACE_IDS;
ctx.Chat.Spaces.list=()=>({});assert.equal(ctx.collectChat('2026-11-17','2026-11-17'),0);
console.log('PASS: manifest, scopes, KST, pagination, dedup, limits, API error; missing/blank IDs=all joined, paginated space discovery, DM, property precedence, explicit modes, empty account');
