# 월간 Monthly MT 양식 적용

첨부 양식은 원본 Google Slides의 네이티브 표·텍스트를 유지하고 내용을 채웁니다. 이미지 한 장으로 붙인 양식은 편집할 수 없으며 아래 구조의 표가 필요합니다. 원본 템플릿은 수정하지 않고 복사본을 REPORT_FOLDER_ID에 저장합니다.

## 적용 순서

1. WorkflowDocs.gs, ProjectInput.gs 전체 교체 후 MonthlyLayout.gs를 새 스크립트 파일로 추가합니다. 이전 월간 Slides 변경에 필요한 Code.gs/Workflow.gs도 최신 상태를 유지합니다.
2. setupWorkflow 실행 후 아래 새 설정값을 입력합니다. 기존 값은 유지되고 없는 키만 추가됩니다.
3. MONTHLY_TEMPLATE_ID의 원본 양식에 아래 표 구조와 상단 제목을 준비합니다. 템플릿 내부를 현재 연결 계정으로 열 수 없어 실제 배치는 확인하지 못했습니다.
4. Sheet 새로고침 → 수동 실행 · 재처리 → 월간 Slides 생성 + 메일 → 기준일 입력.
5. 생성된 Slides에서 글자 넘침·한글 이름·수동 유지 항목을 확인하고 수정합니다. 다음 달은 전월 보고서 탭에 연결된 최신 월간 Slides의 수정값을 읽습니다.

## 추가 설정 A:C

| 키 | 값 |
|---|---|
| MONTHLY_TEMPLATE_SLIDE_NUMBER | 선택 사항. 사용할 원본 슬라이드 순번(1부터). 없으면 대상 월을 자동 선택 |
| ADMIN_NAME | ADMIN_EMAIL 계정의 한글 이름. 비어 있으면 Smartsheet Assigned To 연락처의 동일 이메일 이름을 찾고, 없으면 입력 안내 오류 |
| PROJECT_MEMBERS | 기존 월간 Member에 표시할 이름. 쉼표 또는 셀 안 줄바꿈 구분. 메일 필터용 WORKING_MEMBER와 별개 |
| SMARTSHEET_URL | 해당 Project의 실제 Smartsheet 브라우저 링크. API 숫자 ID와 별개 |
| MONTHLY_COMPANY_OKR | 최초 월간 Company OKR 초기값(선택) |
| MONTHLY_OKR_GOAL | 최초 월간 OKR 목표 초기값(선택) |
| MONTHLY_SOLUTION | 최초 월간 적용 솔루션 초기값(선택) |

첫 보고서의 수동 항목이 비어 있으면 생성된 Slides에서 직접 입력하세요. 다음 달에는 설정 초기값보다 전월 보고서의 Company OKR·OKR 목표·적용 솔루션을 우선 복사합니다. 전월 파일은 읽기만 하며 원본 문구를 변경하지 않습니다. 전월 문서가 Docs이면 위 세 초기값을 모두 설정해 월간 Slides 운영으로 전환하세요. 전월 Slides 접근 권한이 없으면 누락을 숨기지 않고 오류로 알립니다.

## 템플릿 구조

상단 제목 텍스트 상자에는 {{PROJECT_NAME}}을 넣습니다. 첨부처럼 PROJECT_NAME이 포함된 안내 문구도 제목 전체를 실제 Project명으로 교체합니다.

하나의 슬라이드에 아래 세 개의 네이티브 표를 준비하세요. 그룹 내부 표도 지원합니다. 표의 라벨은 유지하고 값 칸은 예제 문구가 있어도 자동 교체합니다.

1. 상단 정보 표: 라벨의 바로 오른쪽 셀이 값 칸입니다.
   - Company OKR / 값 / OKR 목표 / 값 / 적용 솔루션 / 값
   - 프로젝트명 / 값 / PM/PMO / 값 / 단계 / 값
   - 수행기간 / 값 / Member / 값 / 진척도 / 값
