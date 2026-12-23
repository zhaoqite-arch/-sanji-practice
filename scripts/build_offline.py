#!/usr/bin/env python3
"""Build the fully offline single-file HTML from the site sources.

Usage:
  python scripts/build_offline.py [--url https://zhaoqite-arch.github.io/sanji-practice/] [--out offline/sanji-sanyan-offline.html]

All CSS, JS, the logo and the hero illustration are inlined into one HTML file.
No network request is made when the resulting file is opened from disk.
"""
from __future__ import annotations

import argparse
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_URL = "https://zhaoqite-arch.github.io/sanji-practice/"


def data_uri(path: Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def js_safe(text: str) -> str:
    # Prevent an accidental </script> inside inline code from closing the tag early.
    return re.sub(r"</script", r"<\\/script", text, flags=re.I)


def build(url: str) -> str:
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    logo = data_uri(ROOT / "logo.svg", "image/svg+xml")
    medicine = data_uri(ROOT / "medicine.webp", "image/webp")

    app = (ROOT / "app.js").read_text(encoding="utf-8")
    assert app.count('src="./logo.svg"') == 1, "logo reference changed"
    assert app.count('src="./medicine.webp"') == 1, "medicine reference changed"
    app = app.replace('src="./logo.svg"', f'src="{logo}"').replace('src="./medicine.webp"', f'src="{medicine}"')

    html = index
    html = re.sub(r'<link rel="icon"[^>]*>', f'<link rel="icon" href="{logo}" type="image/svg+xml">', html, count=1)
    assert '<link rel="stylesheet" href="./styles.css">' in html
    html = html.replace('<link rel="stylesheet" href="./styles.css">', "<style>\n" + css + "\n</style>")

    def inline_script(name: str, body: str, extra_before: str = "") -> None:
        nonlocal html
        tag = f'<script src="./{name}"></script>'
        assert tag in html, f"missing script tag for {name}"
        html = html.replace(tag, extra_before + "<script>\n" + js_safe(body) + "\n</script>")

    inline_script("questions.js", (ROOT / "questions.js").read_text(encoding="utf-8"))
    inline_script("core.js", (ROOT / "core.js").read_text(encoding="utf-8"))
    inline_script("qr.js", (ROOT / "qr.js").read_text(encoding="utf-8"))
    config = f"<script>window.QUIZ_PUBLIC_URL={json.dumps(url, ensure_ascii=False)};</script>\n"
    inline_script("app.js", app, config)

    banner = "<!-- 三基三严刷题 · 离线单文件版：CSS/JS/图片全部内联，无需网络即可刷题。 -->\n"
    html = html.replace("<!doctype html>", "<!doctype html>\n" + banner, 1)
    assert "./styles.css" not in html and "./app.js" not in html and "./questions.js" not in html
    assert "./logo.svg" not in html and "./medicine.webp" not in html
    return html


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--out", default="offline/sanji-sanyan-offline.html")
    args = parser.parse_args()
    out = (ROOT / args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    html = build(args.url)
    out.write_text(html, encoding="utf-8", newline="\n")
    print(f"built {out} ({len(html.encode('utf-8'))} bytes)")


if __name__ == "__main__":
    main()
