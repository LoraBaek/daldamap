"""조건 D로 전체 페이지를 받아 업체별로 집계하고 data/brands.json에 저장한다.

실행: python -m crawler.explore_brands
"""
import json
import math
import sys
import time
from collections import Counter, defaultdict
from datetime import date

from crawler.api_client import PROJECT_ROOT, ApiError, fetch_page

FILTER = {"FOOD_CAT1_NM": "음료 및 차류", "DB_CLASS_NM": "상용제품"}
NUM_ROWS = 100
WAIT_SECONDS = 0.6
OUT_FILE = PROJECT_ROOT / "data" / "brands.json"


def show(value):
    return value if value not in (None, "") else "(값 없음)"


def fetch_all():
    items = []
    page = 1
    last_page = 1
    while page <= last_page:
        if page > 1:
            time.sleep(WAIT_SECONDS)
        try:
            _, total, page_items = fetch_page({"pageNo": page, "numOfRows": NUM_ROWS, **FILTER})
        except ApiError as e:
            print(f"오류 ({page}페이지): {e}")
            print("저장하지 않고 멈춥니다.")
            sys.exit(1)
        if page == 1:
            last_page = max(1, math.ceil(total / NUM_ROWS))
            print(f"전체 건수: {total}, 마지막 페이지: {last_page}")
        print(f"  {page}/{last_page} 페이지: {len(page_items)}건")
        items.extend(page_items)
        page += 1

    if len(items) != total:
        print(f"주의: 받은 건수 {len(items)}와 전체 건수 {total}가 다릅니다.")
    return items


def summarize(items):
    groups = defaultdict(list)
    for it in items:
        groups[it.get("MAKER_NM")].append(it)  # 업체명 원문 그대로

    rows = []
    for maker, its in groups.items():
        rows.append({
            "maker_name": maker,
            "count": len(its),
            "ref_top3": Counter(it.get("FOOD_REF_NM") for it in its).most_common(3),
            "examples": [it.get("FOOD_NM_KR") for it in its[:3]],
            "crt_methods": Counter(it.get("CRT_MTH_NM") for it in its).most_common(),
        })
    # 음료가 많은 순, 같으면 업체명 순
    rows.sort(key=lambda r: (-r["count"], r["maker_name"] or ""))
    return rows


def print_table(rows):
    print("\n| 업체명 | 음료 수 | 대표식품명 상위 3 | 메뉴 예시 3 | 데이터생성방법명 분포 |")
    print("|---|---|---|---|---|")
    for r in rows:
        refs = ", ".join(f"{show(v)}({n})" for v, n in r["ref_top3"])
        examples = ", ".join(show(v) for v in r["examples"])
        methods = ", ".join(f"{show(v)}({n})" for v, n in r["crt_methods"])
        print(f"| {show(r['maker_name'])} | {r['count']} | {refs} | {examples} | {methods} |")


def merge(rows):
    old_brands = []
    if OUT_FILE.exists():
        old_brands = json.loads(OUT_FILE.read_text(encoding="utf-8")).get("brands", [])

    counts = {r["maker_name"]: r["count"] for r in rows}
    old_names = {b["maker_name"] for b in old_brands}

    brands = []
    for b in old_brands:  # 기존 id, include, reason 유지. 음료 수만 이번 값으로
        if b["maker_name"] in counts:
            b["count"] = counts[b["maker_name"]]
        brands.append(b)

    missing = [b["maker_name"] for b in old_brands if b["maker_name"] not in counts]

    next_no = max((int(b["id"].split("-")[1]) for b in old_brands), default=0) + 1
    added = 0
    for r in rows:  # rows는 이미 음료 많은 순
        if r["maker_name"] in old_names:
            continue
        brands.append({
            "id": f"brand-{next_no:03d}",
            "maker_name": r["maker_name"],
            "count": r["count"],
            "include": True,
            "reason": "",
        })
        next_no += 1
        added += 1
    return brands, added, missing


def main():
    items = fetch_all()
    rows = summarize(items)
    print_table(rows)

    brands, added, missing = merge(rows)
    result = {
        "checked_at": date.today().isoformat(),
        "filter": FILTER,
        "brands": brands,
    }
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\n업체 수: {len(rows)}, 새로 추가: {added}")
    if missing:
        print("이번 조회에 없는 기존 업체 (그대로 둠, count는 이전 값):")
        for name in missing:
            print(f"  {show(name)}")
    print(f"저장: {OUT_FILE}")


if __name__ == "__main__":
    main()