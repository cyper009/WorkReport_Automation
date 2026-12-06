// Latest: 업무 원문 열 제거 반영. Diagnostic reads A:M, collectedAt=M.
// Mail policy: received = registered From AND (registered To OR project title).
// Sent = registered To AND project title. Cc/Bcc and Calendar invitations are excluded.
function projectRuleHeaders(){return ['사용(Y/N)','Project','수신자 이메일(쉼표 구분)','제목 식별어(|구분)','설명'];}
function integratedProjectRulesExist(s){if(!s||s.getLastColumn()<9)return false;const actual=s.getRange(1,5,1,5).getValues()[0];return projectRuleHeaders().every((v,i)=>actual[i]===v);}
function legacyProjectRuleSheet(){const candidates=['프로젝트수신자','프로젝트 수신자'].map(n=>tab(n)).filter(Boolean);if(candidates.length>1)throw Error('프로젝트수신자 탭이 두 개입니다. 기존 규칙을 확인한 후 하나로 정리하세요.');return candidates[0]||null;}
function projectInputRules(){
  const c=cfg(),project=dataProjectName();
  // An explicit key selects A:C, even when its value is blank. Never fall back to old addresses.
  if(Object.prototype.hasOwnProperty.call(c,'WORKING_MEMBER')){
    const titles=String(c.PROJECT_KEYWORDS||project).split('|').map(x=>x.trim().toLowerCase()).filter(Boolean);
    if(!project||!titles.length)throw Error('설정 A:C의 PROJECT_NAME와 PROJECT_KEYWORDS를 확인하세요.');
    return [{project,emails:inputEmails(c.WORKING_MEMBER),titles}];
  }
  const settings=tab('설정'),legacy=integratedProjectRulesExist(settings)?null:legacyProjectRuleSheet();
  const data=integratedProjectRulesExist(settings)?(settings.getLastRow()<2?[]:settings.getRange(2,5,settings.getLastRow()-1,5).getValues()):(legacy?(legacy.getLastRow()<2?[]:legacy.getRange(2,1,legacy.getLastRow()-1,5).getValues()):[]);
  const out=data.filter(r=>String(r[0]).trim().toUpperCase()==='Y').map(r=>({project:String(r[1]||project).trim(),emails:inputEmails(r[2]),titles:String(r[3]||r[1]||project).split('|').map(x=>x.trim().toLowerCase()).filter(Boolean)}));
  if(!out.length||out.some(r=>!r.project||!r.titles.length))throw Error('설정 시트 E:I의 사용=Y, Project, 제목 식별어를 확인하세요.');
  if(project&&out.some(r=>r.project!==project))throw Error('이 Sheet는 연결한 WBS 파일명의 Project 한 개만 수집합니다. 다른 Project 규칙은 N으로 변경하거나 별도 Sheet에서 관리하세요.');
  return out;
}
function initializeProjectSettings(){return locked(initializeProjectSettingsData);}
function initializeProjectSettingsData(){
 const ss=book(),s=tab('설정');if(!s)throw Error('설정 시트가 없습니다. setupWorkflow를 실행하세요.');
 removeEarlierProjectSettings(s);
 const current=cfg();
 if(Object.prototype.hasOwnProperty.call(current,'WORKING_MEMBER')||(!integratedProjectRulesExist(s)&&!legacyProjectRuleSheet()))return initializeKeyProjectSettings(s,current);
 const old=legacyProjectRuleSheet(),legacy=old&&old.getLastRow()>1?old.getRange(2,1,old.getLastRow()-1,5).getValues().filter(r=>r.some(v=>String(v||'').trim())):[],headers=projectRuleHeaders();
 if(s.getMaxColumns()<9)s.insertColumnsAfter(s.getMaxColumns(),9-s.getMaxColumns());
 const exists=integratedProjectRulesExist(s),area=s.getRange(1,5,Math.max(1,s.getLastRow()),5).getValues();if(!exists&&area.some(r=>r.some(v=>String(v||'').trim())))throw Error('설정 E:I에 다른 내용이 있습니다. 수신 규칙 공간을 확보한 뒤 다시 실행하세요. 기존 내용은 유지했습니다.');
 const data=exists&&s.getLastRow()>1?s.getRange(2,5,s.getLastRow()-1,5).getValues().filter(r=>r.some(v=>String(v||'').trim())):[],c=cfg();
 const normalized=values=>JSON.stringify(values.map(r=>r.map(v=>String(v??'').trim())));if(data.length&&legacy.length&&normalized(data)!==normalized(legacy))throw Error('설정 E:I와 기존 프로젝트수신자 내용이 다릅니다. 두 내용을 확인한 후 이전 탭을 보관하세요. 자동 덮어쓰기·통합은 하지 않았습니다.');
 if(!data.length&&legacy.length){const project=String(c.PROJECT_NAME||'').trim();if(project&&legacy.some(r=>String(r[0]).trim().toUpperCase()==='Y'&&String(r[1]||project).trim()!==project))throw Error('이전 수신 규칙의 사용=Y Project와 PROJECT_NAME가 다릅니다. 이전 탭을 보존했습니다.');}
 const required=Math.max(2,legacy.length+1,s.getLastRow());if(s.getMaxRows()<required)s.insertRowsAfter(s.getMaxRows(),required-s.getMaxRows());
 if(!exists)s.getRange(1,5,1,5).setValues([headers]);
 if(!data.length&&legacy.length)s.getRange(2,5,legacy.length,5).setValues(legacy.map(r=>r.map(literal)));
 else if(!data.length&&!legacy.length)s.getRange(2,5,1,5).setValues([['Y',c.PROJECT_NAME||'','',c.PROJECT_KEYWORDS||c.PROJECT_NAME||'','이 Sheet의 Project 수신 규칙']]);
 const defaults=[['REPORT_BUSINESS_NAME','','주간 상단 사업명. 빈칸=양식 유지, -=제거'],['REPORT_PROJECT_PERIOD','','주간 상단 사업기간. 빈칸=양식 유지, -=제거'],['REPORT_YEAR_PERIODS','','주간 연차별 기간. 한 줄에 1년차: 기간 형식, Alt+Enter 줄바꿈. -=제거']];
 const values=s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,3).getValues():[],known=new Set(values.map(r=>String(r[0]||'').trim())),missing=defaults.filter(r=>!known.has(r[0]));let last=1;values.forEach((r,i)=>{if(String(r[0]||'').trim())last=i+2;});
 if(missing.length){if(s.getMaxRows()<last+missing.length)s.insertRowsAfter(s.getMaxRows(),last+missing.length-s.getMaxRows());s.getRange(last+1,1,missing.length,3).setValues(missing);s.getRange(last+1,2,missing.length,1).setWrap(true);}
 s.getRange(1,5,1,5).setBackground('#EAF4FF').setFontWeight('bold');s.getRange(2,5,s.getMaxRows()-1,1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Y','N'],true).setAllowInvalid(false).build());s.getRange(2,7,s.getMaxRows()-1,3).setWrap(true);SpreadsheetApp.flush();
 let archived='';if(old){let name='보관_프로젝트수신자',n=1;while(ss.getSheetByName(name))name='보관_프로젝트수신자_'+n++;s.showSheet();ss.setActiveSheet(s);old.setName(name);old.hideSheet();archived=name;}
 return {migrated:!data.length?legacy.length:0,archived};
}
function removeEarlierProjectSettings(s){
 if(s.getLastRow()<2)return;
 const values=s.getRange(2,1,s.getLastRow()-1,3).getValues();
 // Keep each key's last value, even when deliberately empty; preserve row numbers and E:I.
 for(const key of ['PROJECT_KEYWORDS','PROJECT_NAME']){
  const matches=[];values.forEach((r,i)=>{if(String(r[0]||'').trim()===key)matches.push(i+2);});
  matches.slice(0,-1).forEach(row=>s.getRange(row,1,1,3).clearContent());
 }
}
function initializeKeyProjectSettings(s,c){
 const defaults=[['ADMIN_NAME','','ADMIN_EMAIL 계정의 한글 이름 (월간 PM/PMO)'],['PROJECT_MEMBERS','','기존 Project Member 이름. 월간 Member 표시'],['INTERX_PROJECT_MEMBERS','','인터엑스 Project Member 이름. 월간 Member에 추가, 쉼표 또는 줄바꿈 구분'],['SMARTSHEET_URL','','월간 Link용 대상 Project Smartsheet 브라우저 링크'],['MONTHLY_COMPANY_OKR','','최초 월간 Company OKR. 다음 달은 전월 보고서 수정값 유지'],['MONTHLY_OKR_GOAL','','최초 월간 OKR 목표. 다음 달은 전월 보고서 수정값 유지'],['MONTHLY_SOLUTION','','최초 월간 적용 솔루션. 다음 달은 전월 보고서 수정값 유지'],['WORKING_MEMBER','','수집 판정용 이메일. 쉼표 또는 줄바꿈 구분'],['PROJECT_KEYWORDS',c.PROJECT_NAME||'','메일 제목/일정 제목/채팅방 제목 식별어. | 구분'],['COLLECTION_CONDITIONS','수신=등록 From AND (등록 To OR 제목 일치); 발신=등록 To AND 제목 일치; Cc/Bcc·초대장 제외; 일정/Chat=제목 일치','설명용. 문구를 바꾸어도 프로그램 판정 조건은 변경되지 않음'],['REPORT_BUSINESS_NAME','','주간 상단 사업명. 빈칸=양식 유지, -=제거'],['REPORT_PROJECT_PERIOD','','주간 상단 사업기간. 빈칸=양식 유지, -=제거'],['REPORT_YEAR_PERIODS','','주간 연차별 기간. 한 줄에 1년차: 기간 형식, Alt+Enter 줄바꿈. -=제거']];
 const values=s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,3).getValues():[];let last=1;values.forEach((r,i)=>{if(String(r[0]||'').trim())last=i+2;});
 const missing=defaults.filter(r=>!Object.prototype.hasOwnProperty.call(c,r[0]));
 if(missing.length){if(s.getMaxRows()<last+missing.length)s.insertRowsAfter(s.getMaxRows(),last+missing.length-s.getMaxRows());s.getRange(last+1,1,missing.length,3).setValues(missing.map(r=>r.map(literal)));s.getRange(last+1,2,missing.length,1).setWrap(true);}
 SpreadsheetApp.flush();return {migrated:0,archived:'',mode:'A:C'};
}
function inputEmails(value){return [...new Set((String(value||'').toLowerCase().match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/g)||[]))];}
function inputProjects(rules,title,recipients,source,sent,sender){
  const txt=String(title||'').toLowerCase(),addresses=inputEmails(recipients),senders=inputEmails(sender);
  return [...new Set(rules.filter(r=>{const named=r.titles.some(k=>txt.includes(k)),addressed=r.emails.some(x=>addresses.includes(x)),registeredFrom=r.emails.some(x=>senders.includes(x));return source==='Gmail'?(sent?addressed&&named:registeredFrom&&(addressed||named)):named;}).map(r=>r.project))];
}
function inputProjectId(id,project){return id+':project:'+encodeURIComponent(project);}
// Read-only diagnostic. Enter the 업무 row number; logs the actual headers and matching rules.
function auditEmailProjectInput(){
  const u=SpreadsheetApp.getUi(),p=u.prompt('메일 수집 조건 진단','업무 탭 행 번호 (예: 70)',u.ButtonSet.OK_CANCEL);
  if(p.getSelectedButton()!==u.Button.OK)return;
  const row=Number(p.getResponseText());if(!Number.isInteger(row)||row<2||row>tab('업무').getLastRow())throw Error('유효한 업무 행 번호 필요');
  const r=tab('업무').getRange(row,1,1,13).getValues()[0],match=String(r[0]).match(/^gmail:([^:]+)/);
  if(!match)throw Error('Gmail 업무 행을 선택하세요.');
  const m=GmailApp.getMessageById(match[1]),own=[Session.getEffectiveUser().getEmail(),...GmailApp.getAliases()].map(x=>x.toLowerCase());
  const sent=inputEmails(m.getFrom()).some(x=>own.includes(x)),addresses=inputEmails(m.getTo());
  const rules=projectInputRules(),result=rules.map(rule=>({project:rule.project,matchedSenders:rule.emails.filter(e=>inputEmails(m.getFrom()).includes(e)),matchedRecipients:rule.emails.filter(e=>addresses.includes(e)),matchedTitleWords:rule.titles.filter(k=>m.getSubject().toLowerCase().includes(k))}));
  console.log(JSON.stringify({row,id:match[1],recipientPolicy:'RECEIVED_FROM_AND_TO_OR_TITLE__SENT_TO_AND_TITLE',calendarInvitationExcluded:isCalendarInviteEmail(m),collectedAt:String(r[12]),recordedDirection:r[3],from:m.getFrom(),to:m.getTo(),subject:m.getSubject(),currentDirection:sent?'발신':'수신',rules:result,currentIncludedProjects:isCalendarInviteEmail(m)?[]:inputProjects(rules,m.getSubject(),m.getTo(),'Gmail',sent,m.getFrom())},null,2));
}
