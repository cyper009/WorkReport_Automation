# Project별 설치·설정

## 이전 승인 탭 정리

현재 프로세스에서 승인 탭은 사용하지 않습니다. Code.gs와 WorkbookSetup.gs를 최신으로 교체·저장하고 Sheet를 새로고침한 뒤 업무자동화 → 설정 · 연결 관리 → 미사용 승인 탭 정리를 실행합니다. 승인 탭은 보관_승인으로 이름을 바꾸고 숨깁니다. 같은 보관 이름이 있으면 번호를 붙이며 데이터와 기존 보관 탭을 덮어쓰지 않습니다. 관리자 계정에서 실행하세요. 기존 이력은 보기 → 숨겨진 시트에서 확인할 수 있습니다.

새 설치는 승인 탭을 만들지 않으며 setup도 필수 탭으로 요구하지 않습니다. 동기화는 전송 결과·재전송 관리, 로그는 실행/오류 확인에 필요하므로 유지합니다. 정리 과정은 기존 업무·동기화·로그·보고서 데이터와 트리거를 변경하지 않습니다.

## 파일 적용

1. Project별 Google Sheet를 수동 생성합니다. 각 Sheet의 확장 프로그램 → Apps Script에서 별도 바인딩 프로젝트를 사용합니다. 하나의 Script 프로젝트를 여러 Sheet에 재연결하지 않습니다.
2. apps-script의 10개 .gs, Entry.html / ManualWork.html, appsscript.json을 등록합니다. 기존 Pilot은 같은 이름을 교체하고 신규 파일을 추가합니다.
3. 프로젝트 설정에서 매니페스트를 표시하고 제공한 JSON을 적용합니다. Drive v3 / Chat v1 서비스 식별자는 각각 한 번만 등록하며 서비스 +로 중복 추가하지 않습니다.
4. 저장 후 setupWorkflow를 실행하고 권한을 승인합니다. 기본 탭과 보고서 탭이 준비됩니다. 데이터는 지우지 않습니다.
5. 설정 A:C/E:I를 입력한 뒤 setupWorkflow를 다시 실행하고 Sheet를 새로고침합니다.

기존 Pilot은 먼저 disableAutomation 실행 후 Sheet를 복사해 백업합니다. 현재 업무 A:M 13열 구조를 사용합니다. 최신 파일을 모두 적용한 후 migrateWorkSheet를 실행하면 기존 업무 탭을 숨김 보관본으로 복사하고 검토 열을 제거합니다. 수집시각은 M열로 이동합니다. 이미 13열이면 반복 삭제하지 않습니다. setup/setupWorkflow도 알려진 이전 구조를 전환합니다. 알 수 없는 헤더에서는 삭제하지 않고 중지합니다. [13열 이전 절차](MIGRATION_13_COLUMNS.md)를 참고하세요.

initializeWorkbook is not defined 오류는 같은 프로젝트에 WorkbookSetup.gs의 initializeWorkbook 함수가 없는 경우입니다. 빈 Sheet뿐 아니라 기존 Pilot에서도 이 파일이 필요합니다. 배포본 전체 내용을 스크립트 파일 WorkbookSetup.gs에 추가/교체하고 저장한 뒤 setupWorkflow를 다시 실행합니다. 함수명과 파일명은 대소문자를 구분하고 HTML 파일로 등록하지 않습니다.

createWorkflowDocument is not defined 오류는 WorkflowDocs.gs의 함수가 프로젝트에 없는 경우입니다. 같은 Apps Script의 파일 + → 스크립트에서 WorkflowDocs를 만들고 배포본 WorkflowDocs.gs 전체 내용을 저장하세요. 이미 파일이 있다면 전체 내용을 교체합니다. 주간 Docs/월간 Slides가 공통으로 사용하는 파일이며 HTML로 등록하지 않습니다. 저장 후 Sheet를 새로고침하고 보고서 메뉴를 다시 실행합니다. 초기 설정·트리거 재등록은 필요 없습니다. Workflow.gs 최신본은 실행 전에 필수 함수 누락을 확인해 이 조치를 안내합니다.

## 설정 탭

설정은 A열 키 / B열 값 / C열 설명입니다. 아래 값은 Script Properties가 아닌 설정 탭에 입력합니다.

| 키 | 값 |
|---|---|
| ADMIN_EMAIL | 수동 적용·자동화 설정을 실행할 운영 계정 이메일 |
| NOTIFY_EMAILS | 일일/주간/월간 메일 수신자. 쉼표 구분, 빈칸은 ADMIN_EMAIL |
| PROJECT_NAME | 해당 Project 정확한 명칭. 분류/설정 E:I와 동일 |
| PROJECT_NAME | 수집·분류·전송·메일·보고서 공통 Project명. 필수 |
| SMARTSHEET_SOURCE_ID | 해당 Project의 숫자 Smartsheet Sheet ID |
| SS_MODE / SS_HOURS | WBS_DAILY / A_Time |
| SS_DAILY_CONFIRMED | YES |
| REPORT_FOLDER_ID | 생성 Docs 저장 폴더 ID |
| WEEKLY_TEMPLATE_ID | 주간 Google Docs 또는 DOCX 파일 ID |
| MONTHLY_TEMPLATE_ID | 월간 Google Slides 양식 ID |
| IMAGE_FOLDER_ID | 접근 가능한 이미지 폴더. initializeImageStorage로 준비 가능 |
| CALENDAR_IDS | primary 또는 접근 가능한 ID 목록, 쉼표 구분 |
| GMAIL_QUERY | 기본 in:anywhere -in:spam -in:trash |
| CHAT_ENABLED | FALSE로 연결 시험 후 TRUE |
| CHAT_SCOPE | 전체 참여 공간은 ALL_JOINED |
| CHAT_SPACE_IDS | ALL_JOINED면 등록하지 않아도 됨 |
| CHAT_MAX_MESSAGES | 기본 1000, 최대 5000 |

