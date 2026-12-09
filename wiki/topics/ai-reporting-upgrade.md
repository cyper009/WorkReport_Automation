# AI 보고 자동화 고도화 분석·제안

## 요청 (2026-12-05)

Smartsheet 연동·주간보고·월간보고를 분석해 업그레이드 방향과 기능 체계를 정리하고, 일·주·월 요약을 규칙 기반이 아닌 AI Agent 연동의 비즈니스 문장 요약으로 자동화할 것. 연결 계정은 회사 Google Workspace 계정임을 고려할 것. (계정 주소는 저장소에 기록하지 않음)

## 현재 구조 분석 (코드 기준)

| 영역 | 현재 동작 | 근거 |
|---|---|---|
| 수집 | Gmail(등록 From/To·제목 규칙), Calendar(제목 식별어), Chat(방 제목), 이미지 OCR → `업무` 탭 14열 | `Code.gs` collect, `ProjectInput.gs`, `ChatInput.gs`, `ImageInput.gs` |
| 업무 요약 | 제목 + 인용/인사 제외 본문 앞 5줄(700자) — 규칙 기반 | `Wbs.gs` sourceSummary |
| 분류 | Smartsheet WBS 최하위 Task를 `분류` 탭으로 가져와 키워드가 1건만 맞을 때 자동 지정 | `Wbs.gs` updateWbsCategorySheet, `Code.gs` matchCategory |
| 승인 | DAILY/WEEKLY/MONTHLY 요청 → 관리자 메일 → 수정·승인. 업무 스냅샷 해시로 변경 감지 | `Code.gs` makeRequest/approveSelected |
| Smartsheet | 승인 업무마다 원본 Task 옆에 번호 Task 행 생성(A_Start/A_End/A_Time, WRA_EntryKey로 중복 방지) 후 분류 갱신 | `TaskRegistration.gs` registerApprovedTasks |
| 주간보고 | 일일 요약과 같은 목록을 【실적】에 넣고 【계획】【이슈】는 수동 작성 → Docs 양식(2열 업무표+6열 이슈표) | `Wbs.gs` weeklyBody/exportWeeklyTemplate |
| 월간보고 | 일일과 같은 목록을 Slides `{{BODY}}`에 치환. 지정양식 매핑 미완료 | `Code.gs` exportReport |
| 스케줄 | 18시 이후 5분 트리거: 수집 → DAILY, 금요일 WEEKLY, 마지막 근무일 MONTHLY | `Code.gs` scheduler |

### 확인된 한계

1. **요약 품질**: 제목과 본문 앞줄을 그대로 잘라 붙여 인사말·서명·인용 잔여물이 남고, 주간·월간은 일일 목록의 나열이라 보고 문서로 쓰기 어렵다.
2. **원문 미저장**: 개인정보 보호를 위해 본문을 저장하지 않으므로, 행 단위 AI 요약은 수집 실행 안에서만 가능하다.
3. **시간 입력 시점**: DAILY 요청이 18시에 만들어져 시간 입력 전 본문이 고정된다. 수정 재요청은 해시만 갱신하고 본문은 다시 만들지 않았다.
4. **계획·이슈 근거 부족**: 차주 계획은 사람이 처음부터 써야 하고, 이슈가 주 단위로 이어서 추적되지 않는다.
5. **월간 양식**: `{{BODY}}` 한 칸 치환뿐이며 섹션 매핑이 없다.
6. **실행 시간**: Apps Script 6분 제한 안에서 수집·요약·전송을 함께 처리해야 한다.
7. **단일 Smartsheet**: 여러 Project 시트 전송, Plan 행(계획 일정) 읽기는 아직 없다.

## 기능 체계 (목표)

| 계층 | 기능 | 담당 |
|---|---|---|
| L1 수집 | Gmail·Calendar·Chat·이미지 | 규칙 (변경 없음) |
| L2 정규화·분류 | Project 판정, WBS Task 키워드 매칭 | 규칙 (향후 AI 후보 제안) |
| L3 업무 행 요약 | 회신 인용 전 본문 → 1~2문장 업무 기록 | **AI** (실패 시 규칙) |
| L4 사람 검토 | Project/Task·시간·검토완료 | 사람 |
| L5 보고 초안 | 일일 → 주간 → 월간 (상위 보고는 하위 승인본을 근거로 사용) | **AI 문장 + 코드 수치** |
| L6 승인 게이트 | 스냅샷 해시, 시간 검증, `⟦AI초안⟧` 제거 확인 | 코드 + 사람 |
| L7 출력 | Smartsheet 번호 Task, 주간 Docs, 월간 Slides | 코드 |
| L8 감사 | 로그(토큰 수), 승인 스냅샷 JSON | 코드 |

