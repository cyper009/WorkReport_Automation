// Latest: task candidates use the last matching base-name row per project; source Row ID remains in approval snapshots.
const TZ = 'Asia/Seoul';
function book() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('BOOK_ID')); }
function tab(n) { return book().getSheetByName(n); }
function rows(n) { const s=tab(n);if(!s)throw Error('필수 탭 없음: '+n);const values=s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,s.getLastColumn()).getValues();if(n!=='업무')return values;const raw=s.getRange(1,7).getValue()==='원문',hasReview=s.getRange(1,raw?14:13).getValue()==='검토';return values.map(r=>workRecord(raw?r.filter((_,i)=>i!==6):r,hasReview)); }
// Preserve legacy logical snapshot indexes; no original/review columns are stored.
function workRecord(r,hasReview=r.length===14){const v=r.slice(0,hasReview?14:13);if(hasReview)v.splice(12,1);v.splice(6,0,'');v.splice(13,0,workReviewState(v[8],v[10]));return v;}
function workReviewState(task,hours){return String(task||'').trim()&&typeof hours==='number'&&Number.isFinite(hours)&&hours>=0&&hours<=24?'검토완료':'미검토';}
function workHeaders(){return ['ID','업무일','소스','방향','상대방','제목','Project','Task','업무요약','시간','일정시간참고','원본링크','수집시각'];}
function workSheetLayout(s){
 if(!s||s.getLastRow()===0)return 'EMPTY';
 const current=workHeaders(),review=current.slice();review.splice(12,0,'검토');const raw=review.slice();raw.splice(6,0,'원문');
 for(const [name,headers] of [['CURRENT',current],['REVIEW',review],['RAW_REVIEW',raw]]){const actual=s.getRange(1,1,1,headers.length).getValues()[0];if(headers.every((v,i)=>actual[i]===v))return name;}
 throw Error('업무 헤더가 알려진 13/14/15열 구조와 다릅니다. 데이터는 삭제하지 않았습니다. 헤더를 확인하세요.');
}
function migrateWorkSheetSchema(ss){
 const s=ss.getSheetByName('업무'),layout=workSheetLayout(s);if(layout==='EMPTY'||layout==='CURRENT')return '';
 let name='보관_업무_검토제거',n=1;while(ss.getSheetByName(name))name='보관_업무_검토제거_'+n++;
 const backup=s.copyTo(ss);backup.setName(name);s.showSheet();ss.setActiveSheet(s);backup.hideSheet();
 if(layout==='RAW_REVIEW')s.deleteColumn(7);s.deleteColumn(13);
 if(workSheetLayout(s)!=='CURRENT')throw Error('13열 전환 확인 실패. 보관 시트 '+name+'을 확인하세요.');
 return name;
}
function migrateWorkSheet(){requireAdmin();const backup=locked(()=>{const name=migrateWorkSheetSchema(book());log('업무 검토 열 제거',name?'13열 전환 / 백업: '+name:'이미 13열 구조');return name;});setup();SpreadsheetApp.getUi().alert(backup?'검토 열을 제거했습니다. 수집시각은 M열입니다. 이전 데이터 백업: '+backup:'이미 검토 열이 없는 13열 구조입니다.');}
function cfg() { return Object.fromEntries(rows('설정').filter(r=>String(r[0]||'').trim()).map(r=>[String(r[0]).trim(),r[1] instanceof Date?day(r[1]):String(r[1])])); }
function dataProjectName(){
 const c=cfg();
 if(c.SS_MODE==='WBS_DAILY'){
  const names=[...new Set(rows('분류').map(r=>String(r[1]||'').trim()).filter(Boolean))];
  if(names.length!==1)throw Error('Smartsheet WBS 파일명을 확인할 수 없습니다. Smartsheet 분류 가져오기를 먼저 실행하세요. 분류 Project는 하나여야 합니다.');
  return names[0];
 }
 const name=String(c.PROJECT_NAME||'').trim();if(!name)throw Error('설정 PROJECT_NAME 필요');return name;
}
function literal(v) { return typeof v==='string' && /^[=+@-]/.test(v)?"'"+v:v; }
function append(n,r) { const v=r.slice(),s=tab(n);if(n==='업무'&&(v.length!==13||s.getRange(1,13).getValue()!=='수집시각'))throw Error('업무 13열 전환 필요: 최신 파일 적용 후 migrateWorkSheet를 실행하세요.');s.appendRow(v.map(literal)); }
function day(d) { return Utilities.formatDate(d,TZ,'yyyy-MM-dd'); }
function date(s) { if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('날짜 형식: YYYY-MM-DD'); const d=new Date(s+'T00:00:00+09:00'); if(day(d)!==s) throw Error('유효하지 않은 날짜'); return d; }
function shift(s,n) { return day(new Date(date(s).getTime()+n*86400000)); }
function textDate(v) { return v instanceof Date?day(v):String(v); }
function hash(v) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(v))); }
function locked(fn) { const l=LockService.getScriptLock(); l.waitLock(30000); try{return fn();}finally{l.releaseLock();} }
function log(task,result) { append('로그',[new Date(),task,String(result).slice(0,2000)]); }
function onOpen(){const u=SpreadsheetApp.getUi();u.createMenu('업무자동화')
.addItem('이미지 업무 등록','showEntry').addItem('수동 업무 행 추가','showManualWork').addItem('Smartsheet 분류 가져오기','importCategories').addSeparator()
.addSubMenu(u.createMenu('Smartsheet 수동 I/F').addItem('선택 항목 Smartsheet 적용','applySelectedWork').addItem('당일 완료 업무 Smartsheet 적용','applyTodayWork').addItem('지정일 완료 업무 Smartsheet 적용','applyDateWork').addItem('수동 I/F 사용 안내','showSmartsheetSyncHelp'))
.addSubMenu(u.createMenu('수동 실행 · 재처리').addItem('당일 수집 + 알림 메일','collectTodayAndNotify').addItem('지정일 수집 + 알림 메일','collectDateAndNotify').addItem('기간 수집 (메일 없음)','collectPrompt').addItem('Chat 기간 수집','collectChatPrompt').addItem('Drive 문서 작업 기간 수집','collectDrivePrompt').addSeparator().addItem('주간 Docs 생성 + 메일','generateWeeklyNow').addItem('월간 Slides 생성 + 메일','generateMonthlyNow').addItem('주간 AI 요약 생성 (AI요약 탭)','generateWeeklyAiSummary').addItem('월간 AI 요약 생성 (AI요약 탭)','generateMonthlyAiSummary').addItem('메일 발송 결과 정리','resolveWorkflowMail'))
.addSubMenu(u.createMenu('설정 · 연결 관리').addItem('Project 프로세스 설정','setupWorkflow').addItem('미사용 승인 탭 정리','cleanupUnusedSheets').addItem('업무 검토 열 제거 (13열 전환)','migrateWorkSheet').addItem('자동 실행 활성화','enableAutomation').addItem('자동 실행 중지','disableAutomation').addSeparator().addItem('Chat 설정 추가','setupChatInput').addItem('Chat 공간 확인','testGoogleChat').addItem('Drive 수집 설정 추가','setupDriveInput').addItem('이미지 폴더 확인','testImageStorageAccess').addItem('이미지 폴더 준비','initializeImageStorage').addSeparator().addItem('AI API 키 등록','setAiApiKey').addItem('AI 연결 확인','testAiConnection').addItem('스크립트 속성 현황','showScriptPropertySummary')).addToUi();}
function showSmartsheetSyncHelp(){SpreadsheetApp.getUi().alert('Smartsheet 수동 I/F','1. 업무 탭에서 Project(G), Task(H), 시간(J)을 입력합니다. 별도 검토 열은 없습니다.\n2. 관리자 계정에서 적용할 행의 셀을 선택한 뒤 Smartsheet 수동 I/F > 선택 항목 Smartsheet 적용을 실행합니다.\n3. 당일/지정일 적용은 해당 일자의 Task·시간 입력 완료 업무를 취합합니다.\n4. 동기화 탭의 완료/오류와 Smartsheet 결과를 확인합니다.\n\nID(A)가 없는 직접 입력 행은 제외됩니다. 수동 업무 행 추가 메뉴를 사용하세요.\n시간은 숫자 0~24h이며 업무일 합계 24h를 초과할 수 없습니다.\n새 업무는 번호 Task로 생성하고 같은 업무 재전송은 기존 생성 행을 갱신합니다.\n일일 승인 요청은 별도로 만들지 않습니다.',SpreadsheetApp.getUi().ButtonSet.OK);}
function setup() {
  const ss=SpreadsheetApp.getActive();
  if(!ss)throw Error('업무 Google Sheet에서 확장 프로그램 > Apps Script를 열고 setup을 실행하세요.');
  const required={'설정':3,'업무':13,'분류':5,'동기화':6,'휴일':2,'로그':3};
  const missing=Object.keys(required).filter(n=>!ss.getSheetByName(n));
  if(missing.length)throw Error('필수 탭이 없습니다: '+missing.join(', ')+' / 제공한 업무 Google Sheet에서 실행하세요.');
  Object.entries(required).forEach(([n,count])=>{
    const s=ss.getSheetByName(n);
    if(s.getLastRow()<1||s.getLastColumn()<count)throw Error(n+' 탭의 헤더가 없거나 불완전합니다. 제공한 시트 구조를 확인하세요.');
  });
  migrateWorkSheetSchema(ss);
  PropertiesService.getScriptProperties().setProperty('BOOK_ID',ss.getId()); ss.setSpreadsheetTimeZone(TZ);
  ss.getSheets().forEach(s=>{const count=s.getLastColumn();if(count<1)return;s.setFrozenRows(1);s.getRange(1,1,1,count).setBackground('#F1F3F4').setFontColor('#202124').setFontWeight('bold');});
  ['업무'].forEach(n=>{const s=ss.getSheetByName(n),count=s.getMaxRows();if(count<10000)s.insertRowsAfter(count,10000-count);});
  tab('업무').getRange('J2:J10000').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(0,24).setAllowInvalid(false).build());
  tab('업무').getRange('G2:J10000').setBackground('#EAF4FF');
  // System tabs are owner-only. Shared editors can edit review text and work inputs.
  ['설정','분류','동기화','로그'].forEach(n=>protect(tab(n),[]));
  protect(tab('업무'),[tab('업무').getRange('G2:J10000')]);
  // Menus are created by the spreadsheet's open event, not by editor/background setup.
  console.log('설정 완료. Google Sheet를 새로고침하면 업무자동화 메뉴가 표시됩니다.');
}
function protect(s,editable) { s.getProtections(SpreadsheetApp.ProtectionType.SHEET).filter(p=>p.getDescription()==='WBS_SYSTEM').forEach(p=>p.remove()); const p=s.protect().setDescription('WBS_SYSTEM'); p.setUnprotectedRanges(editable); const me=Session.getEffectiveUser(); p.addEditor(me); p.removeEditors(p.getEditors().filter(u=>u.getEmail()!==me.getEmail())); if(p.canDomainEdit())p.setDomainEdit(false); const a=cfg().ADMIN_EMAIL;if(a)p.addEditor(a); }
function requireAdmin() { const email=Session.getActiveUser().getEmail().toLowerCase(); if(!email || email!==cfg().ADMIN_EMAIL.toLowerCase())throw Error('설정된 관리자 계정에서 실행하세요. 계정 식별이 안 되는 환경에서는 승인할 수 없습니다.'); return email; }
function collectPrompt() { const u=SpreadsheetApp.getUi(),p=u.prompt('수집기간','YYYY-MM-DD,YYYY-MM-DD',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return; const [a,b]=p.getResponseText().split(',').map(x=>x.trim());locked(()=>collect(a,b)); }
function collectionBounds(a,b,timeWindow){
 const first=date(a),last=date(b);if(last<first||last-first>31*86400000)throw Error('수집기간은 최대 32일');
 const startMs=timeWindow?timeWindow.startMs:first.getTime(),endMs=timeWindow?timeWindow.endMs:date(shift(b,1)).getTime();
 if(!Number.isFinite(startMs)||!Number.isFinite(endMs)||endMs<=startMs||endMs-startMs>32*86400000)throw Error('수집 시간 범위가 올바르지 않습니다.');return {start:new Date(startMs),end:new Date(endMs)};
}
function dailyCollectionWindow(s){return {startMs:date(shift(s,-1)).getTime()+18*3600000,endMs:date(s).getTime()+18*3600000};}
function dailyCollectionLabel(s){return shift(s,-1)+' 18:00:00 ~ '+s+' 17:59:59 (Asia/Seoul)';}
function collect(a,b,timeWindow) {
  const window=collectionBounds(a,b,timeWindow);
  const c=cfg(),seen=new Set(rows('업무').map(r=>r[0])),rules=projectInputRules(),own=[Session.getEffectiveUser().getEmail(),...GmailApp.getAliases()].map(x=>x.toLowerCase());
  const query=c.GMAIL_QUERY+' after:'+(Math.floor(window.start.getTime()/1000)-1)+' before:'+Math.floor(window.end.getTime()/1000);
  for(let start=0;;start+=100){const ts=GmailApp.search(query,start,100); ts.forEach(t=>t.getMessages().forEach(m=>{
    const when=m.getDate(),d=day(when),base='gmail:'+m.getId();if(when<window.start||when>=window.end)return;
    const sent=inputEmails(m.getFrom()).some(x=>own.includes(x)),recipients=m.getTo();
    const projects=inputProjects(rules,m.getSubject(),recipients,'Gmail',sent,m.getFrom());
    if(!projects.length||isCalendarInviteEmail(m))return;
    projects.forEach(project=>{
      const id=inputProjectId(base,project);if(seen.has(id))return;
      addWork(id,d,'Gmail',sent?'발신':'수신',sent?m.getTo():m.getFrom(),m.getSubject(),m.getPlainBody().slice(0,12000),0,t.getPermalink(),project);seen.add(id);
    });
  }));if(ts.length<100)break;}
  c.CALENDAR_IDS.split(',').map(x=>x.trim()).filter(Boolean).forEach(cid=>{const cal=cid==='primary'?CalendarApp.getDefaultCalendar():CalendarApp.getCalendarById(cid); if(!cal)throw Error('Calendar 접근 불가: '+cid); cal.getEvents(window.start,window.end).forEach(e=>{
    const projects=inputProjects(rules,e.getTitle(),'','Calendar',false);if(!projects.length)return;const start=e.getStartTime(),end=e.getEndTime(),zero=end.getTime()===start.getTime();if(start>=window.end||end<window.start||(!zero&&end<=window.start))return;
    for(let d=day(new Date(Math.max(start.getTime(),window.start.getTime())));date(d)<window.end&&(zero?date(d)<=end:date(d)<end);d=shift(d,1)){
      const base='cal:'+cal.getId()+':'+e.getId()+':'+start.getTime()+':'+d,midnight=date(d).getTime(),next=date(shift(d,1)).getTime(),allDay=e.isAllDayEvent();
      const slots=allDay?[['all',midnight,next]]:[['00',midnight,midnight+18*3600000],['18',midnight+18*3600000,next]];
      slots.forEach(([slot,low,high])=>{const from=Math.max(start.getTime(),window.start.getTime(),low),to=Math.min(end.getTime(),window.end.getTime(),high);if(to<=from&&!(zero&&start.getTime()>=low&&start.getTime()<high&&start>=window.start&&start<window.end))return;
        const h=allDay?0:Math.max(0,(to-from)/3600000);projects.forEach(project=>{const legacy=inputProjectId(base,project),id=allDay?legacy:inputProjectId(base+':slot:'+slot,project);if(seen.has(legacy)||seen.has(id))return;addWork(id,d,'Calendar','',e.getCreators().join(','),e.getTitle(),e.getDescription()||'',h,'',project);seen.add(id);});
      });
    }
  });}); if(String(c.CHAT_ENABLED).toUpperCase()==='TRUE')collectChat(a,b,timeWindow);
  if(String(c.DRIVE_ENABLED).toUpperCase()==='TRUE')collectDrive(a,b,timeWindow);
  flushAiSummaries();
  log('수집',window.start.toISOString()+' ~ '+window.end.toISOString()+' (종료 미포함)');
}
function isCalendarInviteEmail(message){
  const subject=String(message.getSubject()||'');
  // Generated invitation subject with date/timezone. A normal business "초대장" mail alone is retained.
  const invite=/^(?:초대장|초대|업데이트된 초대장|수정된 초대장|취소된 초대장|invitation|updated invitation|canceled event|cancelled event)\s*[:：]/i.test(subject);
  if(invite&&/(?:\bGMT[+-]\d|\bUTC[+-]\d|\d{4}년\s*\d{1,2}월\s*\d{1,2}일)/i.test(subject))return true;
  // Read the message MIME, rather than filtering an entire Gmail thread.
  return /(?:^|\r?\n)Content-Type:[ \t]*(?:text\/calendar|application\/ics|application\/icalendar)\b/i.test(message.getRawContent());
}
function matchCategory(title,body,project) {const txt=(title+' '+body).toLowerCase();const matches=workTaskOptions(rows('분류')).filter(r=>(!project||r[1]===project)&&String(r[3]).split('|').filter(Boolean).some(k=>txt.includes(k.toLowerCase())));return matches.length===1?matches[0]:null;}
function addWork(id,d,source,direction,person,title,body,h,url,project) {append('업무',[id,d,source,direction,person,title,project||inferProject(title),'',sourceSummary(title,body),'',h,url,new Date()]);if(typeof aiQueueWork==='function')aiQueueWork(id,title,body);}
// AI item summaries replace the rule summary only while the row is unreviewed; failures keep the rule summary.
function flushAiSummaries(){if(typeof aiFlushWorkSummaries!=='function')return 0;try{return aiFlushWorkSummaries();}catch(e){log('AI 항목요약 실패',String(e&&e.message||e));return 0;}}
function ruleBody(t,a,b){return t==='WEEKLY'?weeklyBody(a,b):summary(a,b);}
function reportBody(t,a,b){if(typeof aiReport!=='function')return ruleBody(t,a,b);try{return aiReport(t,a,b)||ruleBody(t,a,b);}catch(e){const m=String(e&&e.message||e);log('AI 보고 초안 실패',t+' '+a+'~'+b+': '+m);return t==='WEEKLY'?ruleBody(t,a,b):'※ AI 초안 생성 실패로 규칙 기반 초안입니다: '+m.slice(0,150)+'\n\n'+ruleBody(t,a,b);}}
function classifySelected(){locked(()=>{const s=book().getActiveSheet();if(s.getName()!=='업무')throw Error('업무 행 선택');const i=s.getActiveCell().getRow();if(i<2)return;const r=workRecord(s.getRange(i,1,1,13).getValues()[0]),m=matchCategory(r[5],r[9],r[7]);if(!m)throw Error('분류 후보가 없거나 복수입니다. 직접 지정하세요.');s.getRange(i,7,1,2).setValues([[m[1],taskDisplay(m[2])]]);});}
function showEntry(){SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutputFromFile('Entry').setTitle('업무 · 이미지 등록'));}
function uploadEntry(p){return locked(()=>{const d=day(date(p.date));if(p.text.length>12000)throw Error('텍스트 최대 12000자');let body=p.text||'',url='',title=p.title||'문자/카톡';
  if(p.base64){if(!/^image\/(png|jpeg|gif|bmp)$/.test(p.mime))throw Error('PNG/JPEG/GIF/BMP만 지원');if(p.base64.length>2800000)throw Error('이미지 2MB 이하');const c=cfg();if(!c.IMAGE_FOLDER_ID)throw Error('이미지 폴더 설정 필요');const blob=Utilities.newBlob(Utilities.base64Decode(p.base64),p.mime,p.name);const f=DriveApp.getFolderById(c.IMAGE_FOLDER_ID).createFile(blob);url=f.getUrl();let converted;
    try{converted=Drive.Files.create({name:'OCR_'+f.getId(),mimeType:'application/vnd.google-apps.document',parents:[c.IMAGE_FOLDER_ID]},f.getBlob(),{ocrLanguage:'ko',fields:'id'});body+='\n'+DocumentApp.openById(converted.id).getBody().getText();}finally{if(converted)DriveApp.getFileById(converted.id).setTrashed(true);}
  }if(!body.trim())throw Error('내용 또는 OCR 텍스트 없음');addWork('manual:'+Utilities.getUuid(),d,p.base64?'Image OCR':'Manual','',Session.getActiveUser().getEmail(),title,body.slice(0,12000),0,url);flushAiSummaries();return '등록 완료. 업무 탭에서 검토 후 시간을 입력하세요.';});}
