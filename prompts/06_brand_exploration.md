# 06강 브랜드탐색: 프롬프트와 체크리스트

### 프롬프트 1. 조건 비교하기

```text
API에는 "카페"라는 분류가 없습니다. 어떤 조건으로 조회해야 카페 매장 음료만 나오는지 비교하고 싶습니다.
기존 crawler/api_client.py를 써서 crawler/compare_filters.py를 만들어 주세요.

비교할 조건
A. FOOD_NM_KR=카페라떼
B. FOOD_NM_KR=카페 라떼
C. MAKER_NM=커피
D. FOOD_CAT1_NM=음료 및 차류, DB_CLASS_NM=상용제품

조건마다 1페이지(numOfRows=100)만 요청하고 다음을 출력해 주세요.
- 전체 건수
- 업체명 상위 10개와 건수
- 데이터구분명(DB_GRP_NM)과 식품대분류명(FOOD_CAT1_NM)의 분포
- 식품명 예시 3개
요청 사이에 0.6초 쉬어 주세요.
```

### 프롬프트 2. 브랜드 목록 만들기

```text
조건 D로 전체 페이지를 조회해서 업체명을 집계하는 crawler/explore_brands.py를 만들어 주세요.

- numOfRows=100, 요청 간격 0.6초, totalCount로 마지막 페이지를 계산한다.
- 업체별로 음료 수, 대표식품명(FOOD_REF_NM) 상위 3개, 메뉴 예시 3개, 데이터생성방법명(CRT_MTH_NM)의 분포를 표로 출력한다.
- 결과를 data/brands.json으로 저장한다.
  형식: {"checked_at": 날짜, "filter": 조건, "brands": [{"id":"brand-001","maker_name":업체명 원문,"count":음료 수,"include":true,"reason":""}]}
- id는 음료가 많은 순서로 매긴다. 업체명은 띄어쓰기 하나도 고치지 않는다.
- data/brands.json이 이미 있으면 기존 id, include, reason을 유지하고 새 업체만 뒤에 추가한다.
```

## 체크리스트

- [ ] 조건 D의 결과에서 `DB_GRP_NM`이 모두 `음식`이다
- [ ] `카페라떼`와 `카페 라떼`의 결과가 다르다는 것을 봤다
- [ ] 업체명 검색이 부분 일치라는 것을 설명할 수 있다
- [ ] `data/brands.json`에 업체가 저장됐다 (2026-12-03 기준 39개)
- [ ] `테스트`와 `롯데리아`를 이유와 함께 뺐다 (37개)

## 막혔을 때
