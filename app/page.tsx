import Link from "next/link";

import HomeSearch from "@/app/components/HomeSearch";
import { loadWebData } from "@/lib/data";
import { displayName, formatNumber, needsCheck } from "@/lib/format";

import styles from "./page.module.css";

const TOP_N = 5;

export default async function HomePage() {
  // TOP 5는 빌드할 때 계산한다. 음료 전체는 클라이언트로 넘기지 않는다.
  const data = await loadWebData();
  const brandName = new Map(data.brands.map((b) => [b.id, b.name]));

  const top = data.drinks
    .filter((d) => d.cup_sugar !== null)
    .sort((a, b) => (b.cup_sugar as number) - (a.cup_sugar as number))
    .slice(0, TOP_N)
    .map((d) => ({
      id: d.id,
      name: displayName(d.name),
      brand: brandName.get(d.brand) ?? "정보 없음",
      cupSugar: d.cup_sugar,
      check: needsCheck(d),
    }));

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>내가 자주 마시는 그 음료, 당류는 몇 위일까?</h1>
      <p className={styles.lead}>
        평소 즐겨 마시는 음료를 검색해 보세요. 식품의약품안전처 공식 영양정보로 한 잔에 당류가 얼마나 들었는지, 다른 음료와 비교하면 어느 정도인지 바로 알려 드려요.
      </p>

      <HomeSearch />

      <section className={styles.section} aria-labelledby="top-title">
        <h2 id="top-title" className={styles.sectionTitle}>
          한 잔 당류 TOP {TOP_N}
        </h2>
        <ol className={styles.topList}>
          {top.map((d, i) => (
            <li key={d.id}>
              <Link href={`/drink/?id=${encodeURIComponent(d.id)}`} className={styles.topItem}>
                <span className={styles.rank}>{i + 1}</span>
                <span className={styles.topText}>
                  <span className={styles.brand}>{d.brand}</span>
                  <span className={styles.name}>
                    {d.name}
                    {d.check && <span className={styles.check}>확인 필요</span>}
                  </span>
                </span>
                <span className={styles.sugar}>{formatNumber(d.cupSugar)}g</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          한 잔 당류는 기준량당 값 × 식품중량 ÷ 기준량으로 계산한 값입니다. &quot;확인 필요&quot;는 당류와
          열량이 서로 맞지 않아 원본 확인이 필요한 음료입니다.
        </p>
      </section>
    </div>
  );
}