function ssApi(path,method,payload){const token=PropertiesService.getScriptProperties().getProperty('SMARTSHEET_TOKEN');if(!token)throw Error('Script Properties에 SMARTSHEET_TOKEN 필요');for(let i=0;i<4;i++){const r=UrlFetchApp.fetch('https://api.smartsheet.com/2.0'+path,{method:method||'get',headers:{Authorization:'Bearer '+token},contentType:'application/json',payload:payload?JSON.stringify(payload):undefined,muteHttpExceptions:true});const code=r.getResponseCode();if(code>=200&&code<300)return JSON.parse(r.getContentText());if((code===429||code>=500)&&method!=='post'){Utilities.sleep((i+1)*1000);continue;}throw Error('Smartsheet HTTP '+code+': '+r.getContentText().slice(0,300));}throw Error('Smartsheet 일시 오류. 재시도 필요');}
function loadSS(id){if(!/^\d+$/.test(id))throw Error('Smartsheet Sheet ID 필요');return ssApi('/sheets/'+id+'?includeAll=true&level=2&include=objectValue');}
function importCategories(){if(cfg().SS_MODE==='WBS_DAILY')return importWbsCategories();locked(()=>{const c=cfg(),s=loadSS(c.SMARTSHEET_SOURCE_ID),pc=s.columns.find(x=>x.title===c.SS_PROJECT),tc=s.columns.find(x=>x.title===c.SS_TASK);if(!pc||!tc)throw Error('Project/Task 컬럼명 확인');const old=Object.fromEntries(rows('분류').map(r=>[String(r[4]),r[3]]));const out=s.rows.map(r=>{const get=id=>{const v=r.cells.find(x=>x.columnId===id);return v?(v.displayValue||v.value||''):'';};return [String(r.id),get(pc.id),get(tc.id),old[String(r.id)]||String(get(tc.id)),String(r.id)];}).filter(r=>r[1]&&r[2]);if(!out.length)throw Error('Project/Task가 모두 있는 행 없음. 계층 구조라면 매핑 조정 필요');tab('분류').getRange(2,1,Math.max(1,tab('분류').getLastRow()-1),5).clearContent();tab('분류').getRange(2,1,out.length,5).setValues(out.map(r=>r.map(literal)));log('분류가져오기',out.length);});}
function workRange(a,b){return rows('업무').filter(r=>textDate(r[1])>=a&&textDate(r[1])<=b).sort((x,y)=>String(x[0]).localeCompare(String(y[0])));}
function emailStats(w){const counts={};w.filter(r=>r[2]==='Gmail').forEach(r=>{const k=textDate(r[1])+' / '+(r[7]||'미분류')+' / '+r[3]+' / '+r[4]+' / '+r[5];counts[k]=(counts[k]||0)+1;});return '메일 '+w.filter(r=>r[2]==='Gmail').length+'건 (수신 '+w.filter(r=>r[2]==='Gmail'&&r[3]==='수신').length+' / 발신 '+w.filter(r=>r[2]==='Gmail'&&r[3]==='발신').length+')\n'+Object.entries(counts).map(([k,n])=>k+' : '+n+'건').join('\n');}
function snapshot(a,b){return workRange(a,b).map(r=>[r[0],textDate(r[1]),r[2],r[3],r[4],r[5],r[7],r[8],r[9],r[10],r[13],snapshotTaskId(r[7],r[8])]);}
function summary(a,b){const w=workRange(a,b),groups={};w.forEach(r=>{const key=(r[7]||'미분류')+' / '+(r[8]||'미지정');(groups[key]||(groups[key]=[])).push(r);});return emailStats(w)+'\n\n'+Object.entries(groups).map(([k,v])=>k+' | '+v.reduce((n,r)=>n+(Number(r[10])||0),0)+'h\n'+v.map(r=>textDate(r[1])+' · '+r[9]+' ['+r[2]+(r[3]?' '+r[3]:'')+']').join('\n')).join('\n\n')||'등록 업무 없음';}
function requestPrompt(){requireAdmin();const u=SpreadsheetApp.getUi(),p=u.prompt('승인 요청','DAILY 또는 WEEKLY 또는 MONTHLY,시작일,종료일',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const [t,a,b]=p.getResponseText().split(',').map(x=>x.trim());locked(()=>makeRequest(t,a,b,false));}
function makeRequest(t,a,b,scheduled){if(!['DAILY','WEEKLY','MONTHLY'].includes(t)||date(b)<date(a))throw Error('요청 유형/기간 확인');const key=t+':'+a+':'+b;if(scheduled&&rows('승인').some(r=>r[0]===key))return;const id=scheduled?key:key+':'+Utilities.getUuid();append('승인',[id,t,a,b,reportBody(t,a,b),'대기',new Date(),'','','',hash(snapshot(a,b)),'대기','']);sendRequest(tab('승인').getLastRow());}
function sendRequest(i){const s=tab('승인'),r=s.getRange(i,1,1,13).getValues()[0];if(r[11]==='발송완료')return;if(r[11]==='발송중')throw Error('메일 발송 결과 불명확: 보낸메일 확인 후 메일상태를 관리자 직접 수정');const c=cfg();if(!c.ADMIN_EMAIL)throw Error('관리자 이메일 설정 필요');s.getRange(i,12).setValue('발송중');SpreadsheetApp.flush();try{MailApp.sendEmail({to:c.ADMIN_EMAIL,subject:'[업무 승인] '+r[1]+' '+textDate(r[2])+' ~ '+textDate(r[3]),body:String(r[4]).slice(0,20000)+'\n\n※ 본문은 수집 업무 기반 자동 초안(AI 또는 규칙)입니다. 사실관계·공수 확인 후 승인하세요.\n수정 및 승인: '+book().getUrl()+'#gid='+s.getSheetId()+'&range=A'+i+'\n승인 탭 행 선택 후 업무자동화 > 선택 요청 승인'});s.getRange(i,12).setValue('발송완료');}catch(e){s.getRange(i,13).setValue(String(e));throw e;}}
function selectedRequest(){const s=book().getActiveSheet(),i=s.getActiveCell().getRow();if(s.getName()!=='승인'||i<2)throw Error('승인 탭의 요청 행 선택');return {s,i,r:s.getRange(i,1,1,13).getValues()[0]};}
function reviseSelected(){requireAdmin();locked(()=>{const {s,i,r}=selectedRequest();if(r[5]==='승인')throw Error('승인된 요청은 새 요청으로 생성하세요');s.getRange(i,11).setValue(hash(snapshot(textDate(r[2]),textDate(r[3]))));s.getRange(i,12).setValue('대기');s.getRange(i,13).clearContent();sendRequest(i);});}
function regenerateSelected(){requireAdmin();const u=SpreadsheetApp.getUi();if(u.alert('본문 다시 작성','선택 요청의 본문을 현재 업무 기준으로 다시 작성합니다. 직접 수정한 본문은 덮어씁니다. 계속할까요?',u.ButtonSet.YES_NO)!==u.Button.YES)return;locked(()=>{const {s,i,r}=selectedRequest();if(r[5]==='승인')throw Error('승인된 요청은 새 요청으로 생성하세요');const a=textDate(r[2]),b=textDate(r[3]);s.getRange(i,5).setValue(literal(reportBody(r[1],a,b)));s.getRange(i,11).setValue(hash(snapshot(a,b)));s.getRange(i,12).setValue('대기');s.getRange(i,13).clearContent();sendRequest(i);});}
function approveSelected(){const admin=requireAdmin();locked(()=>{const {s,i,r}=selectedRequest();if(r[5]==='승인')return;const a=textDate(r[2]),b=textDate(r[3]),w=workRange(a,b),frozen=snapshot(a,b);if(hash(frozen)!==r[10])throw Error('수집/업무가 변경되었습니다. 본문 확인 후 수정 재요청하세요.');
  if(w.some(x=>!x[7]||!x[8]||x[13]!=='검토완료'||x[10]===''||!Number.isFinite(Number(x[10]))||Number(x[10])<0||Number(x[10])>24))throw Error('모든 업무의 Project/Task·시간·검토완료 확인 필요');
  const totals={};w.forEach(x=>{const d=textDate(x[1]);totals[d]=(totals[d]||0)+Number(x[10]);});if(Object.values(totals).some(h=>h>24))throw Error('일별 시간 합계 24h 초과');
  const cats=rows('분류');if(w.some(x=>!cats.some(c=>c[1]===x[7]&&taskCategoryMatches(c,x[8]))))throw Error('Smartsheet 분류와 일치하지 않는 Project/Task');
  let url=r[9];if(r[1]!=='DAILY'&&!url){url=exportReport(r);s.getRange(i,10).setValue(url);SpreadsheetApp.flush();}
  // Preserve immutable approved snapshot in Script Properties-backed Drive JSON file, not editable work rows.
  const folder=cfg().REPORT_FOLDER_ID;if(!folder)throw Error('보고서/승인 스냅샷 저장 폴더 필요');const file=DriveApp.getFolderById(folder).createFile('approval_'+r[0].replace(/:/g,'_')+'.json',JSON.stringify(frozen),MimeType.PLAIN_TEXT);
  PropertiesService.getScriptProperties().setProperty('SNAP_'+r[0],file.getId());s.getRange(i,6).setValue('승인');s.getRange(i,8,1,2).setValues([[admin,new Date()]]);SpreadsheetApp.flush();log('승인',r[0]);});syncApproved();}
function exportReport(r){if(r[1]==='WEEKLY')return exportWeeklyTemplate(r);const c=cfg(),weekly=r[1]==='WEEKLY',tid=weekly?c.WEEKLY_TEMPLATE_ID:c.MONTHLY_TEMPLATE_ID;if(!tid||!c.REPORT_FOLDER_ID)throw Error('지정양식 템플릿/저장폴더 설정 필요');const title=r[1]+'_'+textDate(r[2])+'_'+textDate(r[3]);const f=DriveApp.getFileById(tid).makeCopy(title,DriveApp.getFolderById(c.REPORT_FOLDER_ID));try{const replacements={'{{TITLE}}':title,'{{START}}':textDate(r[2]),'{{END}}':textDate(r[3]),'{{BODY}}':String(r[4])};const sec=typeof monthlySections==='function'?monthlySections(r[4]):{};Object.assign(replacements,{'{{SUMMARY}}':sec['요약']||'','{{ACHIEVEMENTS}}':sec['주요 성과']||'','{{RISKS}}':sec['이슈·리스크']||'','{{NEXT}}':sec['다음 달 계획']||'','{{HOURS}}':sec['공수']||''});if(weekly){const d=DocumentApp.openById(f.getId());Object.entries(replacements).forEach(([k,v])=>d.getBody().replaceText(k.replace(/[{}]/g,'\\$&'),v.replace(/\$/g,'$$$$')));d.saveAndClose();}else{const p=SlidesApp.openById(f.getId());let bodyCount=0;Object.entries(replacements).forEach(([k,v])=>{const count=p.replaceAllText(k,v);if(k==='{{BODY}}'||k==='{{SUMMARY}}')bodyCount+=count;});if(!bodyCount)throw Error('월간 지정양식 필드 매핑 필요: {{BODY}} 또는 {{SUMMARY}} 자리표시자 없음');p.saveAndClose();}return f.getUrl();}catch(e){f.setTrashed(true);throw e;}}
function syncApproved(){requireAdmin();if(cfg().SS_MODE==='WBS_DAILY')return syncWbsApproved();locked(()=>{const c=cfg();if(!c.SMARTSHEET_TARGET_ID)return;const approved=rows('승인').filter(r=>r[5]==='승인');const entries=new Map();approved.forEach(r=>{const fid=PropertiesService.getScriptProperties().getProperty('SNAP_'+r[0]);if(!fid)throw Error('승인 스냅샷 없음: '+r[0]);JSON.parse(DriveApp.getFileById(fid).getBlob().getDataAsString()).forEach(x=>entries.set(x[0],x));});const remote=loadSS(c.SMARTSHEET_TARGET_ID),names=[c.SS_KEY,c.SS_DATE,c.SS_PROJECT,c.SS_TASK,c.SS_HOURS,c.SS_SUMMARY],cols=names.map(n=>{const col=remote.columns.find(x=>x.title===n);if(!col)throw Error('대상 컬럼 없음: '+n);return col.id;});const index=new Map();remote.rows.forEach(r=>{const cell=r.cells.find(x=>x.columnId===cols[0]);if(cell&&cell.value){if(index.has(String(cell.value)))throw Error('Smartsheet EntryKey 중복');index.set(String(cell.value),r.id);}});
  entries.forEach((x,key)=>{const values=[key,x[1],x[6],x[7],Number(x[9]),x[8]],payloadHash=hash(values),previous=rows('동기화').find(r=>r[0]===key);if(previous&&previous[2]===payloadHash&&previous[3]==='완료'&&index.has(key))return;try{const id=index.get(key),item={cells:cols.map((columnId,i)=>({columnId,value:values[i],strict:true}))};if(id)item.id=id;else item.toBottom=true;const result=ssApi('/sheets/'+c.SMARTSHEET_TARGET_ID+'/rows',id?'put':'post',[item]);const rid=id||(Array.isArray(result.result)?result.result[0].id:result.result.id);index.set(key,rid);syncLog(key,String(rid),payloadHash,'완료','');}catch(e){syncLog(key,'',payloadHash,'오류',String(e));throw e;}});
});}
function syncLog(key,id,h,state,error){const list=rows('동기화'),i=list.findIndex(r=>r[0]===key),v=[key,id,h,state,new Date(),error];if(i<0)append('동기화',v);else tab('동기화').getRange(i+2,1,1,6).setValues([v.map(literal)]);}
function working(s){
  // All scheduled daily/weekly/monthly work shares this Korea-time calendar.
  const wd=Number(Utilities.formatDate(date(s),TZ,'u'));
  if(wd===6||wd===7)return false; // Saturday/Sunday need no holiday-sheet entry.
  return !rows('휴일').some(r=>textDate(r[0]).trim()===s);
}
function lastWorking(s){const d=date(s),ym=s.slice(0,7);let n=shift(s,1);while(n.slice(0,7)===ym){if(working(n))return false;n=shift(n,1);}return working(s);}
function enableAutomation(){requireAdmin();const c=cfg();workflowName();workflowProject();workflowRecipients();if(!tab('보고서'))throw Error('setupWorkflow를 먼저 실행하세요.');['REPORT_FOLDER_ID','WEEKLY_TEMPLATE_ID','SMARTSHEET_SOURCE_ID'].forEach(k=>{if(!c[k])throw Error('설정 필요: '+k);});if(!PropertiesService.getScriptProperties().getProperty('SMARTSHEET_TOKEN'))throw Error('SMARTSHEET_TOKEN 필요');DriveApp.getFolderById(c.REPORT_FOLDER_ID);const weeklyMime=DriveApp.getFileById(c.WEEKLY_TEMPLATE_ID).getMimeType();if(!['application/vnd.google-apps.document','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(weeklyMime))throw Error('주간 양식은 Docs/DOCX 필요');if(!c.MONTHLY_TEMPLATE_ID)throw Error('MONTHLY_TEMPLATE_ID 필요');if(DriveApp.getFileById(c.MONTHLY_TEMPLATE_ID).getMimeType()!=='application/vnd.google-apps.presentation')throw Error('월간 양식은 변환이 완료된 Google Slides 필요');loadSS(c.SMARTSHEET_SOURCE_ID);projectInputRules();ScriptApp.getProjectTriggers().filter(t=>['scheduler','workflowScheduler'].includes(t.getHandlerFunction())).forEach(t=>ScriptApp.deleteTrigger(t));ScriptApp.newTrigger('scheduler').timeBased().everyMinutes(5).create();log('자동화','v0.2 활성화 / 근무일 18시 수집, 주/월말 근무일 13시 주간 Docs·월간 Slides');}
function disableAutomation(){requireAdmin();ScriptApp.getProjectTriggers().filter(t=>['scheduler','workflowScheduler'].includes(t.getHandlerFunction())).forEach(t=>ScriptApp.deleteTrigger(t));log('자동화','중지');}
function scheduler(){return workflowScheduler();}
