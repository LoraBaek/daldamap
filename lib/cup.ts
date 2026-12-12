// 계산만 맡는 모듈. React와 파일 읽기는 넣지 않는다.
// 한 잔 값(cup_sugar, cup_energy)은 build_web_data.py가 만든 계산값이다.
import type { Brand, Drink } from "@/lib/types";

export type Metric = "cup_sugar" | "cup_energy";
export type Temperature = "ICED" | "HOT" | null;

export type RankedDrink = {
  drink: Drink;
  value: number;
  rank: number;
};

export type BrandStat = {
  id: string;
  name: string;
  count: number;
  sugarMedian: number | null;
  energyMedian: number | null;
};

// 계열 판단용 낱말. 앞에 있는 것부터 찾는다 ("밀크티"가 "티"보다 먼저).
const FAMILIES = [
  "스무디",
  "프라페",
  "에이드",
  "주스",
  "밀크티",
  "라떼",
  "아메리카노",
  "콜드브루",
  "모카",
  "마끼아또",
  "마키아또",
  "티",
  "차",
];

/* ---------- 내부 도구 ---------- */

// "커피_바닐라 라떼 아이스(ICED) (Tall)" -> "바닐라 라떼 아이스(ICED) (Tall)"
function stripCategory(name: string): string {
  const i = name.indexOf("_");
  return i >= 0 ? name.slice(i + 1) : name;
}

// 이름으로 온도를 정한다. 아이스/ICED -> "ICED", 핫/HOT -> "HOT", 없으면 null
export function temperature(drink: Pick<Drink, "name">): Temperature {
  const s = drink.name.toUpperCase();
  if (s.includes("ICED") || drink.name.includes("아이스")) return "ICED";
  if (s.includes("HOT") || drink.name.includes("핫")) return "HOT";
  return null;
}

// 단위가 같을 때만 용량 차이를 잰다. 비교할 수 없으면 Infinity
function weightGap(a: Drink, b: Drink): number {
  if (a.weight === null || b.weight === null || a.weight_unit !== b.weight_unit) {
    return Infinity;
  }
  return Math.abs(a.weight - b.weight);
}

// 값이 낮은 순서. null은 맨 뒤
function byValueAsc(metric: Metric) {
  return (a: Drink, b: Drink): number => {
    const x = a[metric];
    const y = b[metric];
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return x - y;
  };
}

function family(drink: Drink): string | null {
  const base = baseMenu(drink);
  return FAMILIES.find((f) => base.includes(f)) ?? null;
}

/* ---------- 1. 순위 ---------- */

