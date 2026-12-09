import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={DRIVE_ENABLED:'TRUE',PROJECT_NAME:'P',WORKING_MEMBER:'',PROJECT_KEYWORDS:'pilot',REPORT_FOLDER_ID:'reports'},stored=[],calls=[],logs=[];
const ctx=vm.createContext({console,Date,Session:{getEffectiveUser:()=>({getEmail:()=>'me@example.com'})},ScriptApp:{getOAuthToken:()=>'mock-token'},Utilities:{sleep(){},formatDate:d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}});
for(const f of ['Code.gs','ProjectInput.gs','DriveInput.gs'])vm.runInContext(fs.readFileSync('apps-script/'+f,'utf8'),ctx);
ctx.cfg=()=>c;ctx.dataProjectName=()=>'WBS';ctx.rows=()=>stored;ctx.book=()=>({getId:()=>'workbook'});ctx.log=(...x)=>logs.push(x);ctx.locked=f=>f();ctx.addWork=(...r)=>stored.push(r);
const known=(self=true)=>({user:{knownUser:{isCurrentUser:self}}});
const act=(id,t,kind='edit',self=true)=>({actors:[known(self)],targets:[{driveItem:{name:'items/'+id}}],timestamp:t,actions:[{detail:{[kind]:{}}}]});
const files={root:{id:'root',name:'My Drive'},shared:{id:'shared',name:'Company'},proj:{id:'proj',name:'PILOT Project',parents:['shared']},a:{id:'a',name:'pilot 設計',mimeType:'application/vnd.google-apps.document',parents:['root']},b:{id:'b',name:'명세.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',parents:['proj']},other:{id:'other',name:'other',mimeType:'application/pdf',parents:['root']},image:{id:'image',name:'pilot.png',mimeType:'image/png',parents:['root']},reports:{id:'reports',name:'pilot 보고서',parents:['root']},auto:{id:'auto',name:'pilot 자동 보고서',mimeType:'application/pdf',parents:['reports']},workbook:{id:'workbook',name:'pilot 업무',mimeType:'application/vnd.google-apps.spreadsheet',parents:['root']}};
const lo='2026-11-23T09:00:00Z',hi='2026-11-24T09:00:00Z';let fail=false,retries=0;
ctx.UrlFetchApp={fetch(url,opts){calls.push([url,opts]);let data;
 if(fail)return {getResponseCode:()=>403,getContentText:()=>'denied'};
 if(url.includes('/drives?'))data={drives:[{id:'shared'}]};
 else if(url.includes('/files/')){const id=decodeURIComponent(url.split('/files/')[1].split('?')[0]);data=files[id];assert.ok(data,id);assert.ok(url.includes('supportsAllDrives=true')||id==='root');}
 else{const q=JSON.parse(opts.payload);assert.ok(q.consolidationStrategy.none);assert.match(q.filter,/time >=/);assert.match(q.filter,/time </);
  if(q.ancestorName==='items/root'&&!q.pageToken)data={activities:[act('a',lo),act('a','2026-11-23T10:00:00Z','comment'),act('a',hi),act('a','2026-11-23T08:59:59Z'),act('other',lo),act('image',lo),act('auto',lo),act('workbook',lo)],nextPageToken:'next'};
  else if(q.pageToken)data={activities:[act('a','2026-11-24T00:00:00Z'),act('b',lo,'edit',false)]};
  else data={activities:[act('b',lo),{...act('b',lo),actors:[known(),known(false)],actions:[{detail:{edit:{}},actor:known(false)}]}]};
 }
 return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(data)};
}};
const window=ctx.dailyCollectionWindow('2026-11-24');assert.equal(ctx.collectDrive('2026-11-24','2026-11-24',window),3);
assert.deepEqual(stored.map(r=>[r[1],r[2],r[5]]),[['2026-11-23','Google Drive','pilot 設計'],['2026-11-23','Google Drive','명세.xlsx'],['2026-11-24','Google Drive','pilot 設計']]);
assert.equal(stored[0][3],'편집·댓글');assert.equal(stored[0][7],0);assert.equal(stored[0][9],'WBS');assert.match(stored[0][8],/drive.google.com/);
assert.equal(ctx.collectDrive('2026-11-24','2026-11-24',window),0);assert.equal(stored.length,3);
// A collaborator's action in an activity also involving self must not be attributed to self.
assert.equal(ctx.driveInputActions({...act('a',lo),actors:[known(),known(false)]},ctx.collectionBounds('2026-11-24','2026-11-24',window)).length,0);
// Action-level self and target override aggregate actor/target values.
assert.equal(ctx.driveInputActions({...act('a',lo),actors:[known(false)],actions:[{actor:known(),target:{driveItem:{name:'items/b'}},detail:{create:{}},timestamp:lo}]},ctx.collectionBounds('2026-11-24','2026-11-24',window))[0].id,'b');
const bounds=ctx.collectionBounds('2026-11-24','2026-11-24',window);
const span=act('a',lo);delete span.timestamp;span.timeRange={startTime:lo,endTime:hi};
assert.equal(ctx.driveInputActions(span,bounds)[0].when.getTime(),window.endMs-1);
assert.equal(ctx.driveInputActions({...span,timeRange:{startTime:'2026-11-23T08:00:00Z',endTime:lo}},bounds).length,0);
assert.equal(ctx.driveInputActions({...act('a',lo),actions:[{actor:{anonymous:{}},detail:{edit:{}}}]},bounds).length,0);
c.DRIVE_MAX_ACTIVITIES='1';stored.length=0;assert.throws(()=>ctx.collectDrive('2026-11-24','2026-11-24',window),/상한 초과/);assert.equal(stored.length,0);delete c.DRIVE_MAX_ACTIVITIES;
fail=true;assert.throws(()=>ctx.collectDrive('2026-11-24','2026-11-24',window),/HTTP 403/);assert.equal(stored.length,0);fail=false;
const original=ctx.UrlFetchApp.fetch;ctx.UrlFetchApp.fetch=(...args)=>{if(retries++<2)return {getResponseCode:()=>429,getContentText:()=>'quota'};return original(...args);};assert.ok(ctx.driveInputRoots(Date.now()).includes('shared'));assert.ok(retries>=3);ctx.UrlFetchApp.fetch=original;
// Existing collection path passes exactly the same daily window, only when enabled.
ctx.GmailApp={getAliases:()=>[],search:()=>[]};ctx.Session.getEffectiveUser=()=>({getEmail:()=>'me@example.com'});c.CALENDAR_IDS='';ctx.CalendarApp={getDefaultCalendar:()=>({getEvents:()=>[]})};let captured=0;ctx.collectDrive=(a,b,w)=>{assert.equal(w.startMs,window.startMs);captured++;};ctx.collect('2026-11-24','2026-11-24',window);assert.equal(captured,1);c.DRIVE_ENABLED='FALSE';ctx.collect('2026-11-24','2026-11-24',window);assert.equal(captured,1);
const manifest=JSON.parse(fs.readFileSync('apps-script/appsscript.json'));assert.ok(manifest.oauthScopes.includes('https://www.googleapis.com/auth/drive.activity.readonly'));
// A shared drive appearing on a later list page must also be queried.
const fetchBefore=ctx.UrlFetchApp.fetch;ctx.UrlFetchApp.fetch=(url,opts)=>{
 if(url.includes('/drives?')){const data=url.includes('pageToken=tail')?{drives:[{id:'shared2'}]}:{drives:[{id:'shared'}],nextPageToken:'tail'};return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(data)};}
 return fetchBefore(url,opts);
};assert.deepEqual(Array.from(ctx.driveInputRoots(Date.now())),['root','shared','shared2']);ctx.UrlFetchApp.fetch=fetchBefore;
console.log('PASS: Drive roots/pagination, self-only action attribution, filename/ancestor matching, cutoff/original day, document filtering, automation exclusions, dedup, staging on limits/API failure, retry and daily integration');
