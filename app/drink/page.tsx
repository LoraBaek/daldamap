import type { Metadata } from "next";
import { Suspense } from "react";

import DrinkResult from "@/app/components/DrinkResult";

export const metadata: Metadata = {
  title: "음료 결과 | daldamap",
};

// 정적 사이트라서 id는 클라이언트에서 주소를 읽는다. useSearchParams는 Suspense 안에서 쓴다.
export default function DrinkPage() {
  return (
    <Suspense fallback={<p>음료 정보를 불러오는 중입니다.</p>}>
      <DrinkResult />
    </Suspense>
  );
}
