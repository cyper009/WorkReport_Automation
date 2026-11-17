// Latest: 업무 원문 열 제거 반영. Diagnostic reads A:N, collectedAt=N.
// Mail policy: received = registered From AND (registered To OR project title).
// Sent = registered To AND project title. Cc/Bcc and Calendar invitations are excluded.
function projectInputRules(){
  if(!tab('프로젝트수신자'))throw Error('프로젝트수신자 탭이 필요합니다.');
  const out=rows('프로젝트수신자').filter(r=>String(r[0]).toUpperCase()==='Y').map(r=>({project:String(r[1]).trim(),emails:inputEmails(r[2]),titles:String(r[3]||r[1]).split('|').map(x=>x.trim().toLowerCase()).filter(Boolean)}));
  if(!out.length||out.some(r=>!r.project||!r.titles.length))throw Error('프로젝트수신자 탭의 사용=Y, Project, 제목 식별어 확인');
  return out;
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
  const r=tab('업무').getRange(row,1,1,14).getValues()[0],match=String(r[0]).match(/^gmail:([^:]+)/);
  if(!match)throw Error('Gmail 업무 행을 선택하세요.');
  const m=GmailApp.getMessageById(match[1]),own=[Session.getEffectiveUser().getEmail(),...GmailApp.getAliases()].map(x=>x.toLowerCase());
  const sent=inputEmails(m.getFrom()).some(x=>own.includes(x)),addresses=inputEmails(m.getTo());
  const rules=projectInputRules(),result=rules.map(rule=>({project:rule.project,matchedSenders:rule.emails.filter(e=>inputEmails(m.getFrom()).includes(e)),matchedRecipients:rule.emails.filter(e=>addresses.includes(e)),matchedTitleWords:rule.titles.filter(k=>m.getSubject().toLowerCase().includes(k))}));
  console.log(JSON.stringify({row,id:match[1],recipientPolicy:'RECEIVED_FROM_AND_TO_OR_TITLE__SENT_TO_AND_TITLE',calendarInvitationExcluded:isCalendarInviteEmail(m),collectedAt:String(r[13]),recordedDirection:r[3],from:m.getFrom(),to:m.getTo(),subject:m.getSubject(),currentDirection:sent?'발신':'수신',rules:result,currentIncludedProjects:isCalendarInviteEmail(m)?[]:inputProjects(rules,m.getSubject(),m.getTo(),'Gmail',sent,m.getFrom())},null,2));
}
