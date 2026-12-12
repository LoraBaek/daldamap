# 05강 API연결: 프롬프트와 체크리스트

### 프롬프트 1. API 클라이언트와 확인 스크립트

```text
식약처 식품영양성분DB API를 호출하는 Python 코드를 만들어 주세요. 파일은 4개입니다.

1) crawler/requirements.txt : requests==2.34.2 한 줄
2) crawler/__init__.py : 빈 파일
3) crawler/api_client.py : 요청 한 번을 책임지는 모듈
4) crawler/check_api.py : "python -m crawler.check_api --food 아메리카노"로 실행하는 확인 스크립트

API 정보
- 주소: https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03 (GET)
- 요청변수: serviceKey(필수), pageNo, numOfRows, type=json, FOOD_NM_KR(식품명), MAKER_NM(업체명), FOOD_CAT1_NM(식품대분류명), DB_CLASS_NM(품목대표/상용제품)
- 정상 응답: {"header":{"resultCode":"00","resultMsg":...},"body":{"pageNo","numOfRows","totalCount","items":[...]}}
- 인증이나 한도 오류: {"OpenAPI_ServiceResponse":{"cmmMsgHeader":{"errMsg","returnReasonCode","returnAuthMsg"}}} 형태이고 HTTP 상태도 4xx

주요 응답 필드 (모두 문자열)
- FOOD_CD 식품코드, FOOD_NM_KR 식품명, MAKER_NM 업체명, FOOD_REF_NM 대표식품명
- DB_GRP_NM 데이터구분명, SERVING_SIZE 영양성분 기준량, Z10500 식품중량
- AMT_NUM1 에너지(kcal), AMT_NUM7 당류(g)

api_client.py 조건
- 키는 환경변수 DATA_GO_KR_SERVICE_KEY에서 읽고, 없으면 프로젝트 루트의 .env에서 읽는다. .env 읽기는 직접 구현한다.
- 키에 %2B 같은 인코딩이 있으면 한 번 디코딩한다.
- fetch_page(params) 함수가 원문 텍스트, 전체 건수, items 목록을 돌려준다.
- HTTP 상태, 게이트웨이 오류, resultCode를 모두 확인하고 이유가 담긴 예외를 낸다.
- 키와 전체 요청 주소를 출력하지 않는다. requests 예외 메시지에도 키가 들어갈 수 있으니 예외 종류만 남긴다.

check_api.py 조건
- 요청은 1번, 최대 10건만 받는다.
- 전체 건수와 각 음료의 식품명, 업체명, 데이터구분, 기준량, 식품중량, 당류, 에너지를 보기 좋게 출력한다.
- --food와 --maker 옵션을 받는다.
```

### 프롬프트 2. 결과 읽기

```text
아래는 방금 실행한 명령 3개의 결과입니다. 인증키는 없습니다.
(출력 3개 붙여넣기)

1. 실제 카페 메뉴가 들어 있나요?
2. 당류 14.65, 기준량 100g, 식품중량 355g이라면 각각 무슨 뜻인가요?
3. 몇 건만 보고 전체를 단정하면 안 되는 부분은 무엇인가요?
```

## 체크리스트

- [ ] `.gitignore`에 `.env`가 있다
- [ ] `아메리카노` 검색에 카페 브랜드 이름이 나온다
- [ ] 출력 어디에도 인증키가 없다
- [ ] `.gitignore`에 `/practice/`가 있다

## 막혔을 때

```text
아래 오류가 나왔습니다. 인증키는 지웠습니다. 가능성이 높은 원인부터 확인 방법을 알려 주세요. 키 값은 묻지 말아 주세요.
(오류 붙여넣기)
```
