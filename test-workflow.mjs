import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
let clock='2026-11-27T04:00:00Z';
class ClockDate extends Date {constructor(...args){super(...(args.length?args:[clock]));}}
const settings={PROJECT_NAME:'PROJECT_A',NOTIFY_EMAILS:'manager@example.com',ADMIN_EMAIL:'admin@example.com',WEEKLY_TEMPLATE_ID:'weekly',REPORT_FOLDER_ID:'folder'};
const data={'휴일':[['2026-11-27','금요일 휴무'],['2026-11-30','월말 휴무']],분류:[['task','PROJECT_A','IX.1 | 구현(1)','','row1']],업무:[],보고서:[]};
const props={},sent=[],calls=[],logs=[];
let uncertain=false;
const ui={ButtonSet:{OK_CANCEL:1},Button:{OK:1},prompt:()=>({getSelectedButton:()=>1,getResponseText:()=>ui.answer}),alert:()=>{}};
const ctx=vm.createContext({console,Date:ClockDate,Utilities:{
 formatDate(d,tz,fmt){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));if(fmt==='yyyy-MM-dd')return `${p.year}-${p.month}-${p.day}`;if(fmt==='u')return String({Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7}[new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short'}).format(d)]);if(fmt==='HHmm')return p.hour+p.minute;return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;},getUuid:()=>String(calls.length)
},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty(k,v){props[k]=v;}})},MailApp:{sendEmail(m){sent.push(m);if(uncertain)throw Error('uncertain remote result');}},SpreadsheetApp:{getUi:()=>ui},Session:{getActiveUser:()=>({getEmail:()=>'admin@example.com'})}});
for(const file of ['Code.gs','ProjectInput.gs','Workflow.gs','WorkflowDocs.gs'])vm.runInContext(fs.readFileSync('apps-script/'+file,'utf8'),ctx);
const installedDocFunction=ctx.createWorkflowDocument;ctx.createWorkflowDocument=undefined;assert.throws(()=>ctx.periodReportJob('WEEKLY','2026-11-19','missing-file',new ClockDate()),/필수 파일 WorkflowDocs.gs/);ctx.createWorkflowDocument=installedDocFunction;
assert.throws(()=>ctx.setupWorkflow(),/필수 파일 WorkbookSetup.gs/);
ctx.cfg=()=>settings;ctx.rows=n=>data[n]||[];ctx.append=(n,r)=>data[n].push(r);ctx.log=(...x)=>logs.push(x);ctx.locked=f=>f();ctx.requireAdmin=()=>{};
ctx.book=()=>({getUrl:()=>'https://example.com/sheet',getActiveSheet:()=>active});
ctx.tab=n=>n==='프로젝트 수신자'?null:n==='설정'?{getLastColumn:()=>3}:n==='프로젝트수신자'?{getLastRow:()=>(data[n]||[]).length+1,getRange:()=>({getValues:()=>data[n]||[]})}:{getRange:row=>({setValues:values=>{data[n][row-2]=values[0];}})};
ctx.taskDisplay=t=>t.replace(/\(\d+\)$/,'');ctx.taskCategoryMatches=(c,t)=>ctx.taskDisplay(c[2])===t;
ctx.snapshotTaskId=()=> 'row1';ctx.workRange=(a,b)=>data.업무.filter(r=>r[1]>=a&&r[1]<=b);
data.프로젝트수신자=[['Y','PROJECT_A','person@example.com','Project A']];assert.equal(ctx.projectInputRules().length,1);
data.프로젝트수신자.push(['Y','PROJECT_B','','Project B']);assert.throws(()=>ctx.projectInputRules(),/한 개만/);data.프로젝트수신자.pop();
function work(id,day,task='IX.1 | 구현',h=2,review='미검토',project='PROJECT_A'){return [id,day,'Gmail','수신','person','제목','',project,task,'수집 요약',h,0,'',review];}
assert.deepEqual(JSON.parse(JSON.stringify(ctx.weekPeriod('2026-11-26'))),{start:'2026-11-23',end:'2026-11-29'});
assert.deepEqual(JSON.parse(JSON.stringify(ctx.weeklyReportPeriod('2026-11-20',new ClockDate('2026-11-20T04:00:00Z')))),{start:'2026-11-13',end:'2026-11-20'});
data.휴일.push(['2026-11-13','전주 금요일 휴일']);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.weeklyReportPeriod('2026-11-20',new ClockDate('2026-11-20T04:00:00Z')))),{start:'2026-11-12',end:'2026-11-20'});
data.휴일.pop();
assert.deepEqual(JSON.parse(JSON.stringify(ctx.weeklyReportPeriod('2026-12-03',new ClockDate('2026-12-03T04:00:00Z')))),{start:'2026-11-26',end:'2026-12-03'});
assert.deepEqual(JSON.parse(JSON.stringify(ctx.weeklyReportPeriod('2026-11-18',new ClockDate('2026-11-20T04:00:00Z')))),{start:'2026-11-13',end:'2026-11-18'});
assert.deepEqual(JSON.parse(JSON.stringify(ctx.weeklyReportPeriod('2026-11-27',new ClockDate('2026-11-20T04:00:00Z')))),{start:'2026-11-13',end:'2026-11-20'});
for(let i=9;i<=13;i++)data.휴일.push(['2026-11-'+String(i).padStart(2,'0'),'전주 전체 휴무']);
assert.throws(()=>ctx.weeklyReportPeriod('2026-11-20',new ClockDate('2026-11-20T04:00:00Z')),/전주에 근무일이 없습니다/);
data.휴일.splice(-5);
assert.equal(ctx.lastWeekWorking('2026-11-26'),true);assert.equal(ctx.lastWeekWorking('2026-11-27'),false);
assert.equal(ctx.lastWorking('2026-11-26'),true);assert.equal(ctx.monthWeekLabel('2026-11-01'),'11월1주');
assert.equal(ctx.working('2026-11-28'),false);assert.equal(ctx.working('2026-11-29'),false);assert.equal(ctx.working('2026-12-01'),true);
data.휴일.push([new ClockDate('2026-12-25T00:00:00+09:00'),'날짜 셀'],[' 2026-12-24 ','공백 포함 텍스트']);
assert.equal(ctx.working('2026-12-25'),false);assert.equal(ctx.working('2026-12-24'),false);
data.업무=[work('yes','2026-11-25'),work('zero','2026-11-25',undefined,0),work('blank-task','2026-11-25',''),work('blank-hours','2026-11-25',undefined,''),work('text-hours','2026-11-25',undefined,'2'),work('future','2026-11-27'),work('other','2026-11-25',undefined,1,undefined,'PROJECT_B')];
assert.deepEqual(Array.from(ctx.reportWorkItems('2026-11-23','2026-11-29',new ClockDate('2026-11-26T04:00:00Z')),r=>r[0]),['yes','zero']);
// A single legacy name with the exact same business code remains reportable, without rewriting rows or ledger keys.
const savedWork=data.업무,savedCats=data.분류,savedProject=settings.PROJECT_NAME;
settings.PROJECT_NAME='KR0042-001_Project Factory';data.분류=[['task','KR0042-001_Project','IX.1 | 구현(1)','','row1']];data.업무=[work('old-name','2026-11-25',undefined,2,undefined,'KR0042-001_Project'),work('other-code','2026-11-25',undefined,1,undefined,'KR0042-002_Other'),work('incomplete','2026-11-25','',2,undefined,'KR0042-001_Project')];
const aliasResult=ctx.reportInputAnalysis('2026-11-01','2026-11-30',new ClockDate('2026-11-26T04:00:00Z'));assert.equal(aliasResult.included,1);assert.equal(aliasResult.excluded.project,1);assert.equal(aliasResult.excluded.task,1);assert.equal(aliasResult.items[0][7],settings.PROJECT_NAME);assert.equal(data.업무[0][7],'KR0042-001_Project');assert.equal(data.분류[0][1],'KR0042-001_Project');
data.분류.push(['other','KR0042-001_Another Revision','IX.2 | 작업','','row2']);assert.throws(()=>ctx.reportWorkItems('2026-11-01','2026-11-30',new ClockDate()),/이전 이름이 여러 개/);
data.업무=savedWork;data.분류=savedCats;settings.PROJECT_NAME=savedProject;
ctx.validateWorkflowItems([data.업무[0]]);assert.equal(ctx.workflowSnapshot([data.업무[0]])[0][10],'검토완료');
data.업무[0][13]='검토완료';ctx.validateWorkflowItems([data.업무[0]]);
ctx.registerApprovedTasks=entries=>calls.push(['sync',entries]);
let active={getName:()=>'업무',getSheetId:()=>1,getLastRow:()=>data.업무.length+1,getRange:(r,c)=>r===1?{getValue:()=>'수집시각'}:{getValues:()=>data.업무.map(v=>v.slice(0,6).concat(v.slice(7,13),[v[14]||'time']))},getActiveRangeList:()=>({getRanges:()=>[{getRow:()=>2,getLastRow:()=>2},{getRow:()=>2,getLastRow:()=>2}]})};
props.BOOK_ID='book';ctx.SpreadsheetApp.getActiveSpreadsheet=()=>({getId:()=>'book',getSheetByName:()=>active,getSelection:()=>({getActiveSheet:()=>active,getActiveRangeList:()=>active.getActiveRangeList()})});
ctx.applySelectedWork();assert.equal(calls.at(-1)[1].length,1);assert.equal(calls.at(-1)[1][0][0],'yes');
data.업무.push(work('over','2026-11-25',undefined,24));assert.throws(()=>ctx.validateWorkflowItems([data.업무[0]]),/24시간 초과/);data.업무.pop();
ctx.collect=(a,b)=>calls.push(['collect',a,b]);
ctx.dailyCollectionJob('2026-11-25','DAILY:test');ctx.dailyCollectionJob('2026-11-25','DAILY:test');
assert.equal(calls.filter(x=>x[0]==='collect').length,1);assert.equal(sent.length,1);assert.match(sent[0].subject,/PROJECT_A Project 일일 진행사항 Check/);assert.match(sent[0].body,/2026-11-25/);
uncertain=true;assert.throws(()=>ctx.dailyCollectionJob('2026-11-25','DAILY:uncertain'),/uncertain/);const count=sent.length;
assert.throws(()=>ctx.dailyCollectionJob('2026-11-25','DAILY:uncertain'),/발송 결과 확인/);assert.equal(sent.length,count);
uncertain=false;ui.answer='DAILY:uncertain,RETRY';ctx.resolveWorkflowMail();assert.equal(sent.length,count+1);assert.equal(ctx.workflowState('DAILY:uncertain').mail,'SENT');
const realDoc=ctx.createWorkflowDocument;
ctx.createWorkflowDocument=(type,period,items)=>{calls.push(['doc',type,items.length]);return 'https://example.com/document/'+calls.length;};
const now=new ClockDate('2026-11-26T04:00:00Z');ctx.periodReportJob('MONTHLY','2026-11-26','MONTHLY:test',now);ctx.periodReportJob('MONTHLY','2026-11-26','MONTHLY:test',now);
assert.equal(calls.filter(x=>x[0]==='doc').length,1);assert.match(sent.at(-1).subject,/月|월간보고/);assert.match(sent.at(-1).body,/Google Slides/);assert.equal(data.보고서.length,1);assert.equal(data.보고서[0][8],'SENT');
assert.deepEqual(Array.from(data.보고서[0].slice(2,4)),['2026-11-01','2026-11-30']);
// Weekly boundaries include the previous last working day and actual reference date.
data.업무=[work('before','2026-11-19'),work('start','2026-11-20'),work('weekend','2026-11-21'),work('end','2026-11-26'),work('after','2026-11-27')];
const weeklyDocs=[];
ctx.createWorkflowDocument=(type,period,items)=>{weeklyDocs.push({period:JSON.parse(JSON.stringify(period)),ids:Array.from(items,r=>r[0])});return 'https://example.com/weekly';};
uncertain=true;assert.throws(()=>ctx.periodReportJob('WEEKLY','2026-11-26','WEEKLY:period-test',now),/uncertain/);
assert.deepEqual(weeklyDocs[0],{period:{start:'2026-11-20',end:'2026-11-26'},ids:['start','weekend','end']});
uncertain=false;clock='2026-12-03T04:00:00Z';ui.answer='WEEKLY:period-test,RETRY';ctx.resolveWorkflowMail();
assert.equal(weeklyDocs.length,1);assert.deepEqual(Array.from(data.보고서.at(-1).slice(2,4)),['2026-11-20','2026-11-26']);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.workflowReportPeriod('WEEKLY','2026-11-26',new ClockDate(),{url:'legacy'}))),{start:'2026-11-23',end:'2026-11-29'});
settings.MONTHLY_TEMPLATE_ID='slides';settings.MONTHLY_DOC_TEMPLATE_ID='ignored';assert.equal(ctx.workflowTemplate('MONTHLY'),'slides');delete settings.MONTHLY_TEMPLATE_ID;assert.equal(ctx.workflowTemplate('MONTHLY'),undefined);
// Scheduler uses Korea time, weekly/monthly last working days, independent failures.
const realPeriodJob=ctx.periodReportJob;const jobs=[];ctx.periodReportJob=(type,s,key)=>jobs.push([type,s,key]);ctx.dailyCollectionJob=(s,key)=>jobs.push(['DAILY',s,key]);
clock='2026-11-26T03:59:00Z';ctx.workflowScheduler();assert.equal(jobs.length,0);
clock='2026-11-26T04:00:00Z';ctx.workflowScheduler();assert.deepEqual(jobs.map(j=>j[0]),['WEEKLY','MONTHLY']);
jobs.length=0;clock='2026-11-26T09:00:00Z';ctx.workflowScheduler();assert.deepEqual(jobs.map(j=>j[0]),['WEEKLY','MONTHLY','DAILY']);
jobs.length=0;clock='2026-11-27T09:00:00Z';ctx.workflowScheduler();assert.equal(jobs.length,0);
for(const d of ['2026-11-28','2026-11-29','2026-11-30']){clock=d+'T09:00:00Z';ctx.workflowScheduler();assert.equal(jobs.length,0,'휴무일 자동 수집/보고서/메일 중지: '+d);}
clock='2026-11-26T09:00:00Z';ctx.periodReportJob=()=>{throw Error('Docs permissions');};ctx.workflowScheduler();assert.equal(jobs.at(-1)[0],'DAILY');
// AI 요약: 12시에 보고서 작업보다 먼저 생성, 같은 보고서 키 사용. 보고서 생성 성공 후에만 해당 유형·기간 요약 삭제. OFF는 대기, 실패는 자동 재시도 없음.
jobs.length=0;ctx.periodReportJob=(type,s,key)=>jobs.push([type,s,key]);const realAiJob=ctx.aiSummaryJob;ctx.aiSummaryJob=(type,s,key)=>jobs.push(['AI:'+type,s,key]);
clock='2026-11-26T02:59:00Z';ctx.workflowScheduler();assert.equal(jobs.length,0);
clock='2026-11-26T03:00:00Z';ctx.workflowScheduler();assert.deepEqual(jobs.map(j=>j[0]),['AI:WEEKLY','AI:MONTHLY']);
jobs.length=0;clock='2026-11-26T04:00:00Z';ctx.workflowScheduler();assert.deepEqual(jobs.map(j=>j[0]),['AI:WEEKLY','AI:MONTHLY','WEEKLY','MONTHLY']);assert.equal(jobs[0][2],jobs[2][2]);assert.equal(jobs[1][2],jobs[3][2]);
jobs.length=0;clock='2026-11-27T03:00:00Z';ctx.workflowScheduler();assert.equal(jobs.length,0);ctx.aiSummaryJob=realAiJob;
const realItems=ctx.reportWorkItems,storeCalls=[];let aiProvider='OFF',storeFail=false;ctx.aiSettings=()=>({provider:aiProvider});ctx.reportWorkItems=()=>[work('ai','2026-12-01')];
ctx.storeAiSummaries=(type,period,items)=>{storeCalls.push([type,period.start,period.end,items.length]);if(storeFail)throw Error('AI HTTP 400 credit');return 2;};
const aiNow=new ClockDate('2026-12-31T03:00:00Z');ctx.aiSummaryJob('MONTHLY','2026-12-31','MONTHLY:2026-12',aiNow);assert.equal(storeCalls.length,0);assert.ok(!ctx.workflowState('AISUM:MONTHLY:2026-12').done,'OFF는 완료 처리하지 않음');
aiProvider='ANTHROPIC';ctx.aiSummaryJob('MONTHLY','2026-12-31','MONTHLY:2026-12',aiNow);ctx.aiSummaryJob('MONTHLY','2026-12-31','MONTHLY:2026-12',aiNow);
assert.deepEqual(JSON.parse(JSON.stringify(storeCalls)),[['MONTHLY','2026-12-01','2026-12-31',1]]);assert.equal(ctx.workflowState('AISUM:MONTHLY:2026-12').tasks,2);
ctx.saveWorkflowState('WEEKLY:done',{url:'https://example.com/w'});ctx.aiSummaryJob('WEEKLY','2026-12-31','WEEKLY:done',aiNow);assert.equal(storeCalls.length,1);assert.equal(ctx.workflowState('AISUM:WEEKLY:done').skipped,'REPORT_EXISTS');
storeFail=true;ctx.aiSummaryJob('WEEKLY','2026-12-31','WEEKLY:fail',aiNow);ctx.aiSummaryJob('WEEKLY','2026-12-31','WEEKLY:fail',aiNow);assert.equal(storeCalls.length,2,'실패 후 자동 재시도 없음');assert.match(ctx.workflowState('AISUM:WEEKLY:fail').error,/credit/);
const deleted=[];ctx.deleteStoredAiSummaries=(type,period)=>{deleted.push([type,period.start,period.end]);return 1;};ctx.periodReportJob=realPeriodJob;
ctx.createWorkflowDocument=()=>{throw Error('Docs blocked');};assert.throws(()=>ctx.periodReportJob('MONTHLY','2026-12-31','MONTHLY:del-fail',aiNow),/Docs blocked/);assert.equal(deleted.length,0,'생성 실패 시 요약 유지');
ctx.createWorkflowDocument=()=>'https://example.com/m';ctx.periodReportJob('MONTHLY','2026-12-31','MONTHLY:del',aiNow);assert.deepEqual(JSON.parse(JSON.stringify(deleted)),[['MONTHLY','2026-12-01','2026-12-31']]);
ctx.periodReportJob('MONTHLY','2026-12-31','MONTHLY:del',aiNow);assert.equal(deleted.length,1);
ctx.deleteStoredAiSummaries=()=>{throw Error('sheet busy');};ctx.periodReportJob('WEEKLY','2026-12-31','WEEKLY:del-error',aiNow);assert.equal(ctx.workflowState('WEEKLY:del-error').url,'https://example.com/m');
for(const k of ['aiSettings','storeAiSummaries','deleteStoredAiSummaries'])delete ctx[k];ctx.reportWorkItems=realItems;
// Manual row input checks Project, task, date and hours before writes.
ctx.imageSelectedTask=(p,k)=>{assert.equal(k,'task');return data.분류[0];};
const p={date:'2026-11-25',project:'PROJECT_A',taskKey:'task',title:'수동업무',summary:'요약',hours:'1.5'};
ctx.saveManualWork(p);assert.equal(data.업무.at(-1).length,13);assert.equal(data.업무.at(-1)[9],1.5);assert.ok(data.업무.at(-1)[12] instanceof Date);
const withoutProject={...p};delete withoutProject.project;ctx.saveManualWork(withoutProject);assert.equal(data.업무.at(-1)[6],'PROJECT_A');
assert.throws(()=>ctx.saveManualWork({...p,project:'PROJECT_B'}),/이 Sheet/);assert.throws(()=>ctx.saveManualWork({...p,hours:'NaN'}),/시간/);
new vm.Script(fs.readFileSync('apps-script/ManualWork.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);
// Literal placeholder replacement handles repeats and token-like source text without recursion.
const tokenStyles=[];let text='{{BODY}} / {{BODY}}';const element={asText(){return this;},deleteText(a,b){text=text.slice(0,a)+text.slice(b+1);},insertText(a,v){text=text.slice(0,a)+v+text.slice(a);},setBold(a,b,bold){tokenStyles.push([a,b,bold]);return this;}};
const body={findText(pattern,after){const regex=new RegExp(pattern,'g');regex.lastIndex=after?after.getEndOffsetInclusive()+1:0;const m=regex.exec(text);if(!m)return null;const start=m.index,end=start+m[0].length-1;return {getElement:()=>element,getStartOffset:()=>start,getEndOffsetInclusive:()=>end};}};
assert.equal(ctx.replaceWorkflowToken(body,'{{BODY}}','$1\\docs {{BODY}}'),2);assert.equal(text,'$1\\docs {{BODY}} / $1\\docs {{BODY}}');
// Native sample document path: real transformation, no Drive/Docs requests.
ctx.createWorkflowDocument=realDoc;let trashed=false,closed=false;const cells={},headings=[];
const tableStyles=[];const workTable={getNumRows:()=>2,getRow:()=>({getNumCells:()=>2}),getCell:(r,c)=>({setText:t=>{cells[r+':'+c]=t;},editAsText:()=>({setBold:(a,b,bold)=>tableStyles.push({cell:r+':'+c,a,b,bold})})})};
let issueRows=3;const issueCells=[];const issues={getNumRows:()=>issueRows,getRow:()=>({getNumCells:()=>6}),removeRow:()=>issueRows--,appendTableRow:()=>({appendTableCell:t=>issueCells.push(t)})};
const paragraphs=['11월 주간보고서','작성일자 : 이전'].map(t=>({getText:()=>t,setText:s=>headings.push(s)}));
ctx.DriveApp={getFolderById:()=>({}),getFileById:()=>({getMimeType:()=>'application/vnd.google-apps.document',makeCopy:()=>({getId:()=>'copy',getUrl:()=>'https://example.com/report',setTrashed:()=>{trashed=true;}})})};
ctx.DocumentApp={openById:()=>({getBody:()=>({findText:()=>null,getTables:()=>[workTable,issues],getParagraphs:()=>paragraphs}),saveAndClose:()=>{closed=true;}})};
const monthlyItems=[work('x','2026-11-25'),work('y','2026-11-26')];monthlyItems[0][9]='안녕하세요.\n설계 검토 진행.\n[company CI]';monthlyItems[1][9]='설계 검토 진행.\nhttps://example.com/file';
const url=ctx.createWorkflowDocument('WEEKLY',ctx.weeklyReportPeriod('2026-11-26',now),monthlyItems,now);
assert.equal(url,'https://example.com/report');assert.equal(closed,true);assert.equal(trashed,false);assert.match(cells['0:0'],/금주/);assert.match(cells['0:1'],/차주/);assert.ok(!/집계기간|기준시각|대상 2건|합계 4h/.test(cells['1:0']));assert.ok(cells['1:0'].startsWith('구현\n'));assert.ok(!/IX\.|4h \(2건\)/.test(cells['1:0']));assert.equal((cells['1:0'].match(/설계 검토 진행/g)||[]).length,1);assert.ok(!/안녕하세요|company CI|https:/.test(cells['1:0']));assert.equal(cells['1:1'],'관리자 작성');assert.ok(headings.some(t=>t.includes('주간보고서')));assert.equal(issueCells.length,6);
ctx.createWorkflowDocument('WEEKLY',ctx.weeklyReportPeriod('2026-11-26',now),monthlyItems,now);assert.equal(cells['0:0'],'금주 실적 (2026-11-20 ~ 2026-11-26)');assert.equal(cells['0:1'],'차주 계획 (2026-11-30 ~ 2026-12-06)');assert.ok(!/집계기간|기준시각|合計|합계 4h/.test(cells['1:0']));assert.ok(!/IX\.|4h \(2건\)/.test(cells['1:0']));
// Monthly placeholder templates must use the same summarizer as the native sample tables.
text='{{TITLE}}\n{{BODY}}\n{{NEXT}}';ctx.DocumentApp.openById=()=>({getBody:()=>body,saveAndClose(){}});ctx.createWorkflowDocument('WEEKLY',ctx.weeklyReportPeriod('2026-11-26',now),monthlyItems,now);assert.match(text,/주간보고/);assert.ok(!/집계기간|기준시각|대상 2건|합계 4h/.test(text));assert.ok(!/IX\.|4h \(2건\)/.test(text));assert.equal((text.match(/설계 검토 진행/g)||[]).length,1);assert.ok(!text.includes('{{BODY}}'));assert.ok(!text.includes('안녕하세요'));
ctx.DocumentApp.openById=()=>{throw Error('conversion inaccessible');};assert.throws(()=>ctx.createWorkflowDocument('WEEKLY',ctx.weekPeriod('2026-11-25'),[],now),/conversion/);assert.equal(trashed,true);
assert.ok(tableStyles.some(s=>s.cell==='1:0'&&s.bold&&cells['1:0'].slice(s.a,s.b+1)==='구현'));assert.ok(tokenStyles.some(([a,b,bold])=>bold&&text.slice(a,b+1)==='구현'));
// Verification preview: private folder + title prefix, no mail, no 보고서 row/state, synthetic items by default.
const copies=[];ctx.DocumentApp.openById=()=>({getBody:()=>({findText:()=>null,getTables:()=>[workTable,issues],getParagraphs:()=>paragraphs}),saveAndClose(){}});
ctx.DriveApp={getRootFolder:()=>({getId:()=>'my-drive-root'}),getFolderById:id=>({id}),getFileById:id=>id==='doc1'?{getSharingAccess:()=>'PRIVATE'}:{getMimeType:()=>'application/vnd.google-apps.document',makeCopy:(title,folder)=>{copies.push({title,folder:folder.id});return {getId:()=>'doc1',getUrl:()=>'https://example.com/document/d/doc1/edit',setTrashed(){}};}}};
ctx.createWorkflowDocument('WEEKLY',ctx.weekPeriod('2026-11-25'),monthlyItems,now);assert.deepEqual(copies.at(-1),{title:'PROJECT_A 주간보고_2026-11-23_2026-11-29',folder:'folder'});
const sentBefore=sent.length,reportRows=JSON.stringify(data.보고서),propsBefore=JSON.stringify(props);
const preview=ctx.previewReportNoMail('WEEKLY','2026-11-26');
assert.equal(preview.url,'https://example.com/document/d/doc1/edit');assert.equal(preview.access,'PRIVATE');assert.equal(preview.count,3);
assert.equal(copies.at(-1).folder,'my-drive-root');assert.ok(copies.at(-1).title.startsWith('[검증] PROJECT_A 주간보고_'));assert.ok(cells['1:0'].includes('[검증] 설계 검토'));
assert.equal(sent.length,sentBefore);assert.equal(JSON.stringify(data.보고서),reportRows);assert.equal(JSON.stringify(props),propsBefore);
settings.REPORT_TEST_FOLDER_ID='test-folder';ctx.previewReportNoMail('WEEKLY','2026-11-26');assert.equal(copies.at(-1).folder,'test-folder');delete settings.REPORT_TEST_FOLDER_ID;
// Synthetic preview: AI 요약은 메모리에서만 쓰고 AI요약 탭을 읽거나 쓰지 않는다.
ctx.storedAiSummaries=()=>{throw Error('preview must not read AI요약 tab');};ctx.aiTaskBullets=(items,type)=>[{project:'PROJECT_A',label:'[검증] 설계 검토',rows:[],bullets:['AI 검증 문장']}];
ctx.previewReportNoMail('WEEKLY','2026-11-26');assert.ok(cells['1:0'].includes('[검증] 설계 검토\n• AI 검증 문장'));assert.ok(cells['1:0'].includes('[검증] 구매'));
ctx.aiTaskBullets=()=>{throw Error('AI HTTP 400');};ctx.previewReportNoMail('WEEKLY','2026-11-26');assert.ok(!cells['1:0'].includes('AI 검증 문장'));delete ctx.aiTaskBullets;delete ctx.storedAiSummaries;
assert.throws(()=>ctx.previewReportNoMail('DAILY'),/WEEKLY 또는 MONTHLY/);
console.log('PASS: single-project mapped-only eligibility, holiday week/month timing, selected-only sync, 24h validation, manual rows, mail retry/dedup, report reuse, monthly Docs sample and cleanup, mail-free private verification preview, AI summary 12:00 job ordering/OFF wait/no retry/report-exists skip, delete after successful report only, preview in-memory AI summary');
