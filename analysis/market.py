"""시장 분석: public/data/drinks.json + data/market_top5.json -> data/market_summary.json과 차트.

실행: python -m analysis.market
- 1번(top_sugar)과 5번(category_sugar)은 전체 브랜드, 나머지는 market_top5.json의 5개 브랜드
- 한 잔 값(cup_sugar, cup_energy)은 build_web_data.py가 만든 계산값이다.
- null은 0으로 채우지 않는다.
"""
import json
import math
import platform
import re
from datetime import datetime
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DRINKS_FILE = ROOT / "public" / "data" / "drinks.json"
MARKET_FILE = ROOT / "data" / "market_top5.json"
OUT_FILE = ROOT / "data" / "market_summary.json"
CHART_DIR = ROOT / "reports" / "charts"

TOP_N = 10
MIN_CATEGORY_N = 10
CHART_CATEGORIES = 10

# 표준 메뉴명: 같은 메뉴로 보는 이름들 (정리한 이름 기준)
MENU_ALIASES = {
    "아메리카노": ["아메리카노", "카페아메리카노"],
    "카페라떼": ["카페라떼", "라떼", "카페라테"],
    "카페모카": ["카페모카", "모카"],
    "카라멜마끼아또": ["카라멜마끼아또", "카라멜마키아또"],
    "밀크티": ["밀크티", "로얄밀크티"],
    "자몽차": ["자몽차", "자몽티"],
    "레몬차": ["레몬차", "레몬티"],
    "바닐라라떼": ["바닐라라떼"],
    "카푸치노": ["카푸치노"],
    "고구마라떼": ["고구마라떼"],
    "녹차라떼": ["녹차라떼"],
}
ALIAS_TO_MENU = {alias: menu for menu, aliases in MENU_ALIASES.items() for alias in aliases}
REMOVE_WORDS = ["아이스", "핫", "ICED", "HOT", "디카페인"]


# ---------- 공통 도구 ----------