## 이번에 구현한 것 (Phase 0)

- `apps-script/AiReport.gs`: 모델 호출 어댑터(ANTHROPIC / OPENAI), JSON 스키마 출력, 마스킹, 근거 id 검증, 일·주·월 렌더링, 업무 행 요약 큐.
- `Code.gs`: 수집 후 행 요약 적용, `reportBody`로 AI 초안·규칙 대체, `선택 요청 본문 다시 작성(AI)` 메뉴, 승인 메일 안내 문구, 월간 섹션 자리표시자.
- `Wbs.gs`: `⟦AI초안⟧` 줄이 남은 주간 본문은 Docs 저장 차단. `ChatInput.gs`: Chat 단독 수집 후 행 요약. `WorkbookSetup.gs`: AI 설정 기본 키.
- 상세 운영·설정: [docs/AI_REPORTING.md](../../docs/AI_REPORTING.md).

### 설계 결정

- **Agent가 아닌 워크플로**: 보고 생성은 단계가 고정되고 결과를 사람이 승인해야 하므로, 모델이 도구를 스스로 고르는 Agent 대신 코드가 순서를 통제하는 단일 호출 워크플로로 구현했다. 감사·재현·비용 통제가 쉽다. 자유 질의형 Agent(예: "이번 달 지연 원인")는 Phase 3 후보로 남긴다.
- **제공자 (2026-12-05 변경)**: 처음에는 회사 GCP의 VERTEX를 권장했으나, 사용자 보고에 따르면 회사가 AI 사용 보안 승인과 GCP(Vertex) 연동을 지원하지 않는다. 이에 VERTEX 경로를 제거하고 사용자 API 키로 동작하는 **ANTHROPIC(Claude API)** 또는 **OPENAI(GPT, Chat Completions strict JSON schema)** 중 선택하도록 바꿨다. 키는 스크립트 속성(`ANTHROPIC_API_KEY`/`OPENAI_API_KEY`)에만 둔다. Apps Script에는 공식 SDK가 없어 raw HTTP(UrlFetchApp)로 호출한다. 매니페스트 변경은 필요 없다(기존 `script.external_request`).
- **회사 미승인 위험**: 회사 계약 없는 외부 서비스로 업무 내용이 전송된다. 사용 전 회사 정보보호 규정 확인을 안내하고, `AI_SEND_BODY=FALSE`(제목·Project·시간만 전송, 업무 행 AI 요약 생략) 모드를 추가했다. 이 판단과 책임은 사용자에게 있으며 문서에 명시했다.
- **모델**: ANTHROPIC 기본 `claude-opus-5-5`. OPENAI는 모델 ID를 직접 입력해야 하며 시트에 Claude ID가 남아 있으면 실행을 막는다. 2026-12 OpenAI 모델 페이지 예시: `gpt-6.2-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna`(출처: developers.openai.com/api/docs/models). 비용 판단은 시범 운영 측정 후 사용자가 결정한다.
- **기본 OFF**: 배포만으로 외부 AI 전송이 시작되지 않는다.

### 상충

- 같은 날 초기 제안(VERTEX 권장, `cloud-platform` 범위 추가)과 변경 결정(VERTEX 제거, 개인 API 키)이 다르다. 근거: 회사 미지원에 대한 사용자 보고. 현재 기준은 변경 결정이다.
- 위 "현재 구조 분석"과 Phase 0 설명은 승인 탭·14열 기준이다. 실운영 버전은 승인 탭을 폐지하고 Workflow로 Docs/Slides를 바로 생성한다(아래 "실운영 버전 위로 이관"). AI 연결 기준은 후자다.
- `WorkflowDocs.gs`의 원래 주석은 "외부 AI 전송 없음"이었다. AI_PROVIDER를 켜면 외부 전송이 생기므로 주석을 "규칙 요약은 외부 전송 없음, AI는 설정 시에만"으로 바꿨다.

## 무료 API 조사 (2026-12-06)

사용자 확인: Claude API와 OpenAI API 모두 별도 비용이 발생한다. 마스킹은 `AiReport.gs` 코드가 처리하므로 API가 필요 없다. 비용이 드는 부분은 요약·초안 작성뿐이다.

