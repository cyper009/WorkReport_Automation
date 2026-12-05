# 세 Agent 역할과 자동 협업

## 적용 이력 (2026-12-05)

- 사용자 요청: StockScreen 저장소의 세 Agent 협업 설정을 이 프로젝트에 이식. 원본 `wiki/topics/agent-collaboration.md`의 '다른 프로젝트에 적용하는 절차'를 따랐다.
- 수행자: Claude (사용자 직접 지명). 중요 변경이므로 Gemini가 교차 검토했다.
- 가져온 것: `scripts/ai_collaboration.py`, `scripts/start-ai.ps1`, `scripts/continue-with-claude.ps1`, `collaboration/handoff-template.md`, `tests/test_ai_collaboration.py`, AGENTS/CLAUDE/GEMINI의 역할·협업·위키·크레딧 절약 지침.
- 복사하지 않은 것: API 키·인증 파일, `.ai-work/`(잠금·캐시·로그·인계), 과거 대화, StockScreen 위키·업무 자료·매매 코드·검증 결과, `tests/fixtures/agent-role-cases.json`(StockScreen 모의 자료).
- 기존 파일 병합: `.gitignore`(허용 목록 방식 유지, 새 파일 허용 + `.ai-work/`·`.gemini/`·로컬 설정·`__pycache__` 제외), `.gitattributes`(`*.py` LF, `*.ps1` CRLF). AGENTS/CLAUDE/GEMINI/wiki는 이 프로젝트에 없어서 새로 만들었다.

### 프로젝트별 조정

| 항목 | StockScreen | WorkReport Automation |
|---|---|---|
| 소스 경로 | `src/` | `apps-script/` |
| 테스트 명령 | node 테스트 | `npm test` (+ 협업 테스트는 Python unittest) |
| 경로 자동 승격 | `src/`, `scripts/`, 지침, order·trading·auth·security·deploy·migration·workflow | `apps-script/`, `scripts/`, `package.json`, 지침, smartsheet·approval·auth·security·deploy·migration·trigger·workflow |
| 의미상 중요 기준 | 매매·주문 등 | 메일 수집·발송, 관리자 승인, Smartsheet Task 생성·번호·WRA_EntryKey, OAuth·토큰·Script Properties, 트리거·enableAutomation, 데이터 삭제·초기화, 배포·CI·게시 검사, 협업 제어, 모듈 간 인터페이스 |
| 작성권 환경변수 | `STOCKSCREEN_WRITER_TOKEN` | `WORKREPORT_WRITER_TOKEN` |
| 검토 임시 폴더 | `stockscreen-review-*` | `workreport-review-*` |
| 검토 요청 예시 | `src/StockScreener.gs` | `apps-script/TaskRegistration.gs` |

- docs·루트 `test*.mjs`·wiki는 routine이 기본이다. 의미상 중요하면 수행자가 important로 기록한다. 테스트 `test_docs_and_tests_stay_routine_unless_declared`를 추가했다.
- 숨김 경로(`.gitignore`, `.github/workflows/`)는 검토 패킷에서 차단되므로 자동 검토할 수 없다. 변경 시 수행자가 diff를 직접 확인하고 미검토로 보고한다.

## 역할과 절차

- Codex: 기본 수행자(구현·테스트·통합). Claude: 요구사항·설계·코드 검토, Codex 한도 시 대체 수행자. Gemini: 조사·데이터 해석·문서화, 데이터·근거 검토.
- 일반 작업은 하나로 끝낸다. 중요 변경만 다른 제공자 하나가 읽기 전용으로 검토한다(code→Claude, data→Gemini, 자기 검토면 다른 쪽으로 전환). 동시 호출·재귀 위임·자동 재시도는 없다.
- 공유 방식: 대화 대신 `.ai-work/request.json`(요청·완료 기준·검증), 명시된 파일의 현재 내용 + `git diff HEAD`, 검토 결과 JSON, `.ai-work/handoff.md` 인계 기록.

