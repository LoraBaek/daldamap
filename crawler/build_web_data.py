"""최신 complete 원본과 data/brands.json으로 public/data/drinks.json을 만든다.

실행: python -m crawler.build_web_data
표준 라이브러리만 쓴다.
"""
import json
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = PROJECT_ROOT / "data" / "raw"
BRANDS_FILE = PROJECT_ROOT / "data" / "brands.json"
OUT_FILE = PROJECT_ROOT / "public" / "data" / "drinks.json"

SOURCE = {
    "provider": "식품의약품안전처",
    "name": "식품의약품안전처_식품영양성분DB정보",
    "url": "https://www.data.go.kr/data/15127578/openapi.do",
    "license": "이용허락범위 제한 없음",
}

# 출력 필드 = API 필드
NUTRIENTS = {
    "sugar": "AMT_NUM7",
    "energy": "AMT_NUM1",
    "carbohydrate": "AMT_NUM6",
    "protein": "AMT_NUM3",
    "fat": "AMT_NUM4",
    "saturated_fat": "AMT_NUM24",
    "sodium": "AMT_NUM13",
    "caffeine": "AMT_NUM100",
}

# 숫자 + 단위. 예: "100mL", "1,000.000mL", "250 g"
AMOUNT = re.compile(r"^\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*([^\s0-9.,]+)?\s*$")


def stop(message):
    print(f"오류: {message}")
    sys.exit(1)


def clean(value):
    """빈 문자열과 null은 None. 그 밖은 원문 그대로."""
    if value is None:
        return None
    if isinstance(value, str) and value.strip() == "":
        return None
    return value


def to_number(value):
    """숫자로 읽을 수 있으면 숫자, 아니면 None. 원문은 바꾸지 않는다."""
    value = clean(value)
    if value is None:
        return None
    try:
        return float(str(value).strip())
    except ValueError:
        return None


def split_amount(value):
    """"1,000.000mL" -> (1000.0, "mL"). 읽을 수 없으면 (None, None)."""
    value = clean(value)
    if value is None:
        return None, None
    m = AMOUNT.match(str(value))
    if not m:
        return None, None
    return float(m.group(1).replace(",", "")), m.group(2)


def find_latest_complete():
    candidates = []
    if RAW_DIR.exists():
        for d in RAW_DIR.iterdir():
            mf = d / "manifest.json"
            if d.is_dir() and mf.exists():
                manifest = json.loads(mf.read_text(encoding="utf-8"))
                if manifest.get("status") == "complete":
                    candidates.append((manifest.get("run_at") or d.name, d, manifest))
    if not candidates:
        stop("status가 complete인 data/raw 폴더가 없습니다. collect.py를 먼저 실행하세요.")
    candidates.sort(key=lambda c: c[0])
    return candidates[-1]


def read_items(folder, manifest):
    items = []
    for p in manifest["pages"]:
        data = json.loads((folder / p["file"]).read_text(encoding="utf-8"))
        page_items = (data.get("body") or {}).get("items") or []
        if isinstance(page_items, dict):
            page_items = page_items.get("item") or []
        if isinstance(page_items, dict):
            page_items = [page_items]
        if len(page_items) != p["count"]:
            stop(f"{p['file']}의 건수가 manifest와 다릅니다.")
        items.extend(page_items)
    return items


def print_counter(title, counter):
    print(f"\n[{title}]")
    if not counter:
        print("  없음")
    for value, n in counter.most_common():
        print(f"  {value}: {n}")


