import type { Metadata } from "next";

import RankingView from "@/app/components/RankingView";
import type { DrinkRow, MetricRanking } from "@/app/components/RankingView";
import { median, rankAscendingPositive, rankBrands, rankTable } from "@/lib/cup";
import type { Metric, RankedDrink } from "@/lib/cup";
import { loadWebData } from "@/lib/data";
import { MIN_BRAND_DRINKS } from "@/lib/ranking";
import { displayName, needsCheck } from "@/lib/format";
import type { WebData } from "@/lib/types";

export const metadata: Metadata = {
  title: "순위 | daldamap",
};

const TOP_N = 10;

function toRow(r: RankedDrink, brandName: Map<string, string>): DrinkRow {
  return {
    id: r.drink.id,
    name: displayName(r.drink.name),
    brand: brandName.get(r.drink.brand) ?? "정보 없음",
    value: r.value,
    rank: r.rank,
    check: needsCheck(r.drink),
  };
}

function buildRanking(data: WebData, metric: Metric): MetricRanking {
  const brandName = new Map(data.brands.map((b) => [b.id, b.name]));
  const { ranked, small } = rankBrands(data.drinks, data.brands, metric, MIN_BRAND_DRINKS);

  return {
    overallMedian: median(data.drinks.map((d) => d[metric])),
    brands: ranked,
    smallBrands: small,
    top: rankTable(data.drinks, metric).slice(0, TOP_N).map((r) => toRow(r, brandName)),
    low: rankAscendingPositive(data.drinks, metric).slice(0, TOP_N).map((r) => toRow(r, brandName)),
    zeroCount: data.drinks.filter((d) => d[metric] === 0).length,
  };
}

export default async function RankingPage() {
  const data = await loadWebData();

  return (
    <RankingView
      sugar={buildRanking(data, "cup_sugar")}
      energy={buildRanking(data, "cup_energy")}
      minBrandDrinks={MIN_BRAND_DRINKS}
    />
  );
}
