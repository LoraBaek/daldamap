"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";

import { displayName, formatNumber, normalize } from "@/lib/format";
import { DATA_URL } from "@/lib/paths";
import type { WebData } from "@/lib/types";

import styles from "./HomeSearch.module.css";

const MAX_RESULTS = 12;
const POPULAR = ["아메리카노", "바닐라라떼", "카라멜마끼아또", "딸기라떼", "밀크티", "레몬에이드"];

type Item = {
  id: string;
  brand: string;
  name: string;
  cupSugar: number | null;
  key: string; // 브랜드 + 음료 이름, 공백 없이 소문자
};

type Status = "loading" | "error" | "ready";

function drinkHref(id: string): string {
  return `/drink/?id=${encodeURIComponent(id)}`;
}

export default function HomeSearch() {
  const router = useRouter();
  const listId = useId();
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);

  // 검색용 목록은 브라우저가 한 번만 받는다
  useEffect(() => {
    let cancelled = false;
    fetch(DATA_URL)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<WebData>;
      })
      .then((data) => {
        if (cancelled) return;
        const brandName = new Map(data.brands.map((b) => [b.id, b.name]));
        setItems(
          data.drinks.map((d) => {
            const brand = brandName.get(d.brand) ?? "";
            return {
              id: d.id,
              brand,
              name: displayName(d.name),
              cupSugar: d.cup_sugar,
              key: normalize(brand + d.name),
            };
          }),
        );
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => {
    const words = query.split(/\s+/).map(normalize).filter(Boolean);
    if (words.length === 0) return [];
    const found: Item[] = [];
    for (const item of items) {
      if (words.every((w) => item.key.includes(w))) {
        found.push(item);
        if (found.length === MAX_RESULTS) break;
      }
    }
    return found;
  }, [items, query]);

  function go(id: string) {
    router.push(drinkHref(id));
  }

  function changeQuery(value: string) {
    setQuery(value);
    setActive(-1);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      go(results[active].id);
    } else if (e.key === "Escape") {
      setActive(-1);
    }
  }

  function goRandom() {
    if (items.length === 0) return;
    const pick = items[Math.floor(Math.random() * items.length)];
    go(pick.id);
  }

  const hasQuery = query.trim() !== "";
  const showList = hasQuery && status === "ready" && results.length > 0;

  let message = "";
  if (status === "loading") message = "음료 목록을 불러오는 중입니다.";
  else if (status === "error") message = "음료 목록을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.";
  else if (hasQuery && results.length === 0) message = "검색 결과가 없습니다. 다른 이름으로 찾아보세요.";

  return (
    <div className={styles.wrap}>
      <div className={styles.searchBox}>
        <input
          type="search"
          className={styles.input}
          placeholder="브랜드나 음료 이름 (예: 스타벅스 바닐라)"
          value={query}
          onChange={(e) => changeQuery(e.target.value)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-label="음료 검색"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
        />

        {showList && (
          <ul id={listId} role="listbox" className={styles.list}>
            {results.map((item, i) => (
              <li
                key={item.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? `${styles.option} ${styles.optionActive}` : styles.option}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(item.id)}
              >
                <span className={styles.optionText}>
                  <span className={styles.brand}>{item.brand || "정보 없음"}</span>
                  <span className={styles.name}>{item.name}</span>
                </span>
                <span className={styles.sugar}>
                  {item.cupSugar === null ? "정보 없음" : `${formatNumber(item.cupSugar)}g`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}

      <div className={styles.quick}>
        <span className={styles.quickLabel}>많이 찾는 메뉴</span>
        <div className={styles.chips}>
          {POPULAR.map((word) => (
            <button key={word} type="button" className={styles.chip} onClick={() => changeQuery(word)}>
              {word}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.random}
          onClick={goRandom}
          disabled={status !== "ready" || items.length === 0}
        >
          랜덤 음료 보기
        </button>
      </div>
    </div>
  );
}