| 후보 | 무료 조건 | 데이터 사용 | 출력 형식 | 판단 |
|---|---|---|---|---|
| Cloudflare Workers AI | 10,000 Neurons/일 (00:00 UTC 초기화). gpt-oss-20b 기준 입력 약 0.55M 또는 출력 약 0.37M 토큰/일 | "does not use Customer Content … to train", 일반 추론은 입력·출력 미보존 | JSON 스키마 모드는 Llama 계열 일부만(llama-3.3-70b-instruct-fp8-fast 등) | 회사 데이터 조건이 가장 낫다. 한국어 품질은 시범 확인 필요 |
| Groq | 공식 페이지에서 Free 플랜 수치는 확인 못 함(Developer 기준: gpt-oss-120b 30 RPM, 1K RPD, 200K TPD). 제3자 자료는 무료도 비슷하다고 보고 | 기본 미보존, 안정성·남용 조사 로그 최대 30일. 학습 사용 여부 문구는 못 찾음 | OpenAI 호환 `/openai/v1/chat/completions` | 기존 OPENAI 코드 재사용이 가장 쉽다 |
| Gemini API 무료 등급 | 일부 Flash/Flash-Lite 무료. 한도는 AI Studio에서 표시 | 무료 등급 내용은 제품 개선에 사용, **사람 검토자가 볼 수 있음**, "Do not submit sensitive, confidential, or personal information" | 구조화 출력 지원 | 회사 메일 요약에는 **부적합** |
| Cerebras | 상시 무료 없음. $5 크레딧 30일 체험 | 입력·출력 미보존(개인정보 정책) | — | 무료 운영 불가 |
| OpenRouter `:free` | 50회/일(크레딧 $10 구매 시 1,000회) | 모델·공급자마다 다름 | — | 데이터 조건 불명확 |
| GitHub Models | 2026-07-30 종료(제3자 보도) | — | — | 불가 |

- 무료 등급은 SLA가 없고 조건이 자주 바뀐다. 회사 승인 없는 외부 전송이라는 점은 유료 API와 같다.
- 로컬 모델(예: PC의 Ollama)은 데이터가 밖으로 나가지 않지만, Apps Script는 Google 서버에서 실행되어 PC에 직접 접근할 수 없다. 외부로 터널을 여는 방식은 보안상 권장하지 않는다.
- 출처: developers.cloudflare.com(workers-ai pricing, data-usage, json-mode, 2026-07-28 changelog), console.groq.com(docs/rate-limits, models, your-data), aistudio.google.com(docs/pricing, terms, rate-limits), inference-docs.cerebras.ai(support/rate-limits), cerebras.ai/privacy-policy, 제3자 비교 글(openrouter.ai 블로그, requesty.ai 등). 일부 페이지는 잘리거나 요약 형태로만 읽혔다.

## 스크립트 속성 50개 제한 (2026-12-06)

- 사용자 보고: 편집기에서 "스크립트에 속성이 50개가 넘습니다 … 읽기 전용" 메시지로 `ANTHROPIC_API_KEY` 추가가 막힘. 원인: 코드가 `SNAP_`(승인 스냅샷)·`TASK_ALIAS_`(Task 이름 추적)를 속성에 누적. 화면 표시 제한이며 저장소 한도는 500KB.
- 조치: `업무자동화 > AI API 키 등록 / AI 연결 확인 / 스크립트 속성 현황` 메뉴 추가(`AiReport.gs`, `Code.gs` onOpen). 키 형식 검사로 Console의 `apikey_…` ID·가려진 값 거부, 로그에는 끝 4자리만. 연결 확인은 모델 조회만 해 과금 없음.
- 관련 사실: 사용자가 처음 보낸 값은 Console의 키 ID(`apikey_…`)였고 Anthropic API는 401을 반환(모델 목록 조회, 과금 없음). Console은 키 전체를 생성 시 한 번만 보여주므로 새 키를 만들어야 한다. 실제 값은 어디에도 저장하지 않았다.
- 검증: `npm test` 11/11, 게시 검사 통과, Gemini 교차 검토 pass(fingerprint `de177280a9c2bd96d98c4c8c1828921063725c9a72768c736b96e3b759174b94`). 실제 시트 메뉴 실행은 미검증.
- 후속 후보: `TASK_ALIAS_`가 계속 늘어나면 별도 시트/Drive JSON으로 옮기는 정리 기능 검토.

## 실운영 버전(13열·Workflow) 위로 이관 (2026-12-06)

