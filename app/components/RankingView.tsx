"use client";

import Link from "next/link";
import { useState } from "react";

import type { Metric, RankedBrand } from "@/lib/cup";
import { formatNumber } from "@/lib/format";

import styles from "./RankingView.module.css";

export type BrandRow = RankedBrand;

export type DrinkRow = {
  id: string;
  name: string;
  brand: string;
  value: number;
  rank: number;
  check: boolean;
};

export type MetricRanking = {
  overallMedian: number | null;
  brands: BrandRow[];
  smallBrands: BrandRow[];
  top: DrinkRow[];
  low: DrinkRow[];
  zeroCount: number;
};

type Props = {
  sugar: MetricRanking;
  energy: MetricRanking;
  minBrandDrinks: number;
};

const INFO: Record<Metric, { label: string; unit: string }> = {
  cup_sugar: { label: "당류", unit: "g" },
  cup_energy: { label: "칼로리", unit: "kcal" },
};

// 막대 길이: 0부터, 목록 안의 가장 큰 값이 100%
function barWidth(value: number | null, max: number): string {
  if (value === null || max <= 0) return "0%";
  return `${(value / max) * 100}%`;
}

function valueText(value: number | null, unit: string): string {
  return value === null ? "정보 없음" : `${formatNumber(value)}${unit}`;
}

export default function RankingView({ sugar, energy, minBrandDrinks }: Props) {
  const [metric, setMetric] = useState<Metric>("cup_sugar");
  const data = metric === "cup_sugar" ? sugar : energy;
  const { label, unit } = INFO[metric];
  const barClass = metric === "cup_sugar" ? styles.barSugar : styles.barEnergy;

  function brandList(rows: BrandRow[]) {
    const max = Math.max(0, ...rows.map((r) => r.median ?? 0));
    return (
      <ol className={styles.list}>
        {rows.map((r) => (
          <li key={r.id} className={styles.row}>
            <span className={styles.rowHead}>
              <Link href={`/brand/${encodeURIComponent(r.id)}/`} className={styles.name}>
                {r.name}
              </Link>
              <span className={styles.meta}>음료 {r.count.toLocaleString("ko-KR")}개</span>
            </span>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={`${styles.bar} ${barClass}`} style={{ width: barWidth(r.median, max) }} />
            </span>
            <span className={styles.value}>{valueText(r.median, unit)}</span>
          </li>
        ))}
      </ol>
    );
  }

  function drinkList(rows: DrinkRow[]) {
    const max = Math.max(0, ...rows.map((r) => r.value));
    return (
      <ol className={styles.list}>
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/drink/?id=${encodeURIComponent(r.id)}`} className={`${styles.row} ${styles.link}`}>
              <span className={styles.rank}>{r.rank}</span>
              <span className={styles.rowHead}>
                <span className={styles.meta}>{r.brand}</span>
                <span className={styles.name}>
                  {r.name}
                  {r.check && <span className={styles.check}>확인 필요</span>}
                </span>
              </span>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={`${styles.bar} ${barClass}`} style={{ width: barWidth(r.value, max) }} />
              </span>
              <span className={styles.value}>{valueText(r.value, unit)}</span>
            </Link>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>순위</h1>
      <p className={styles.lead}>
        모든 값은 한 잔 기준 계산값입니다. 같은 메뉴도 사이즈와 온도가 다르면 따로 셉니다.
      </p>

      <div className={styles.toggle} role="group" aria-label="볼 값 고르기">
        {(Object.keys(INFO) as Metric[]).map((m) => (
          <button
            key={m}
            type="button"
            className={m === metric ? `${styles.toggleButton} ${styles.toggleActive}` : styles.toggleButton}
            aria-pressed={m === metric}
            onClick={() => setMetric(m)}
          >
            {INFO[m].label}
          </button>
        ))}
      </div>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>줄이기 좋은 브랜드</h2>
        <p className={styles.note}>
          브랜드별 한 잔 {label} 중앙값이 낮은 순서입니다. 전체 음료의 중앙값은{" "}
          <strong>{valueText(data.overallMedian, unit)}</strong>입니다.
        </p>
        {brandList(data.brands)}
        {data.smallBrands.length > 0 && (
          <>
            <h3 className={styles.subTitle}>표본 적음</h3>
            <p className={styles.note}>음료가 {minBrandDrinks}개 미만이라 순위에서 따로 둔 브랜드입니다.</p>
            {brandList(data.smallBrands)}
          </>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{label}이(가) 가장 많은 음료 10개</h2>
        {drinkList(data.top)}
        <p className={styles.note}>&quot;확인 필요&quot;는 당류와 열량이 서로 맞지 않아 확인이 필요한 값입니다.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{label}이(가) 가장 적은 음료 10개</h2>
        <p className={styles.note}>
          한 잔 {label}이(가) 0{unit}인 음료는 {data.zeroCount.toLocaleString("ko-KR")}개입니다. 아래 순위는 0보다 큰
          음료만으로 만들었습니다.
        </p>
        {drinkList(data.low)}
      </section>
    </div>
  );
}