이전 LOOKBACK_DAYS는 새 자동 수집에서 사용하지 않습니다. 당일만 자동 수집합니다. MONTHLY_TEMPLATE_ID는 현재 월간 Slides 양식입니다. MONTHLY_DOC_TEMPLATE_ID는 사용하지 않습니다.

Docs URL의 /d/ 다음부터 /edit 전까지가 파일 ID이고 폴더 URL의 /folders/ 뒤가 폴더 ID입니다. 실행 계정이 파일을 읽고 폴더에 생성할 수 있어야 합니다. 메일 수신자가 Sheet/Docs를 열 수 있도록 공유권한도 설정하세요. 코드는 공유 권한을 자동 변경하지 않습니다.

## Script Properties와 수집 규칙

프로젝트 설정 → 스크립트 속성에 SMARTSHEET_TOKEN을 등록합니다. BOOK_ID / WF_ / SNAP_ / TASK_ALIAS_는 코드가 관리합니다. 각 Project에서 같은 토큰을 사용할 수 있지만 실제 Smartsheet 접근권한이 있어야 합니다.

설정 E:I의 수신 규칙 예: Y / PROJECT_A / person@example.com / PROJECT_A|프로젝트A|자율형공장 / 설명. 같은 Project 여러 줄은 가능하지만 다른 Project를 Y로 두면 수집이 중지됩니다. 별칭을 충분히 등록하세요. 주소 등록은 다른 사람의 메일함 접근권한을 부여하지 않습니다.

휴일에는 YYYY-MM-DD / 설명을 입력합니다. 법정 공휴일과 회사 휴무일을 직접 등록합니다. 미등록 공휴일은 일반 평일로 처리합니다.

## AI 요약 (선택)

기본값 AI_PROVIDER=OFF에서는 기존 규칙 기반으로 동작합니다. Claude 또는 GPT API 키로 AI를 켜는 절차·주의사항·개인정보 기준은 [AI_REPORTING.md](AI_REPORTING.md)를 따릅니다.

## 보고서

토요일·일요일은 서울 시간 기준으로 자동 제외하므로 등록하지 않아도 됩니다. 그 외 휴일은 휴일 탭 A열에 날짜(예: 2026-12-25), B열에 설명을 입력합니다. 실제 날짜 셀과 YYYY-MM-DD 텍스트 모두 인식합니다. 등록일에는 일일·주간·월간 자동 작업과 메일이 중지됩니다. 주간/월간 보고일은 해당 기간의 마지막 근무일로 앞당겨집니다. 시트 입력값은 다음 스케줄부터 반영되며 트리거 재등록은 필요 없습니다. 명시적으로 실행하는 수동 메뉴는 휴무일에도 사용할 수 있습니다.

Chat의 비어 있지 않은 Script Properties 값은 시트보다 우선합니다. 표준 Cloud 프로젝트에서는 해당 Drive/Chat API도 활성화하고 조직의 사용자 읽기 정책에 맞춰 권한을 승인합니다.

## 보고서 양식

주간과 월간 모두 다음 중 하나를 사용합니다.

- 기존 Sample: 첫 표 2열 업무표(헤더+내용), 두 번째 표 6열 이슈표. 실적을 자동 입력하고 다음 기간 계획과 이슈는 관리자 작성으로 둡니다.
- 자리표시자 양식: 본문에 {{BODY}} 필수. 선택적으로 {{TITLE}}, {{START}}, {{END}}, {{NEXT}}, {{ISSUES}} 사용. 각 자리표시자는 한 텍스트 구간에 넣습니다.

주간은 양식을 복사하거나 DOCX를 변환해 Docs로 저장합니다. 월간은 MONTHLY_TEMPLATE_ID의 Google Slides를 복사합니다. MT 표 매핑과 필수 설정은 [월간 Slides 안내](MONTHLY_SLIDES.md)를 참고하세요.

## 연결과 활성화

Smartsheet 분류 가져오기 / testImageStorageAccess / testGoogleChat을 확인한 후 [테스트](TESTING.md)를 수행합니다. Smartsheet에 Task/WBS/A_Start/A_End/A_Time 및 실행 계정의 행 쓰기·최초 WRA_EntryKey 컬럼 생성 권한이 필요합니다.

운영 계정으로 enableAutomation을 실행하면 기존 scheduler/workflowScheduler를 정리하고 5분 scheduler 한 개를 생성합니다. 별도의 13시/18시 트리거는 추가하지 않습니다. 다른 계정이 설치한 기존 트리거는 해당 계정에서 삭제해야 합니다. disableAutomation은 현재 계정의 두 핸들러 트리거를 제거합니다.