- 발견: 사용자 설정 화면의 `DRIVE_ENABLED` 키로 추적한 결과, 실제 시트는 원래 체크아웃의 미커밋 최신 버전으로 운영 중이었다. 해당 버전에는 13열 업무 탭(검토 열 제거, 검토 상태는 Task·시간으로 계산), 승인 탭 폐지·Workflow 흐름(근무일 18시 수집 알림, 주/월말 13시 주간 Docs·월간 Slides 생성+메일), Drive 수집, Task 합산 전송, 월간 MT 표 배치가 들어 있다. AI 코드는 이전 14열 커밋 기준이었다.
- 조치(사용자 승인): 원래 체크아웃의 변경을 브랜치 `cyper009/live-version-baseline`에 커밋(`f2575ec`, 커밋 전 그 폴더에서 `npm test` 24/24 통과, 게시 검사 통과)한 뒤 작업 브랜치에 병합했다.
- 충돌 해결 원칙: 실운영 버전을 기준으로 하고 AI 연결 지점만 덧붙였다.
  - 메뉴: 최신 하위 메뉴 구조를 유지하고 `설정 · 연결 관리`에 AI 키 등록·연결 확인·속성 현황을 추가했다. `선택 요청 본문 다시 작성(AI)`은 승인 탭 폐지로 메뉴에서 뺐다.
  - `addWork`(13열)에 `aiQueueWork`, `collect`·Chat·Drive 수동 수집·이미지/문자 등록 뒤에 `flushAiSummaries`를 넣었다.
  - 보고서: 주간 Docs·월간 Slides(`{{BODY}}`, MT 표)가 모두 쓰는 `workflowReportSummary` 호출 3곳을 `reportSummaryText(items,type)`로 바꿨다. AI를 먼저 시도하고 OFF·실패 시 규칙 요약을 쓴다. 새 `aiTaskSummary`는 규칙 요약과 같은 `Task\n• 문장` 블록 형식을 반환해 굵게 표시와 Slides 분할 로직을 그대로 쓴다. Task 묶음별 임시 id(`g0-0`)로 근거를 검증하고, 근거가 맞지 않는 Task만 규칙 요약을 사용한다.
  - `initializeWorkbook` 기본 키: 최신 목록(`PROJECT_NAME` 등) 뒤에 AI 키 10개를 추가했다.
- 기존 일·주·월 AI 초안(`aiReport`, `⟦AI초안⟧` 차단, 월간 섹션 자리표시자)은 메뉴에 없는 승인 호환 함수 경로에만 남는다. 현재 운영 흐름에는 일일 보고서가 없고 일일 메일은 수집 알림뿐이다.
- 검증: `npm test` 25/25(`test-ai-report.mjs` 10번 항목 추가: OFF 동일성, 형식·마스킹·원래 ID 미전송, Task별 근거 검증·부분 대체, 401·근거 없음 전체 대체, 본문 미전송 모드, `AI_MAX_ITEMS` 상한), 게시 검사 78개 통과, 협업 테스트 12개 통과. 실제 Docs/Slides 출력과 실제 API 호출은 미검증.
- 교차 검토(Gemini): 패킷이 180KB를 넘어 둘로 나눴다. 2/2(Code.gs 메뉴·수집 훅, Drive/Chat flush, WorkbookSetup, AI_REPORTING.md) **pass**, 지적 없음. 1/2(AiReport.gs `aiTaskSummary`, WorkflowDocs.gs, MonthlyLayout.gs, test-ai-report.mjs)는 **시간 초과로 미완료**(fingerprint `3e52013490f8bb62c0ffe15849eb85dcac5772633cb6ff5583a155378e4ba5c3`). 규칙상 자동 재시도하지 않았고, 이 부분은 검토 대기다.
- 후속 검토 (2026-12-07, Cyper_Business 인계 요청): 기본 제한 시간 180초가 원인이라 스크립트의 `--timeout 540`을 사용하고 1/2를 다시 나눴다.
  - 1b(MonthlyLayout.gs, test-ai-report.mjs) **pass**, fingerprint `f6cb8d14fa162ea9a4b49554ad6679344cf6754d880f0117b62e1dab798466a9`.
  - 1a(AiReport.gs, WorkflowDocs.gs) 1차는 changes_requested(fingerprint `74a4421e…`). 지적 ① 업무요약을 9열이 아닌 10열로 써야 한다, ② `AI_STARTED`가 실행 간에 남는다. 둘 다 오탐으로 판단했다. ① `rows('업무')`의 `workRecord`가 논리 인덱스 6에 빈 값을 넣어 `r[9]`=물리 9열(업무요약)이다. ② Apps Script는 실행마다 전역을 새로 평가한다. Code.gs를 포함해 반박 근거와 함께 재검토한 결과 **pass**, fingerprint `c590df6e05bbedc723362446427803542fdb6ab3c1f96860f408abb5a2bd281d`. 코드는 바꾸지 않았다.
  - 결과적으로 이관 변경 전체의 교차 검토가 끝났다(2/2 포함).
