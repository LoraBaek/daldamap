import type { Drink } from "@/lib/types";

/** 소수 둘째 자리까지. null은 "정보 없음" */
export function formatNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "정보 없음";
  return value.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

/** "커피_카페라떼" -> "카페라떼". 밑줄이 없으면 그대로 */
export function displayName(name: string): string {
  const i = name.indexOf("_");
  return i >= 0 ? name.slice(i + 1) : name;
}

/** 검색 비교용: 공백을 없애고 소문자로 */
export function normalize(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}

/** 기준량당 당류 × 4kcal > 열량 × 1.1 + 2 이면 true. 둘 중 하나가 null이면 false */
export function needsCheck(drink: Pick<Drink, "sugar" | "energy">): boolean {
  if (drink.sugar === null || drink.energy === null) return false;
  return drink.sugar * 4 > drink.energy * 1.1 + 2;
}
