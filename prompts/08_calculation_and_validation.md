# 08강 계산과검증: 프롬프트와 체크리스트

### 프롬프트 1. 분석용 데이터 만들기

```text
crawler/build_web_data.py를 만들어 주세요. 표준 라이브러리만 쓰고, 최신 "complete" 원본으로 public/data/drinks.json을 만드는 코드입니다. 이 파일은 분석 리포트와 나중에 만들 웹사이트에서 함께 씁니다.
원본은 data/raw/<실행시각>/ 폴더에 manifest.json과 page_0001.json, page_0002.json… 으로 있습니다. manifest.json의 status가 "complete"인 폴더 중 가장 최근 것을 써 주세요. 첨부한 raw_sample.json은 manifest.json의 내용과 page_0001.json의 음료 3개를 합친 표본이니 형식만 참고해 주세요.

실행하면 출력할 것
- 기준량(SERVING_SIZE)별 건수
- meta.excluded에 넣은 음료와 이유
- raw_count, source_count, count

규칙
1. include가 true인 업체와 MAKER_NM이 정확히 같은 음료만 쓴다.
2. FOOD_CD가 중복이면 내용이 같을 때만 하나로 합치고, 다르면 오류로 멈춘다.
3. 빈 문자열과 null은 null이다. 0으로 바꾸지 않는다.
4. 한 잔 값 = 기준량당 값 × 식품중량 ÷ 기준량. 기준량과 식품중량의 단위가 같을 때만 계산하고, 소수 둘째 자리까지 반올림한다. "1,000.000mL"처럼 쉼표가 있는 식품중량도 숫자로 읽는다.
5. 당류가 기준량의 숫자보다 크면 값은 고치지 않고 공개 목록에서 빼서 meta.excluded에 이유와 함께 남긴다.

형식
{
 "meta": {"generated_at","collected_at","last_data_update","source":{"provider","name","url","license"},"raw_count","source_count","count","basis_counts","excluded":[{"id","name","brand_name","sugar","basis","reason"}]},
 "brands": [{"id","name","count"}],
 "drinks": [{"id","name","brand","category","basis","weight","weight_unit","sugar","energy","carbohydrate","protein","fat","saturated_fat","sodium","caffeine","cup_sugar","cup_energy","created","updated"}]
}

건수의 뜻
raw_count=수집한 원본 전체 건수, source_count=그중 include가 true인 업체의 건수(중복을 합친 뒤), count=meta.excluded를 뺀 공개 건수
collected_at은 manifest.json의 실행시각

필드 연결
id=FOOD_CD, name=FOOD_NM_KR, brand=brands.json의 id, category=FOOD_REF_NM, basis=SERVING_SIZE 원문, weight와 weight_unit=Z10500,
sugar=AMT_NUM7, energy=AMT_NUM1, carbohydrate=AMT_NUM6, protein=AMT_NUM3, fat=AMT_NUM4, saturated_fat=AMT_NUM24, sodium=AMT_NUM13, caffeine=AMT_NUM100,
created=RESEARCH_YMD, updated=UPDATE_DATE
last_data_update는 updated 중 가장 최근 날짜. source.url은 https://www.data.go.kr/data/15127578/openapi.do, license는 "이용허락범위 제한 없음"
```

### 프롬프트 2. 검증 만들기

```text
공개 전에 public/data/drinks.json을 검사하는 crawler/validate.py를 만들어 주세요.
build_web_data.py의 함수를 가져다 쓰지 말고 원본에서 따로 다시 계산해서 대조해 주세요.

FAIL (공개 금지, 종료 코드 1)
- id 중복, 이름이나 브랜드나 기준량 누락, 음수
- 당류가 기준량의 숫자보다 큼
- meta의 raw_count, source_count, count가 원본에서 다시 센 값과 다름
- source_count - 제외 건수 ≠ count
- 이름, 기준량, 당류, 에너지가 원본과 다름
- 한 잔 값을 다시 계산한 결과와 0.01보다 크게 다름 (반올림 차이는 허용)
- include가 false인 업체의 음료가 있음

WARNING (공개 가능, 확인 필요)
- 당류가 null인 음료 수
- 당류가 탄수화물보다 많음
- 당류 × 4kcal이 총열량 × 1.1 + 2보다 큼
- 음료가 20개 미만인 브랜드

항목별 PASS/WARNING/FAIL을 출력하고, 해당 음료 예시와 함께 reports/data_validation.md로 저장해 주세요. 값은 절대 고치지 말아 주세요.
```

## 체크리스트

- [ ] 대상 건수 - 제외 건수 = 공개 건수 (예시 5,718 - 2 = 5,716)
- [ ] 당류가 없는 음료의 `sugar`와 `cup_sugar`가 `null`이다
- [ ] 검증의 FAIL이 0이다
- [ ] `raw_sample.json`을 지웠다

## 막혔을 때

```text
검증에서 아래 FAIL이 나왔습니다. 검증 기준을 낮추지 말고, 원본 문제인지 계산 코드 문제인지 구분하는 방법부터 알려 주세요.
(붙여넣기)
```
