// 빌드할 때 data/market_summary.json을 읽는다. 서버 컴포넌트에서만 쓴다.
// 이 파일의 숫자는 analysis/market.py가 만든 값이다. 웹에서 다시 분석하지 않는다.
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Source } from "@/lib/types";

export type TopSugar = {
  rank: number;
  id: string;
  name: string;
  brand: string;
  volume: string | null;
  cup_sugar: number | null;
  cup_energy: number | null;
  needs_check: boolean | null;
};

export type BrandProfile = {
  brand: string;
  official_name: string;
  stores: number | null;
  drinks: number;
  top_volume: string | null;
  top_volume_count: number;
  top_volume_share_pct: number | null;
  cup_sugar_median: number | null;
  cup_sugar_n: number;
  cup_energy_median: number | null;
  cup_energy_n: number;
};

export type MenuCell = {
  sold: boolean;
  n: number;
  cup_sugar_median: number | null;
  cup_sugar_n?: number;
  volume_median: number | null;
  volume_unit: string | string[] | null;
  names: string[];
};

export type CommonMenu = {
  menu: string;
  brands_sold: number;
  brands: Record<string, MenuCell>;
  gap: {
    lowest: string[] | null;
    highest: string[] | null;
    max_minus_min: number | null;
    note: string;
  };
};

export type CategorySugar = {
  category: string;
  n: number;
  median: number | null;
  q1: number | null;
  q3: number | null;
};

export type MarketSummary = {
  source: {
    data: Source;
    collected_at: string;
    last_data_update: string | null;
    raw_count: number;
    source_count: number;
    count: number;
    stores: {
      source: string | null;
      source_url: string | null;
      base_year: string | null;
      checked_at: string | null;
    };
    note: string;
  };
  top_sugar: TopSugar[];
  brands: BrandProfile[];
  common_menus: {
    all_5: CommonMenu[];
    in_4: CommonMenu[];
    fewer: { menu: string; brands_sold: number }[];
  };
  category_sugar: CategorySugar[];
  created_dates: Record<string, Record<string, number>>;
  generated_at: string;
};

const SUMMARY_FILE = path.join(process.cwd(), "data", "market_summary.json");

export async function loadSummary(): Promise<MarketSummary> {
  const text = await readFile(SUMMARY_FILE, "utf-8");
  return JSON.parse(text) as MarketSummary;
}
