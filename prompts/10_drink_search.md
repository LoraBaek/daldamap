# 10강 음료검색: 프롬프트와 체크리스트

### 설치 명령

VS Code의 터미널에서 위에서부터 한 줄씩 실행합니다.

```bash
npm init -y
npm pkg delete type
npm install --save-exact next@16.4.6 react@19.3.1 react-dom@19.3.1
npm install --save-dev --save-exact typescript@7.0.2 @types/node@26.6.11 @types/react@19.3.3 @types/react-dom@19.3.0
npm pkg set scripts.dev="next dev" scripts.build="next build"
npm pkg set private=true --json
```

### 프롬프트 1. 기본 설정

```text
Next.js 16.4 App Router 사이트의 기본 파일을 만들어 주세요. 패키지는 이미 설치했습니다. sample.json은 public/data/drinks.json의 음료를 5개로 줄인 파일입니다.

파일
1) next.config.ts : output "export", trailingSlash true, images.unoptimized true. basePath는 환경변수 NEXT_PUBLIC_BASE_PATH에서 읽고 없으면 지정하지 않는다.
2) tsconfig.json : TypeScript 7용. strict, moduleResolution "bundler", paths "@/*": ["./*"]. baseUrl은 쓰지 않는다.
3) lib/types.ts : sample.json의 타입. 값이 없을 수 있는 필드는 number | null
4) lib/paths.ts : 브라우저에서 읽을 데이터 주소 DATA_URL (basePath + "/data/drinks.json")
5) lib/data.ts : 빌드할 때 public/data/drinks.json을 파일로 읽는 loadWebData(). 서버 컴포넌트에서만 쓴다.
6) lib/format.ts
   - formatNumber: 소수 둘째 자리까지, null은 "정보 없음"
   - displayName: 이름이 "카테고리_"로 시작하면 그 부분만 뺀 이름
   - normalize: 공백을 없애고 소문자로
   - needsCheck: 기준량당 값으로 당류 × 4kcal이 열량 × 1.1 + 2보다 크면 true. 둘 중 하나가 null이면 false
7) app/globals.css : 흰 배경, 글자 #191c20, 보조 글자 #6b7280, 테두리 #e6e8eb 한 가지, 연한 배경 #f4f5f7, 당류 #d6536b, 칼로리 #3b7dd8를 CSS 변수로. 그라데이션은 쓰지 않는다.
8) app/layout.tsx : lang="ko", 제목은 내 프로젝트 이름 "________"
9) app/components/SiteNav.tsx와 CSS Module : 내 음료 "/", 순위 "/ranking/", 리포트 "/report/", 데이터 "/data/". 현재 메뉴 표시
10) app/page.tsx : 음료 수와 브랜드 수만 보여 주는 임시 화면

사이트 안의 이동은 next/link를 써 주세요. 외부 폰트나 라이브러리는 추가하지 말아 주세요.
```

### 프롬프트 2. 내 음료 화면

```text
첫 화면을 완성해 주세요. app/page.tsx, app/components/HomeSearch.tsx, 필요한 CSS Module을 전체 코드로 주세요.

구성
- 제목: "내가 자주 마시는 그 음료, 당류는 몇 위일까?"
- 제목 아래에 사이트를 설명하는 한 문장. 제목과 설명은 app/page.tsx에 둔다.
- 큰 검색창과 자동완성
- 많이 찾는 메뉴 버튼: 아메리카노, 바닐라라떼, 카라멜마끼아또, 딸기라떼, 밀크티, 레몬에이드
- 랜덤 음료 버튼
- 한 잔 당류 TOP 5. needsCheck가 true인 음료에는 "확인 필요"를 붙인다.
- 폭 640px 정도의 가운데 한 칼럼

검색 규칙
- 브랜드 이름과 음료 이름을 함께 검색한다. "스타벅스 바닐라"처럼 여러 단어면 모두 들어 있어야 한다.
- 공백은 무시한다. "카페라떼"로 "카페 라떼"도 찾는다.
- 최대 12개를 보여 주고, 각 줄에 브랜드, 음료 이름, 한 잔 당류를 표시한다.
- 위아래 화살표와 Enter로 고를 수 있고, 고르면 "/drink/?id=식품코드"로 이동한다.

데이터
- TOP 5는 서버 컴포넌트에서 빌드할 때 계산한다.
- 검색용 음료 목록은 브라우저가 DATA_URL에서 한 번 받는다. 받는 중, 실패, 결과 없음을 각각 안내한다.
- 음료 전체를 props로 넘기지 말아 주세요.
```

## 체크리스트

- [ ] 첫 화면이 열리고 `npm run build`가 성공한다
- [ ] `스타벅스 바닐라`를 검색하면 스타벅스 음료만 나온다
- [ ] `카페라떼`로 `카페 라떼`가 검색된다
- [ ] 당류가 없는 음료는 `0g`이 아니라 `정보 없음`이다
- [ ] TOP 5에서 열량과 맞지 않는 값에 "확인 필요"가 보인다
- [ ] 키보드로 결과를 고를 수 있다
- [ ] 휴대폰 너비(375px)에서 가로 스크롤이 없다
- [ ] `sample.json`을 프로젝트 폴더에서 지웠다 (대화 첨부용이었음)

## 막혔을 때

```text
Next.js 16.4에서 아래 오류가 납니다. 이전 버전의 사용법이 섞였을 수 있으니 16 기준으로 봐 주세요.
- 오류 전체:
- 오류가 난 파일 전체 코드:
고친 파일을 생략 없이 주세요.
```
