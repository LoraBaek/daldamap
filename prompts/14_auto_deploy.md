# 14강 자동배포: 프롬프트와 체크리스트

### 터미널 명령 1. 배포 준비와 공개

VS Code의 터미널에서 순서대로 실행합니다. `[폴더이름]`은 저장소 이름으로 바꿔 넣습니다.

① 배포와 같은 조건으로 빌드하고 링크 점검

```bash
# macOS
NEXT_PUBLIC_BASE_PATH=/[폴더이름] npm run build
python -m crawler.check_links --base-path /[폴더이름]
```

```powershell
# Windows PowerShell
$env:NEXT_PUBLIC_BASE_PATH="/[폴더이름]"; npm run build
python -m crawler.check_links --base-path /[폴더이름]
Remove-Item Env:NEXT_PUBLIC_BASE_PATH
```

② GitHub 저장소의 Settings → Pages → Source를 GitHub Actions로 바꾼 뒤, `.github/workflows/deploy.yml`을 새로 만들어 아래 내용을 붙여넣습니다. 저장소 이름이 `내아이디.github.io`라면 `env:`로 시작하는 두 줄을 지웁니다.

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - run: npm run build
        env:
          NEXT_PUBLIC_BASE_PATH: /${{ github.event.repository.name }}
      - uses: actions/upload-pages-artifact@v5
        with:
          path: out

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

③ 올리기

```bash
git add .
git commit -m "GitHub Pages 자동 배포 추가"
git push
```

### 프롬프트 1. 작은 수정으로 자동 배포 확인

```text
첨부한 app/page.tsx에서 제목 아래에 있는 설명 문장만 더 친근하게 바꿔 주세요. 다른 부분은 그대로 두고 파일 전체를 주세요.
```

### 터미널 명령 2. 수정한 뒤 올리기

프롬프트 1로 받은 `app/page.tsx`를 저장하고, `README.md`의 배포 주소 자리를 실제 주소로 바꾼 뒤 실행합니다.

```bash
git add .
git commit -m "첫 화면 문장 수정, 배포 주소 추가"
git push
```

## 최종 체크리스트

- [ ] Actions의 build와 deploy가 모두 초록색이다
- [ ] 배포 주소에서 검색이 된다 (데이터 파일을 읽었다는 뜻)
- [ ] 음료 결과 주소를 새 창에 붙여넣어도 열린다
- [ ] 순위, 브랜드, 리포트 화면을 새로고침해도 열린다
- [ ] 데이터 화면의 내려받기가 된다
- [ ] 휴대폰으로 열어 봤다
- [ ] 문장을 고쳐 push하니 사이트가 자동으로 바뀌었다

## 막혔을 때

```text
GitHub Actions의 실패한 단계 이름과 로그입니다.
(로그 붙여넣기. 인증키가 있으면 지우기)
첨부한 deploy.yml을 보고 가장 가능성 높은 원인 하나와 확인 방법을 알려 주세요.
```

```text
배포와 같은 조건으로 빌드한 뒤 링크 점검에서 아래 깨진 링크가 나왔습니다.
(check_links 출력 붙여넣기)
주소 앞에 /저장소이름이 빠진 곳을 첨부한 파일에서 찾아 고쳐 주세요. 링크를 만들 때는 next/link나 lib/paths.ts의 주소를 쓰고, 고친 파일은 전체 코드로 주세요.
(깨진 링크가 있는 화면의 .tsx 파일과 lib/paths.ts 첨부)
```