```powershell
python scripts/ai_collaboration.py claim --owner codex --task "작업 요약"
python scripts/ai_collaboration.py review --token TOKEN --request .ai-work/request.json
python scripts/ai_collaboration.py release --token TOKEN
python scripts/ai_collaboration.py status

# 대화형 세션(작성권 자동 획득·반환)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-ai.ps1 -Provider claude
# Codex가 실제로 멈춘 뒤 Claude 인계
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\continue-with-claude.ps1 -CodexStopped
```

- 종료 코드: 0 = pass/skipped/dry_run/정상 명령, 2 = failed/changes_requested/inconclusive.
- 기본 제한: 검토 180초, 패킷 180 KB. 성공 결과만 캐시하고 실패는 재사용하지 않는다.

## 검증 결과 (2026-12-05, 이 PC·이 저장소에서 실행)

| 항목 | 결과 | 근거 |
|---|---|---|
| Git 기준 커밋 | HEAD `85e368f` 존재 → `git diff HEAD` 사용 가능 | `git log` |
| 도구 버전 | Python 3.14.10, Git 2.56.1, Node 24.23.0 | 각 `--version` |
| 실행 권한 | ExecutionPolicy 모두 Undefined → `-ExecutionPolicy Bypass`로 스크립트 실행 성공 | `Get-ExecutionPolicy -List` |
| `start-ai.ps1 -Check` | Claude 2.1.334, Gemini 0.72.0 (버전 확인이며 인증 확인 아님) | 종료 코드 0 |
| Claude 인증 | 최소 요청 `Reply with OK only` → `OK` | 도구 비활성 `claude.exe -p` |
| Gemini 인증 + 실제 검토 | 협업 이식 변경 검토 **pass**, 지적 없음 | fingerprint `fcbba31b8b9ce9d32504983339ffe23792e7fbf17457022d6a3e573b400403a2` |
| 분기 | 수행자 Claude + domain code → 자기 검토 회피로 Gemini 선택 (dry-run 확인) | `review --dry-run` |
| 작성권 잠금 | Claude 보유 중 Codex의 두 번째 claim 거부(종료 코드 2) | `claim` |
| 인계 보호 | `.ai-work/handoff.md` 없으면 `continue-with-claude.ps1` 차단 | 종료 코드 1 |
| 협업 단위 테스트 | 12/12 통과 (모델 호출은 모의) | `python -m unittest discover -s tests -p test_ai_collaboration.py -v` |
| 기존 테스트 | 10/10 통과, Apps Script 구문 확인 | `npm test` |
| 게시 검사 | 41개 후보 파일 통과 | `node scripts/check-publish-files.mjs` |

## 한계·미검증

- 작성권은 협조적 잠금이다. 규칙을 따르지 않는 편집기·직접 수정은 막지 못한다. 강제 종료 시 잠금이 남을 수 있으며, `status`로 확인하고 기존 세션 종료를 확인한 뒤에만 반환한다.
- 검토 프로세스의 도구 차단은 CLI 수준 제한이며 OS 샌드박스가 아니다. 자격증명 자동 탐지는 대표 패턴만 검사한다.
- 실제 Codex 한도 이벤트 → Claude 자동 전환은 검증하지 않았다. 앱의 사용량을 감시하는 상시 서비스는 없다.
- GitHub Actions CI는 `npm test`만 실행한다. Python 협업 테스트는 로컬에서 실행한다.
- 현재 구성은 Windows(PowerShell, `claude.exe`, npm 설치 `gemini.cmd`) 기준이다. 다른 PC·계정에서는 설치·인증·실행 권한을 위 표대로 다시 확인한다. 이 결과로 다른 환경의 준비 완료를 대신하지 않는다.
- 이번 변경은 아직 커밋하지 않았다. 리뷰 결과 pass는 배포·push 승인이 아니다.

## 출처

- 원본 절차: StockScreen `wiki/topics/agent-collaboration.md` (2026-12-05 판)
- 이 저장소: `scripts/ai_collaboration.py`, `tests/test_ai_collaboration.py`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.gitignore`
