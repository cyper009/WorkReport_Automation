# Project명 통합 및 첨부 월간 PPTX 적용

## 변경 사항

최신 WBS_DAILY에서는 업무/분류/입력/수집/전송 Project는 Smartsheet 파일명으로 자동 적용하며 PROJECT_NAME은 메일·보고서 표시명으로 유지합니다. 최신 교체 순서는 [Project 입력 기준](PROJECT_INPUT_IDENTITY.md)을 우선 따르세요. DEFAULT_PROJECT는 더 이상 운영 코드에서 참조하지 않으며, 이전 설정을 이관하는 코드에서만 읽습니다.

setupWorkflow는 이전 DEFAULT_PROJECT 값과 PROJECT_NAME이 같으면 이전 키의 A:C 내용을 비웁니다. PROJECT_NAME이 없거나 비어 있으면 이전 값을 먼저 보존합니다. 두 값이 다르면 업무·분류·전송원장의 기존 연결을 보호하기 위해 변경 전에 중지합니다. PROJECT_NAME을 기존 DEFAULT_PROJECT 값과 같게 맞춘 뒤 재실행하세요. 이름 통합은 기존 업무·분류 행, ID, Smartsheet 행, 전송원장을 다시 쓰지 않습니다. 따라서 이미 전송한 항목의 Project 키가 유지됩니다. PROJECT_NAME을 이후 다른 이름으로 바꾸는 것은 단순 표시명 변경이 아니라 운영 Project 변경입니다.

## 교체 파일 9개

- Code.gs: 월간 Google Slides 양식 검증
- WorkbookSetup.gs: 이전 설정 이관, 신규 기본값에 PROJECT_NAME만 생성
- Workflow.gs: 수동 등록·보고서·알림의 공통 Project명, 멤버 설정 추가
- ProjectInput.gs: 수집 규칙의 Project명과 설정 기본값
- ImageInput.gs: 이미지 등록 Project 고정값
- Wbs.gs: Project 후보·Smartsheet 분류 값
- GroupedTaskSync.gs: 기존 전송 원장 호환 경로의 Project명
- WorkflowDocs.gs: 변환 완료된 Google Slides 양식을 복사해 생성
- MonthlyLayout.gs: 첨부 MT 표 매핑, 인터엑스 멤버 표시, 기존 목록 번호 제거

기존 Apps Script의 같은 파일을 각각 전체 교체합니다. 파일명이 중복되지 않게 하세요. 기존 다른 파일은 유지합니다.

## 적용 순서

1. 위 9개 파일을 교체·저장합니다.
2. setupWorkflow를 실행합니다. 기존 Project명은 보존되고 DEFAULT_PROJECT 키는 제거됩니다. 이후 PROJECT_NAME 한 행에서 관리합니다.
3. 설정 A:C 하단의 INTERX_PROJECT_MEMBERS에 인터엑스 멤버 이름을 입력합니다. 예: 담당자1, 담당자2. 쉼표 또는 셀 안 줄바꿈을 사용할 수 있습니다.
4. 기존 PROJECT_MEMBERS가 있으면 유지합니다. 월간 Member는 두 설정의 이름을 합치고 공백 차이를 무시해 중복을 제거합니다. WORKING_MEMBER는 메일 수집 판정용 주소 목록으로 별개입니다.
5. 사용자가 미리 Google Slides로 변환한 양식의 ID를 MONTHLY_TEMPLATE_ID에 입력합니다. PPTX ID나 로컬 PC 파일 경로는 입력하지 않습니다.
6. 첨부 파일은 슬라이드가 한 장이므로 MONTHLY_TEMPLATE_SLIDE_NUMBER는 1 또는 빈칸으로 지정합니다. 기존 2 등 다른 값은 사용하지 않습니다.
7. Sheet를 새로고침하고 월간 Slides 생성 + 메일을 수동 실행합니다. 트리거 재등록은 필요 없습니다.

월간 생성은 Google Slides 양식을 복사하여 REPORT_FOLDER_ID에 저장합니다. 생성 중 PPTX 변환은 수행하지 않습니다. 실행 계정에 양식 읽기/폴더 쓰기 권한이 필요합니다. 월간 결과는 Slides이며 전월 OKR/목표/솔루션 유지 및 색상 기준은 기존과 같습니다. auditMonthlyTemplate 진단은 Google Slides 형식의 원본 ID에서 사용하세요.

## 첨부 양식 확인 결과

첨부 PPTX는 16:9(720×405pt), 슬라이드 1장, 상단 정보 3×6 / W1~W4 2×6 / 당월·익월 본문 2×2 표입니다. 제목의 PROJECT_NAME 안내 문구는 실제 Project명으로 바꾸며, 기존 샘플 실적은 새 월간 실적으로 교체합니다. PM/PMO·단계·진척도·주차·링크는 기존 데이터 원본을 사용합니다. 템플릿의 불필요한 자동 목록 번호는 채우는 영역에서 제거합니다.

원본 PPTX를 실제로 렌더링하고 표/도형/서식을 확인했습니다. 운영 Google 계정의 Slides 변환 결과와 최종 텍스트 배치는 적용 후 생성본에서 확인하세요.

보고서는 동일 Project 코드의 이전 이름이 하나일 때 읽기 전용 호환 집계를 지원합니다. 이름 차이로 실적이 0건이 된 경우 [요약·진단 안내](WEEKLY_SUMMARY.md)의 auditMonthlyReportInput를 실행하세요. 원본·전송원장 이름은 자동 변경하지 않습니다.