2. 주차 표: 2행×6열. 첫 행은 Current month / W1 / W2 / W3 / W4 / Link. 둘째 행은 성과/계획 / 값 / 값 / 값 / 값 / 링크.
3. 본문 표: 2행×2열. 위 행은 Current month / Current month + 1, 아래 행은 당월 실적 / 다음 달 계획. 상단 제목은 실제 월(예: 11월, 12월)로 표시합니다. 다음 달 계획은 근거 없이 자동 작성하지 않고 빈칸으로 두어 직접 입력하게 합니다.

이 세 표를 가진 슬라이드가 여러 장이어도 됩니다. 선택 우선순위는 설정 MONTHLY_TEMPLATE_SLIDE_NUMBER(전체 슬라이드 중 1부터 순번) → 보고 대상 연도·월 일치 → 연도 없이 보고 대상 월 일치 → Current month 기본 양식 → 첫 번째 MT 양식입니다. 같은 순위에 여러 장이면 앞쪽 장을 선택합니다. 생성 복사본에서는 선택하지 않은 MT 슬라이드를 제외하며 표지 등 MT가 아닌 슬라이드는 유지합니다. 원본 템플릿과 전월 보고서는 변경하지 않습니다. 본문이 많으면 같은 양식을 복제한 이어지는 페이지에 나누어 표시합니다. 기존 {{BODY}}만 사용하는 단순 템플릿 방식도 호환하지만, 상단/주차 정보를 자동 채우려면 위 MT 표 구조가 필요합니다.

## 자동 생성 내용

- 제목: PROJECT_NAME, 프로젝트명: REPORT_BUSINESS_NAME, 수행기간: REPORT_PROJECT_PERIOD.
- PM/PMO: ADMIN_NAME(또는 동일 이메일 Smartsheet 연락처 이름), Member: PROJECT_MEMBERS와 INTERX_PROJECT_MEMBERS의 중복 제거 이름 목록.
- 단계: Smartsheet 최하위 Task 중 A_Time > 0인 행의 가장 높은 숫자 WBS를 찾아 상위 두 구간 표시. 예: IX.10.4.2 → IX.10. 상위 집계행은 중복 실적 판정에서 제외합니다. 월간 업무일 필터와 별개인 생성 시점 Smartsheet 현황입니다.
- 진척도: Smartsheet 첫 번째 행의 % Complete. 값은 0~1 숫자 또는 % 표시값으로 읽으며 유효하지 않으면 오류로 알립니다.
- W1~W4: Task·시간 입력 완료 업무의 Task명을 핵심 키워드로 중복 제거. W1=1~7일, W2=8~14일, W3=15~21일, W4=22일~말일(5주차 분량 포함). 본문과 동일한 월간 대상 자료를 사용합니다.
- 본문: 주간과 같은 규칙 기반 Task별 실적 요약, Task 제목 Bold, WBS·건수·시간 합계 문구 제거. 긴 본문은 계속 페이지로 나누고 내용은 자르지 않습니다.
- Link: SMARTSHEET_URL(없으면 API permalink)을 클릭 가능한 링크로 표시.

## 글자색 / 진척도 배경색

- 자동 입력값과 수동 항목: 검정.
- 어두운 배경의 월 제목(Current month / Current month + 1): 흰색.
- 진척도 95% 이상: 녹색 배경·검정 글자.
- 진척도 85% 이상~95% 미만: 노란 배경·검정 글자. 85%는 이 구간입니다.
- 진척도 85% 미만: 빨간 배경·흰 글자.

월간 기간·마지막 근무일 13시 이후 생성/메일·REPORT_FOLDER_ID 저장 및 기존 메일 재시도 기준은 유지합니다. 주간 Docs는 변경하지 않습니다. 기존 자동 발송 완료 문서는 덮어쓰지 않으므로 새 양식을 확인하려면 수동으로 생성하세요. 기존 scheduler 트리거 재등록은 필요 없습니다.

## 순번을 1 또는 2로 바꿔도 오류가 나는 경우

MONTHLY_TEMPLATE_SLIDE_NUMBER는 MT 양식끼리 센 번호가 아니라 표지 등 모든 슬라이드를 포함한 원본 순번입니다. 해당 슬라이드가 상단·주차·본문 표 조건에 맞지 않으면 선택할 수 없습니다. B열 값을 비우거나 해당 키 행을 삭제하면 자동 선택합니다.

