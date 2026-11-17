# GitHub 동기화

동기화 대상은 https://github.com/cyper009/WorkReport_Automation 이며 기본 작업 브랜치는 main입니다.

현재 저장소에는 소스·통합 문서·모의 테스트·CI만 포함합니다. 단계별 ZIP, root의 과거 안내, patch-*.mjs, build.mjs, schema.json, node_modules, output과 인증 파일은 .gitignore로 제외합니다. 과거 안내는 작업 폴더에 보존하지만 GitHub 기준 문서는 README/docs/CHANGELOG입니다.

## 최초 업로드

이 폴더에서 다음 순서로 진행합니다. 아래는 처음 연결할 때의 명령입니다. 이미 origin이 연결되었다면 remote add는 생략합니다.

```sh
npm test
git status --short
git add .
git diff --cached --stat
git commit -m "Prepare work report automation pilot"
git remote add origin https://github.com/cyper009/WorkReport_Automation.git
git push -u origin main
```

Git 사용자 이름/이메일과 GitHub 인증은 로컬 계정에서 설정합니다. 원격에 기존 이력이 있다면 먼저 해당 이력을 확인하고 병합 방식을 정합니다. 강제 push는 기본 절차에 포함하지 않습니다.

## 이후 변경

Google 편집기에서 변경한 내용은 apps-script의 해당 파일로 먼저 가져옵니다. 저장소 소스를 수정하면 테스트 후 commit/push하고, Google 편집기에 별도로 적용합니다. 현재 GitHub CI는 모의 테스트만 수행하며 Apps Script 배포·Google 권한 승인·시간 트리거 생성은 수행하지 않습니다.

워크플로는 공식 actions/checkout 및 actions/setup-node의 v7 사용 예를 기준으로 작성했습니다. GitHub에 push한 뒤 Actions 탭에서 최초 실행 결과를 확인하세요.

참고: https://github.com/actions/checkout / https://github.com/actions/setup-node

## 포함하지 않는 값

실제 SMARTSHEET_TOKEN, .clasprc.json/.clasp.json, Google OAuth 자격증명, 실제 수집 메일·Chat·증빙 이미지, 운영 Spreadsheet/Folder/Template ID 및 개인 이메일 설정은 저장소 외부에서 관리합니다. 파일을 새로 추가할 때는 .gitignore의 허용 목록에도 의도적으로 추가해야 합니다.