def clean_json(value):
    """NaN, numpy 값을 JSON에 넣을 수 있게 바꾼다. NaN은 null."""
    if isinstance(value, dict):
        return {str(k): clean_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [clean_json(v) for v in value]
    if hasattr(value, "item"):  # numpy 숫자
        value = value.item()
    if isinstance(value, float) and math.isnan(value):
        return None
    if value is pd.NA or value is pd.NaT:
        return None
    return value


def r2(value):
    if value is None or pd.isna(value):
        return None
    return round(float(value), 2)


def menu_key(name):
    """이름 -> 표준 메뉴명. 해당 없으면 None."""
    if not isinstance(name, str):
        return None
    s = name.split("_", 1)[1] if "_" in name else name  # 카테고리 접두어
    s = re.sub(r"\([^)]*\)", "", s)                    # 괄호와 그 안의 내용
    for w in REMOVE_WORDS:
        s = s.replace(w, "")
    s = re.sub(r"\s+", "", s)
    return ALIAS_TO_MENU.get(s)


def volume_label(row):
    if pd.isna(row["weight"]):
        return None
    w = row["weight"]
    w = int(w) if float(w).is_integer() else w
    return f"{w}{row['weight_unit'] or ''}"


def set_korean_font():
    system = platform.system()
    if system == "Darwin":
        plt.rcParams["font.family"] = "AppleGothic"
    elif system == "Windows":
        plt.rcParams["font.family"] = "Malgun Gothic"
    plt.rcParams["axes.unicode_minus"] = False


# ---------- 계산 ----------

def top_sugar(df):
    d = df[df["cup_sugar"].notna()].sort_values("cup_sugar", ascending=False).head(TOP_N)
    rows = []
    for rank, (_, r) in enumerate(d.iterrows(), 1):
        if pd.notna(r["sugar"]) and pd.notna(r["energy"]):
            needs_check = bool(r["sugar"] * 4 > r["energy"] * 1.1 + 2)
        else:
            needs_check = None  # 판단할 값이 없음
        rows.append({
            "rank": rank,
            "id": r["id"],
            "name": r["name"],
            "brand": r["brand_name"],
            "volume": r["volume"],
            "cup_sugar": r2(r["cup_sugar"]),
            "cup_energy": r2(r["cup_energy"]),
            "needs_check": needs_check,
        })
    return rows


def brand_table(df, top5):
    rows = []
    for b in top5:
        d = df[df["brand_name"] == b["maker_name"]]
        vol_counts = d["volume"].value_counts()
        if len(vol_counts):
            top_vol, top_vol_n = vol_counts.index[0], int(vol_counts.iloc[0])
            share = r2(top_vol_n / len(d) * 100)
        else:
            top_vol, top_vol_n, share = None, 0, None
        rows.append({
            "brand": b["maker_name"],
            "official_name": b["official_name"],
            "stores": b["stores"],
            "drinks": int(len(d)),
            "top_volume": top_vol,
            "top_volume_count": top_vol_n,
            "top_volume_share_pct": share,
            "cup_sugar_median": r2(d["cup_sugar"].median()),
            "cup_sugar_n": int(d["cup_sugar"].notna().sum()),
            "cup_energy_median": r2(d["cup_energy"].median()),
            "cup_energy_n": int(d["cup_energy"].notna().sum()),
        })
    return rows


def common_menus(df, brand_names):
    d = df[df["brand_name"].isin(brand_names) & df["menu"].notna()]
    menus = []
    for menu in MENU_ALIASES:
        per_brand = {}
        for b in brand_names:
            m = d[(d["menu"] == menu) & (d["brand_name"] == b)]
            if m.empty:
                per_brand[b] = {"sold": False, "n": 0, "cup_sugar_median": None,
                                "volume_median": None, "volume_unit": None, "names": []}
                continue
            units = m["weight_unit"].dropna().unique().tolist()
            per_brand[b] = {
                "sold": True,
                "n": int(len(m)),
                "cup_sugar_median": r2(m["cup_sugar"].median()),
                "cup_sugar_n": int(m["cup_sugar"].notna().sum()),
                # 단위가 하나일 때만 용량 중앙값을 구한다
                "volume_median": r2(m["weight"].median()) if len(units) == 1 else None,
                "volume_unit": units[0] if len(units) == 1 else units,
                "names": m["name"].tolist(),
            }
        sold = sum(1 for v in per_brand.values() if v["sold"])
        menus.append({"menu": menu, "brands_sold": sold, "brands": per_brand,
                      "gap": menu_gap(per_brand)})

    return {
        "all_5": [m for m in menus if m["brands_sold"] == 5],
        "in_4": [m for m in menus if m["brands_sold"] == 4],
        "fewer": [{"menu": m["menu"], "brands_sold": m["brands_sold"]}
                  for m in menus if m["brands_sold"] < 4],
    }


def menu_gap(per_brand):
    vals = {b: v["cup_sugar_median"] for b, v in per_brand.items()
            if v["cup_sugar_median"] is not None}
    if len(vals) < 2:
        return {"lowest": None, "highest": None, "max_minus_min": None,
                "note": "당류 값이 있는 브랜드가 2곳 미만"}
    lo, hi = min(vals.values()), max(vals.values())
    if lo == hi:
        return {"lowest": None, "highest": None, "max_minus_min": 0.0,
                "note": "모든 값이 같음"}
    return {
        "lowest": [b for b, v in vals.items() if v == lo],
        "highest": [b for b, v in vals.items() if v == hi],
        "max_minus_min": r2(hi - lo),
        "note": "",
    }


def category_sugar(df):
    d = df[df["cup_sugar"].notna() & df["category"].notna()]
    rows = []
    for cat, g in d.groupby("category"):
        if len(g) < MIN_CATEGORY_N:
            continue
        rows.append({
            "category": cat,
            "n": int(len(g)),
            "median": r2(g["cup_sugar"].median()),
            "q1": r2(g["cup_sugar"].quantile(0.25)),
            "q3": r2(g["cup_sugar"].quantile(0.75)),
        })
    return sorted(rows, key=lambda r: -r["n"])


def created_dates(df, brand_names):
    result = {}
    for b in brand_names:
        d = df[df["brand_name"] == b]
        counts = d["created"].fillna("정보 없음").value_counts().sort_index()
        result[b] = {str(k): int(v) for k, v in counts.items()}
    return result


# ---------- 차트 ----------

def chart_common(all5, brand_names, path):
    if not all5:
        print("5곳 공통 메뉴가 없어 common_menu.png를 만들지 않습니다.")
        return False
    fig, ax = plt.subplots(figsize=(9, 1 + 0.7 * len(all5)))
    markers = ["o", "s", "D", "^", "v"]
    labels = [m["menu"] for m in all5]
    for i, b in enumerate(brand_names):
        xs, ys = [], []
        for y, m in enumerate(all5):
            v = m["brands"][b]["cup_sugar_median"]
            if v is not None:
                xs.append(v)
                ys.append(y)
        ax.scatter(xs, ys, marker=markers[i % len(markers)], s=60, label=b, alpha=0.85)
    ytick = []
    for m in all5:
        n = sum(m["brands"][b]["cup_sugar_n"] for b in brand_names if m["brands"][b]["sold"])
        ytick.append(f"{m['menu']} (n={n})")
    ax.set_yticks(range(len(labels)))
    ax.set_yticklabels(ytick)
    ax.invert_yaxis()
    ax.set_xlabel("한 잔 당류 (g, 계산값, 브랜드별 중앙값)")
    ax.set_title("매장 수 상위 5개 브랜드 공통 메뉴의 한 잔 당류")
    ax.grid(axis="x", alpha=0.3)
    ax.legend(loc="lower right", fontsize=9)
    fig.text(0.01, 0.01, "n = 당류 값이 있는 음료 수(사이즈·온도 포함). 값이 없는 브랜드는 점이 없음",
             fontsize=8)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    fig.savefig(path, dpi=150)
    plt.close(fig)
    return True


def chart_category(cats, path):
    if not cats:
        print("조건에 맞는 종류가 없어 category_sugar.png를 만들지 않습니다.")
        return False
    top = cats[:CHART_CATEGORIES][::-1]
    fig, ax = plt.subplots(figsize=(9, 1 + 0.5 * len(top)))
    ax.barh([f"{c['category']} (n={c['n']})" for c in top], [c["median"] for c in top])
    for i, c in enumerate(top):
        ax.text(c["median"], i, f" {c['median']}", va="center", fontsize=9)
    ax.set_xlabel("한 잔 당류 중앙값 (g, 계산값)")
    ax.set_title(f"표본이 많은 음료 종류 {len(top)}개의 한 잔 당류 중앙값")
    ax.grid(axis="x", alpha=0.3)
    fig.text(0.01, 0.01, "n = 당류 값이 있는 음료 수. 전체 브랜드 대상", fontsize=8)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    fig.savefig(path, dpi=150)
    plt.close(fig)
    return True


# ---------- 실행 ----------

def main():
    data = json.loads(DRINKS_FILE.read_text(encoding="utf-8"))
    market = json.loads(MARKET_FILE.read_text(encoding="utf-8"))
    meta = data["meta"]

    brand_name = {b["id"]: b["name"] for b in data["brands"]}
    df = pd.DataFrame(data["drinks"])
    for col in ["weight", "sugar", "energy", "cup_sugar", "cup_energy"]:
        df[col] = pd.to_numeric(df[col])  # None은 NaN으로만 바뀐다 (0 아님)
    df["brand_name"] = df["brand"].map(brand_name)
    df["menu"] = df["name"].map(menu_key)
    df["volume"] = df.apply(volume_label, axis=1)

    top5 = market["brands"]
    top5_names = [b["maker_name"] for b in top5]
    missing = [n for n in top5_names if n not in set(df["brand_name"])]
    if missing:
        print(f"주의: drinks.json에 없는 상위 5개 브랜드: {missing}")

    commons = common_menus(df, top5_names)
    cats = category_sugar(df)

    summary = {
        "source": {
            "data": meta["source"],
            "collected_at": meta["collected_at"],
            "last_data_update": meta.get("last_data_update"),
            "raw_count": meta["raw_count"],
            "source_count": meta["source_count"],
            "count": meta["count"],
            "stores": {
                "source": market["source"],
                "source_url": market.get("source_url"),
                "base_year": market["base_year"],
                "checked_at": market["checked_at"],
            },
            "note": "cup_sugar, cup_energy는 기준량당 값 × 식품중량 ÷ 기준량으로 계산한 값",
        },
        "top_sugar": top_sugar(df),
        "brands": brand_table(df, top5),
        "common_menus": commons,
        "category_sugar": cats,
        "created_dates": created_dates(df, top5_names),
        "generated_at": datetime.now().isoformat(timespec="seconds"),
    }
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(clean_json(summary), ensure_ascii=False, indent=2),
                        encoding="utf-8")

    set_korean_font()
    CHART_DIR.mkdir(parents=True, exist_ok=True)
    made = {
        "common_menu.png": chart_common(commons["all_5"], top5_names, CHART_DIR / "common_menu.png"),
        "category_sugar.png": chart_category(cats, CHART_DIR / "category_sugar.png"),
    }

    # ----- 터미널 출력 -----
    pd.set_option("display.unicode.east_asian_width", True)
    pd.set_option("display.width", 200)

    print(f"\n[1] 한 잔 당류 상위 {TOP_N}개 (전체 브랜드, 계산값)")
    t = pd.DataFrame(summary["top_sugar"])
    if t.empty:
        print("  없음")
    else:
        t["needs_check"] = t["needs_check"].map({True: "확인 필요", False: "", None: "판단 불가"})
        print(t[["rank", "brand", "name", "volume", "cup_sugar", "cup_energy", "needs_check"]]
              .to_string(index=False, na_rep="null"))

    print("\n[3] 5곳 공통 메뉴: 브랜드별 한 잔 당류 중앙값 (g, 계산값)")
    if not commons["all_5"]:
        print("  없음")
    else:
        table = pd.DataFrame(
            {m["menu"]: {b: m["brands"][b]["cup_sugar_median"] for b in top5_names}
             for m in commons["all_5"]}
        ).T
        print(table.to_string(na_rep="null"))
    print(f"\n4곳에 있는 메뉴: {[m['menu'] for m in commons['in_4']] or '없음'}")

    print(f"\n저장: {OUT_FILE}")
    for file_name, ok in made.items():
        if ok:
            print(f"저장: {CHART_DIR / file_name}")


if __name__ == "__main__":
    main()