최신 MonthlyLayout.gs를 교체한 뒤 Apps Script에서 auditMonthlyTemplate를 실행하면 다음 항목을 실행 로그에 표시합니다. 원본 파일 변경이나 메일 발송은 하지 않습니다.

- configuredSlideNumber: 실제 적용 중인 값
- duplicateSettingRows: 해당 키의 등록 행 수. 2 이상이면 중복을 정리하세요.
- totalSlides: 전체 슬라이드 수
- recognizedSlideNumbers: 선택 가능한 실제 원본 순번 목록
- slides: 각 슬라이드의 인식 여부와 표 크기

예를 들어 recognizedSlideNumbers가 [3, 4]라면 1·2는 지정할 수 없고 3 또는 4를 지정하거나 값을 비워야 합니다. 이는 예시이며 실제 순번은 실행 로그로 확인하세요. 현재 연결 계정은 원본 템플릿 읽기가 403으로 거절되어 실제 순번을 별도로 확인하지 못했습니다. 업데이트 후 잘못된 순번 오류에도 인식된 MT 순번 목록이 함께 표시됩니다.

## The object (...) has no text 오류

WorkflowDocs.gs와 MonthlyLayout.gs 두 파일을 함께 최신 내용으로 교체합니다. 도형/표를 탐색할 때 텍스트가 없는 개체와 병합된 셀의 뒤쪽 칸은 건너뜁니다. 가로로 병합된 라벨은 병합 폭 다음의 값 칸을 찾습니다. 실제 데이터 입력 대상 자체가 텍스트를 지원하지 않으면 안내 오류로 중지하며, 권한/API 오류는 숨기지 않습니다.

Google Slides 공식 TableCell 문서의 getText는 병합 시작 칸이 아닌 셀에서 null을 반환할 수 있다고 명시합니다: https://developers.google.com/apps-script/reference/slides/table-cell#getText()

텍스트 없는 장식 도형을 삭제하거나 템플릿 전체를 다시 만들 필요는 없습니다. 코드 저장 후 월간 보고 메뉴를 다시 실행하세요. 트리거/초기 설정 재등록은 필요 없습니다.

## 빈 셀 초기화 후 has no text가 반복되는 경우 (2026-11-20b)

이전 수정은 읽기 단계만 보호했지만 빈 값으로 지운 뒤에도 글자색을 적용하는 경로가 남아 있었습니다. 최신 MonthlyLayout.gs는 빈 OKR/Member/다음 달 계획 칸을 clear()로 지우고 서식 작업을 생략합니다. 실제 값이 있는 셀과 제목은 setText 후 새 텍스트 범위를 가져와 서식을 적용합니다.

WorkflowDocs.gs와 MonthlyLayout.gs를 함께 전체 교체한 뒤 월간 메뉴를 다시 실행하세요. setupWorkflow나 트리거 재등록은 필요 없습니다. 실패하면 오류에 2026-11-20b 버전, 처리 단계 및 가능한 경우 표 ID·행·열이 표시됩니다. Apps Script 실행 로그에는 원래 stack도 남깁니다. 원문 오류만 그대로 보이면 최신 두 파일이 같은 프로젝트에 저장되었는지 확인하세요.

빈 TextRange는 getTextStyle()에서 null을 반환할 수 있습니다(공식 문서): https://developers.google.com/apps-script/reference/slides/text-range#getTextStyle()

새 인터엑스 전용 이름은 설정 INTERX_PROJECT_MEMBERS에 입력합니다. 기존 PROJECT_MEMBERS와 합쳐 중복 제거 후 Member에 표시합니다. PROJECT_NAME 통합 및 첨부 PPTX의 적용 파일·순서는 [교체 안내](PROJECT_NAME_MIGRATION.md)를 참고하세요. MONTHLY_TEMPLATE_ID에는 변환이 완료된 Google Slides ID를 입력합니다. 생성 중 PPTX 변환은 수행하지 않습니다.
