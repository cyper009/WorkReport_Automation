// Optional first-time bootstrap for a new bound spreadsheet. No external I/O or scheduling.
function initializeWorkbook(){
 const ss=SpreadsheetApp.getActive();if(!ss)throw Error('Google Sheet에서 확장 프로그램 > Apps Script로 열어 실행하세요.');
 migrateProjectNameSetting(ss.getSheetByName('설정'));
 const headers={
  '설정':['키','값','설명'],
  '업무':workHeaders(),
  '분류':['TaskKey','Project','Task','키워드(|구분)','SmartsheetRowID'],
  '동기화':['EntryKey','RemoteRowID','PayloadHash','상태','시각','오류'],
  '휴일':['날짜','설명'],'로그':['시각','작업','결과']
 };
 // Abort before mutations if an existing populated sheet has incompatible headers.
 Object.entries(headers).forEach(([name,h])=>{const s=ss.getSheetByName(name);if(s&&s.getLastRow()>0){if(name==='업무'){workSheetLayout(s);return;}const actual=s.getRange(1,1,1,h.length).getValues()[0];if(h.some((v,i)=>actual[i]!==v))throw Error(name+' 헤더가 다릅니다. 기존 데이터는 유지했습니다. 현재 13열 버전 구조를 확인하세요.');}});
 migrateWorkSheetSchema(ss);
 Object.entries(headers).forEach(([name,h])=>{const s=ss.getSheetByName(name)||ss.insertSheet(name);if(s.getLastRow()===0)s.getRange(1,1,1,h.length).setValues([h]);s.setFrozenRows(1);});
 const defaults=[['ADMIN_EMAIL',Session.getEffectiveUser().getEmail(),'실제 승인 계정'],['CALENDAR_IDS','primary','쉼표 구분'],['GMAIL_QUERY','in:anywhere -in:spam -in:trash','실행 계정 Gmail'],['LOOKBACK_DAYS','7','1~31일'],['REPORT_FOLDER_ID','','보고서/승인 스냅샷 폴더'],['IMAGE_FOLDER_ID','','initializeImageStorage로 준비'],['WEEKLY_TEMPLATE_ID','','Docs 또는 DOCX 양식'],['MONTHLY_TEMPLATE_ID','','변환 완료된 Google Slides 양식'],['SMARTSHEET_SOURCE_ID','','숫자 Sheet ID'],['SMARTSHEET_TARGET_ID','','별도 원장 모드 전용'],['SS_PROJECT','Project','별도 원장 모드 전용'],['SS_TASK','Task','Task 컬럼'],['SS_KEY','EntryKey','별도 원장 모드 전용'],['SS_DATE','WorkDate','별도 원장 모드 전용'],['SS_HOURS','A_Time','일별 시간(h)'],['SS_SUMMARY','Summary','별도 원장 모드 전용'],['SS_MODE','WBS_DAILY','승인 후 번호 Task 생성'],['PROJECT_NAME','','메일·보고서 표시명. WBS 업무 Project는 Smartsheet 파일명 자동 적용'],['PROJECT_KEYWORDS','','제목/일정명/채팅방명 식별어 | 구분'],['SS_DAILY_CONFIRMED','YES','일별 시간 모드'],['CHAT_ENABLED','FALSE','설정 완료 후 TRUE'],['CHAT_SCOPE','ALL_JOINED','참여 전체 공간에서 제목 조건 적용'],['CHAT_SPACE_IDS','','전체 모드는 생략'],['CHAT_MAX_MESSAGES','1000','1~5000'],['AI_PROVIDER','OFF','OFF / ANTHROPIC(Claude, ANTHROPIC_API_KEY) / OPENAI(GPT, OPENAI_API_KEY). 키는 Script Properties에만'],['AI_MODEL','claude-opus-5-5','ANTHROPIC은 claude 모델 ID, OPENAI는 GPT 모델 ID 직접 입력'],['AI_ITEM_EFFORT','low','업무 행 요약 low/medium/high'],['AI_REPORT_EFFORT','medium','일·주·월 보고 low/medium/high'],['AI_OPENAI_REASONING','FALSE','OPENAI 추론 모델이면 TRUE(effort를 reasoning_effort로 전달)'],['AI_SEND_BODY','TRUE','FALSE면 메일·Chat 본문과 업무요약 없이 제목·Project·시간만 전송'],['AI_INTERNAL_DOMAINS','','사내 메일 도메인(쉼표 구분). 상대방을 [내부]/[외부:도메인]으로 표기'],['AI_SEND_NAMES','FALSE','TRUE면 상대방 표시 이름을 AI에 전달'],['AI_MAX_ITEMS','300','보고 1건당 AI 입력 업무 수 상한'],['AI_TIME_BUDGET_SEC','150','실행 1회당 AI 호출 시간 한도(10~300초)']];
 const s=ss.getSheetByName('설정'),known=new Set(s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,1).getValues().map(r=>r[0]));defaults.filter(r=>!known.has(r[0])).forEach(r=>s.appendRow(r));
 PropertiesService.getScriptProperties().setProperty('BOOK_ID',ss.getId());
 console.log('초기 구조 준비 완료. setupWorkflow 실행 후 설정 A:C를 입력하세요. 기존 값은 덮어쓰지 않았습니다.');
}
function migrateProjectNameSetting(s){
 if(!s||s.getLastRow()<2)return;
 const values=s.getRange(2,1,s.getLastRow()-1,3).getValues(),lookup=key=>values.map((r,i)=>({row:i+2,key:String(r[0]||'').trim(),value:String(r[1]??'').trim()})).filter(r=>r.key===key);
 const old=lookup('DEFAULT_PROJECT'),current=lookup('PROJECT_NAME'),previous=old.length?old[old.length-1].value:'',name=current.length?current[current.length-1].value:'';
 if(previous&&name&&previous!==name)throw Error('PROJECT_NAME과 이전 DEFAULT_PROJECT 값이 다릅니다. 기존 업무·분류·전송 이력을 유지하려면 PROJECT_NAME을 이전 DEFAULT_PROJECT와 동일하게 맞춘 뒤 setupWorkflow를 다시 실행하세요. 설정은 변경하지 않았습니다.');
 if(!name&&previous){if(current.length)s.getRange(current[current.length-1].row,2,1,1).setValues([[literal(previous)]]);else s.appendRow(['PROJECT_NAME',literal(previous),'수집·분류·전송·메일·보고서 공통 Project명']);}
 // Remove the old key in A:C only, preserving independently managed columns and row positions.
 old.forEach(r=>s.getRange(r.row,1,1,3).clearContent());
}
// Retain legacy approval data, but remove the retired tab from the active workflow.
function archiveUnusedApproval(ss){
 const sheet=ss.getSheetByName('승인');if(!sheet)return '';
 let name='보관_승인',n=1;while(ss.getSheetByName(name))name='보관_승인_'+n++;
 const work=ss.getSheetByName('업무');if(work){work.showSheet();ss.setActiveSheet(work);}
 sheet.setName(name);sheet.hideSheet();return name;
}
function cleanupUnusedSheets(){requireAdmin();const name=locked(()=>{const archived=archiveUnusedApproval(book());log('미사용 탭 정리',archived?'승인 → '+archived+' (숨김, 데이터 유지)':'승인 탭 없음 / 동기화·로그 유지');return archived;});SpreadsheetApp.getUi().alert(name?'승인 탭을 '+name+'으로 보관하고 숨겼습니다. 동기화·로그는 유지합니다.':'정리할 승인 탭이 없습니다. 동기화·로그는 현재 사용 중이므로 유지합니다.');}
