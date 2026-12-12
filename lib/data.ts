// 빌드할 때 서버 컴포넌트에서만 쓴다. 클라이언트 컴포넌트에서 가져오지 않는다.
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { WebData } from "@/lib/types";

const DATA_FILE = path.join(process.cwd(), "public", "data", "drinks.json");

export async function loadWebData(): Promise<WebData> {
  const text = await readFile(DATA_FILE, "utf-8");
  return JSON.parse(text) as WebData;
}