- 메일 없는 검증 경로 추가(2026-12-07, 커밋 `7111828`): `previewWeeklyNoMail`/`previewMonthlyNoMail`(Workflow.gs)은 합성 업무 3건으로 `[검증]` Docs/Slides를 `REPORT_TEST_FOLDER_ID` 또는 실행 계정 내 드라이브 최상위에 만든다. 메일·보고서 탭·보고 상태는 남기지 않는다. `createWorkflowDocument`에 선택 `opts(folderId,titlePrefix)`를 추가했고, 운영 호출은 그대로다. 검증: `npm test` 25/25, 게시 검사 통과, Gemini **pass**(fingerprint `c8dd5592d9f59cedeb2bc6887cefc93f85af0a661dd0dd7e854deddfe7a87654`).
- 브라우저 접근 확인(2026-12-07): 실행 중인 Chrome은 회사 Workspace 프로필로 로그인되어 있었다(창 제목 기준). Orca computer-use는 Windows에서 백그라운드 키 입력을 지원하지 않아 사용자 창을 앞으로 가져와야 한다. 바인딩 스크립트에 코드를 반영하는 것은 운영 배포이므로 실행하지 않았다.
- 실제 검증 (2026-12-07, 사용자 결정: 시트 사본, 합성 자료만 AI 전송, 키는 사용자 직접 입력). Orca 내장 브라우저를 회사 계정으로 사용했다.
  - 운영 스크립트(사본 시점) 비교: 대부분 `010e783`과 일치한다. `Workflow.gs`·`WorkflowDocs.gs`는 미리보기 이전 버전이다. `Entry.html`은 이전 이미지별 Project 선택 버전(c4a3ceb)이고, `ManualWork.html`도 이전 변형이다. 서버 코드와 맞지 않는 기존 불일치로 판단했고, 수정하지 않았다.
  - 운영 로그(사본에 복사됨): 2026-12-06 `AI 연결 확인` 성공, 2026-12-07 `프로세스 스케줄 오류: 잠금 시간초과` 2회. 원인은 미확인.
  - 사본: 내 드라이브(공유 폴더 기본값을 변경), 같은 사람과 공유 해제. 스크립트 속성은 복사되지 않았고 트리거는 0개다. `BOOK_ID`를 사본으로 설정하고 `Workflow.gs`·`WorkflowDocs.gs`만 `7111828`로 교체했다.
  - 주간: `previewWeeklyNoMail` 2회 실행, 각각 `[검증]` Docs(PRIVATE)가 생성되었다.
    - 1회차는 키 미등록으로 규칙 요약을 썼다.
    - 2회차는 실제 Anthropic 호출이 **HTTP 400 "credit balance is too low"**로 거부되어 규칙 요약을 썼다. 키 인증은 통과(401 아님)한 것이다.
    - 문서 형식(Task 제목 굵게·`• ` 문장·이슈표)은 정상이다. AI 문장 품질은 **미검증**이다.
  - 월간: `previewMonthlyNoMail`이 MT 표 채우기 단계에서 `SMARTSHEET_TOKEN 필요`로 실패했다(AI 호출 전, 생성 사본은 휴지통). 사본에 Smartsheet 토큰이 없기 때문이다.
  - 관찰: 규칙 요약은 이메일을 지우며 `()`를 남긴다(예: "재송부 요청 ()"). 기존 규칙 요약의 사소한 결함이다.
    - 수정(커밋 `23d99f9`): `reportCleanLine`이 URL·메일 제거 후 남은 빈 괄호와 앞 공백을 지운다. 내용 있는 괄호("(2건)")는 유지한다. `npm test` 통과, Gemini **pass**. 2026-12-08 사본 출력에서 `()`·메일 주소가 사라진 것을 화면으로 확인했다.
  - 화면 파일 최종 Source: 저장소 HEAD의 `apps-script/Entry.html`·`ManualWork.html`(= `f2575ec` 실운영 기준 커밋과 동일)이다. 운영 스크립트의 두 파일은 그보다 이전 버전이므로, 반영하려면 HEAD 파일 전체를 붙여넣어야 한다(운영 배포, 사용자 수행).
  - `SMARTSHEET_TOKEN` 위치: 운영 Apps Script의 스크립트 속성에만 저장되어 있다. 편집기의 속성 화면이나 `스크립트 속성 현황` 메뉴는 "설정됨(값 숨김)"만 보여 주고 값을 읽을 수 없다. 사본에 쓰려면 Smartsheet 개인 설정 → API 액세스에서 새 토큰을 발급(한 번만 표시됨)해 사용자가 사본 스크립트 속성에 직접 넣어야 한다. Agent는 값을 읽거나 출력하지 않는다.
