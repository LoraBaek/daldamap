export type Source = {
  provider: string;
  name: string;
  url: string;
  license: string;
};

export type ExcludedDrink = {
  id: string;
  name: string | null;
  brand_name: string;
  sugar: number | null;
  basis: string | null;
  reason: string;
};

export type Meta = {
  generated_at: string;
  collected_at: string;
  last_data_update: string | null;
  source: Source;
  raw_count: number;
  source_count: number;
  count: number;
  basis_counts: Record<string, number>;
  excluded: ExcludedDrink[];
};

export type Brand = {
  id: string;
  name: string;
  count: number;
};

export type Drink = {
  id: string;
  name: string;
  brand: string;
  category: string | null;
  basis: string;
  weight: number | null;
  weight_unit: string | null;
  sugar: number | null;
  energy: number | null;
  carbohydrate: number | null;
  protein: number | null;
  fat: number | null;
  saturated_fat: number | null;
  sodium: number | null;
  caffeine: number | null;
  /** 계산값: 기준량당 당류 × 식품중량 ÷ 기준량 */
  cup_sugar: number | null;
  /** 계산값: 기준량당 열량 × 식품중량 ÷ 기준량 */
  cup_energy: number | null;
  created: string | null;
  updated: string | null;
};

export type WebData = {
  meta: Meta;
  brands: Brand[];
  drinks: Drink[];
};