// 입력: 음료 목록, "cup_sugar"
// 출력: 값이 있는 음료만 높은 순서. 값 10, 8, 8, 5 -> 순위 1, 2, 2, 4
export function rankTable(drinks: Drink[], metric: Metric): RankedDrink[] {
  const rows = drinks
    .filter((d) => d[metric] !== null)
    .map((d) => ({ drink: d, value: d[metric] as number, rank: 0 }))
    .sort((a, b) => b.value - a.value);

  rows.forEach((row, i) => {
    row.rank = i > 0 && row.value === rows[i - 1].value ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

/* ---------- 2. 퍼센트 표시 ---------- */

// 입력: (3, 1000) -> 출력: "상위 0.3%"
// 입력: (900, 1000) -> 출력: "하위 10%"
// 입력: (1, 5000) -> 출력: "상위 0.1%" (최소 0.1)
export function percentLabel(rank: number, total: number): string {
  if (total <= 0) return "정보 없음";
  const p = (rank / total) * 100;
  const show = (n: number) => String(Math.max(0.1, Math.round(n * 10) / 10));
  return p <= 50 ? `상위 ${show(p)}%` : `하위 ${show(100 - p)}%`;
}

/* ---------- 3. 기본 메뉴 이름 ---------- */

// 입력: { name: "커피_바닐라 라떼 아이스(ICED) (Tall)" } -> 출력: "바닐라라떼"
export function baseMenu(drink: Pick<Drink, "name">): string {
  let s = stripCategory(drink.name);
  s = s.replace(/\([^)]*\)/g, ""); // 괄호와 그 안의 내용
  s = s.replace(/아이스|핫|ICED|HOT/gi, "");
  return s.replace(/\s+/g, "");
}

/* ---------- 4. 다른 브랜드의 같은 메뉴 ---------- */

// 입력: 이디야 바닐라 라떼 아이스(ICED) 591mL, 전체 음료, "cup_sugar"
// 출력: 다른 브랜드마다 같은 메뉴·같은 온도 중 용량이 가장 가까운 음료 하나씩, 값이 낮은 순서
export function sameMenuOtherBrands(drink: Drink, drinks: Drink[], metric: Metric): Drink[] {
  const base = baseMenu(drink);
  const temp = temperature(drink);
  const best = new Map<string, Drink>();

  for (const d of drinks) {
    if (d.brand === drink.brand) continue;
    if (baseMenu(d) !== base || temperature(d) !== temp) continue;
    const current = best.get(d.brand);
    if (!current || weightGap(drink, d) < weightGap(drink, current)) {
      best.set(d.brand, d);
    }
  }
  return [...best.values()].sort(byValueAsc(metric));
}

/* ---------- 5. 같은 메뉴의 다른 용량 ---------- */

// 입력: 투썸 카페 라떼 아이스(ICED) (R)
// 출력: 투썸 카페 라떼 아이스(ICED) (L), (Max) 등. 자기 자신은 빼고 값이 낮은 순서
export function sizeVariants(drink: Drink, drinks: Drink[], metric: Metric): Drink[] {
  const base = baseMenu(drink);
  const temp = temperature(drink);
  return drinks
    .filter(
      (d) =>
        d.id !== drink.id &&
        d.brand === drink.brand &&
        baseMenu(d) === base &&
        temperature(d) === temp,
    )
    .sort(byValueAsc(metric));
}

/* ---------- 6. 같은 브랜드의 더 가벼운 음료 ---------- */

// 입력: 빽다방 고구마 라떼 (한 잔 당류 63g)
// 출력: 빽다방의 다른 "라떼" 중 값이 더 낮은 음료 최대 5개, 값이 낮은 순서
//       계열을 알 수 없으면 category가 같은 음료끼리 비교. 기준 음료 값이 null이면 []
export function lighterInBrand(drink: Drink, drinks: Drink[], metric: Metric): Drink[] {
  const value = drink[metric];
  if (value === null) return [];
  const fam = family(drink);

  return drinks
    .filter((d) => {
      if (d.id === drink.id || d.brand !== drink.brand) return false;
      const v = d[metric];
      if (v === null || v >= value) return false;
      return fam !== null ? family(d) === fam : d.category !== null && d.category === drink.category;
    })
    .sort(byValueAsc(metric))
    .slice(0, 5);
}

/* ---------- 7. 중앙값과 브랜드 통계 ---------- */

// 입력: [3, 1, null, 2] -> 출력: 2 / 입력: [4, 1, 3, 2] -> 출력: 2.5 / 입력: [] -> null
export function median(values: (number | null)[]): number | null {
  const nums = values
    .filter((v): v is number => v !== null && !Number.isNaN(v))
    .sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

// 입력: 전체 음료, 브랜드 목록
// 출력: [{ id: "brand-001", name: "커피에반하다", count: 528, sugarMedian: 숫자|null, energyMedian: 숫자|null }, ...]
//       브랜드 목록 순서 그대로. 중앙값은 값이 있는 음료만으로 구한다
export function brandStats(drinks: Drink[], brands: Brand[]): BrandStat[] {
  return brands.map((b) => {
    const own = drinks.filter((d) => d.brand === b.id);
    return {
      id: b.id,
      name: b.name,
      count: own.length,
      sugarMedian: median(own.map((d) => d.cup_sugar)),
      energyMedian: median(own.map((d) => d.cup_energy)),
    };
  });
}

/* ---------- 8. 낮은 순서 순위 (0 제외) ---------- */

// 입력: 값 0, 5, 8, 8, 10 -> 출력: 0은 빼고 5, 8, 8, 10 순서로 순위 1, 2, 2, 4
// 순위 화면의 "가장 적은 음료"와 브랜드 페이지가 같은 기준을 쓴다
export function rankAscendingPositive(drinks: Drink[], metric: Metric): RankedDrink[] {
  const rows = drinks
    .filter((d) => d[metric] !== null && (d[metric] as number) > 0)
    .map((d) => ({ drink: d, value: d[metric] as number, rank: 0 }))
    .sort((a, b) => a.value - b.value);
  rows.forEach((row, i) => {
    row.rank = i > 0 && row.value === rows[i - 1].value ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

/* ---------- 9. 브랜드 순위 ---------- */

export type RankedBrand = {
  id: string;
  name: string;
  count: number;
  median: number | null;
  rank: number | null; // 표본이 적거나 중앙값이 없으면 null
};

// 입력: 전체 음료, 브랜드 목록, "cup_sugar", 20
// 출력: ranked = 음료 20개 이상 브랜드를 중앙값이 낮은 순서로 (같은 값은 같은 순위, 중앙값 없으면 맨 뒤·순위 null)
//       small = 음료 20개 미만 브랜드 (순위 null)
export function rankBrands(
  drinks: Drink[],
  brands: Brand[],
  metric: Metric,
  minDrinks: number,
): { ranked: RankedBrand[]; small: RankedBrand[] } {
  const rows: RankedBrand[] = brandStats(drinks, brands).map((s) => ({
    id: s.id,
    name: s.name,
    count: s.count,
    median: metric === "cup_sugar" ? s.sugarMedian : s.energyMedian,
    rank: null,
  }));
  const byMedian = (a: RankedBrand, b: RankedBrand) => {
    if (a.median === null) return b.median === null ? 0 : 1;
    if (b.median === null) return -1;
    return a.median - b.median;
  };
  const ranked = rows.filter((r) => r.count >= minDrinks).sort(byMedian);
  const small = rows.filter((r) => r.count < minDrinks).sort(byMedian);

  let prev: RankedBrand | null = null;
  ranked.forEach((r, i) => {
    if (r.median === null) return;
    r.rank = prev !== null && prev.median === r.median ? prev.rank : i + 1;
    prev = r;
  });
  return { ranked, small };
}
