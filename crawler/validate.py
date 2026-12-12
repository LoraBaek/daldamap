"""public/data/drinks.json을 원본과 따로 대조해 검사한다. 값은 고치지 않는다.

실행: python -m crawler.validate
build_web_data.py의 함수는 쓰지 않고 원본에서 다시 계산한다. 표준 라이브러리만 쓴다.
"""
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRINKS_FILE = ROOT / "public" / "data" / "drinks.json"
BRANDS_FILE = ROOT / "data" / "brands.json"
RAW_DIR = ROOT / "data" / "raw"
REPORT_FILE = ROOT / "reports" / "data_validation.md"

EXAMPLE_LIMIT = 5
CUP_TOLERANCE = 0.01
MIN_BRAND_DRINKS = 20
NUMBER_FIELDS = ["weight", "sugar", "energy", "carbohydrate", "protein", "fat",
                 "saturated_fat", "sodium", "caffeine", "cup_sugar", "cup_energy"]


# ---------- 원본 값 읽기 (build_web_data.py와 따로 구현) ----------

def blank_to_none(v):
    if v is None:
        return None
    if isinstance(v, str) and not v.strip():
        return None
    return v


def as_float(v):
    v = blank_to_none(v)
    if v is None:
        return None
    try:
        return float(str(v).strip())
    except ValueError:
        return None


def number_and_unit(v):
    """"1,000.000mL" -> (1000.0, "mL"). 앞쪽 숫자와 뒤쪽 글자를 나눈다."""
    v = blank_to_none(v)
    if v is None:
        return None, None
    s = str(v).strip()
    i = 0
    while i < len(s) and (s[i].isdigit() or s[i] in ".,"):
        i += 1
    num_text = s[:i].replace(",", "")
    unit = s[i:].strip() or None
    try:
        return float(num_text), unit
    except ValueError:
        return None, None


def load_raw(collected_at):
    folder = RAW_DIR / str(collected_at)
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    items = []
    for p in manifest["pages"]:
        body = json.loads((folder / p["file"]).read_text(encoding="utf-8")).get("body") or {}
        got = body.get("items") or []
        if isinstance(got, dict):
            got = got.get("item") or []
        if isinstance(got, dict):
            got = [got]
        items.extend(got)
    return folder, manifest, items


# ---------- 결과 모으기 ----------

class Report:
    def __init__(self):
        self.rows = []  # (단계, 항목, 결과, 건수, 예시 목록)

    def add(self, level, title, problems):
        result = "PASS" if not problems else level
        self.rows.append((level, title, result, len(problems), problems[:EXAMPLE_LIMIT]))

    def has_fail(self):
        return any(r[2] == "FAIL" for r in self.rows)


def label(d):
    return f"{d.get('id')} {d.get('name')}"


