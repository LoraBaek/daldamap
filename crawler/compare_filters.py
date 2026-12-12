"""카페 음료만 나오는 조회 조건을 찾기 위해 4가지 조건을 비교한다.

실행: python -m crawler.compare_filters
"""
import sys
import time
from collections import Counter

from crawler.api_client import ApiError, fetch_page

WAIT_SECONDS = 0.6
NUM_ROWS = 100
TOP_MAKERS = 10
EXAMPLES = 3

CONDITIONS = [
    ("A", {"FOOD_NM_KR": "카페라떼"}),
    ("B", {"FOOD_NM_KR": "카페 라떼"}),
    ("C", {"MAKER_NM": "커피"}),
    ("D", {"FOOD_CAT1_NM": "음료 및 차류", "DB_CLASS_NM": "상용제품"}),
]


def show(value):
    return value if value not in (None, "") else "(값 없음)"


def print_counter(title, counter, limit=None):
    print(f"  [{title}]")
    if not counter:
        print("    없음")
        return
    for value, n in counter.most_common(limit):
        print(f"    {show(value)}: {n}")


def main():
    for i, (name, cond) in enumerate(CONDITIONS):
        if i > 0:
            time.sleep(WAIT_SECONDS)

        cond_text = ", ".join(f"{k}={v}" for k, v in cond.items())
        print(f"\n===== 조건 {name}: {cond_text} =====")

        params = {"pageNo": 1, "numOfRows": NUM_ROWS, **cond}
        try:
            _, total, items = fetch_page(params)
        except ApiError as e:
            print(f"  오류: {e}")
            sys.exit(1)

        print(f"  전체 건수: {total} (이번에 받은 건수: {len(items)})")
        if total > len(items):
            print("  ※ 아래 분포는 1페이지에서 받은 건만 센 것입니다.")

        print_counter(
            f"업체명 상위 {TOP_MAKERS}개",
            Counter(it.get("MAKER_NM") for it in items),
            TOP_MAKERS,
        )
        print_counter("데이터구분명 DB_GRP_NM", Counter(it.get("DB_GRP_NM") for it in items))
        print_counter("식품대분류명 FOOD_CAT1_NM", Counter(it.get("FOOD_CAT1_NM") for it in items))

        print("  [식품명 예시]")
        if not items:
            print("    없음")
        for it in items[:EXAMPLES]:
            print(f"    {show(it.get('FOOD_NM_KR'))}")


if __name__ == "__main__":
    main()