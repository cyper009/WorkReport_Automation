# AGENTS.md — WorkReport Automation

## 프로젝트 기준

- Google Apps Script 기준 소스는 `apps-script/`, 로컬 검증 스크립트는 `scripts/`, 모의 테스트는 루트 `test*.mjs`다. 변경 후 `npm test`를 실행한다.
- 사용자 문서는 `README.md`, `docs/`, `CHANGELOG.md`다. 결정·검증 근거와 작업 이력은 `wiki/`에 남긴다.
- 실제 SMARTSHEET_TOKEN, OAuth 자격증명, `.clasp*.json`, 운영 Spreadsheet/Folder/Template ID, 수집된 메일·Chat·이미지, 개인 이메일 주소를 저장소·검토 요청에 기록하지 않는다.
- `.gitignore`는 허용 목록 방식이다. 새로 추가하는 파일은 허용 목록에 의도적으로 추가하고 `node scripts/check-publish-files.mjs`로 확인한다.
- GitHub push는 Apps Script 배포·트리거 활성화를 대신하지 않는다. 실제 메일 발송·Smartsheet 수정·enableAutomation은 사용자 승인 후에만 실행한다.

## 전담 역할과 자동 협업 (2026-12-05 적용)

- 기본 수행자는 Codex(구현·테스트·통합), Claude는 요구사항·설계·코드 검토, Gemini는 조사·데이터 해석·문서화 및 데이터 근거 검토 담당이다. 직접 지명된 도구는 해당 작업의 수행자가 될 수 있다.
- 일반 작업은 수행자 하나가 끝낸다. 중요한 변경만 다른 제공자 하나가 교차 검토한다. 세 도구 동시 호출과 재귀 위임은 하지 않는다.
- 파일 수정 전 `python scripts/ai_collaboration.py claim --owner codex|claude|gemini --task "작업 요약"`으로 저장소 단일 작성권을 확보한다. 실패하면 수정하지 않는다. 다른 세션의 잠금을 임의로 해제하지 않는다.
- `start-ai.ps1`에서 시작한 세션은 이미 잠금을 보유한다. `WORKREPORT_WRITER_TOKEN` 환경변수를 사용하고 `status`의 owner/token과 일치하는지 확인한다. 중복 claim/release하지 않는다. 시작 스크립트가 세션 종료 시 잠금을 반환한다.
- 구현·검증 후 `collaboration/request.example.json` 형식의 요청을 `.ai-work/request.json`에 기록하고 `python scripts/ai_collaboration.py review --token TOKEN --request .ai-work/request.json`을 자동 실행한다. routine 작업은 모델 호출 없이 건너뛴다. 중요한 변경은 important로 명시하고 누락 없는 대상 파일 목록을 전달한다.
- 중요 기준: 메일 수집·발송 조건, 관리자 승인 흐름, Smartsheet Task 생성·번호·중복 방지(WRA_EntryKey), OAuth 범위·토큰·Script Properties, 시간 트리거·enableAutomation, 데이터 삭제·초기화·이관, 배포·CI·게시 검사, 협업 제어, 여러 모듈 간 인터페이스 변경.
- 경로 자동 승격: `apps-script/`, `scripts/`, `package.json`, Agent 지침 파일, 경로에 smartsheet·approval·auth·security·deploy·migration·trigger·workflow가 포함된 파일. 숨김 경로(`.gitignore`, `.github/`)는 검토 패킷으로 보낼 수 없으므로 변경 시 수행자가 diff를 직접 확인하고 미검토로 보고한다.
- domain은 code 또는 data이며, 코드 검토는 Claude, 데이터·근거(수집 조건 표, 보고서 매핑, 문서의 사실 주장) 검토는 Gemini로 보낸다. 자기 검토는 다른 제공자로 전환한다.
- 검토자는 파일·위키를 수정하지 않고 결과만 반환한다. 위키 갱신은 작성권을 가진 수행자가 한다. 검토 지적을 처리하고 변경된 내용에 필요한 검사·재검토를 수행한다.
- pass/skipped 외의 결과는 미완료 검토로 보고한다. 인증·네트워크 오류를 통과로 간주하거나 자동 재시도하지 않는다. 배포·푸시·사내 승인을 자동 검토가 대신하지 않는다.
- 마무리 시 결정과 검증 근거를 wiki에 남기고 `python scripts/ai_collaboration.py release --token TOKEN`으로 작성권을 반환한다. 대화 이력은 공유되지 않는다. 전달 내용은 요청·완료 기준·검증·명시된 파일 스냅샷뿐이며 키/개인정보/운영 데이터를 포함하지 않는다.
- 운영 상세 및 한계: `wiki/topics/agent-collaboration.md`. CLI를 직접 실행해도 수정 전 작성권 규칙은 동일하다.
- Codex 사용 한도 도달 시 Claude가 주 수행자(구현·테스트·통합) 역할을 이어받는다. 작업 시작과 주요 검증 직후 `.ai-work/handoff.md`에 `collaboration/handoff-template.md` 형식으로 요청·완료/남은 작업·파일·검증 결과·주의 사항을 갱신한다. 대화 원문이나 비밀 값은 복사하지 않는다.
- 한도 도달이 확인되고 실행이 가능한 동안에는 체크포인트를 갱신하고 Codex의 수정을 중단한 뒤 Claude에 인계한다. 완전히 중단된 경우 사용자는 `scripts/continue-with-claude.ps1`을 실행할 수 있다. 잔여 Codex 잠금은 기존 작업이 멈춘 것을 확인한 경우에만 `-CodexStopped`로 회수한다. 한도를 추측하거나 잔여량을 반복 조회하지 않는다.
- Claude 인계 후 Codex는 동시에 수정하지 않는다. 중요한 변경은 Gemini가 검토하며 Gemini 인증이 없으면 검토 대기로 기록한다. Claude가 자기 변경을 승인한 것으로 처리하지 않는다.

## Wiki 운영 지침

1. 작업 전 `wiki/index.md`와 관련 위키를 확인한다. 질문에는 원문을 매번 재요약하지 말고 위키를 먼저 본다.
2. 작업 후 새 사실, 결정, 검증 결과, 미해결 질문을 위키에 반영한다. 중복은 병합한다.
3. 상충되는 내용은 삭제하지 말고 해당 문서의 `상충` 항목에 함께 표시한다.
4. 주장에는 가능한 한 근거 파일명이나 실행 명령을 남긴다. 사용자 보고와 로컬 검증 결과를 구분한다.

## 토큰·모델 크레딧 절감

- 사용자가 직접 할 수 있는 로그인·동의·Apps Script 편집기 붙여넣기/저장·함수 실행·화면 확인은 대상, 최소 순서, 완료 기준을 한 번에 안내하고 사용자 완료 보고 전에는 반영 완료로 기록하지 않는다.
- 모델/API 호출이 없는 정형 CLI·스크립트(git, npm test, 검증 스크립트)는 승인된 범위에서 자동으로 실행한다. 수동 실행도 가능하다는 이유만으로 사용자에게 넘기지 않는다.
- 이미 확인한 사실과 긴 원문을 반복해서 읽지 않는다. 독립 조회는 병렬로 묶고, 필요한 구간만 읽고, 완료 보고는 결과·검증·필요한 사용자 조치로 간결하게 쓴다.
- 장시간 실행은 짧은 간격으로 반복 조회하지 않는다. 웹 검색은 최신성·외부 검증이 필요할 때만 한다.
- 크레딧 절약을 이유로 데이터 보존·권한·실제 동작의 핵심 검증을 생략하지 않는다. 전체 작업이 무료 또는 0토큰이라고 보장하지 않는다.