- 재검증 (2026-12-08, 사본, 합성 자료):
  - 주간 미리보기 실패 원인: 2026-12-07 17:43부터 `DocumentApp.openById` "Unexpected error"가 재현되었다. 진단 함수(사본에만 임시 추가)로 확인했다.
    - 주간 양식은 DOCX다. 양식 자체와 12-07 15:47에 만든 문서는 열린다. 새 빈 문서 생성도 된다.
    - DOCX에서 새로 변환한 Docs는 `Files.create`·`Files.copy` 두 경로 모두, 2초 간격 6회 재시도에서도 열리지 않는다. 시간 문제가 아니다.
    - 실패한 문서의 공유 버튼에 "경고, 이 문서에 민감한 콘텐츠이(가) 포함되어 있습니다"가 표시된다. 정상 문서에는 없다. 양식은 2026-11-05 이후 수정되지 않았다.
    - 판단: 회사 Workspace의 민감 콘텐츠(DLP) 분류가 새 변환 문서에 적용되어 스크립트 접근이 막힌 것으로 **추정**한다. 관리자 정책은 확인하지 못했다.
    - 운영 주간 보고 생성도 같은 경로를 쓰므로 영향을 받을 수 있다. 다만 운영 로그는 확인하지 않았다.
    - 보안 통제를 우회하지 않았다.
  - 합성 `{{BODY}}` 전용 Docs 양식(비공개)을 만들었다. 실행 안에서만 `workflowTemplate`을 바꿔 `previewWeeklyNoMail`을 1회 실행했고, 설정 탭은 바꾸지 않았다.
    - 결과: `[검증]` 문서(PRIVATE)가 생성되었다. Task 제목은 굵게, `• ` 문장으로 표시되고 `()`·메일 주소는 없다.
    - 같은 실행의 로그는 `AI 보고 요약 실패 … HTTP 400 credit balance is too low`였다. 문서 문장은 규칙 요약이며, 토큰 사용량(`AI TASK` 행)은 없다.
    - 사용자는 크레딧 오류가 해제되었다고 보고했지만, API는 여전히 거부했다. 재시도하지 않았다.
  - 월간 `{{BODY}}` 전용·AI OFF 검증: 처음에는 Google 본인 인증(재로그인) 요구로 중단되었다. 사용자가 재로그인한 뒤 실행했다.
    - 방법: 합성 비공개 Slides 양식(제목 상자 + `{{BODY}}` 상자 하나)을 만들었다. 실행 안에서만 `cfg`를 감싸 `MONTHLY_TEMPLATE_ID`를 이 양식으로, `AI_PROVIDER=OFF`로 바꾸고 `previewMonthlyNoMail`을 실행했다.
    - 설정 탭은 바꾸지 않았으므로 복원할 것이 없다. 일반 양식이라 `fillMonthlyLayout`이 `loadSS` 전에 false를 반환해 Smartsheet를 호출하지 않았다.
    - 결과: `[검증]` Slides(PRIVATE)가 Task별 2장으로 생성되었다. 자리표시자(`{{MONTH}}`·`{{START}}`·`{{END}}`)가 치환되었고, Task 제목은 굵게, `• ` 문장으로 표시된다. 로그에는 `보고서 검증(메일 없음)` 행만 있고 AI 행은 없다(AI 호출 없음).
    - MT 표 배치와 AI 문장 생성은 계속 **미검증**이다.
  - 크레딧 충전 후 재실행(2026-12-08 19:06, 사용자 보고: 크레딧 충전): 같은 합성 주간 양식으로 `previewWeeklyNoMail`을 1회 실행했다(실행 내 `AI_PROVIDER`=ANTHROPIC 확인). 문서는 생성되었지만 API는 여전히 **HTTP 400 credit balance is too low**를 반환해 규칙 요약을 썼다. 재시도하지 않았다. 추정 원인: 충전한 조직·워크스페이스가 키가 속한 곳과 다르거나, 잔액 반영이 지연된 것. 미확인이다.
  - 정리: 사본 `Workflow.gs`를 저장소 버전으로 되돌리고 저장했다. 새로고침 후 `diag` 문자열이 없는 것을 확인했다. 검증 산출물(합성 양식 2개, 결과 Docs·Slides)은 증빙으로 남겼다.
- 실제 API 호출과 Docs/Slides 출력(이전 기록): 이 PC에는 clasp와 Google 로그인 정보가 없고, API 키는 Apps Script 스크립트 속성에만 있다. 로컬에서 실행할 수 없어 **미검증**이다. 시트에서 사용자가 직접 실행해야 한다(AI_REPORTING.md 시범 운영 절차 1~5).

## AI 요약 저장과 보고서 생성 분리 (2026-12-09)