def main():
    run_at, folder, manifest = find_latest_complete()
    print(f"사용할 원본: {folder}")

    if not BRANDS_FILE.exists():
        stop("data/brands.json이 없습니다. explore_brands.py를 먼저 실행하세요.")
    brand_list = json.loads(BRANDS_FILE.read_text(encoding="utf-8"))["brands"]
    included = {b["maker_name"]: b["id"] for b in brand_list if b.get("include") is True}

    raw_items = read_items(folder, manifest)
    raw_count = len(raw_items)

    # 규칙 1: include가 true인 업체와 MAKER_NM이 정확히 같은 음료
    picked = [it for it in raw_items if it.get("MAKER_NM") in included]

    # 규칙 2: FOOD_CD 중복은 내용이 같을 때만 합친다
    by_code = {}
    for it in picked:
        code = clean(it.get("FOOD_CD"))
        if code is None:
            stop(f"FOOD_CD가 비어 있는 음료가 있습니다: {it.get('FOOD_NM_KR')!r}")
        if code in by_code:
            if by_code[code] != it:
                stop(f"FOOD_CD {code}가 중복인데 내용이 다릅니다.")
            continue
        by_code[code] = it
    source_items = list(by_code.values())
    source_count = len(source_items)

    print_counter("SERVING_SIZE 값의 종류와 건수",
                  Counter(repr(clean(it.get("SERVING_SIZE"))) for it in source_items))

    unit_pairs = Counter()
    drinks, excluded, not_numeric = [], [], []
    for it in source_items:
        basis = clean(it.get("SERVING_SIZE"))
        basis_num, basis_unit = split_amount(basis)
        weight, weight_unit = split_amount(it.get("Z10500"))
        unit_pairs[(basis_unit, weight_unit)] += 1

        drink = {
            "id": it.get("FOOD_CD"),
            "name": clean(it.get("FOOD_NM_KR")),
            "brand": included[it.get("MAKER_NM")],
            "category": clean(it.get("FOOD_REF_NM")),
            "basis": basis,
            "weight": weight,
            "weight_unit": weight_unit,
        }
        for field, key in NUTRIENTS.items():
            drink[field] = to_number(it.get(key))
            if clean(it.get(key)) is not None and drink[field] is None:
                not_numeric.append((drink["id"], field, it.get(key)))

        # 규칙 4: 단위가 같을 때만 한 잔 값 계산 (계산값)
        can_calc = (basis_num and weight is not None and basis_unit is not None
                    and basis_unit == weight_unit)
        for field, cup_field in (("sugar", "cup_sugar"), ("energy", "cup_energy")):
            v = drink[field]
            drink[cup_field] = round(v * weight / basis_num, 2) if can_calc and v is not None else None

        drink["created"] = clean(it.get("RESEARCH_YMD"))
        drink["updated"] = clean(it.get("UPDATE_DATE"))

        # 규칙 5: 당류가 기준량 숫자보다 크면 공개 목록에서 뺀다
        if drink["sugar"] is not None and basis_num is not None and drink["sugar"] > basis_num:
            excluded.append({
                "id": drink["id"],
                "name": drink["name"],
                "brand_name": it.get("MAKER_NM"),
                "sugar": drink["sugar"],
                "basis": basis,
                "reason": "당류가 기준량의 숫자보다 큼",
            })
            continue
        drinks.append(drink)

    print_counter("SERVING_SIZE 단위, Z10500 단위 조합별 건수",
                  Counter(f"{a!r}, {b!r}" for a, b in unit_pairs.elements()))

    print(f"\n[당류가 비어 있는 음료 수]\n  {sum(1 for it in source_items if clean(it.get('AMT_NUM7')) is None)}")

    if not_numeric:
        print("\n[숫자로 읽지 못해 null로 둔 값]")
        for code, field, raw in not_numeric:
            print(f"  {code} {field}: {raw!r}")

    print("\n[meta.excluded]")
    if not excluded:
        print("  없음")
    for e in excluded:
        print(f"  {e['id']} {e['name']} ({e['brand_name']}) 당류 {e['sugar']} / 기준량 {e['basis']}: {e['reason']}")

    brand_counts = Counter(d["brand"] for d in drinks)
    brands_out = [{"id": b["id"], "name": b["maker_name"], "count": brand_counts.get(b["id"], 0)}
                  for b in brand_list if b.get("include") is True]

    updated = [d["updated"] for d in drinks if d["updated"] is not None]
    result = {
        "meta": {
            "generated_at": datetime.now().isoformat(timespec="seconds"),
            "collected_at": manifest.get("run_at"),
            "last_data_update": max(updated) if updated else None,
            "source": SOURCE,
            "raw_count": raw_count,
            "source_count": source_count,
            "count": len(drinks),
            "basis_counts": dict(Counter(d["basis"] for d in drinks if d["basis"] is not None)),
            "excluded": excluded,
        },
        "brands": brands_out,
        "drinks": drinks,
    }

    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n[건수]")
    print(f"  raw_count: {raw_count}")
    print(f"  source_count: {source_count}")
    print(f"  count: {len(drinks)}")
    print(f"저장: {OUT_FILE}")


if __name__ == "__main__":
    main()