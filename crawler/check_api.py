"""API가 동작하는지 한 번만 호출해 확인한다.

실행: python -m crawler.check_api --food 아메리카노
"""
import argparse
import sys

from crawler.api_client import ApiError, fetch_page

MAX_ROWS = 10
FIELDS = [
    ("식품명", "FOOD_NM_KR"),
    ("업체명", "MAKER_NM"),
    ("데이터구분", "DB_GRP_NM"),
    ("기준량", "SERVING_SIZE"),
    ("식품중량", "Z10500"),
    ("당류(g)", "AMT_NUM7"),
    ("에너지(kcal)", "AMT_NUM1"),
]


def main():
    parser = argparse.ArgumentParser(description="식약처 식품영양성분DB API 확인")
    parser.add_argument("--food", help="식품명 (FOOD_NM_KR)")
    parser.add_argument("--maker", help="업체명 (MAKER_NM)")
    args = parser.parse_args()
    if not args.food and not args.maker:
        parser.error("--food 또는 --maker 중 하나는 넣어 주세요.")

    params = {"pageNo": 1, "numOfRows": MAX_ROWS}
    if args.food:
        params["FOOD_NM_KR"] = args.food
    if args.maker:
        params["MAKER_NM"] = args.maker

    try:
        _, total, items = fetch_page(params)  # 요청은 이 한 번뿐
    except ApiError as e:
        print(f"오류: {e}")
        sys.exit(1)

    print(f"전체 건수: {total} (이번에 받은 건수: {len(items)})")
    for i, item in enumerate(items, 1):
        print(f"\n[{i}]")
        for label, key in FIELDS:
            value = item.get(key)
            shown = value if value not in (None, "") else "(값 없음)"
            print(f"  {label:<8} {shown}")


if __name__ == "__main__":
    main()