#!/usr/bin/env python3
"""Regenerate the theme report index in README.md."""

from pathlib import Path
import re
import sys

START = "<!-- theme-index:start -->"
END = "<!-- theme-index:end -->"
DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}")
THEME_TITLES = {
    "consulting-trends": "コンサル業界動向",
    "AIモデル比較一覧": "AIモデル比較一覧",
}
THEME_ORDER = {name: index for index, name in enumerate(THEME_TITLES)}
IGNORED_DIRS = {"scripts", "supabase"}


def build_index(root: Path) -> str:
    sections = []
    theme_dirs = sorted(
        (
            path for path in root.iterdir()
            if path.is_dir() and not path.name.startswith(".") and path.name not in IGNORED_DIRS
        ),
        key=lambda path: (THEME_ORDER.get(path.name, len(THEME_ORDER)), path.name),
    )

    for theme_dir in theme_dirs:
        files = sorted(theme_dir.rglob("*.md"))
        if not files:
            continue

        title = THEME_TITLES.get(theme_dir.name, theme_dir.name)
        rows = ["| 日付 | ファイル |", "|---|---|"]
        for path in files:
            relative_path = path.relative_to(root).as_posix()
            match = DATE_PATTERN.search(path.stem)
            date = match.group(0) if match else "—"
            rows.append(f"| {date} | [{relative_path}]({relative_path}) |")

        sections.extend([f"### {title}", "", *rows, ""])

    return "\n".join(sections).rstrip()


def update_readme(root: Path) -> bool:
    readme_path = root / "README.md"
    content = readme_path.read_text(encoding="utf-8")
    if content.count(START) != 1 or content.count(END) != 1:
        raise ValueError("README.md must contain exactly one theme-index marker pair")

    start = content.index(START) + len(START)
    end = content.index(END)
    if start > end:
        raise ValueError("README.md theme-index markers are out of order")

    updated = content[:start] + "\n" + build_index(root) + "\n" + content[end:]
    if updated == content:
        return False

    readme_path.write_text(updated, encoding="utf-8")
    return True


if __name__ == "__main__":
    try:
        changed = update_readme(Path(__file__).resolve().parents[1])
    except (OSError, ValueError) as error:
        print(f"README update failed: {error}", file=sys.stderr)
        sys.exit(1)
    print("README updated" if changed else "README already up to date")
