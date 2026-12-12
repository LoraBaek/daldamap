import type { Metadata } from "next";

import { loadWebData } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { DATA_URL } from "@/lib/paths";
import type { Drink } from "@/lib/types";

import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "데이터 | daldamap",
};

const NUTRIENTS: { key: keyof Drink; label: string }[] = [
  { key: "sugar", label: "당류" },
  { key: "energy", label: "열량" },
  { key: "carbohydrate", label: "탄수화물" },
  { key: "protein", label: "단백질" },
  { key: "fat", label: "지방" },
  { key: "saturated_fat", label: "포화지방" },
  { key: "sodium", label: "나트륨" },
  { key: "caffeine", label: "카페인" },
  { key: "weight", label: "식품중량" },
  { key: "cup_sugar", label: "한 잔 당류 (계산값)" },
  { key: "cup_energy", label: "한 잔 열량 (계산값)" },
];

function n(value: number): string {
  return value.toLocaleString("ko-KR");
}

// "20261212_142816" -> "2026-12-12 14:28:16"
function runAt(value: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/.exec(value);
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}` : value;
}

export default async function DataPage() {
  const { meta, brands, drinks } = await loadWebData();
  const total = drinks.length;

  const quality = NUTRIENTS.map((f) => {
    const have = drinks.filter((d) => d[f.key] !== null).length;
    return { ...f, have, pct: total > 0 ? (have / total) * 100 : null };
  });
  const sugarZero = drinks.filter((d) => d.cup_sugar === 0).length;
  const cupCalculated = drinks.filter((d) => d.cup_sugar !== null).length;

  const steps = [
    { title: "수집", count: meta.raw_count, text: "식약처 API에서 음료 및 차류 중 상용제품을 모두 받았습니다." },
    {
      title: "브랜드 확인",
      count: meta.source_count,
      text: "카페 브랜드로 확인한 업체의 음료만 남기고, 같은 식품코드는 내용이 같을 때만 하나로 합쳤습니다.",
    },
    {
      title: "계산",
      count: null,
      text: "기준량과 식품중량의 단위가 같은 음료만 한 잔 값을 계산했습니다. 원본 값은 고치지 않았습니다.",
    },
    {
      title: "검증",
      count: meta.excluded.length,
      text: "원본과 다시 대조하고, 당류가 기준량보다 큰 음료는 공개 목록에서 뺐습니다. 이 숫자는 뺀 음료 수입니다.",
    },
    { title: "공개", count: meta.count, text: "검증을 통과한 음료입니다. 이 사이트의 모든 화면이 이 데이터를 씁니다." },
  ];

  return (
    <article className={styles.page}>
      <h1 className={styles.title}>데이터</h1>
      <p className={styles.lead}>이 사이트의 숫자가 어디서 왔고, 어떻게 만들었고, 무엇을 알 수 없는지 설명합니다.</p>

      <section className={styles.section}>
        <h2>1. 출처</h2>
        <dl className={styles.facts}>
          <dt>데이터</dt>
          <dd>
            <a href={meta.source.url} target="_blank" rel="noopener noreferrer">
              {meta.source.name}
            </a>{" "}
            ({meta.source.provider})
          </dd>
          <dt>이용허락범위</dt>
          <dd>{meta.source.license}</dd>
          <dt>수집일</dt>
          <dd>{runAt(meta.collected_at)}</dd>
          <dt>데이터 최종 수정일</dt>
          <dd>{meta.last_data_update ?? "정보 없음"} (공개 음료의 수정일 중 가장 최근)</dd>
        </dl>
      </section>

      <section className={styles.section}>
        <h2>2. 만드는 과정</h2>
        <ol className={styles.steps}>
          {steps.map((s) => (
            <li key={s.title} className={styles.step}>
              <span className={styles.stepTitle}>{s.title}</span>
              {s.count !== null && <span className={styles.stepCount}>{n(s.count)}건</span>}
              <span className={styles.stepText}>{s.text}</span>
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          공개된 음료 {n(meta.count)}건 가운데 한 잔 당류를 계산한 음료는 {n(cupCalculated)}건입니다. 브랜드는{" "}
          {n(brands.length)}곳입니다.
        </p>
      </section>

      <section className={styles.section}>
        <h2>3. 품질</h2>
        <h3 className={styles.subTitle}>영양성분별 값이 있는 비율</h3>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">항목</th>
                <th scope="col">값 있음</th>
                <th scope="col">비율</th>
              </tr>
            </thead>
            <tbody>
              {quality.map((q) => (
                <tr key={q.key}>
                  <th scope="row">{q.label}</th>
                  <td>
                    {n(q.have)} / {n(total)}
                  </td>
                  <td>
                    <span className={styles.barCell}>
                      <span className={styles.barTrack} aria-hidden="true">
                        <span className={styles.bar} style={{ width: `${q.pct ?? 0}%` }} />
                      </span>
                      {q.pct === null ? "정보 없음" : `${formatNumber(q.pct)}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note}>값이 없는 칸은 0이 아니라 &quot;정보 없음&quot;으로 표시합니다.</p>

        <h3 className={styles.subTitle}>공개에서 뺀 음료</h3>
        {meta.excluded.length === 0 ? (
          <p className={styles.note}>공개에서 뺀 음료가 없습니다.</p>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">브랜드</th>
                  <th scope="col">음료</th>
                  <th scope="col">기준량당 당류</th>
                  <th scope="col">이유</th>
                </tr>
              </thead>
              <tbody>
                {meta.excluded.map((e) => (
                  <tr key={e.id}>
                    <td>{e.brand_name}</td>
                    <td>
                      {e.name ?? "정보 없음"}
                      <span className={styles.sub}>{e.id}</span>
                    </td>
                    <td>
                      {e.sugar === null ? "정보 없음" : `${formatNumber(e.sugar)}g`} / {e.basis ?? "정보 없음"}
                    </td>
                    <td>{e.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={styles.note}>
          뺀 음료의 값은 고치지 않고 이유와 함께 남겨 둡니다. 당류와 열량이 서로 맞지 않는 음료는 빼지 않고 화면에
          &quot;확인 필요&quot;로 표시합니다.
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. 계산 방법</h2>
        <ul className={styles.bullets}>
          <li>
            <strong>한 잔 값</strong>: 원본은 100g이나 100mL 같은 기준량당 값입니다. 한 잔 값 = 기준량당 값 × 식품중량
            ÷ 기준량으로 계산하고, 소수 둘째 자리까지 반올림합니다. 기준량과 식품중량의 단위가 같을 때만 계산합니다.
          </li>
          <li>
            <strong>순위</strong>: 한 잔 값이 있는 음료만 높은 순서로 세웁니다. 같은 값은 같은 순위입니다(10, 8, 8, 5
            → 1, 2, 2, 4위). 같은 메뉴도 사이즈와 HOT/ICE가 다르면 따로 셉니다.
          </li>
          <li>
            <strong>%</strong>: 순위 ÷ 전체 × 100이 50 이하면 &quot;상위 N%&quot;, 넘으면 &quot;하위 (100 - N)%&quot;로
            표시합니다. 소수 첫째 자리까지, 가장 작은 값은 0.1%입니다.
          </li>
          <li>
            <strong>0인 음료</strong>: 지금 공개 데이터에서 한 잔 당류가 0g인 음료는 {n(sugarZero)}건입니다. 당류가
            적은 음료 순위는 0보다 큰 음료만으로 만들고, 0인 음료는 개수만 알려 줍니다.
          </li>
          <li>
            <strong>중앙값을 쓰는 이유</strong>: 브랜드와 음료 종류를 비교할 때는 평균 대신 중앙값을 씁니다. 값을
            순서대로 세웠을 때 가운데 값이라, 아주 큰 음료 몇 개에 결과가 덜 흔들립니다. 중앙값은 값이 있는 음료만으로
            구합니다.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>5. 한계</h2>
        <ul className={styles.bullets}>
          <li>식약처 데이터에 등록된 메뉴만 있습니다. 등록되지 않은 메뉴나 브랜드는 알 수 없습니다.</li>
          <li>가격과 출시일은 없습니다. 데이터 생성일은 데이터가 만들어진 날짜이며 출시일이 아닙니다.</li>
          <li>
            공식 데이터 값이라도 매장에서 실제로 만든 음료나 브랜드 사이트에 지금 표시된 영양정보와 다를 수 있습니다.
          </li>
          <li>시럽 추가 같은 옵션은 반영하지 않았습니다.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>6. 내려받기</h2>
        <p>
          <a href={DATA_URL} download="drinks.json" className={styles.download}>
            drinks.json 내려받기
          </a>
        </p>
        <p className={styles.note}>
          이 사이트가 쓰는 공개 데이터 전체입니다. 출처({meta.source.name})와 수집일을 함께 밝혀 주세요.
        </p>
      </section>
    </article>
  );
}
