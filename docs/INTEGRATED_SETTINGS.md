# 설정 시트 통합 관리

설정 시트 A:C(키/값/설명) 하단에서 수집 규칙까지 관리합니다. WORKING_MEMBER 키가 있으면 A:C를 우선 사용하며 E:I나 기존 수신자 탭으로 되돌아가지 않습니다. WORKING_MEMBER 값이 비어 있으면 메일 수집 대상 주소가 없는 것으로 처리합니다. 기존 여러 행 규칙을 사용하는 구버전은 WORKING_MEMBER를 추가하기 전까지 호환 경로를 유지합니다.

## 기존 파일 적용

1. ProjectInput.gs / WorkbookSetup.gs 전체 내용을 교체·저장합니다. 이전 기능 적용 파일들은 최신 상태를 유지하세요.
2. 설정 A:C 하단에 WORKING_MEMBER(이메일 목록), PROJECT_KEYWORDS(제목 식별어)를 입력합니다. 같은 키는 한 행만 유지하세요.
3. setupWorkflow를 실행합니다. 이미 입력한 A:C 값을 유지하며 부족한 키만 추가하고 E:I 영역을 새로 만들지 않습니다.
4. 수동 수집으로 확인합니다. 기존 E:I/수신자 탭이 남아 있어도 WORKING_MEMBER 키가 있으면 사용하지 않습니다. 이전 탭은 자동 삭제하지 않습니다.

PROJECT_KEYWORDS와 PROJECT_NAME이 중복이면 setupWorkflow 실행 시 각 키의 마지막 항목을 유지하고 이전 항목의 A:C 내용만 지웁니다. 행 번호와 E:I 영역은 유지합니다. 예: 26행 PROJECT_NAME은 비우고 32행에서 관리합니다. 트리거 재등록은 기존 Project 업데이트에 필요 없습니다. setupWorkflow/setup은 메뉴 생성용 getUi()를 호출하지 않습니다. Apps Script 편집기에서 실행을 마친 뒤 Google Sheet를 새로고침하면 onOpen이 메뉴를 생성합니다.

## 주간 보고서 상단 A:C

| A열 키 | B열 입력 예 |
|---|---|
| REPORT_BUSINESS_NAME | 보고서에 표시할 전체 사업명 |
| REPORT_PROJECT_PERIOD | 2025년06월01일 ~ 2027년05월31일까지 (2년) |
| REPORT_YEAR_PERIODS | 아래 연차별 기간을 같은 셀에서 줄바꿈해 입력 |

REPORT_YEAR_PERIODS 입력 예:

    1년차: 2025년06월01일 ~ 2026년06월24일
    2년차: 2026년06월25일 ~ 2027년05월31일

셀 안 줄바꿈은 Alt+Enter입니다. F2 또는 더블클릭으로 셀 편집 모드에 들어가 두 줄을 같은 셀에 입력하세요. 사업기간 값에는 기 간 : 접두어를 제외한 문구를 입력하면 됩니다. 접두어를 함께 붙여넣어도 중복 표시하지 않습니다. 연차별 기간은 한 줄에 하나씩 입력하고 3년차 이상도 추가할 수 있습니다. 설정한 줄 수에 맞춰 새 보고서의 기존 연차 문구를 갱신합니다.

빈칸이면 기존 양식 문구를 유지하고, - 하나를 입력하면 해당 상단 항목을 제거합니다. 이 값은 프로젝트 사업기간이며 주간 실적 집계기간과 별개입니다. 이번 상단 항목 반영은 주간 보고서에 적용합니다.

기존 양식의 사업명 : / 기 간 : / - 1년차: 형태를 찾아 반영합니다. 새로운 양식은 {{BUSINESS_NAME}}, {{PROJECT_PERIOD}}, {{YEAR_PERIODS}} 자리표시자도 사용할 수 있습니다. 자리표시자를 사용한 항목은 설정값 또는 -를 입력해야 합니다. 각 항목은 보고서 본문의 첫 업무 표/주간 업무 절 앞에 별도 문단으로 배치하세요.

