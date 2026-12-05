# 설치·설정

## 새 Google Sheet

Google Sheet에서 확장 프로그램 > Apps Script를 열고 apps-script 폴더의 10개 파일을 등록합니다. WorkbookSetup.gs의 initializeWorkbook은 빈 시트에 필요한 탭/헤더를 만들고 누락된 기본 설정만 추가합니다. 기존 내용과 헤더가 다르면 덮어쓰지 않고 중지합니다.

initializeWorkbook 실행 → 설정/프로젝트수신자 입력 → setup 실행 → 시트 새로고침 순서입니다. 이미 현재 구조의 Pilot이 있으면 initializeWorkbook을 생략합니다. 예전 원문 열이 남은 Pilot은 setup에서 열 삭제를 처리하므로 먼저 백업하세요.

## 서비스 및 권한

프로젝트 설정에서 매니페스트를 표시하고 제공한 appsscript.json으로 적용합니다. Drive v3와 Chat v1은 각각 한 번만 등록하며 서비스 +로 중복 추가하지 않습니다. 표준 Cloud 프로젝트에서는 연결된 프로젝트의 API 활성화도 필요합니다. Chat 사용자 읽기 인증은 계정/조직 정책에 맞춰 준비합니다. 실행 계정이 실제 데이터에 접근할 수 있어야 합니다.

Script Properties에는 SMARTSHEET_TOKEN을 직접 등록합니다. CHAT_SCOPE/CHAT_SPACE_IDS의 비어 있지 않은 속성값은 시트 설정값보다 우선합니다. 토큰은 소스나 GitHub 설정 예시에 넣지 않습니다. BOOK_ID/SNAP_/TASK_ALIAS_ 등 런타임 속성은 코드가 관리합니다.

## 설정 탭

| 키 | 값/의미 |
|---|---|
| ADMIN_EMAIL | 실제 승인 작업을 실행하는 계정 이메일 |
| CALENDAR_IDS | primary 또는 접근 가능한 ID 목록, 쉼표 구분 |
| GMAIL_QUERY | 기본 in:anywhere -in:spam -in:trash |
| LOOKBACK_DAYS | 자동 수집 1~31일 |
| REPORT_FOLDER_ID | 승인 스냅샷·최종 보고서 폴더 ID |
| IMAGE_FOLDER_ID | 실행 계정이 쓸 수 있는 이미지 폴더 ID |
| WEEKLY_TEMPLATE_ID | Docs 또는 DOCX 템플릿 ID |
| MONTHLY_TEMPLATE_ID | Slides 템플릿 ID |
| SMARTSHEET_SOURCE_ID | 단일 Pilot의 숫자 Sheet ID |
| SS_MODE / SS_HOURS | WBS_DAILY / A_Time |
| DEFAULT_PROJECT | Project의 정확한 명칭 |
| PROJECT_KEYWORDS | 수동 입력 후보용 제목 식별어, 파이프 문자로 구분 |
| CHAT_ENABLED | 초기 FALSE, 설정·테스트 후 TRUE |
| CHAT_SCOPE | ALL_JOINED 또는 AUTO/SELECTED |
| CHAT_SPACE_IDS | 지정 공간이면 spaces/... 목록; 전체 모드 생략 |
| CHAT_MAX_MESSAGES | 기본 1000, 1~5000 |

이외 SS_PROJECT/SS_TASK/SS_KEY/SS_DATE/SS_SUMMARY/SMARTSHEET_TARGET_ID는 과거 별도 원장 모드용이며 현재 Pilot 경로에서는 일부만 사용합니다. 값에 URL 전체 대신 ID를 등록하세요. IMAGE_FOLDER_ID는 폴더 URL도 파싱합니다.

프로젝트수신자 탭 예시는 `Y / PROJECT_A / person@example.com, colleague@example.com / PROJECT_A|프로젝트A / 설명`입니다. 제목 식별어는 띄어쓰기를 구분하므로 공장 명칭의 변형도 필요한 경우 직접 추가합니다. 수신 From과 To는 같은 등록 주소 목록으로 검사합니다. 수신자 주소를 등록해도 다른 사람의 메일함 접근권한이 생기지는 않습니다.

## 연결·UI

setupChatInput → testGoogleChat → Smartsheet 분류 가져오기 순서로 확인합니다. 이미지 폴더 오류면 initializeImageStorage를 실행해 기존 폴더를 재사용하거나 실행 계정 소유 폴더를 생성합니다. testImageStorageAccess로 확인합니다. 사이드바를 다시 열어야 최신 Entry.html이 표시됩니다.

실제 승인 전송 계정에는 Smartsheet 행 쓰기 및 최초 WRA_EntryKey 컬럼 생성 권한이 필요합니다. Task/A_Start/A_End/A_Time 컬럼이 있어야 합니다. 새 행은 원본과 같은 계층에 만들고 계획일·담당자·의존관계는 무조건 복사하지 않습니다.

## AI 요약 (선택)

기본값 AI_PROVIDER=OFF에서는 기존 규칙 기반으로 동작합니다. Claude 또는 GPT API 키로 AI를 켜는 절차·주의사항·개인정보 기준은 [AI_REPORTING.md](AI_REPORTING.md)를 따릅니다.

## 보고서

주간은 2열 업무표와 6열 이슈표를 가진 기존 양식에 실적/계획/이슈를 넣습니다. 승인 본문의 【실적】/【계획】/【이슈】를 유지하고 계획을 입력합니다. 이슈는 번호|단계|내용|대응|담당|상태 또는 없음입니다.

월간 경로는 {{TITLE}}/{{START}}/{{END}}/{{BODY}} 자리표시자를 치환하며 BODY가 없으면 중지합니다. 실제 지정양식에 맞춘 매핑은 미완료 상태이므로 이를 먼저 해결해야 월간 E2E 검증이 가능합니다.
