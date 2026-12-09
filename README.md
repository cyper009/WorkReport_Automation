# WorkReport Automation

Project별 Google Sheet에서 Gmail·Calendar·Google Chat·Drive 문서 작업·이미지 업무를 모으고, 사람이 Task와 시간을 입력한 뒤 Smartsheet에 적용합니다. 주간은 Google Docs, 월간은 Google Slides 양식으로 보고서를 생성합니다.

각 Project마다 Google Sheet와 바인딩된 Apps Script를 별도로 만듭니다. 저장소는 소스 기준본이며 Apps Script 편집기와 자동 동기화되지 않습니다. 실제 토큰·운영 ID·메일·이미지는 포함하지 않습니다.

## v0.2 진행 흐름

| 단계 | 동작 |
|---|---|
| Setup | Project별 Sheet 생성 → 파일 등록 → setupWorkflow → 설정/수신자 입력 → 분류 가져오기 |
| 근무일 18시 이후 | 전날 18시~당일 18시 직전 업무 자동 수집 → Sheet 링크를 포함한 일일 확인 메일 |
| 수동 매핑 | 업무 H열 Task, J열 시간 입력. 검토 열 없이 입력 완료를 판정. 이미지 등록·수동 행 추가 가능 |
| Smartsheet 적용 | Task·시간 입력 완료 항목을 선택하거나 당일/지정일 완료 업무를 수동 전송 |
| 주의 마지막 근무일 13시 이후 | 해당 주 Task·시간 입력 완료 업무로 Docs 생성 → 메일 |
| 월의 마지막 근무일 13시 이후 | 해당 월 Task·시간 입력 완료 업무로 Docs 생성 → 메일 |
| 보고서 검토 | 관리자가 메일의 Docs 링크에서 직접 수정. 별도 승인 전에 문서 생성 |

근무일은 월~금에서 휴일 탭의 날짜를 뺀 날입니다. 주간 범위는 월~일입니다. 5분 트리거가 13시/18시 이후 처음 실행할 때 처리하므로 정각을 보장하지 않습니다. 자동 보고서는 실제 실행 시점 입력값으로 한 번 생성하며 관리자 편집 내용을 덮어쓰지 않습니다. 13시 이후 추가한 업무는 수동 보고서 재생성으로 반영합니다.

주간·월간 실적 본문은 Task명과 핵심 항목 최대 3개로 요약합니다. 제목의 WBS·시간·건수 표시는 제거하고 보고서 탭·메일의 집계정보는 유지합니다. [실적 요약 적용 안내](docs/WEEKLY_SUMMARY.md)를 참고하세요.

[적용·실행 절차](docs/PROCESS.md) · [설치·설정](docs/SETUP.md) · [테스트·초기화](docs/TESTING.md)

주간 보고서의 사업명·사업기간·연차별 기간은 설정 A:C에서, Project 수집 규칙은 같은 설정 시트 A:C 하단의 WORKING_MEMBER·PROJECT_KEYWORDS에서 관리합니다. 기존 수신자 탭의 이관은 [설정 통합 안내](docs/INTEGRATED_SETTINGS.md)를 참고하세요.

## 수집과 연동 기준

| 항목 | 기준 |
|---|---|
| 수신 메일 | 등록 From AND (등록 To OR 제목 Project) |
| 발신 메일 | 등록 To AND 제목 Project |
| 메일 공통 | Cc/Bcc 판정 제외, Calendar 초대 메일 제외 |
| Calendar | 설정한 캘린더의 일정 제목이 Project 식별어와 일치 |
| Google Chat | API로 읽을 수 있는 참여 공간 중 방 제목이 Project 식별어와 일치 |
| Google Drive | 본인 문서 작업, 파일명/상위 폴더명이 Project 식별어와 일치. 내 드라이브·공유 드라이브 포함. [적용 안내](docs/DRIVE_INPUT.md) |
| 자동 수집 Task/시간 | 빈칸으로 등록. 재분류 메뉴는 선택적으로 사용 |
| 이미지 | 최대 10개, 각 2MB 이하. Project 고정·이미지별 Task·OCR·날짜별 등록 |
| 분류 | Plan/Act 최하위 Task 포함. 동명 Task는 마지막 항목 표시 |
| Smartsheet | 같은 일자·Task 시간을 합산해 한 행 전송. 실행자를 Assigned To에 등록, 최고 (n)은 50%·나머지 100% |
| WBS 계층 | IX.5.n 선택 시 하위 IX.5.n.n 실적 생성. 기존 3Level 선택은 같은 3Level로 이어짐 |
| 보고서 | Task·숫자 시간(0~24h) 완료 조건. 별도 검토·승인 없이 집계 |
| AI 요약 (선택) | AI_PROVIDER 설정 시 Claude 또는 GPT API가 업무 행 요약과 주간 Docs·월간 Slides의 Task별 실적 문장 작성. OFF·실패 시 규칙 요약 ([상세](docs/AI_REPORTING.md)) |

