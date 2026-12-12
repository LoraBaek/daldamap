"""out 폴더의 HTML에서 깨진 내부 링크를 찾는다. 표준 라이브러리만 쓴다.

실행: python -m crawler.check_links
      python -m crawler.check_links --base-path /저장소이름
      python -m crawler.check_links --out 다른폴더
"""
import argparse
import sys
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit

PROJECT_ROOT = Path(__file__).resolve().parent.parent
LINK_ATTRS = {"href", "src"}
SKIP_SCHEMES = ("http:", "https:", "mailto:", "tel:", "data:", "javascript:", "blob:")


class LinkCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in LINK_ATTRS and value:
                self.links.append(value.strip())


def is_internal(link):
    low = link.lower()
    if link.startswith("//") or low.startswith(SKIP_SCHEMES):
        return False
    return True


def target_exists(out_dir, url_path):
    """/ranking/ -> out/ranking/index.html, /data/drinks.json -> out/data/drinks.json"""
    rel = unquote(url_path).lstrip("/")
    target = out_dir / rel
    if url_path.endswith("/") or rel == "":
        return (target / "index.html").is_file()
    return target.is_file() or (target / "index.html").is_file() or target.with_name(target.name + ".html").is_file()


def check_link(out_dir, html_file, link, base_path):
    """문제가 없으면 None, 있으면 이유"""
    path = urlsplit(link).path  # ?와 # 뒤를 뺀다
    if path == "":
        return None  # "#top"이나 "?id=..."만 있는 링크는 같은 페이지

    if path.startswith("/"):
        if base_path:
            if path == base_path:
                path = "/"
            elif path.startswith(base_path + "/"):
                path = path[len(base_path):]
            else:
                return f"base path {base_path} 접두어가 없음"
    else:
        # 상대 경로는 HTML 파일이 있는 폴더 기준으로 바꾼다
        folder = PurePosixPath("/") / html_file.parent.relative_to(out_dir).as_posix()
        joined = str(folder / path)
        parts = []
        for part in joined.split("/"):
            if part == "..":
                if parts:
                    parts.pop()
            elif part not in ("", "."):
                parts.append(part)
        path = "/" + "/".join(parts) + ("/" if path.endswith("/") else "")

    if not target_exists(out_dir, path):
        return "파일이나 폴더의 index.html이 없음"
    return None


def main():
    parser = argparse.ArgumentParser(description="out 폴더의 깨진 내부 링크 찾기")
    parser.add_argument("--out", default=str(PROJECT_ROOT / "out"), help="빌드 결과 폴더 (기본: out)")
    parser.add_argument("--base-path", default="", help="예: /daldamap")
    args = parser.parse_args()

    out_dir = Path(args.out).resolve()
    if not out_dir.is_dir():
        print(f"오류: {out_dir} 폴더가 없습니다. npm run build를 먼저 실행하세요.")
        sys.exit(1)

    base_path = args.base_path.rstrip("/")
    if base_path and not base_path.startswith("/"):
        print("오류: --base-path는 /로 시작해야 합니다. 예: --base-path /daldamap")
        sys.exit(1)

    html_files = sorted(out_dir.rglob("*.html"))
    broken = []
    checked = 0
    for html_file in html_files:
        collector = LinkCollector()
        collector.feed(html_file.read_text(encoding="utf-8", errors="replace"))
        for link in collector.links:
            if not is_internal(link):
                continue
            checked += 1
            reason = check_link(out_dir, html_file, link, base_path)
            if reason:
                broken.append((html_file.relative_to(out_dir).as_posix(), link, reason))

    print(f"HTML 파일: {len(html_files)}개, 확인한 내부 링크: {checked}개")
    if base_path:
        print(f"base path: {base_path}")

    if not broken:
        print("깨진 내부 링크가 없습니다.")
        return

    print(f"\n깨진 내부 링크: {len(broken)}개")
    for file_name, link, reason in broken:
        print(f"  {file_name}: {link}  ({reason})")
    sys.exit(1)


if __name__ == "__main__":
    main()
