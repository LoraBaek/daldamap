"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import {
  lighterInBrand,
  percentLabel,
  rankTable,
  sameMenuOtherBrands,
  sizeVariants,
} from "@/lib/cup";
import type { Metric } from "@/lib/cup";
import { displayName, formatNumber, needsCheck } from "@/lib/format";
import { DATA_URL } from "@/lib/paths";
import type { Drink, WebData } from "@/lib/types";

import styles from "./DrinkResult.module.css";

type Status = "loading" | "error" | "ready";

// 1일 영양성분 기준치
const DAILY = { cup_sugar: 100, cup_energy: 2000 };

const METRIC_INFO: Record<Metric, { label: string; unit: string; base: "sugar" | "energy" }> = {
  cup_sugar: { label: "당류", unit: "g", base: "sugar" },
  cup_energy: { label: "칼로리", unit: "kcal", base: "energy" },
};

const NUTRIENTS: { key: keyof Drink; label: string; unit: string }[] = [
  { key: "energy", label: "열량", unit: "kcal" },
  { key: "sugar", label: "당류", unit: "g" },
  { key: "carbohydrate", label: "탄수화물", unit: "g" },
  { key: "protein", label: "단백질", unit: "g" },
  { key: "fat", label: "지방", unit: "g" },
  { key: "saturated_fat", label: "포화지방", unit: "g" },
  { key: "sodium", label: "나트륨", unit: "mg" },
  { key: "caffeine", label: "카페인", unit: "mg" },
];

function withUnit(value: number | null, unit: string): string {
  return value === null ? "정보 없음" : `${formatNumber(value)}${unit}`;
}

function weightText(d: Drink): string {
  return d.weight === null ? "정보 없음" : `${formatNumber(d.weight)}${d.weight_unit ?? ""}`;
}

// 다른 음료 값 - 지금 음료 값. ▼ 5g, ▲ 3g, = 0g
function diffText(other: number | null, base: number | null, unit: string): string {
  if (other === null || base === null) return "정보 없음";
  const diff = Math.round((other - base) * 100) / 100;
  if (diff < 0) return `▼ ${formatNumber(-diff)}${unit}`;
  if (diff > 0) return `▲ ${formatNumber(diff)}${unit}`;
  return `= 0${unit}`;
}

function drinkHref(id: string): string {
  return `/drink/?id=${encodeURIComponent(id)}`;
}