- 요청(사용자): AI 요약은 Apps Script가 연결된 Sheet에 저장하고, 실제 주간·월간 보고서는 AI가 아닌 Apps Script가 생성한다. 보고서 생성 후에는 요약을 삭제한다.
- 사용자 결정(질문 응답):
  - 생성 시점: 자동과 수동 메뉴를 모두 둔다.
  - 보고서: 저장 요약을 쓰고, 없으면 규칙 요약을 쓴다.
  - 삭제: 주간·월간 요약만 지운다. 일일 요약은 업무 탭 `업무요약` 열에 계속 보관하며, 기존 업무 행 AI 요약(`aiFlushWorkSummaries`)이 이를 맡는다.
- 구현:
  - `AiReport.gs`:
    - `aiTaskBullets`(Task별 근거 검증 문장)를 분리했다.
    - `AI요약` 탭(유형·시작·종료·Project·Task·요약·업무건수·생성시각)을 추가했다. 시작·종료 열은 텍스트 서식이다.
    - `storeAiSummaries`는 AI 결과가 준비된 뒤 같은 유형·기간 행을 교체하고, 실패하면 기존 행을 유지한다.
    - `storedAiSummaries`·`deleteStoredAiSummaries`를 추가했다.
  - `WorkflowDocs.gs`:
    - `reportSummaryText(items,type,period,stored)`는 AI를 호출하지 않는다. 같은 유형·기간·Project·Task의 저장 문장(줄마다 `• `, 최대 5줄)을 쓰고, 없거나 빈 Task는 규칙 요약을 쓴다. 저장 요약이 전혀 없으면 기존 규칙 출력과 같다.
    - `opts.summaries`는 검증 전용으로, 탭 대신 이 목록을 쓴다.
  - `Workflow.gs`:
    - 스케줄러는 주/월말 근무일 12시 이후 `aiSummaryJob`을 보고서 작업보다 먼저 실행하며, 같은 보고서 키를 쓴다.
    - AI가 OFF면 대기한다. 실패는 1회만 시도하고 자동 재시도하지 않는다(크레딧 보호). 보고서가 이미 있으면 건너뛴다.
    - `periodReportJob`은 문서 URL을 저장한 뒤에만 `clearAiSummaries`로 해당 유형·기간을 지운다. 삭제 오류는 로그만 남긴다.
    - 수동 메뉴 `generateWeeklyAiSummary`/`generateMonthlyAiSummary`를 추가했다.
    - 합성 미리보기는 AI 요약을 메모리에서만 쓴다.
  - `Code.gs`: `수동 실행 · 재처리` 메뉴에 두 항목을 추가했다.
  - `MonthlyLayout.gs`: `fillMonthlyLayout`이 5번째 인자로 저장 요약을 전달받는다.
- 검증:
  - `npm test` 25/25 통과(`test-ai-report.mjs` 11번, `test-workflow.mjs` AI 요약 작업·삭제·미리보기 추가). 게시 검사도 통과했다.
  - Gemini 교차 검토는 2개 패킷 모두 **pass**, 지적 없음(1/2 fingerprint `8dc117faccdfe652a57eed3a87e4e44fbf50d0a803f8c8e769582eb44253e2bd`, 2/2 `8e783cfa62fc6660099643fb4712150d05bb370330b1abbfaf14b5954e2acb61`).
  - `Code.gs` 메뉴 2줄은 패킷 크기 제한으로 검토 패킷에서 제외했다. 이 부분은 미검토이며, 요청서에 변경 내용을 명시했다.
  - 검토 실행 시 Windows cp949 인코딩 오류가 있어 `PYTHONUTF8=1`로 실행했다.
- 미검증:
  - 실제 Apps Script 실행(탭 생성·텍스트 서식·행 삭제, 메뉴 표시)과 실제 AI 호출(크레딧 부족 400 상태)은 확인하지 못했다.
  - 운영 반영(코드 붙여넣기·저장)은 사용자가 해야 한다. `AiReport.gs`·`Workflow.gs`·`WorkflowDocs.gs`·`MonthlyLayout.gs`·`Code.gs` 5개 파일이다.
