// v0.2: one Project per workbook; daily input, manual sync, weekly/monthly Docs.
function setupWorkflow(){
 if(typeof initializeWorkbook!=='function')throw Error('필수 파일 WorkbookSetup.gs가 없거나 구버전입니다. 배포본의 WorkbookSetup.gs 전체 내용을 같은 Apps Script 프로젝트에 추가/교체하고 저장한 뒤 setupWorkflow를 다시 실행하세요.');
 if(typeof initializeProjectSettings!=='function')throw Error('최신 ProjectInput.gs 전체 내용을 추가/교체하고 저장하세요.');
 initializeWorkbook();initializeProjectSettings();const c=cfg(),defaults=[['INTERX_PROJECT_MEMBERS','','인터엑스 Project Member 이름. 월간 Member에 추가'],['PROJECT_NAME','','수집·분류·전송·메일·보고서의 공통 Project명'],['NOTIFY_EMAILS',c.ADMIN_EMAIL||'','알림 수신자, 쉼표 구분'],['MONTHLY_TEMPLATE_ID','','월간 Google Slides 양식']];defaults.filter(r=>!Object.prototype.hasOwnProperty.call(c,r[0])).forEach(r=>append('설정',r));
 if(!tab('보고서')){const s=book().insertSheet('보고서');s.appendRow(['ID','유형','시작일','종료일','기준시각','대상건수','시간합계','문서URL','메일상태','오류']);s.setFrozenRows(1);}setup();log('프로세스 설정','v0.2 / 데이터 유지 / 자동 실행은 별도 활성화');
}
function workflowName(){const c=cfg(),n=(c.PROJECT_NAME||'').trim();if(!n)throw Error('PROJECT_NAME 필요');return n;}
function workflowProject(){return dataProjectName();}
function workflowRecipients(){const c=cfg(),list=inputEmails(c.NOTIFY_EMAILS||c.ADMIN_EMAIL);if(!list.length)throw Error('NOTIFY_EMAILS 또는 ADMIN_EMAIL 필요');return list.join(',');}
function weekPeriod(s){const wd=Number(Utilities.formatDate(date(s),TZ,'u')),start=shift(s,1-wd);return {start,end:shift(start,6)};}
function weeklyReportPeriod(s,now){
 const end=s<day(now)?s:day(now),previous=weekPeriod(shift(weekPeriod(end).start,-1));
 for(let start=previous.end;start>=previous.start;start=shift(start,-1))if(working(start))return {start,end};
 throw Error('전주에 근무일이 없습니다. 휴일 시트와 주간 보고 기준일을 확인하세요.');
}
function workflowReportPeriod(type,s,now,state){
 if(state&&state.period)return state.period;
 // Existing documents keep their original period when only the mail is retried.
 if(state&&state.url)return type==='WEEKLY'?weekPeriod(s):monthPeriod(s);
 return type==='WEEKLY'?weeklyReportPeriod(s,now):monthPeriod(s);
}
function monthPeriod(s){let end=s;while(shift(end,1).slice(0,7)===s.slice(0,7))end=shift(end,1);return {start:s.slice(0,7)+'-01',end};}
function lastWeekWorking(s){if(!working(s))return false;for(let n=shift(s,1),end=weekPeriod(s).end;n<=end;n=shift(n,1))if(working(n))return false;return true;}
function monthWeekLabel(s){return Number(s.slice(5,7))+'월'+Math.ceil(Number(s.slice(8,10))/7)+'주';}
function mappedWorkItem(r,p){return r[7]===p&&!!r[0]&&!!r[8]&&r[10]!==''&&typeof r[10]==='number'&&Number.isFinite(r[10])&&r[10]>=0&&r[10]<=24;}
function reportProjectCode(name){return String(name||'').trim().match(/^([A-Z]{2}\d{4}[-_]\d{3})(?=$|[ _-])/i)?.[1].replace('_','-').toUpperCase()||'';}
function reportProjectNames(project,work,categories){
 const names=new Set([project]),code=reportProjectCode(project);if(!code)return names;
 const old=[...new Set([...work.map(r=>String(r[7]||'').trim()),...categories.map(r=>String(r[1]||'').trim())])].filter(n=>n&&n!==project&&reportProjectCode(n)===code);
 if(old.length>1)throw Error('동일 Project 코드의 이전 이름이 여러 개입니다. 업무·분류 Project를 확인하세요: '+old.join(', '));
 old.forEach(n=>names.add(n));return names;
}
function reportInputAnalysis(a,b,cutoff){
 const project=workflowProject(),last=day(cutoff),cats=rows('분류'),work=workRange(a,b),names=reportProjectNames(project,work,cats),excluded={future:0,project:0,id:0,task:0,hours:0,category:0},items=[];
 work.forEach(r=>{let reason='';if(textDate(r[1])>last)reason='future';else if(!names.has(String(r[7]||'').trim()))reason='project';else if(!r[0])reason='id';else if(!r[8])reason='task';else if(typeof r[10]!=='number'||!Number.isFinite(r[10])||r[10]<0||r[10]>24)reason='hours';else if(!cats.some(c=>names.has(String(c[1]||'').trim())&&taskCategoryMatches(c,r[8])))reason='category';
  if(reason){excluded[reason]++;return;}const copy=r.slice();copy[7]=project;items.push(copy);
 });return {project,acceptedProjectNames:[...names],start:a,end:b,cutoff:last,total:work.length,included:items.length,excluded,items};
}
function reportWorkItems(a,b,cutoff){return reportInputAnalysis(a,b,cutoff).items;}
function auditMonthlyReportInput(){const now=new Date(),period=monthPeriod(day(now)),result=reportInputAnalysis(period.start,period.end,now);delete result.items;console.log(JSON.stringify(result,null,2));return result;}
function workflowSnapshot(items){return items.map(r=>[r[0],textDate(r[1]),r[2],r[3],r[4],r[5],r[7],r[8],r[9],r[10],workReviewState(r[8],r[10]),snapshotTaskId(r[7],r[8])]);}
function validateWorkflowItems(items){if(!items.length)throw Error('적용할 업무가 없습니다.');const p=workflowProject(),totals={};items.forEach(r=>{if(!mappedWorkItem(r,p))throw Error('Project/Task·숫자 시간(0~24h) 확인 필요');if(!rows('분류').some(c=>c[1]===p&&taskCategoryMatches(c,r[8])))throw Error('분류 목록과 불일치: '+r[8]);date(textDate(r[1]));});rows('업무').filter(r=>mappedWorkItem(r,p)).forEach(r=>{const d=textDate(r[1]);totals[d]=(totals[d]||0)+r[10];});if(items.some(r=>totals[textDate(r[1])]>24))throw Error('업무일 시간 합계 24시간 초과');}
function applyWorkflowItems(items){requireAdmin();validateWorkflowItems(items);const result=registerApprovedTasks(workflowSnapshot(items))||{entries:items.length,groups:items.length};log('수동 Smartsheet 적용',result.entries+'개 업무 / '+result.groups+'개 Task');return result;}
function workflowApplySummary(result){return typeof result==='number'?result+'건 적용 완료':result.entries+'개 업무 → '+result.groups+'개 Task 적용 완료';}
function selectedWorkItems(){
 // Capture the invoking window's selection before any openById/config/API calls.
 const ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw Error('Google Sheet의 업무 탭에서 행을 선택한 후 메뉴로 실행하세요.');
 const selection=ss.getSelection(),s=selection&&selection.getActiveSheet(),ranges=selection&&selection.getActiveRangeList();
 const configured=PropertiesService.getScriptProperties().getProperty('BOOK_ID');if(!configured||configured!==ss.getId())throw Error('현재 Sheet와 BOOK_ID 설정이 다릅니다. 이 Sheet의 Apps Script에서 setupWorkflow를 실행하세요. 다른 Sheet로 전송하지 않았습니다.');
 const work=ss.getSheetByName('업무');if(!work)throw Error('현재 Sheet에 업무 탭이 없습니다. 탭 이름을 확인하세요.');
 if(!s||s.getSheetId()!==work.getSheetId())throw Error('업무 탭의 행을 선택하세요. 실제 선택 탭: '+(s?s.getName():'없음'));
 if(!ranges||!ranges.getRanges().length)throw Error('선택 범위가 없습니다. 업무 탭의 대상 행 셀을 선택하세요.');
 if(s.getRange(1,13).getValue()!=='수집시각')throw Error('업무 13열 전환이 필요합니다. 업무 검토 열 제거 (13열 전환)을 먼저 실행하세요.');
 const last=s.getLastRow(),indices=new Set();ranges.getRanges().forEach(r=>{for(let n=Math.max(2,r.getRow());n<=Math.min(last,r.getLastRow());n++)indices.add(n);});
 if(last<2||!indices.size)throw Error('선택한 범위에 업무 데이터가 없습니다. 헤더 아래 업무 행을 선택하세요.');
 const data=s.getRange(2,1,last-1,13).getValues();return [...indices].sort((a,b)=>a-b).map(n=>data[n-2]).filter(r=>r&&r[0]).map(r=>workRecord(r,false));
}
function applySelectedWork(){const items=selectedWorkItems();SpreadsheetApp.getUi().alert(workflowApplySummary(applyWorkflowItems(items)));}
function applyTodayWork(){const d=day(new Date()),items=workRange(d,d).filter(r=>mappedWorkItem(r,workflowProject()));SpreadsheetApp.getUi().alert(workflowApplySummary(applyWorkflowItems(items)));}
function applyDateWork(){const u=SpreadsheetApp.getUi(),p=u.prompt('업무일 Smartsheet 적용','YYYY-MM-DD',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const d=day(date(p.getResponseText().trim())),items=workRange(d,d).filter(r=>mappedWorkItem(r,workflowProject()));u.alert(workflowApplySummary(applyWorkflowItems(items)));}
function showManualWork(){SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutputFromFile('ManualWork').setTitle('수동 업무 행 추가'));}
function getManualWorkOptions(){return {project:workflowProject(),today:day(new Date()),items:getImageEntryOptions().filter(r=>r.project===workflowProject())};}
function saveManualWork(p){return locked(()=>{date(p.date);const project=workflowProject();if(p.project!==undefined&&p.project!==project)throw Error('이 Sheet의 Project만 등록 가능');const cat=imageSelectedTask(project,p.taskKey);if(!String(p.title||'').trim()||!String(p.summary||'').trim())throw Error('제목/업무요약 필요');if(p.title.length>200||p.summary.length>4000)throw Error('제목 200자/요약 4000자 이하');const h=p.hours===''?'':Number(p.hours);if(h!==''&&(!Number.isFinite(h)||h<0||h>24))throw Error('시간 0~24');append('업무',['manual:'+Utilities.getUuid(),p.date,'Manual','',Session.getActiveUser().getEmail(),p.title,project,taskDisplay(cat[2]),p.summary,h,0,'',new Date()]);return '행 추가 완료. Task와 시간이 입력된 업무는 전송·보고서 대상에 포함됩니다.';});}
function workflowState(key){const raw=PropertiesService.getScriptProperties().getProperty('WF_'+key);return raw?JSON.parse(raw):{};}
function saveWorkflowState(key,state){PropertiesService.getScriptProperties().setProperty('WF_'+key,JSON.stringify(state));}
function deliverWorkflowMail(key,subject,body,state){if(state.mail==='SENT')return;if(state.mail==='SENDING')throw Error('발송 결과 확인 필요: '+key+' / 보낸메일 확인 후 resolveWorkflowMail 실행');const to=workflowRecipients();state.mail='SENDING';saveWorkflowState(key,state);try{MailApp.sendEmail({to,subject,body});state.mail='SENT';delete state.error;saveWorkflowState(key,state);}catch(e){state.error=String(e);saveWorkflowState(key,state);throw e;}}
function dailyCollectionJob(s,key){const state=workflowState(key);state.kind='DAILY';state.referenceDate=s;if(state.mail==='SENT')return state;if(!state.collected||state.windowVersion!=='18H_V1'){const window=dailyCollectionWindow(s);collect(s,s,window);state.collected=true;state.windowVersion='18H_V1';state.windowStart=new Date(window.startMs).toISOString();state.windowEnd=new Date(window.endMs).toISOString();state.at=new Date().toISOString();saveWorkflowState(key,state);}const stamp=Utilities.formatDate(new Date(state.at),TZ,'yyyy년 MM월 dd일 HH시 mm분');deliverWorkflowMail(key,workflowName()+' Project 일일 진행사항 Check ('+stamp+')',stamp+' 기준, '+s+'의 Project업무 진행사항이 수집되었습니다.\n수집 구간: '+dailyCollectionLabel(s)+'\n업무일은 원본 발생일을 유지합니다.\n진행사항에 따른 Project Task 및 작업시간을 등록하세요.\n\nGoogle Sheet: '+book().getUrl(),state);return state;}
function collectTodayAndNotify(){requireAdmin();const s=day(new Date());locked(()=>dailyCollectionJob(s,'DAILY:'+s+':MANUAL:'+Utilities.getUuid()));}
function collectDateAndNotify(){requireAdmin();const u=SpreadsheetApp.getUi(),p=u.prompt('수집 후 알림 발송','YYYY-MM-DD',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const s=day(date(p.getResponseText().trim()));locked(()=>dailyCollectionJob(s,'DAILY:'+s+':MANUAL:'+Utilities.getUuid()));}
function workflowSummary(items){if(!items.length)return 'Task와 작업시간 등록이 완료된 업무가 없습니다.';const groups=new Map();items.forEach(r=>{const task=taskDisplay(r[8]),g=groups.get(task)||{hours:0,lines:[]};g.hours+=r[10];g.lines.push(textDate(r[1])+' / '+r[9]+' ('+r[10]+'h)');groups.set(task,g);});return [...groups].map(([task,g])=>task+' / '+g.hours+'h\n'+g.lines.join('\n')).join('\n\n');}
function requireWorkflowDocs(){if(typeof createWorkflowDocument!=='function'||typeof workflowTemplate!=='function'||typeof replaceWorkflowToken!=='function')throw Error('필수 파일 WorkflowDocs.gs가 없거나 내용이 불완전합니다. 최신 WorkflowDocs.gs 전체 내용을 같은 Apps Script 프로젝트의 스크립트(.gs) 파일에 추가/교체하고 저장한 뒤 다시 실행하세요.');}
function periodReportJob(type,s,key,now){requireWorkflowDocs();const state=workflowState(key);state.kind=type;state.referenceDate=s;if(state.mail==='SENT')return state;const period=workflowReportPeriod(type,s,now,state);if(!state.url){const items=reportWorkItems(period.start,period.end,now);state.at=now.toISOString();state.count=items.length;state.hours=items.reduce((n,r)=>n+r[10],0);state.url=createWorkflowDocument(type,period,items,now);state.period=period;saveWorkflowState(key,state);clearAiSummaries(type,period);}const label=type==='WEEKLY'?monthWeekLabel(s):Number(s.slice(5,7))+'월',kind=type==='WEEKLY'?'주간보고':'월간보고';upsertWorkflowReport(key,type,period,state);try{deliverWorkflowMail(key,workflowName()+' Project '+kind+' ('+label+')',label+' Project'+kind+'가 생성되었습니다.\nAgent가 작성한 내용을 살펴보신 후 수정사항이 있다면 반영 부탁 드립니다.\n\n'+(type==='MONTHLY'?'Google Slides: ':'Google Docs: ')+state.url+'\nGoogle Sheet: '+book().getUrl()+'\n기준시각: '+Utilities.formatDate(new Date(state.at),TZ,'yyyy-MM-dd HH:mm')+' / 대상 '+state.count+'건 / '+state.hours+'h',state);}finally{upsertWorkflowReport(key,type,period,state);}return state;}
function upsertWorkflowReport(key,type,period,state){const v=[key,type,period.start,period.end,state.at,state.count,state.hours,state.url,state.mail||'대기',state.error||''],i=rows('보고서').findIndex(r=>r[0]===key);if(i<0)append('보고서',v);else tab('보고서').getRange(i+2,1,1,10).setValues([v.map(literal)]);}
// 주간·월간 AI 요약: 보고서 생성(13시) 전 12시에 한 번 AI요약 탭에 저장한다. 실패해도 자동 재시도하지 않는다(메뉴로 다시 실행).
function aiSummaryJob(type,s,reportKey,now){if(typeof storeAiSummaries!=='function')return null;const key='AISUM:'+reportKey,state=workflowState(key);if(state.done)return state;if(workflowState(reportKey).url){state.done=true;state.skipped='REPORT_EXISTS';saveWorkflowState(key,state);return state;}if(aiSettings().provider==='OFF')return state;const period=workflowReportPeriod(type,s,now,{}),items=reportWorkItems(period.start,period.end,now);state.period=period;state.at=now.toISOString();try{state.tasks=items.length?storeAiSummaries(type,period,items):0;}catch(e){state.error=String(e&&e.message||e).slice(0,300);log('AI 요약 생성 실패',type+' '+period.start+'~'+period.end+': '+state.error);}state.done=true;saveWorkflowState(key,state);return state;}
function clearAiSummaries(type,period){if(typeof deleteStoredAiSummaries!=='function')return 0;try{const n=deleteStoredAiSummaries(type,period);if(n)log('AI 요약 삭제',type+' '+period.start+'~'+period.end+' / '+n+'행 (보고서 생성 완료)');return n;}catch(e){log('AI 요약 삭제 실패',type+': '+String(e&&e.message||e).slice(0,300));return 0;}}
function manualAiSummary(type){requireAdmin();if(typeof storeAiSummaries!=='function')throw Error('필수 파일 AiReport.gs가 없거나 구버전입니다.');const u=SpreadsheetApp.getUi(),p=u.prompt(type==='WEEKLY'?'주간 AI 요약 생성':'월간 AI 요약 생성',type==='WEEKLY'?'보고 종료일 YYYY-MM-DD (주간 Docs 생성과 같은 기준일)':'기준일 YYYY-MM-DD',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const s=day(date(p.getResponseText().trim())),now=new Date(),r=locked(()=>{const period=workflowReportPeriod(type,s,now,{}),items=reportWorkItems(period.start,period.end,now);return {period,n:storeAiSummaries(type,period,items)};});u.alert('AI요약 탭에 '+r.period.start+' ~ '+r.period.end+' Task '+r.n+'개 요약을 저장했습니다. 같은 기간의 기존 요약은 교체했습니다.\n보고서 생성 시 이 내용(수정 가능)을 쓰고, 생성이 끝나면 삭제합니다. 요약이 없는 Task는 규칙 요약을 씁니다.');}
function generateWeeklyAiSummary(){manualAiSummary('WEEKLY');}
function generateMonthlyAiSummary(){manualAiSummary('MONTHLY');}
function manualPeriodReport(type){requireAdmin();const u=SpreadsheetApp.getUi(),p=u.prompt(type==='WEEKLY'?'주간 Docs 생성':'월간 Slides 생성',type==='WEEKLY'?'보고 종료일 YYYY-MM-DD (과거 재작성 기준일, 오늘 이후는 오늘까지)':'기준일 YYYY-MM-DD',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const s=day(date(p.getResponseText().trim()));locked(()=>periodReportJob(type,s,type+':'+s+':MANUAL:'+Utilities.getUuid(),new Date()));}
function generateWeeklyNow(){manualPeriodReport('WEEKLY');}
function generateMonthlyNow(){manualPeriodReport('MONTHLY');}
function resolveWorkflowMail(){requireAdmin();const u=SpreadsheetApp.getUi(),p=u.prompt('발송 결과 정리','작업키,SENT 또는 RETRY (보낸메일 확인 후)',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const parts=p.getResponseText().split(','),action=parts.pop().trim().toUpperCase(),key=parts.join(',').trim();if(!['SENT','RETRY'].includes(action))throw Error('SENT 또는 RETRY');locked(()=>{const state=workflowState(key);if(state.mail!=='SENDING')throw Error('발송 결과 확인 대기 상태가 아닙니다.');state.mail=action==='SENT'?'SENT':'READY';delete state.error;saveWorkflowState(key,state);log('메일 상태 정리',key+' / '+action);if(action==='RETRY'){if(state.kind==='DAILY')dailyCollectionJob(state.referenceDate,key);else if(['WEEKLY','MONTHLY'].includes(state.kind))periodReportJob(state.kind,state.referenceDate,key,new Date());else throw Error('작업 종류 확인 불가');}else if(['WEEKLY','MONTHLY'].includes(state.kind)){const period=workflowReportPeriod(state.kind,state.referenceDate,new Date(),state);upsertWorkflowReport(key,state.kind,period,state);}});}
function workflowScheduler(){try{locked(()=>{const now=new Date(),s=day(now),time=Number(Utilities.formatDate(now,TZ,'HHmm'));if(!working(s))return;const jobs=[];if(time>=1200&&lastWeekWorking(s)){const p=weekPeriod(s);jobs.push(()=>aiSummaryJob('WEEKLY',s,'WEEKLY:'+p.start,now));}if(time>=1200&&lastWorking(s))jobs.push(()=>aiSummaryJob('MONTHLY',s,'MONTHLY:'+s.slice(0,7),now));if(time>=1300&&lastWeekWorking(s)){const p=weekPeriod(s);jobs.push(()=>periodReportJob('WEEKLY',s,'WEEKLY:'+p.start,now));}if(time>=1300&&lastWorking(s))jobs.push(()=>periodReportJob('MONTHLY',s,'MONTHLY:'+s.slice(0,7),now));if(time>=1800)jobs.push(()=>dailyCollectionJob(s,'DAILY:'+s));jobs.forEach(job=>{try{job();}catch(e){log('프로세스 작업 오류',e);}});});}catch(e){log('프로세스 스케줄 오류',e);throw e;}}
// 검증 전용(편집기에서 실행): 메일·보고서 탭·보고 상태를 기록하지 않고, 비공개 위치(REPORT_TEST_FOLDER_ID 또는 실행 계정 내 드라이브 최상위)에 '[검증]' 문서를 만든다.
// 기본은 합성 업무 자료라 실제 업무 내용이 AI로 전송되지 않는다. 합성 모드는 AI 요약을 메모리에서만 만들어 쓰고 AI요약 탭에 저장하지 않는다.
// source='SHEET'은 업무 탭의 해당 기간 자료와 AI요약 탭의 저장 요약을 쓰며(AI 호출 없음), 저장 요약을 삭제하지 않는다.
function previewSyntheticItems(period){const p=workflowProject(),d=period.start;return [
 ['preview:1',d,'Gmail','수신','Vendor <qa@vendor.example>','[검증] 설비 사양 회신','',p,'[검증] 설계 검토','협력사에서 설비 사양서 2차본을 회신함. 전원 사양 220V 확정, 설치 공간 도면은 다음 주 금요일까지 재송부 요청 (qa@vendor.example)',3,0,'','',''],
 ['preview:2',d,'Google Chat','','users/0','[검증] 견적 협의','',p,'[검증] 구매','최종 견적 금액 확인 요청 접수. 예산 내 진행 가능 여부 검토 후 회신 예정',1.5,0,'','',''],
 ['preview:3',d,'Calendar','','','[검증] 주간 점검 회의','',p,'[검증] 설계 검토','주간 점검 회의 진행. 사양 변경에 따른 일정 영향 없음으로 정리',1,0,'','','']];}
function previewReportNoMail(type,s,source){
 requireAdmin();requireWorkflowDocs();if(!['WEEKLY','MONTHLY'].includes(type))throw Error('WEEKLY 또는 MONTHLY');
 const now=new Date(),ref=day(s?date(s):now),period=workflowReportPeriod(type,ref,now,{}),items=source==='SHEET'?reportWorkItems(period.start,period.end,now):previewSyntheticItems(period);
 let summaries=source==='SHEET'?undefined:[];if(source!=='SHEET'&&typeof aiTaskBullets==='function'){try{const list=aiTaskBullets(items,type);if(list)summaries=list.filter(x=>x.bullets.length).map(x=>({project:x.project,label:x.label,text:x.bullets.join('\n')}));}catch(e){log('AI 요약 생성 실패(검증)',type+': '+String(e&&e.message||e).slice(0,300));}}
 const folderId=String(cfg().REPORT_TEST_FOLDER_ID||'').trim()||DriveApp.getRootFolder().getId(),url=createWorkflowDocument(type,period,items,now,{folderId,titlePrefix:'[검증] ',summaries});
 const id=(String(url).match(/\/d\/([\w-]+)/)||[])[1],access=id?String(DriveApp.getFileById(id).getSharingAccess()):'확인 불가';
 const result=type+' '+period.start+'~'+period.end+' / '+(source==='SHEET'?'시트':'합성')+' '+items.length+'건 / 공유 '+access;log('보고서 검증(메일 없음)',result);console.log(result+'\n'+url);return {url,access,count:items.length};
}
function previewWeeklyNoMail(){return previewReportNoMail('WEEKLY','','SYNTHETIC');}
function previewMonthlyNoMail(){return previewReportNoMail('MONTHLY','','SYNTHETIC');}
