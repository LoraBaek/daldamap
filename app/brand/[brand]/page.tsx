import type { Metadata } from "next";
import Link from "next/link";

import { median, rankAscendingPositive, rankBrands, rankTable } from "@/lib/cup";
import type { RankedDrink } from "@/lib/cup";
import { loadWebData } from "@/lib/data";
import { displayName, formatNumber, needsCheck } from "@/lib/format";
import { MIN_BRAND_DRINKS } from "@/lib/ranking";

import styles from "./page.module.css";

const TOP_N = 10;

type Params = Promise<{ brand: string }>;

// 모든 브랜드 페이지를 빌드할 때 만든다
export const dynamicParams = false;

export async function generateStaticParams() {
  const data = await loadWebData();
  return data.brands.map((b) => ({ brand: b.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { brand } = await params;
  const data = await loadWebData();
  const name = data.brands.find((b) => b.id === brand)?.name ?? "브랜드";
  return { title: `${name} | daldamap` };
}

function diffText(value: number | null, base: number | null): string {
  if (value === null || base === null) return "정보 없음";
  const diff = Math.round((value - base) * 100) / 100;
  if (diff < 0) return `전체보다 ▼ ${formatNumber(-diff)}g`;
  if (diff > 0) return `전체보다 ▲ ${formatNumber(diff)}g`;
  return "전체와 같음";
}

function DrinkList({ rows }: { rows: RankedDrink[] }) {
  if (rows.length === 0) return <p className={styles.note}>해당하는 음료가 없습니다.</p>;
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <ol className={styles.list}>
      {rows.map((r) => (
        <li key={r.drink.id}>
          <Link href={`/drink/?id=${encodeURIComponent(r.drink.id)}`} className={styles.row}>
            <span className={styles.rank}>{r.rank}</span>
            <span className={styles.name}>
              {displayName(r.drink.name)}
              {needsCheck(r.drink) && <span className={styles.check}>확인 필요</span>}
            </span>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={styles.bar} style={{ width: max > 0 ? `${(r.value / max) * 100}%` : "0%" }} />
            </span>
            <span className={styles.value}>{formatNumber(r.value)}g</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export default async function BrandPage({ params }: { params: Params }) {
  const { brand: brandId } = await params;
  const data = await loadWebData();
  const brand = data.brands.find((b) => b.id === brandId);

  if (!brand) {
    return (
      <div className={styles.page}>
        <p>해당하는 브랜드가 없습니다.</p>
        <Link href="/ranking/">순위로 돌아가기</Link>
      </div>
    );
  }

  const own = data.drinks.filter((d) => d.brand === brand.id);
  const brandMedian = median(own.map((d) => d.cup_sugar));
  const overall = median(data.drinks.map((d) => d.cup_sugar));
  const { ranked } = rankBrands(data.drinks, data.brands, "cup_sugar", MIN_BRAND_DRINKS);
  const myRank = ranked.find((r) => r.id === brand.id) ?? null;
  const rankedCount = ranked.filter((r) => r.rank !== null).length;
  const zeroCount = own.filter((d) => d.cup_sugar === 0).length;

  let rankText: string;
  if (own.length < MIN_BRAND_DRINKS) rankText = "표본이 적어 순위에서 제외";
  else if (!myRank || myRank.rank === null) rankText = "당류 정보가 없어 순위를 매길 수 없음";
  else rankText = `중앙값이 낮은 순서로 ${rankedCount}개 브랜드 중 ${myRank.rank}위`;

  return (
    <div className={styles.page}>
      <p className={styles.back}>
        <Link href="/ranking/">← 순위</Link>
      </p>
      <h1 className={styles.title}>{brand.name}</h1>
      <p className={styles.lead}>음료 {own.length.toLocaleString("ko-KR")}개 · 모든 값은 한 잔 기준 계산값</p>

      <section className={styles.hero}>
        <p className={styles.label}>한 잔 당류 중앙값</p>
        <p className={styles.big}>
          {brandMedian === null ? "정보 없음" : (
            <>
              {formatNumber(brandMedian)}
              <span className={styles.bigUnit}>g</span>
            </>
          )}
        </p>
        <p className={styles.sub}>
          {diffText(brandMedian, overall)} (전체 중앙값 {overall === null ? "정보 없음" : `${formatNumber(overall)}g`})
        </p>
        <p className={styles.sub}>{rankText}</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>당류가 많은 음료 {TOP_N}개</h2>
        <DrinkList rows={rankTable(own, "cup_sugar").slice(0, TOP_N)} />
        <p className={styles.note}>&quot;확인 필요&quot;는 당류와 열량이 서로 맞지 않아 확인이 필요한 값입니다.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>당류가 적은 음료 {TOP_N}개</h2>
        <p className={styles.note}>
          한 잔 당류가 0g인 음료는 {zeroCount.toLocaleString("ko-KR")}개입니다. 아래 순위는 0보다 큰 음료만으로
          만들었습니다.
        </p>
        <DrinkList rows={rankAscendingPositive(own, "cup_sugar").slice(0, TOP_N)} />
      </section>
    </div>
  );
}