export default function DrinkResult() {
  const searchParams = useSearchParams();
  const id = searchParams?.get("id") ?? "";

  const [data, setData] = useState<WebData | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [metric, setMetric] = useState<Metric>("cup_sugar");
  const [copy, setCopy] = useState<"" | "done" | "fail">("");

  useEffect(() => {
    let cancelled = false;
    fetch(DATA_URL)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<WebData>;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 다른 음료로 바뀌면 복사 안내를 지운다
  useEffect(() => {
    setCopy("");
  }, [id]);

  const brandName = useMemo(
    () => new Map((data?.brands ?? []).map((b) => [b.id, b.name])),
    [data],
  );
  const drink = useMemo(() => data?.drinks.find((d) => d.id === id) ?? null, [data, id]);
  const ranks = useMemo(() => (data ? rankTable(data.drinks, metric) : []), [data, metric]);

  if (status === "loading") {
    return <p className={styles.message}>음료 정보를 불러오는 중입니다.</p>;
  }
  if (status === "error" || !data) {
    return (
      <p className={styles.message}>
        음료 정보를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.
      </p>
    );
  }
  if (!drink) {
    return (
      <div className={styles.message}>
        <p>해당하는 음료를 찾지 못했습니다. 주소가 바뀌었거나 잘못된 링크일 수 있습니다.</p>
        <Link href="/" className={styles.backLink}>
          검색으로 돌아가기
        </Link>
      </div>
    );
  }

  const info = METRIC_INFO[metric];
  const value = drink[metric];
  const baseValue = drink[info.base];
  const brand = brandName.get(drink.brand) ?? "정보 없음";
  const myRank = ranks.find((r) => r.drink.id === drink.id) ?? null;
  const daily = value === null ? null : (value / DAILY[metric]) * 100;
  const check = needsCheck(drink);

  const others = sameMenuOtherBrands(drink, data.drinks, metric);
  const sizes = sizeVariants(drink, data.drinks, metric);
  const lighter = lighterInBrand(drink, data.drinks, metric);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopy("done");
    } catch {
      setCopy("fail");
    }
  }

  function renderList(title: string, items: Drink[], empty: string) {
    return (
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {items.length === 0 ? (
          <p className={styles.empty}>{empty}</p>
        ) : (
          <ul className={styles.list}>
            {items.map((d) => (
              <li key={d.id}>
                <Link href={drinkHref(d.id)} className={styles.item}>
                  <span className={styles.itemText}>
                    <span className={styles.itemBrand}>
                      {brandName.get(d.brand) ?? "정보 없음"} · {weightText(d)}
                    </span>
                    <span>{displayName(d.name)}</span>
                  </span>
                  <span className={styles.itemValue}>
                    {withUnit(d[metric], info.unit)}
                    <span className={styles.diff}>{diffText(d[metric], value, info.unit)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  return (
    <article className={styles.page}>
      <p className={styles.brand}>{brand}</p>
      <h1 className={styles.title}>{displayName(drink.name)}</h1>

      <div className={styles.toggle} role="group" aria-label="볼 값 고르기">
        {(Object.keys(METRIC_INFO) as Metric[]).map((m) => (
          <button
            key={m}
            type="button"
            className={m === metric ? `${styles.toggleButton} ${styles.toggleActive}` : styles.toggleButton}
            aria-pressed={m === metric}
            onClick={() => setMetric(m)}
          >
            {METRIC_INFO[m].label}
          </button>
        ))}
      </div>

      <section className={styles.hero}>
        <p className={styles.rank}>
          {myRank
            ? `카페 음료 ${ranks.length.toLocaleString("ko-KR")}개 중 ${myRank.rank.toLocaleString("ko-KR")}위 · ${info.label} ${percentLabel(myRank.rank, ranks.length)}`
            : `${info.label} 정보가 없어 순위를 매길 수 없습니다.`}
        </p>
        <p className={metric === "cup_sugar" ? `${styles.big} ${styles.sugar}` : `${styles.big} ${styles.energy}`}>
          {value === null ? (
            "정보 없음"
          ) : (
            <>
              {formatNumber(value)}
              <span className={styles.bigUnit}>{info.unit}</span>
            </>
          )}
        </p>
        <p className={styles.sub}>
          한 잔 {info.label} · 1일 기준치({formatNumber(DAILY[metric])}
          {info.unit}) 대비 {daily === null ? "정보 없음" : `${formatNumber(daily)}%`}
        </p>
        <p className={styles.formula}>
          {baseValue === null || drink.weight === null
            ? "계산에 필요한 값이 없어 한 잔 값을 계산하지 못했습니다."
            : `${drink.basis}당 ${formatNumber(baseValue)}${info.unit} × 식품중량 ${weightText(drink)} (계산값)`}
        </p>
        {check && (
          <p className={styles.warning} role="note">
            당류와 열량이 서로 맞지 않아 확인이 필요한 값입니다.
          </p>
        )}
      </section>

      {renderList("같은 메뉴, 다른 브랜드", others, "비교할 다른 브랜드의 같은 메뉴가 없습니다.")}
      {renderList("사이즈를 바꾸면", sizes, "같은 온도의 다른 사이즈가 없습니다.")}
      {renderList(`${brand}의 더 가벼운 음료`, lighter, "같은 계열에서 더 가벼운 음료가 없습니다.")}

      <details className={styles.details}>
        <summary>상세 정보</summary>
        <table className={styles.table}>
          <caption className={styles.caption}>{drink.basis}당 영양성분 (원본 값)</caption>
          <tbody>
            {NUTRIENTS.map((n) => (
              <tr key={n.key}>
                <th scope="row">{n.label}</th>
                <td>{withUnit(drink[n.key] as number | null, n.unit)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">식품중량</th>
              <td>{weightText(drink)}</td>
            </tr>
            <tr>
              <th scope="row">식품코드</th>
              <td>{drink.id}</td>
            </tr>
            <tr>
              <th scope="row">데이터 생성일</th>
              <td>{drink.created ?? "정보 없음"}</td>
            </tr>
            <tr>
              <th scope="row">데이터 수정일</th>
              <td>{drink.updated ?? "정보 없음"}</td>
            </tr>
          </tbody>
        </table>
        <p className={styles.source}>
          출처: {data.meta.source.name} · 수집 {data.meta.collected_at}
        </p>
      </details>

      <div className={styles.actions}>
        <button type="button" className={styles.copy} onClick={copyLink}>
          링크 복사
        </button>
        <span className={styles.copyState} role="status">
          {copy === "done" && "링크를 복사했습니다."}
          {copy === "fail" && "복사하지 못했습니다. 주소창의 주소를 직접 복사해 주세요."}
        </span>
        <Link href="/" className={styles.backLink}>
          다른 음료 찾기
        </Link>
      </div>
    </article>
  );
}
