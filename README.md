# WorkReport Automation

Google Sheets를 중심으로 Gmail·Calendar·Google Chat·이미지 OCR 업무를 수집하고, 시간 입력·관리자 승인·Smartsheet Task 등록·보고서를 처리하는 단일 Project Pilot입니다.

이 저장소는 최신 로컬 소스의 기준본입니다. Google Apps Script 편집기와 자동 동기화되지는 않습니다. 실제 계정의 토큰·시트/폴더 ID·메일·이미지는 포함하지 않습니다. 기본 브랜치의 모의 테스트 성공은 Google 계정 통합 테스트 완료를 의미하지 않습니다.

## 현재 동작

| 기능 | 기준 |
|---|---|
| 수신 메일 | 등록 From AND (등록 To OR 제목 Project) |
| 발신 메일 | 등록 To AND 제목 Project; 본인 From 등록은 불필요 |
| 공통 메일 제외 | Cc/Bcc 주소는 판정에서 제외, Calendar 초대 메일 제외 |
| Calendar | 설정된 캘린더에서 일정 제목의 Project 식별어 일치 |
| Google Chat | 참여 공간을 조회하되 방 제목의 Project 식별어 일치; 텍스트·답글 수집 |
| 이미지 | 최대 10개, 각 이미지별 Project/Task, 날짜별 OCR 등록, 각 파일 2MB 이하 |
| Task 분류 | Plan/Act 최하위 행 포함; 상위 집계행·이름 없는 행 제외 |
| Task 표시 | 같은 Project·기본 Task명에서 분류 순서 마지막 항목만 표시; 끝 (n) 숨김 |
| 승인 후 전송 | 업무별 새 Task를 같은 계층에 생성; 동명 형제 Task 최대 번호+1 |
| 중복 방지 | Smartsheet WRA_EntryKey로 생성 업무 식별; 재전송은 기존 생성 행 갱신 |
| AI 요약 | 선택 시 Claude API 또는 GPT API가 업무 행·일일·주간·월간 초안 작성, 실패 시 규칙 기반 ([상세](docs/AI_REPORTING.md)) |
| 주간 | 승인 후 DOCX/Docs 템플릿의 업무표·이슈표를 Google Docs로 저장 |
| 월간 | Slides {{BODY}} 또는 섹션 자리표시자 치환; 실제 지정양식 확인은 후속 작업 |

## 파일

| 파일 | 역할 |
|---|---|
| apps-script/Code.gs | 메뉴·초기 설정·메일/일정 수집·승인·스케줄·보고 |
| apps-script/Wbs.gs | 분류 가져오기·드롭다운 갱신·주간 양식 처리 |
| apps-script/ProjectInput.gs | Project별 수집 규칙·메일 진단 |
| apps-script/ChatInput.gs | Chat 공간/메시지 조회·설정·진단 |
| apps-script/TaskRegistration.gs | Task 표시·번호 생성·승인 업무 전송 |
| apps-script/ImageInput.gs | 이미지 OCR·날짜 구간·등록·저장 폴더 복구 |
| apps-script/Entry.html | 이미지별 Project/Task 선택 및 OCR 확인 화면 |
| apps-script/AiReport.gs | Claude/GPT API 연동·마스킹·근거 검증·일/주/월 초안 |
| apps-script/WorkbookSetup.gs | 빈 Google Sheet의 탭·헤더·기본 설정 준비 |
| apps-script/appsscript.json | Asia/Seoul·Drive v3·Chat v1·OAuth 범위 |

## 시작

1. [설치·설정](docs/SETUP.md)에 따라 새 시트 또는 기존 Pilot에 파일을 적용합니다.
2. [수동 테스트·초기화](docs/TESTING.md)를 수행합니다.
3. 필요한 계정 통합 테스트를 통과한 후 enableAutomation을 실행합니다.

GitHub의 코드 push는 Apps Script 배포나 트리거 활성화를 수행하지 않습니다. 설치 시 Code 등 스크립트 파일은 각각 .gs로, Entry는 HTML 파일로 등록합니다. 별도 업무 데이터는 GitHub에 올리지 않습니다.

## 로컬 검증

Node.js 22 이상에서 외부 패키지 설치 없이 실행합니다.

```sh
npm test
```

Google API는 모의 객체로 대체됩니다. 테스트가 실제 Gmail을 보내거나 Smartsheet를 수정하지 않습니다. CI도 같은 명령을 실행합니다.

## 운영 범위와 남은 작업

- Smartsheet 연결은 단일 Project Pilot 기준입니다. 여러 Project의 수집 규칙을 등록할 수 있어도 다중 Smartsheet 저장소 전송은 아직 구현하지 않았습니다.
- 업무 행·보고 요약은 AI_PROVIDER 설정 시 Claude 또는 GPT 초안, 기본(OFF)은 규칙 기반입니다. 이미지 OCR 요약은 업무 관련 문장 추출 방식입니다. 연도/날짜 미확정 구간은 확인 화면에서 보완하거나 제외해야 합니다.
- 외부 원본의 수정·삭제, 기존 수집행의 자동 정리, 대량 작업의 영속 이어받기 체크포인트는 없습니다.
- 5분 간격 트리거로 18시 이후 실행하며 정각을 보장하지 않습니다. 공휴일/회사 휴무일은 휴일 탭에서 관리합니다.
- 주간 템플릿은 2열 업무표와 6열 이슈표 구조에 의존합니다. 실제 저장 결과의 페이지 배치를 확인해야 합니다.
- 월간 지정양식의 실제 텍스트/표 매핑·넘침 검증, 계정별 최종 통합 테스트가 남아 있습니다.
- 바인딩된 Apps Script를 편집할 수 있는 신뢰된 공동 작업자만 사용합니다. 스크립트 속성의 토큰도 프로젝트 편집 권한 범위에 속합니다.

[변경 이력](CHANGELOG.md) · [GitHub 동기화](docs/GITHUB.md) · [데이터 구조](docs/DATA_MODEL.md)
