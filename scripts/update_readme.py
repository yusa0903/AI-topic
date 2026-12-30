#!/usr/bin/env python3
"""Regenerate the theme report index and app catalog from src/."""

from pathlib import Path
import json
import re
import sys

START = "<!-- theme-index:start -->"
END = "<!-- theme-index:end -->"
DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}")
THEME_TITLES = {
    "consulting-trends": "コンサル業界動向",
    "AIモデル比較一覧": "AIモデル比較一覧",
    "X Trends Digest": "X Trends Digest",
}
THEME_ORDER = {name: index for index, name in enumerate(THEME_TITLES)}


def get_theme_dirs(root: Path) -> list[Path]:
    source_root = root / "src"
    if not source_root.is_dir():
        raise FileNotFoundError(f"Report source directory not found: {source_root}")
    return sorted(
        (path for path in source_root.iterdir() if path.is_dir() and not path.name.startswith(".")),
        key=lambda path: (THEME_ORDER.get(path.name, len(THEME_ORDER)), path.name),
    )


def build_index(root: Path) -> str:
    sections = []
    theme_dirs = get_theme_dirs(root)
    for theme_dir in theme_dirs:
        files = sorted(theme_dir.rglob("*.md"))
        if not files:
            continue

        title = THEME_TITLES.get(theme_dir.name, theme_dir.name)
        dated_files = []
        for path in files:
            match = DATE_PATTERN.search(path.stem)
            if match:
                dated_files.append((match.group(0), path))

        dated_files.sort(key=lambda item: item[1].relative_to(root).as_posix())
        dated_files.sort(key=lambda item: item[0], reverse=True)

        section = [f"### {title}", ""]
        if dated_files:
            rows = ["| 日付 | ファイル |", "|---|---|"]
            for date, path in dated_files[:3]:
                relative_path = path.relative_to(root).as_posix()
                rows.append(f"| {date} | [{relative_path}]({relative_path}) |")
            section.extend([*rows, ""])
        relative_dir = theme_dir.relative_to(root).as_posix()
        section.extend([f"その他のファイル: [{relative_dir}/]({relative_dir}/)", ""])
        sections.extend(section)

    return "\n".join(sections).rstrip()


def build_report_catalog(root: Path) -> str:
    entries = []
    for theme_dir in get_theme_dirs(root):
        for path in sorted(theme_dir.rglob("*.md")):
            match = DATE_PATTERN.search(path.stem)
            if not match:
                continue
            relative_path = path.relative_to(root).as_posix()
            entries.append({
                "date": match.group(0),
                "category": THEME_TITLES.get(theme_dir.name, theme_dir.name),
                "path": relative_path,
                "title": relative_path,
            })

    return json.dumps(entries, ensure_ascii=False, indent=2) + "\n"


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
    catalog_path = root / "data" / "report-index.json"
    catalog = build_report_catalog(root)
    readme_changed = updated != content
    catalog_changed = not catalog_path.exists() or catalog_path.read_text(encoding="utf-8") != catalog
    if not readme_changed and not catalog_changed:
        return False

    if readme_changed:
        readme_path.write_text(updated, encoding="utf-8")
    if catalog_changed:
        catalog_path.parent.mkdir(parents=True, exist_ok=True)
        catalog_path.write_text(catalog, encoding="utf-8")
    return True


if __name__ == "__main__":
    try:
        changed = update_readme(Path(__file__).resolve().parents[1])
    except (OSError, ValueError) as error:
        print(f"README update failed: {error}", file=sys.stderr)
        sys.exit(1)
    print("README updated" if changed else "README already up to date")
