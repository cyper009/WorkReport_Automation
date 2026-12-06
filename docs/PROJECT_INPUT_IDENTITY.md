# Project 입력 오류와 Smartsheet WBS 파일명 적용

## 영향

업무 G열은 분류 Project 목록을 드롭다운으로 검증합니다. 현재 입력값이 목록에 없으면 잘못됨 표시가 뜹니다. 값이 남아 있더라도 전송 전 Project·Task 대조에서 제외되거나 오류가 날 수 있으므로 연동에 영향을 줍니다.

WBS_DAILY에서는 업무·분류·이미지·수동 등록·메일/Calendar/Chat 수집 및 I/F의 Project를 Smartsheet API가 반환한 파일명으로 통일합니다. 설정 PROJECT_NAME은 메일·보고서 제목 표시명으로 유지합니다. 별도의 DEFAULT_PROJECT 설정은 다시 만들지 않습니다. WBS가 아닌 기존 모드에서는 설정 PROJECT_NAME을 그대로 사용합니다.

## 적용 파일 및 순서

Code.gs, Wbs.gs, Workflow.gs, ProjectInput.gs, ImageInput.gs, GroupedTaskSync.gs, WorkbookSetup.gs를 전체 교체·저장합니다. 기존 다른 파일은 유지합니다.

1. Sheet 새로고침 후 업무자동화 → Smartsheet 분류 가져오기 실행.
2. 분류 B열과 업무 G열이 실제 WBS 파일명으로 표시되는지 확인.
3. 이미지/수동 입력 사이드바를 닫았다가 다시 열어 고정 Project와 Task 목록 확인.
4. Task·시간 입력 후 선택 항목 Smartsheet 적용.

초기 설정이나 트리거 재등록은 필요 없습니다. 원격 Smartsheet에 행을 쓰는 작업은 기존 수동 I/F 메뉴에서만 실행합니다.

## 처리 내용

- 분류 가져오기는 API 응답의 name을 분류 B열에 기록합니다.
- 기존 업무 중 설정 표시명 또는 이전 분류명으로 기록된 Project는 WBS 파일명으로 정리합니다. 빈 실제 업무 행의 Project도 채웁니다.
- G/H의 기존 데이터 검증을 해제한 뒤 값을 기록하고 G열 목록을 파일명 하나로 다시 만듭니다. H열 Task 드롭다운도 새 분류로 갱신합니다.
- 업무 ID, 업무일, 시간, 요약, 원격 행 및 전송원장/전송키는 다시 만들지 않습니다.
- 이미 전송된 업무의 전송원장 Project가 현재 파일명과 다르면 자동 변경하지 않고 중지합니다. 원장이나 원격 행을 삭제해 우회하지 말고 WBS 파일명 변경 여부와 기존 전송 내역을 확인하세요.
- 다른 Project 코드/알 수 없는 업무 Project/다중 Project 분류는 임의 통합하지 않고 중지합니다.
- 입력 화면의 고정값과 수집 로직은 분류에 가져온 유일한 WBS Project명을 사용합니다. 분류를 아직 가져오지 않았거나 여러 Project가 있으면 먼저 가져오도록 안내합니다.

메일·주간 Docs·월간 Slides의 제목은 설정 PROJECT_NAME을 계속 표시하므로 업무 G열의 파일명과 달라도 됩니다. Smartsheet 파일명을 바꾼 경우에는 재가져오기 전에 기존 전송원장 Project와의 관계를 확인하세요.