## 수집 규칙 A:C 하단

| A열 키 | B열 값 / 역할 |
|---|---|
| PROJECT_NAME | 분류·수집·전송·메일·문서에 공통으로 사용할 Project명. 한 행만 유지 |
| WORKING_MEMBER | 수집 판정용 이메일. 쉼표 또는 셀 안 줄바꿈 구분 |
| PROJECT_KEYWORDS | 제목 식별어. 여러 개는 `|` 구분. 한 행만 유지 |
| COLLECTION_CONDITIONS | 사람이 읽는 설명. 이 값을 편집해도 실제 판정 로직은 바뀌지 않음 |

수신 메일은 등록 From AND (등록 To OR 제목 일치), 발신 메일은 등록 To AND 제목 일치입니다. Cc/Bcc와 Calendar 초대장은 제외합니다. Calendar는 일정 제목, Chat은 채팅방 제목에 식별어가 있어야 수집합니다. WORKING_MEMBER는 알림 수신자가 아니며 알림은 NOTIFY_EMAILS(없으면 ADMIN_EMAIL)로 보냅니다.

## 다른 Project로 연결할 때

새 Google Sheet와 별도 바인딩 Apps Script를 만들고 설정한 뒤 setupWorkflow → Smartsheet 분류 가져오기 → 수동 확인 → enableAutomation 순서로 진행합니다. 기존 Project의 업무/분류/동기화/전송원장 및 스크립트 속성을 그대로 복제해 운영하지 마세요. BOOK_ID는 새 Sheet에서 setupWorkflow로 설정합니다. SMARTSHEET_TOKEN은 해당 시트 접근 권한이 있는 토큰을 Script Properties에 별도로 입력합니다.

| 확인할 값 | 설명 |
|---|---|
| PROJECT_NAME | 내부 Project 식별값과 메일·보고서 공통명 |
| SMARTSHEET_SOURCE_ID | 실제 분류 읽기 및 현재 WBS 수동 I/F 대상 시트. 숫자 ID를 일반 텍스트 형식으로 입력 |
| WORKING_MEMBER, PROJECT_KEYWORDS | 새 Project 관계자와 제목 별칭. DYP 등 이전 Project 별칭 제거 |
| ADMIN_EMAIL, NOTIFY_EMAILS | 실행 관리자 및 알림 수신자 |
| REPORT_BUSINESS_NAME, REPORT_PROJECT_PERIOD, REPORT_YEAR_PERIODS | 사업명, 전체 사업기간, 연차별 기간 |
| REPORT_FOLDER_ID, IMAGE_FOLDER_ID | 저장 폴더. 공용 사용도 가능하나 실행 계정 접근 권한 확인 |
| WEEKLY_TEMPLATE_ID, MONTHLY_TEMPLATE_ID | 주간 Docs/DOCX, 월간 Google Slides 양식 |
| CALENDAR_IDS, CHAT 설정 | 수집 계정/캘린더/공간이 다를 때 변경. Chat Script Properties 설정값이 있으면 우선 적용 |

현재 WBS_DAILY 수동 I/F는 SMARTSHEET_SOURCE_ID에 전송합니다. SMARTSHEET_TARGET_ID는 구버전 별도 원장 경로용입니다. MONTHLY_TEMPLATE_ID는 현재 월간 Slides 생성에 사용하며 MONTHLY_DOC_TEMPLATE_ID는 사용하지 않습니다. SS_TASK/SS_HOURS 등 Smartsheet 컬럼명은 대상 시트 구조가 같으면 유지하고, 구조가 달라지면 함께 점검하세요. 노란색만 바꿔도 된다는 기준 대신 위 표를 기준으로 확인하세요.

월간 양식 자리표시자는 [월간 Slides 안내](MONTHLY_SLIDES.md)를 참고하세요.
