import type { Metadata } from "next";
import type { ReactNode } from "react";

import SiteNav from "@/app/components/SiteNav";
import SourceFooter from "@/app/components/SourceFooter";
import "./globals.css";

const SITE_NAME = "daldamap";

export const metadata: Metadata = {
  title: SITE_NAME,
  description: "공식 영양정보로 보는 카페 음료 한 잔의 당류",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SiteNav siteName={SITE_NAME} />
        <main>{children}</main>
        <SourceFooter />
      </body>
    </html>
  );
}
