"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import styles from "./SiteNav.module.css";

const LINKS = [
  { href: "/", label: "내 음료" },
  { href: "/ranking/", label: "순위" },
  { href: "/report/", label: "리포트" },
  { href: "/data/", label: "데이터" },
];

// "/ranking"과 "/ranking/"를 같은 주소로 본다
function trimSlash(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export default function SiteNav({ siteName }: { siteName: string }) {
  const pathname = trimSlash(usePathname() ?? "/");

  return (
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="주요 메뉴">
        <Link href="/" className={styles.logo}>
          {siteName}
        </Link>
        <ul className={styles.list}>
          {LINKS.map((link) => {
            const active = pathname === trimSlash(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={active ? `${styles.link} ${styles.active}` : styles.link}
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
