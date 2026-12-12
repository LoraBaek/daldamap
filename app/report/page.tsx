import type { Metadata } from "next";
import Link from "next/link";

import { formatNumber } from "@/lib/format";
import { loadSummary } from "@/lib/summary";
import type { CommonMenu, MenuCell } from "@/lib/summary";

import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "리포트 | daldamap",
};

const CHART_CATEGORIES = 10;

function g(value: number | null): string {
  return value === null ? "정보 없음" : `${formatNumber(value)}g`;
}

function orCheck(value: string | null): string {
  return value === null || value === "" ? "확인 필요" : value;
}

function n(value: number): string {
  return value.toLocaleString("ko-KR");
}

// "20261212_142816" -> "2026-12-12 14:28:16"
function runAt(value: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/.exec(value);
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}` : value;
}

function volumeText(cell: MenuCell): string {
  if (Array.isArray(cell.volume_unit)) return `단위 섞임(${cell.volume_unit.join(", ")})`;
  if (cell.volume_median === null) return "용량 정보 없음";
  return `${formatNumber(cell.volume_median)}${cell.volume_unit ?? ""}`;
}

function MenuTable({ menus, brands }: { menus: CommonMenu[]; brands: string[] }) {
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">메뉴</th>
            {brands.map((b) => (
              <th key={b} scope="col">
                {b}
              </th>
            ))}
            <th scope="col">최고-최저 차이</th>
          </tr>
        </thead>
        <tbody>
          {menus.map((m) => (
            <tr key={m.menu}>
              <th scope="row">{m.menu}</th>
              {brands.map((b) => {
                const cell = m.brands[b];
                if (!cell || !cell.sold) {
                  return (
                    <td key={b} className={styles.muted}>
                      데이터 없음
                    </td>
                  );
                }
                const lowest = m.gap.note !== "모든 값이 같음" && (m.gap.lowest ?? []).includes(b);
                return (
                  <td key={b} className={lowest ? styles.lowest : undefined}>
                    <span className={styles.cellValue}>{g(cell.cup_sugar_median)}</span>
                    {lowest && <span className={styles.lowTag}>최저</span>}
                    <span className={styles.cellSub}>
                      {volumeText(cell)} · {n(cell.n)}개
                    </span>
                  </td>
                );
              })}
              <td>
                {m.gap.max_minus_min === null ? "비교 불가" : g(m.gap.max_minus_min)}
                {m.gap.note && <span className={styles.cellSub}>{m.gap.note}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ReportPage() {
  const s = await loadSummary();
  const src = s.source;
  const stores = src.stores;
  const brandNames = s.brands.map((b) => b.brand);

  // 핵심 발견에 쓸 값: market_summary.json에서 고르기만 한다
  const all5 = s.common_menus.all_5;
  const withGap = all5.filter((m) => m.gap.max_minus_min !== null && m.gap.lowest !== null);
  const widest = [...withGap].sort((a, b) => (b.gap.max_minus_min ?? 0) - (a.gap.max_minus_min ?? 0))[0];
  const narrowest = [...withGap].sort((a, b) => (a.gap.max_minus_min ?? 0) - (b.gap.max_minus_min ?? 0))[0];
  const cellOf = (m: CommonMenu, brand: string) => m.brands[brand]?.cup_sugar_median ?? null;

  const cats = s.category_sugar.slice(0, CHART_CATEGORIES);
  const topCat = [...cats].filter((c) => c.median !== null).sort((a, b) => (b.median ?? 0) - (a.median ?? 0))[0];
  const bigCat = cats[0];

  const profiled = s.brands.filter((b) => b.cup_sugar_median !== null);
  const maxBrand = [...profiled].sort((a, b) => (b.cup_sugar_median ?? 0) - (a.cup_sugar_median ?? 0))[0];
  const minBrand = [...profiled].sort((a, b) => (a.cup_sugar_median ?? 0) - (b.cup_sugar_median ?? 0))[0];

  const checkCount = s.top_sugar.filter((d) => d.needs_check === true).length;
  const firstClear = s.top_sugar.find((d) => d.needs_check === false);

  const catMax = Math.max(0, ...cats.map((c) => c.median ?? 0));

  return (
    <article className={styles.page}>
      <h1 className={styles.title}>카페 음료 한 잔의 당류: 시장 분석 리포트</h1>

      <dl className={styles.sourceBox}>
        <dt>영양 데이터</dt>
        <dd>
          {src.data.name} ({src.data.provider}) · 이용허락범위: {src.data.license}
        </dd>
        <dt>수집일</dt>
        <dd>
          {runAt(src.collected_at)} · 데이터 최종 수정일 {orCheck(src.last_data_update)}
        </dd>
        <dt>건수</dt>
        <dd>
          수집 원본 {n(src.raw_count)}건 · 분석 대상 브랜드 {n(src.source_count)}건 · 공개·분석 {n(src.count)}건
        </dd>
        <dt>가맹점 수</dt>
        <dd>
          {orCheck(stores.source)} · 기준 연도 {orCheck(stores.base_year)} · 확인일 {orCheck(stores.checked_at)}
        </dd>
      </dl>
      <p className={styles.note}>이 리포트의 &quot;한 잔 당류&quot;와 &quot;한 잔 열량&quot;은 모두 계산값입니다. 계산 방법은 아래 &quot;비교 방법&quot;에 있습니다.</p>

      <section className={styles.section}>
        <h2>핵심 발견</h2>
        <ol className={styles.findings}>
          {widest && widest.gap.lowest && widest.gap.highest && (
            <li>
              <strong>같은 메뉴도 브랜드별 차이가 큽니다.</strong> {widest.menu}의 브랜드별 한 잔 당류 중앙값은{" "}
              {widest.gap.lowest.join(", ")} {g(cellOf(widest, widest.gap.lowest[0]))},{" "}
              {widest.gap.highest.join(", ")} {g(cellOf(widest, widest.gap.highest[0]))}으로{" "}
              {g(widest.gap.max_minus_min)} 차이입니다.
            </li>
          )}
          {narrowest && narrowest.gap.lowest && narrowest.gap.highest && (
            <li>
              <strong>차이가 가장 작은 공통 메뉴는 {narrowest.menu}입니다.</strong>{" "}
              {g(cellOf(narrowest, narrowest.gap.lowest[0]))}({narrowest.gap.lowest.join(", ")})부터{" "}
              {g(cellOf(narrowest, narrowest.gap.highest[0]))}({narrowest.gap.highest.join(", ")})까지로 차이가{" "}
              {g(narrowest.gap.max_minus_min)}입니다.
            </li>
          )}
          {topCat && bigCat && (
            <li>
              <strong>음료 종류별로는 {topCat.category}의 중앙값이 가장 높습니다.</strong> 표본이 많은{" "}
              {cats.length}개 종류 중 {topCat.category}의 한 잔 당류 중앙값은 {g(topCat.median)}(n={n(topCat.n)})
              {topCat.category !== bigCat.category && (
                <>
                  , 표본이 가장 많은 {bigCat.category}는 {g(bigCat.median)}(n={n(bigCat.n)})
                </>
              )}
              입니다.
            </li>
          )}
          {maxBrand && minBrand && (
            <li>
              <strong>
                매장 수 상위 {s.brands.length}개 브랜드 중 한 잔 당류 중앙값은 {maxBrand.brand}가{" "}
                {g(maxBrand.cup_sugar_median)}로 가장 높고, {minBrand.brand}가 {g(minBrand.cup_sugar_median)}로 가장
                낮습니다.
              </strong>{" "}
              다만 브랜드마다 메뉴 구성과 잔 크기가 달라 브랜드 전체의 &quot;당도&quot;로 읽으면 안 됩니다.
            </li>
          )}
          <li>
            <strong>
              한 잔 당류 상위 {s.top_sugar.length}개 중 {checkCount}개는 &quot;확인 필요&quot;입니다.
            </strong>{" "}
            당류와 열량이 서로 맞지 않아, 이 숫자만으로 가장 단 음료를 정할 수 없습니다.
            {firstClear && (
              <>
                {" "}
                확인 필요 표시가 없는 음료 중 가장 높은 값은 {firstClear.brand} {firstClear.name}{" "}
                {g(firstClear.cup_sugar)}({orCheck(firstClear.volume)})입니다.
              </>
            )}
          </li>
        </ol>
      </section>

      <section className={styles.section}>
        <h2>한 잔 당류가 많은 음료</h2>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">순위</th>
                <th scope="col">브랜드</th>
                <th scope="col">메뉴</th>
                <th scope="col">용량</th>
                <th scope="col">한 잔 당류</th>
                <th scope="col">한 잔 열량</th>
              </tr>
            </thead>
            <tbody>
              {s.top_sugar.map((d) => (
                <tr key={d.id}>
                  <td>{d.rank}</td>
                  <td>{d.brand}</td>
                  <td>
                    <Link href={`/drink/?id=${encodeURIComponent(d.id)}`}>{d.name}</Link>
                    {d.needs_check === true && <span className={styles.check}>확인 필요</span>}
                  </td>
                  <td>{orCheck(d.volume)}</td>
                  <td>{g(d.cup_sugar)}</td>
                  <td>{d.cup_energy === null ? "정보 없음" : `${formatNumber(d.cup_energy)}kcal`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note}>
          &quot;확인 필요&quot;: 기준량당 &quot;당류 × 4kcal&quot;이 &quot;열량 × 1.1 + 2kcal&quot;보다 크면 원본 값끼리
          맞지 않을 수 있습니다. 값을 고치거나 빼지 않고 표시만 했습니다. 순위는 한 잔 총량 기준이라 잔이 큰
          음료가 위에 오기 쉽습니다.
        </p>
      </section>

      <section className={styles.section}>
        <h2>매장이 많은 {s.brands.length}개 브랜드의 프로필</h2>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">브랜드</th>
                <th scope="col">가맹점 수</th>
                <th scope="col">음료 수</th>
                <th scope="col">가장 많은 용량 (비중)</th>
                <th scope="col">한 잔 당류 중앙값</th>
                <th scope="col">한 잔 열량 중앙값</th>
              </tr>
            </thead>
            <tbody>
              {s.brands.map((b) => (
                <tr key={b.brand}>
                  <th scope="row">{b.brand}</th>
                  <td>{b.stores === null ? "확인 필요" : n(b.stores)}</td>
                  <td>{n(b.drinks)}</td>
                  <td>
                    {orCheck(b.top_volume)}
                    {b.top_volume_share_pct !== null && ` (${formatNumber(b.top_volume_share_pct)}%)`}
                  </td>
                  <td>
                    {g(b.cup_sugar_median)} <span className={styles.cellSub}>n={n(b.cup_sugar_n)}</span>
                  </td>
                  <td>
                    {b.cup_energy_median === null ? "정보 없음" : `${formatNumber(b.cup_energy_median)}kcal`}{" "}
                    <span className={styles.cellSub}>n={n(b.cup_energy_n)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note}>
          가맹점 수 출처: {orCheck(stores.source)}, {orCheck(stores.base_year)}년 기준, {orCheck(stores.checked_at)} 확인.
          브랜드 이름은 식약처 데이터의 업체명이며 공식 상호와 다를 수 있습니다. n은 값이 있는 음료 수입니다.
          브랜드 중앙값은 메뉴 구성과 잔 크기의 영향을 함께 받습니다.
        </p>
      </section>

      <section className={styles.section}>
        <h2>같은 메뉴 비교</h2>
        <p className={styles.note}>
          칸마다 한 잔 당류 중앙값(계산값), 용량 중앙값, 음료 개수입니다. 한 브랜드에 사이즈와 온도가 여러 개면
          그 값들의 중앙값입니다. &quot;데이터 없음&quot;은 이 데이터에 해당 메뉴가 없다는 뜻이며, 실제 매장에서 팔지
          않는다는 뜻은 아닙니다.
        </p>
        <h3 className={styles.subTitle}>{brandNames.length}곳 모두 파는 메뉴</h3>
        <MenuTable menus={all5} brands={brandNames} />
        {s.common_menus.in_4.length > 0 && (
          <>
            <h3 className={styles.subTitle}>4곳이 파는 메뉴</h3>
            <MenuTable menus={s.common_menus.in_4} brands={brandNames} />
          </>
        )}
        <p className={styles.note}>차이의 원인은 레시피 정보가 없어 이 데이터로 확인할 수 없습니다.</p>
      </section>

      <section className={styles.section}>
        <h2>음료 종류별 당류</h2>
        <p className={styles.note}>
          전체 브랜드에서 당류 값이 있는 음료가 10개 이상인 종류 중 표본이 많은 {cats.length}개입니다.
        </p>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">종류</th>
                <th scope="col">표본 수</th>
                <th scope="col">한 잔 당류 중앙값</th>
                <th scope="col">1사분위</th>
                <th scope="col">3사분위</th>
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c.category}>
                  <th scope="row">{c.category}</th>
                  <td>{n(c.n)}</td>
                  <td>
                    <span className={styles.barCell}>
                      <span className={styles.barTrack} aria-hidden="true">
                        <span
                          className={styles.bar}
                          style={{ width: c.median !== null && catMax > 0 ? `${(c.median / catMax) * 100}%` : "0%" }}
                        />
                      </span>
                      {g(c.median)}
                    </span>
                  </td>
                  <td>{g(c.q1)}</td>
                  <td>{g(c.q3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note}>
          종류는 식약처 데이터의 대표식품명 분류를 그대로 따랐습니다. 메뉴 이름과 분류가 다를 수 있습니다. 예를 들어
          카페라떼는 &quot;라떼&quot;가 아니라 &quot;커피&quot;로 분류된 경우가 있습니다.
        </p>
      </section>

      <section className={styles.section}>
        <h2>비교 방법</h2>
        <ul className={styles.bullets}>
          <li>
            <strong>한 잔 값(계산값)</strong>: 원본은 100g 또는 100mL 같은 기준량당 값입니다. 한 잔 값은 기준량당 값 ×
            식품중량 ÷ 기준량으로 계산하고 소수 둘째 자리에서 반올림했습니다. 기준량과 식품중량의 단위가 같을 때만
            계산했습니다. 원본 값은 고치지 않았습니다.
          </li>
          <li>
            <strong>비교 기준</strong>: 한 잔에 든 총량으로 비교합니다. 100mL당 비교는 하지 않았습니다. 사이즈와
            HOT/ICE가 다르면 각각 다른 음료로 봅니다.
          </li>
          <li>
            <strong>옵션</strong>: 시럽 추가 같은 옵션은 반영하지 않았습니다. 공식 데이터에 있는 값 그대로입니다.
          </li>
          <li>
            <strong>값이 없을 때</strong>: 0으로 채우지 않고 &quot;정보 없음&quot;으로 두었습니다. 중앙값과 표본 수는
            값이 있는 음료만 셉니다.
          </li>
          <li>
            <strong>같은 메뉴 판정</strong>: 카테고리 접두어, 괄호와 그 안의 내용, 아이스/핫/ICED/HOT,
            &quot;디카페인&quot;, 공백을 뺀 이름이 정해 둔 이름과 정확히 같을 때만 같은 메뉴로 봤습니다.
          </li>
          <li>
            <strong>브랜드 대상</strong>: 당류가 많은 음료와 음료 종류별 당류는 분석 대상 카페 브랜드 전체, 브랜드
            프로필과 같은 메뉴 비교는 가맹점 수 상위 {s.brands.length}개 브랜드입니다.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>한계</h2>
        <ul className={styles.bullets}>
          <li>
            <strong>공공데이터와 현재 표시의 차이</strong>: 이 데이터는 식약처 데이터베이스 값입니다. 브랜드 사이트나
            매장에 지금 표시된 영양정보와 다를 수 있습니다.
          </li>
          <li>
            <strong>값끼리 맞지 않는 음료</strong>: 한 잔 당류 상위 {s.top_sugar.length}개 중 {checkCount}개가
            &quot;확인 필요&quot;입니다.
          </li>
          <li>
            <strong>메뉴 묶기의 한계</strong>: 이름 규칙으로 묶어서 다른 메뉴가 섞일 수 있습니다. 예를 들어 이디야의
            &quot;레몬차&quot;에는 &quot;레몬 아이스티&quot;가 함께 묶였습니다. 반대로 이름이 조금만 달라도 같은 메뉴가
            빠질 수 있습니다.
          </li>
          <li>
            <strong>사이즈 구성의 차이</strong>: 브랜드별 중앙값에는 그 브랜드가 데이터에 올린 사이즈가 모두 섞여
            있습니다. 같은 메뉴 안에서도 g과 mL 단위가 섞인 브랜드가 있습니다.
          </li>
          <li>
            <strong>판매량과 가격 없음</strong>: 많이 팔리는 음료인지, 가격이 얼마인지는 이 데이터로 알 수 없습니다.
          </li>
          <li>
            <strong>데이터 생성일</strong>: 데이터 생성일은 식약처 데이터가 만들어진 날짜이며 메뉴 출시일이 아닙니다.
          </li>
          <li>
            <strong>가맹점 수의 시점</strong>: 가맹점 수는 {orCheck(stores.base_year)}년 기준이고, 영양 데이터는{" "}
            {runAt(src.collected_at)}에 수집했습니다.
          </li>
        </ul>
      </section>
    </article>
  );
}