def main():
    if not DRINKS_FILE.exists():
        print("public/data/drinks.json이 없습니다.")
        sys.exit(1)
    data = json.loads(DRINKS_FILE.read_text(encoding="utf-8"))
    meta, drinks = data["meta"], data["drinks"]
    excluded = meta.get("excluded") or []

    brand_list = json.loads(BRANDS_FILE.read_text(encoding="utf-8"))["brands"]
    brand_by_id = {b["id"]: b for b in brand_list}
    included_makers = {b["maker_name"] for b in brand_list if b.get("include") is True}

    folder, manifest, raw_items = load_raw(meta.get("collected_at"))
    if manifest.get("status") != "complete":
        print(f"원본 폴더 {folder.name}의 status가 complete가 아닙니다.")
        sys.exit(1)

    raw_by_code = {}
    for it in raw_items:
        if it.get("MAKER_NM") in included_makers:
            raw_by_code.setdefault(it.get("FOOD_CD"), it)

    rep = Report()

    # ----- FAIL -----
    ids = Counter(d.get("id") for d in drinks)
    rep.add("FAIL", "id 중복", [f"{i} ({n}번)" for i, n in ids.items() if n > 1])

    missing = []
    for d in drinks:
        lacks = [f for f in ("name", "brand", "basis") if blank_to_none(d.get(f)) is None]
        if lacks:
            missing.append(f"{label(d)}: {', '.join(lacks)} 없음")
    rep.add("FAIL", "이름, 브랜드, 기준량 누락", missing)

    negatives = [f"{label(d)}: {f}={d.get(f)}" for d in drinks for f in NUMBER_FIELDS
                 if isinstance(d.get(f), (int, float)) and d.get(f) < 0]
    rep.add("FAIL", "음수 값", negatives)

    over_basis = []
    for d in drinks:
        basis_num, _ = number_and_unit(d.get("basis"))
        if d.get("sugar") is not None and basis_num is not None and d["sugar"] > basis_num:
            over_basis.append(f"{label(d)}: 당류 {d['sugar']} / 기준량 {d.get('basis')}")
    rep.add("FAIL", "당류가 기준량의 숫자보다 큼", over_basis)

    recount = {"raw_count": len(raw_items), "source_count": len(raw_by_code), "count": len(drinks)}
    count_diff = [f"{k}: meta {meta.get(k)} / 다시 센 값 {v}" for k, v in recount.items() if meta.get(k) != v]
    rep.add("FAIL", "meta 건수와 다시 센 건수", count_diff)

    expected = (meta.get("source_count") or 0) - len(excluded)
    rep.add("FAIL", "source_count - 제외 건수 = count",
            [] if expected == meta.get("count") else
            [f"{meta.get('source_count')} - {len(excluded)} = {expected}, count는 {meta.get('count')}"])

    mismatch, cup_diff = [], []
    for d in drinks:
        raw = raw_by_code.get(d.get("id"))
        if raw is None:
            mismatch.append(f"{label(d)}: 원본에 없음")
            continue
        pairs = [
            ("name", blank_to_none(raw.get("FOOD_NM_KR")), d.get("name")),
            ("basis", blank_to_none(raw.get("SERVING_SIZE")), d.get("basis")),
            ("sugar", as_float(raw.get("AMT_NUM7")), d.get("sugar")),
            ("energy", as_float(raw.get("AMT_NUM1")), d.get("energy")),
        ]
        for f, want, got in pairs:
            if want != got:
                mismatch.append(f"{label(d)}: {f} 원본 {want!r} / 파일 {got!r}")

        # 한 잔 값 다시 계산
        b_num, b_unit = number_and_unit(raw.get("SERVING_SIZE"))
        w_num, w_unit = number_and_unit(raw.get("Z10500"))
        ok_units = b_num not in (None, 0) and w_num is not None and b_unit and b_unit == w_unit
        for src_key, cup_f in (("AMT_NUM7", "cup_sugar"), ("AMT_NUM1", "cup_energy")):
            v = as_float(raw.get(src_key))
            want = v * w_num / b_num if ok_units and v is not None else None
            got = d.get(cup_f)
            if want is None or got is None:
                if want is not None or got is not None:
                    cup_diff.append(f"{label(d)}: {cup_f} 다시 계산 {want} / 파일 {got}")
            elif abs(want - got) > CUP_TOLERANCE:
                cup_diff.append(f"{label(d)}: {cup_f} 다시 계산 {want:.4f} / 파일 {got}")
    rep.add("FAIL", "이름, 기준량, 당류, 에너지가 원본과 같음", mismatch)
    rep.add("FAIL", "한 잔 값 다시 계산 (차이 0.01 이하 허용)", cup_diff)

    bad_brand = []
    for d in drinks:
        b = brand_by_id.get(d.get("brand"))
        if b is None:
            bad_brand.append(f"{label(d)}: brands.json에 없는 브랜드 {d.get('brand')}")
        elif b.get("include") is not True:
            bad_brand.append(f"{label(d)}: include가 false인 {b['maker_name']}")
    rep.add("FAIL", "include가 false인 업체의 음료", bad_brand)

    # ----- WARNING -----
    rep.add("WARNING", "당류가 null인 음료", [label(d) for d in drinks if d.get("sugar") is None])

    rep.add("WARNING", "당류가 탄수화물보다 많음",
            [f"{label(d)}: 당류 {d['sugar']} / 탄수화물 {d['carbohydrate']}" for d in drinks
             if d.get("sugar") is not None and d.get("carbohydrate") is not None
             and d["sugar"] > d["carbohydrate"]])

    rep.add("WARNING", "당류 × 4kcal > 총열량 × 1.1 + 2",
            [f"{label(d)}: 당류 {d['sugar']} × 4 = {d['sugar'] * 4:.2f} / 열량 {d['energy']}" for d in drinks
             if d.get("sugar") is not None and d.get("energy") is not None
             and d["sugar"] * 4 > d["energy"] * 1.1 + 2])

    per_brand = Counter(d.get("brand") for d in drinks)
    rep.add("WARNING", f"음료가 {MIN_BRAND_DRINKS}개 미만인 브랜드",
            [f"{bid} {brand_by_id.get(bid, {}).get('maker_name')}: {n}개"
             for bid, n in sorted(per_brand.items()) if n < MIN_BRAND_DRINKS])

    # ----- 출력과 저장 -----
    final = "FAIL" if rep.has_fail() else "PASS"
    lines = [
        "# 데이터 검증 결과",
        "",
        f"- 검사 시각: {datetime.now().isoformat(timespec='seconds')}",
        f"- 검사 파일: public/data/drinks.json (generated_at {meta.get('generated_at')})",
        f"- 대조한 원본: data/raw/{folder.name}",
        f"- 최종 판정: **{final}**" + (" (공개 금지)" if final == "FAIL" else ""),
        "",
        "| 단계 | 항목 | 결과 | 건수 |",
        "|---|---|---|---|",
    ]
    for level, title, result, n, _ in rep.rows:
        lines.append(f"| {level} | {title} | {result} | {n} |")
    lines += ["", "## 해당 음료 예시", "", f"항목마다 최대 {EXAMPLE_LIMIT}개입니다.", ""]
    for level, title, result, n, examples in rep.rows:
        if examples:
            lines.append(f"### [{result}] {title} ({n}건)")
            lines += [f"- {e}" for e in examples]
            lines.append("")

    print(f"최종 판정: {final}\n")
    for level, title, result, n, examples in rep.rows:
        print(f"[{result}] {title}: {n}건")
        for e in examples:
            print(f"    {e}")

    REPORT_FILE.parent.mkdir(parents=True, exist_ok=True)
    REPORT_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\n저장: {REPORT_FILE}")

    if final == "FAIL":
        sys.exit(1)


if __name__ == "__main__":
    main()