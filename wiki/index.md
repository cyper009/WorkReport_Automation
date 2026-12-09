# WorkReport Automation Wiki

결정·검증 근거·작업 이력을 기록하는 프로젝트 위키입니다. 사용 안내는 [README](../README.md)와 [docs](../docs/)를 기준으로 합니다.

## 주제

- [세 Agent 역할과 자동 협업](topics/agent-collaboration.md) — Codex/Claude/Gemini 역할, 작성권 잠금, 중요 변경 교차 검토, Codex 한도 시 Claude 인계, 2026-12-05 적용 검증 결과

- [AI 보고 자동화 고도화 분석·제안](topics/ai-reporting-upgrade.md) — 현재 Smartsheet·주간·월간 구조 분석, 기능 체계(L1~L8), Claude/GPT API 연동 일·주·월 초안(Phase 0 구현, Vertex 제거), 실운영 13열·Workflow 버전 위 이관(주간 Docs·월간 Slides Task별 AI 요약), AI요약 탭 저장·보고서 생성 분리(2026-12-09), 로드맵

## 미해결 질문

- AI 요약 시범 운영: 회사는 보안 승인·Vertex를 지원하지 않음(사용자 보고). 개인 Claude/GPT API 키 사용의 회사 규정 적합성, 실제 품질·토큰 사용량은 미검증(2026-12-08 기준 Anthropic API가 여전히 크레딧 부족 400 반환). DOCX 주간 양식의 새 변환 문서가 회사 민감 콘텐츠 경고와 함께 `DocumentApp.openById`로 열리지 않음 — 관리자 정책 확인 필요. ([ai-reporting-upgrade](topics/ai-reporting-upgrade.md))

- Codex 실제 사용 한도 도달 → Claude 인계는 실제 한도 상황에서 검증되지 않았다. ([agent-collaboration](topics/agent-collaboration.md))
