// Optional first-time bootstrap for a new bound spreadsheet. No external I/O or scheduling.
function initializeWorkbook(){
 const ss=SpreadsheetApp.getActive();if(!ss)throw Error('Google Sheet에서 확장 프로그램 > Apps Script로 열어 실행하세요.');
 const headers={
  '설정':['키','값','설명'],
  '업무':['ID','업무일','소스','방향','상대방','제목','Project','Task','업무요약','시간','일정시간참고','원본링크','검토','수집시각'],
  '분류':['TaskKey','Project','Task','키워드(|구분)','SmartsheetRowID'],
  '승인':['ID','유형','시작일','종료일','본문(수정가능)','상태','요청시각','승인자','승인시각','결과URL','SnapshotHash','메일상태','오류'],
  '동기화':['EntryKey','RemoteRowID','PayloadHash','상태','시각','오류'],
  '휴일':['날짜','설명'],'로그':['시각','작업','결과'],
  '프로젝트수신자':['사용(Y/N)','Project','수신자 이메일(쉼표 구분)','제목 식별어(|구분)','설명']
 };
 // Abort before mutations if an existing populated sheet has incompatible headers.
 Object.entries(headers).forEach(([name,h])=>{const s=ss.getSheetByName(name);if(s&&s.getLastRow()>0){const actual=s.getRange(1,1,1,h.length).getValues()[0];if(h.some((v,i)=>actual[i]!==v))throw Error(name+' 헤더가 다릅니다. 기존 데이터는 유지했습니다. 현재 14열 버전 구조를 확인하세요.');}});
 Object.entries(headers).forEach(([name,h])=>{const s=ss.getSheetByName(name)||ss.insertSheet(name);if(s.getLastRow()===0)s.getRange(1,1,1,h.length).setValues([h]);s.setFrozenRows(1);});
 const defaults=[['ADMIN_EMAIL',Session.getEffectiveUser().getEmail(),'실제 승인 계정'],['CALENDAR_IDS','primary','쉼표 구분'],['GMAIL_QUERY','in:anywhere -in:spam -in:trash','실행 계정 Gmail'],['LOOKBACK_DAYS','7','1~31일'],['REPORT_FOLDER_ID','','보고서/승인 스냅샷 폴더'],['IMAGE_FOLDER_ID','','initializeImageStorage로 준비'],['WEEKLY_TEMPLATE_ID','','Docs 또는 DOCX 양식'],['MONTHLY_TEMPLATE_ID','','Slides 양식'],['SMARTSHEET_SOURCE_ID','','숫자 Sheet ID'],['SMARTSHEET_TARGET_ID','','별도 원장 모드 전용'],['SS_PROJECT','Project','별도 원장 모드 전용'],['SS_TASK','Task','Task 컬럼'],['SS_KEY','EntryKey','별도 원장 모드 전용'],['SS_DATE','WorkDate','별도 원장 모드 전용'],['SS_HOURS','A_Time','일별 시간(h)'],['SS_SUMMARY','Summary','별도 원장 모드 전용'],['SS_MODE','WBS_DAILY','승인 후 번호 Task 생성'],['DEFAULT_PROJECT','','분류/프로젝트수신자의 Project 값'],['PROJECT_KEYWORDS','','수동 입력 후보용 | 구분'],['SS_DAILY_CONFIRMED','YES','일별 시간 모드'],['CHAT_ENABLED','FALSE','설정 완료 후 TRUE'],['CHAT_SCOPE','ALL_JOINED','참여 전체 공간에서 제목 조건 적용'],['CHAT_SPACE_IDS','','전체 모드는 생략'],['CHAT_MAX_MESSAGES','1000','1~5000'],['AI_PROVIDER','OFF','OFF / ANTHROPIC(Claude, ANTHROPIC_API_KEY) / OPENAI(GPT, OPENAI_API_KEY). 키는 Script Properties에만'],['AI_MODEL','claude-opus-5-5','ANTHROPIC은 claude 모델 ID, OPENAI는 GPT 모델 ID 직접 입력'],['AI_ITEM_EFFORT','low','업무 행 요약 low/medium/high'],['AI_REPORT_EFFORT','medium','일·주·월 보고 low/medium/high'],['AI_OPENAI_REASONING','FALSE','OPENAI 추론 모델이면 TRUE(effort를 reasoning_effort로 전달)'],['AI_SEND_BODY','TRUE','FALSE면 메일·Chat 본문과 업무요약 없이 제목·Project·시간만 전송'],['AI_INTERNAL_DOMAINS','','사내 메일 도메인(쉼표 구분). 상대방을 [내부]/[외부:도메인]으로 표기'],['AI_SEND_NAMES','FALSE','TRUE면 상대방 표시 이름을 AI에 전달'],['AI_MAX_ITEMS','300','보고 1건당 AI 입력 업무 수 상한'],['AI_TIME_BUDGET_SEC','150','실행 1회당 AI 호출 시간 한도(10~300초)']];
 const s=ss.getSheetByName('설정'),known=new Set(s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,1).getValues().map(r=>r[0]));defaults.filter(r=>!known.has(r[0])).forEach(r=>s.appendRow(r));
 PropertiesService.getScriptProperties().setProperty('BOOK_ID',ss.getId());
 console.log('초기 구조 준비 완료. 설정/프로젝트수신자 입력 후 setup을 실행하세요. 기존 값은 덮어쓰지 않았습니다.');
}
