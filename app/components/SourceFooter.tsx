// 모든 화면 아래에 들어가는 출처 표시. 빌드할 때 drinks.json의 meta를 읽는다.
import Link from "next/link";

import { loadWebData } from "@/lib/data";

import styles from "./SourceFooter.module.css";

// "20261212_142816" -> "2026-12-12"
function runDate(value: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})_/.exec(value);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : value;
}

export default async function SourceFooter() {
  const { meta } = await loadWebData();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p>
          출처:{" "}
          <a href={meta.source.url} target="_blank" rel="noopener noreferrer">
            {meta.source.name}
          </a>{" "}
          ({meta.source.provider}, {meta.source.license})
        </p>
        <p>
          수집일 {runDate(meta.collected_at)} · 데이터 최종 수정일 {meta.last_data_update ?? "정보 없음"} · 한 잔
          값은 계산값입니다. <Link href="/data/">데이터 설명 보기</Link>
        </p>
      </div>
    </footer>
  );
}