- 주의: 같은 기간을 메뉴로 다시 생성하면 관리자가 고친 요약 문장도 교체된다(문서에 명시).
- 원래 체크아웃 동기화(2026-12-09, 사용자 승인 A안):
  - 확인 결과 원래 체크아웃(`live-version-baseline`)은 `f2575ec` 이후 독자 수정이 없었다. git 상태가 깨끗하고, 11-25 이후 수정 파일이 없으며, `appsscript.json`도 동일했다. 차이는 작업 브랜치의 후속 커밋 때문이었다.
  - 폴더 통째 복사는 하지 않았다. worktree의 `.git` 파일이 원래 `.git` 디렉터리를 덮을 위험과 중복 커밋 위험이 있기 때문이다.
  - 대신 실운영 기준점에 태그 `live-version-baseline-2026-11-24`(=`f2575ec`)를 만들고, 원래 체크아웃에서 `git merge --ff-only cyper009/feat-three-agent-collaboration`을 실행했다.
  - 원래 체크아웃에서 `npm test` 25/25와 게시 검사를 통과했다. `apps-script`·테스트 내용은 worktree와 같다(CRLF 차이 제외). 무시 대상 로컬 파일(메모 `*.md`, `build.mjs`, `patch-*.mjs`, `schema.json`, `output/`)은 그대로 남았다.
  - 이후 두 폴더는 같은 커밋을 가리킨다. 한 폴더에서만 수정하고 다른 폴더는 `--ff-only`로 따라가게 한다.

## 운영 반영 절차 정리 (2026-12-09)

- 요청은 최신 `apps-script/` 파일을 실제 Google Sheet에 적용하기 위한 절차 정리다. `fbdc584`의 스크립트 13개·HTML 2개·매니페스트를 기준으로 중지·백업, 검증 사본, 운영 반영, 승인 후 재개, 복구 절차를 [설치 문서](../../docs/SETUP.md#기존-운영-google-sheet-업데이트)에 정리했다. 운영본 비교 기록의 HTML 2개 버전 차이와 주간 DOCX 변환 제약을 반영했다.
- `npm.cmd test` 25/25 및 `node scripts/check-publish-files.mjs` 통과. 이번 작업은 절차 문서화이며 실제 운영 적용·메일·Smartsheet 쓰기·시간 트리거 및 최신 AI 요약의 계정 통합 검증은 미실행이다.

## 로드맵

| 단계 | 내용 | 완료 기준 |
|---|---|---|
| Phase 1 시범 (2주) | 회사 규정 확인 → Claude 또는 GPT 키 등록(필요 시 `AI_SEND_BODY=FALSE`부터) → AI ON. 규칙 대비 관리자 수정량·근거 오류·토큰 사용량, 두 제공자 비교 | 위키에 측정 결과와 제공자·모델 결정 기록 |
| Phase 2 근거 강화 | Smartsheet Plan 행(계획 일정)으로 차주 계획 근거 제공, `이슈` 탭으로 주간 이슈 이어서 추적, 월간 Slides 지정양식 매핑 완성, 시간 미입력 알림 후 요청 생성 | 주간 계획 수동 작성량 감소, 월간 E2E 통과 |
| Phase 3 확장 | AI Project/Task 분류 후보 제안(사람 확정), 이미지 OCR 요약 AI 적용, 다중 Smartsheet, 야간 대량 요약 Batch API, 질의형 보고 Agent | 기능별 별도 승인 |

## 검증 (2026-12-05)

- `npm test` 11/11 통과(신규 `test-ai-report.mjs`: 요청 형식, 마스킹, 근거 id 필터, 코드 공수 표, 거절/HTTP 오류/근거 없음 대체, 과부하 1회 재시도, 주간 표시 줄 차단, 월간 섹션, Vertex 인증, 사람 수정 요약 보호).
- `node scripts/check-publish-files.mjs` 통과.
- 실제 Claude 호출, Workspace 승인 화면, Vertex 권한, Docs/Slides 출력은 **미검증**. 시범 운영 절차로 확인해야 한다.
- 교차 검토: 수행자 Claude → 자기 검토 회피로 Gemini가 읽기 전용 검토, **pass**(지적 없음). 대상: AiReport.gs, Code.gs, Wbs.gs, ChatInput.gs, WorkbookSetup.gs, test-ai-report.mjs, docs/AI_REPORTING.md. fingerprint `34ca5c71d7b028251ca598cf8907835353804b546f90680daf910a9e9a3920c1`. 검토 통과는 배포·회사 보안 승인이 아니다.
- 제공자 변경(Vertex 제거, Claude/GPT API 키) 후 재검증: `npm test` 11/11 통과(OpenAI 요청 형식·거절·길이·401·모델 가드·키 누락·`AI_SEND_BODY=FALSE` 모드 추가, 응답 모의), 게시 검사 통과. OpenAI 형식은 developers.openai.com의 structured outputs·chat reference·models·reasoning 문서로 확인(일부는 요약 형태로만 읽힘). Gemini 교차 검토 **pass**(지적 없음), fingerprint `0dc96053b6bd9979563dc5bc2ed2f40d8f8de707d4a3d8ecaea74a3c1c021de3`.
- 실제 Claude/GPT 키 호출은 미검증. 아직 Apps Script 편집기에 반영하지 않았고 커밋하지 않았다.
