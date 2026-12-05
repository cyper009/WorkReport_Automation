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