## 설치 파일

apps-script의 15개 파일을 같은 바인딩 프로젝트에 등록합니다.

| 파일 | 역할 |
|---|---|
| Code.gs | 메뉴·시트 설정·메일/일정 수집·트리거·기존 승인 호환 |
| Workflow.gs | 새 진행 흐름·수동 적용·보고서·메일 상태 |
| WorkflowDocs.gs | 주간 Docs·월간 Slides 양식 복사/내용 작성 |
| MonthlyLayout.gs | 월간 MT 정보·주차·본문 표와 진척도 색상 매핑 |
| ManualWork.html | 수동 업무 행 추가 화면 |
| Wbs.gs | 분류 가져오기·업무 요약·기존 주간 양식 |
| ProjectInput.gs | Project 수집 규칙·메일 진단 |
| ChatInput.gs | Chat 공간/메시지 조회 |
| DriveInput.gs | 본인 Drive 문서 활동 조회·Project 매칭·일별 중복 제외 |
| TaskRegistration.gs | Task 표시·번호 생성·컬럼 유형별 전송 |
| GroupedTaskSync.gs | 일별 Task 합산·전송원장·실행자·진행률 |
| ImageInput.gs / Entry.html | 이미지 OCR·확인·등록 |
| AiReport.gs | Claude/GPT API 연동·마스킹·근거 검증·Task별 요약·AI 키 메뉴 |
| WorkbookSetup.gs | 빈 Sheet의 탭·헤더·설정 준비 |
| appsscript.json | Asia/Seoul·Drive v3·Chat v1·OAuth 범위 |

월간은 MONTHLY_TEMPLATE_ID의 Google Slides 양식을 사용합니다. MT 표 구조와 이름·멤버·링크 설정은 docs/MONTHLY_SLIDES.md를 참고하세요. MONTHLY_DOC_TEMPLATE_ID는 사용하지 않습니다.

## 검증과 운영 범위

Node.js 22 이상에서 npm test로 문법과 모의 테스트를 실행합니다. 패키지 설치는 필요 없으며 실제 메일/Smartsheet는 변경하지 않습니다. 계정 권한·문서 페이지 배치·Apps Script 실행 제한은 별도 통합 테스트가 필요합니다.

보고서는 등록된 업무요약을 Task별로 묶고 시간을 합산합니다. 생성형 AI API를 호출하지 않으며 다음 기간 계획과 이슈 판단은 관리자 작성으로 남깁니다. 원본 수정/삭제 자동 반영, 대량 수집의 영속 이어받기는 구현되어 있지 않습니다.

기존 승인 메뉴는 제거하고 호환 함수만 유지합니다. 수집/보고서 재실행은 하위 메뉴에 있습니다. [Smartsheet 수동 I/F 절차](docs/SMARTSHEET_IF.md)에 따라 선택/일자별로 전송합니다. 트리거는 설치 계정별이므로 Project별 지정 운영 계정 한 명이 활성화합니다.

업무 행·보고 요약은 AI_PROVIDER 설정 시 Claude 또는 GPT 초안이며, 기본(OFF)은 규칙 기반입니다. AI 키는 업무자동화 → 설정 · 연결 관리 → AI API 키 등록으로 스크립트 속성에 저장합니다.

[변경 이력](CHANGELOG.md) · [GitHub 동기화](docs/GITHUB.md) · [데이터 구조](docs/DATA_MODEL.md)

월간 보고는 MONTHLY_TEMPLATE_ID의 Google Slides 양식을 사용합니다. 적용 파일과 필수 {{BODY}} 자리표시자는 [월간 Slides 안내](docs/MONTHLY_SLIDES.md)를 참고하세요.

PROJECT_NAME 단일화·인터엑스 멤버·첨부 PPTX 적용은 [최신 교체 안내](docs/PROJECT_NAME_MIGRATION.md)를 참고하세요.

WBS 연동의 업무 Project는 Smartsheet 파일명을 사용하고 PROJECT_NAME은 보고서 표시명으로 유지합니다. 입력 오류와 교체 파일은 [Project 입력 기준](docs/PROJECT_INPUT_IDENTITY.md)을 참고하세요.
