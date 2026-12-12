"""조건에 맞는 음료 전체를 받아 응답 원문을 data/raw/<실행시각>/에 저장한다.

실행: python -m crawler.collect
시험: python -m crawler.collect --max-pages 2
"""
import argparse
import json
import math
import sys
from collections import Counter
from datetime import datetime

from crawler.api_client import PROJECT_ROOT, ApiError, fetch_page, get_stats

FILTER = {"FOOD_CAT1_NM": "음료 및 차류", "DB_CLASS_NM": "상용제품"}
NUM_ROWS = 100
RAW_DIR = PROJECT_ROOT / "data" / "raw"


def save_text(path, text):
    # 줄바꿈 변환 없이 UTF-8 바이트 그대로 쓴다 (Windows에서도 원문 유지)
    path.write_bytes(text.encode("utf-8"))


def main():
    parser = argparse.ArgumentParser(description="식약처 API 전체 수집")
    parser.add_argument("--max-pages", type=int, help="시험용: 앞에서부터 이 페이지 수만 받는다")
    args = parser.parse_args()
    if args.max_pages is not None and args.max_pages < 1:
        parser.error("--max-pages는 1 이상이어야 합니다.")

    run_at = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_dir = RAW_DIR / run_at
    out_dir.mkdir(parents=True, exist_ok=False)

    manifest = {
        "run_at": run_at,
        "filter": FILTER,
        "num_of_rows": NUM_ROWS,
        "max_pages": args.max_pages,
        "total_count": None,
        "last_page": None,
        "pages": [],
        "received": 0,
        "requests": 0,
        "retries": 0,
        "status": "failed",
        "error": None,
    }
    items_all = []
    error = None

    page = 1
    last_page = 1
    target_page = 1
    while page <= target_page:
        try:
            text, total, items = fetch_page({"pageNo": page, "numOfRows": NUM_ROWS, **FILTER})
        except ApiError as e:
            error = e
            print(f"오류 ({page}페이지) {e}")
            break

        if page == 1:
            last_page = max(1, math.ceil(total / NUM_ROWS))
            target_page = last_page if args.max_pages is None else min(last_page, args.max_pages)
            manifest["total_count"] = total
            manifest["last_page"] = last_page
            print(f"totalCount: {total}, 전체 페이지: {last_page}, 이번에 받을 페이지: {target_page}")

        file_name = f"page_{page:04d}.json"
        save_text(out_dir / file_name, text)
        manifest["pages"].append({"page": page, "count": len(items), "file": file_name})
        items_all.extend(items)
        print(f"  {page}/{target_page} 페이지: {len(items)}건")
        page += 1

    stats = get_stats()
    received = len(items_all)
    manifest["received"] = received
    manifest["requests"] = stats["requests"]
    manifest["retries"] = stats["retries"]

    got_all_pages = error is None and len(manifest["pages"]) == last_page
    if error is not None:
        status = "failed"
        manifest["error"] = {"code": error.code, "message": error.message}
    elif got_all_pages and received == manifest["total_count"]:
        status = "complete"
    elif args.max_pages is not None and len(manifest["pages"]) < last_page:
        status = "partial"
    else:
        status = "failed"
        manifest["error"] = {
            "code": "COUNT",
            "message": f"받은 건수 {received}와 totalCount {manifest['total_count']}가 다릅니다.",
        }
    manifest["status"] = status

    save_text(out_dir / "manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))

    codes = Counter(it.get("FOOD_CD") for it in items_all if it.get("FOOD_CD"))
    dup_codes = sum(1 for n in codes.values() if n > 1)
    makers = {it.get("MAKER_NM") for it in items_all}
    empty_names = sum(1 for it in items_all if not (it.get("FOOD_NM_KR") or "").strip())

    print("\n[결과]")
    print(f"  status: {status}")
    print(f"  요청 수: {stats['requests']} (재시도 {stats['retries']})")
    print(f"  받은 건수: {received} / totalCount {manifest['total_count']}")
    print(f"  업체 수: {len(makers)}")
    print(f"  중복 식품코드 수: {dup_codes}")
    print(f"  빈 식품명 수: {empty_names}")
    print(f"  저장 폴더: {out_dir}")

    if status == "failed":
        sys.exit(1)


if __name__ == "__main__":
    main()