# 13강 깃허브저장소: 프롬프트와 체크리스트

### 프롬프트 1. 올릴 파일 정하기

```text
이 프로젝트를 GitHub 공개 저장소에 올리려고 합니다. 첨부한 README와 아래 .gitignore를 검토해 주세요.

[현재 .gitignore]
(내용 붙여넣기)

올려야 하는 것: 코드, package-lock.json, crawler/requirements.txt, data/brands.json, data/market_top5.json, data/market_summary.json, public/data/drinks.json, app/data 폴더, app/report 폴더, reports
올리면 안 되는 것: .env, .venv, node_modules, .next, out, data/raw, practice, sample.json, raw_sample.json

1. .gitignore에 빠졌거나 너무 넓은 규칙이 있는지 확인해 주세요. 특히 "data/" 같은 규칙이 public/data나 app/data까지 막지 않는지 봐 주세요.
2. 고친 .gitignore 전체를 주세요.
3. 커밋 전에 제가 직접 확인할 명령을 순서대로 알려 주세요. 키 값을 화면에 출력하는 명령은 쓰지 말아 주세요.
```

### 터미널 명령 1. 첫 커밋과 GitHub에 올리기

프롬프트 1로 고친 `.gitignore`를 저장한 뒤, VS Code의 터미널에서 순서대로 실행합니다. 따옴표 안의 내용과 `내아이디`, `[폴더이름]`은 바꿔 넣습니다.

① git 확인과 설정 (처음 한 번만)

```bash
git --version
git config --global user.name "표시할 이름"
git config --global user.email "GitHub에서 확인한 noreply 주소"
```

② git 시작과 `.env` 제외 확인. `.env`가 출력되지 않으면 다음으로 넘어가지 않습니다.

```bash
git init -b main
git check-ignore .env
```

③ 올릴 파일 확인. 목록에 `.env`, `node_modules`, `data/raw`, `practice`가 없고, 마지막 명령에 `drinks.json`과 데이터 화면 파일이 나와야 합니다.

```bash
git add .
git status --short
git ls-files public/data app/data
```

④ 첫 커밋

```bash
git commit -m "first commit"
```

⑤ GitHub에서 저장소를 만든 뒤 올리기

```bash
git remote add origin https://github.com/내아이디/[폴더이름].git
git push -u origin main
```

### 프롬프트 2. 공개용 README

```text
첨부한 README를 GitHub 첫 화면용으로 다듬어 주세요.
- 첫 다섯 줄 안에 어떤 질문을 어떤 데이터로 분석했는지 알 수 있게
- 분석 리포트(reports/market_report.md)를 가장 먼저 연결
- 핵심 발견은 첨부한 리포트에 있는 내용만
- 데이터 출처와 한계
- 내 컴퓨터에서 실행하는 방법(npm ci, npm run dev). 웹사이트만 볼 때는 인증키가 필요 없다는 점
- 배포 주소 자리는 "배포 후 추가"로
README.md 전체를 주세요.
```

### 터미널 명령 2. README 올리기

프롬프트 2로 받은 `README.md`를 저장한 뒤 실행합니다.

```bash
git add README.md
git commit -m "README를 공개용으로 정리"
git push
```

## 체크리스트

- [ ] `git check-ignore .env`가 `.env`를 출력했다
- [ ] GitHub 파일 목록에 `.env`, `data/raw`, `practice`가 없다
- [ ] GitHub에 `public/data/drinks.json`과 `app/data/page.tsx`가 있다
- [ ] 커밋이 2개 보인다

## 막혔을 때

```text
git push에서 아래 오류가 났습니다. 원인과 해결 명령을 알려 주세요.
--force나 기록을 지우는 명령이 필요하면 쓰기 전에 위험을 먼저 설명해 주세요.
(오류 붙여넣기)
```
