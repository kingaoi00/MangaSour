#!/usr/bin/env python3
"""Rebuild readable Hikari source packages, tabs, and one master archive."""
from __future__ import annotations

import argparse
import csv
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFERRED_IDS = {"witanime"}
BRIDGE_MARKER = "/* HIKARI_QUERY_BRIDGE_V1 */"
BRIDGE = r'''/* HIKARI_QUERY_BRIDGE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper ||
      typeof Scraper.scrapeHome !== "function" ||
      Scraper.__hikariQueryBridgeWrapped) return;

  var originalScrapeHome = Scraper.scrapeHome;
  Scraper.scrapeHome = function (options, cookies, userAgent) {
    if (options && typeof options === "object" &&
        typeof options.query === "string") {
      var incoming = options;
      var queryOptions = {};
      var parsed = null;
      try { parsed = JSON.parse(incoming.query); } catch (ignored) {}

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        queryOptions = parsed;
      } else {
        queryOptions.section = incoming.query;
      }

      for (var key in incoming) {
        if (Object.prototype.hasOwnProperty.call(incoming, key) && key !== "query") {
          queryOptions[key] = incoming[key];
        }
      }
      options = queryOptions;
    }
    return originalScrapeHome.call(this, options, cookies, userAgent);
  };
  Scraper.__hikariQueryBridgeWrapped = true;
})();
'''

LABELS = {
    "home": "الرئيسية", "latest": "الأحدث", "latest_update": "آخر التحديثات",
    "latest_updates": "آخر التحديثات", "new": "الجديد", "newest": "الأحدث",
    "updated": "آخر التحديثات", "recent": "المضاف حديثاً", "added": "أضيف حديثاً",
    "popular": "الأكثر شعبية", "trending": "الرائج", "views": "الأكثر مشاهدة",
    "rating": "الأعلى تقييماً", "completed": "مكتملة", "complete": "مكتملة",
    "ongoing": "مستمرة", "hiatus": "متوقفة مؤقتاً", "title": "أبجدياً",
    "alphabet": "أبجدياً", "all": "الكل", "manga": "مانجا", "manhwa": "مانهوا",
    "manhua": "مانها", "webtoon": "ويب تون", "comic": "قصص مصورة",
    "novel": "روايات", "genre_comedy": "كوميديا", "latest_novels": "أحدث الروايات",
    "latest_release": "آخر الإصدارات", "completed_novels": "روايات مكتملة",
}

METADATA_KEYS = {"label", "title", "id", "source_url", "scrape_mode", "url"}


def clean_options(value: object, fallback_section: str) -> dict:
    if isinstance(value, dict):
        cleaned = {k: v for k, v in value.items() if k not in METADATA_KEYS}
        return cleaned or {"section": fallback_section}
    if isinstance(value, str) and value:
        return {"section": value}
    return {"section": fallback_section}


def human_label(value: object) -> str:
    key = str(value or "").strip()
    if not key:
        return "الرئيسية"
    if key.lower() in LABELS:
        return LABELS[key.lower()]
    if key.lower().startswith("genre_"):
        key = key[6:]
    return key.replace("_", " ").replace("-", " ").strip().title()


def build_tabs(manifest: dict, has_adapter: bool) -> list[dict]:
    if not has_adapter:
        return []
    tabs: list[dict] = []
    for section in manifest.get("home_sections") or []:
        if not isinstance(section, dict):
            continue
        section_id = str(section.get("id") or "home")
        label = str(section.get("label") or human_label(section_id))
        options = section.get("options")
        options_list = options if isinstance(options, list) else [options]
        if not options_list or options_list == [None]:
            options_list = [{"section": section_id}]
        for option in options_list:
            query_options = clean_options(option, section_id)
            option_label = option.get("label") if isinstance(option, dict) else None
            if option_label:
                title = str(option_label)
            elif isinstance(options, list):
                detail = human_label(query_options.get("section") or section_id)
                title = label + " — " + detail if label else detail
            else:
                title = label
            tab = {
                "title": title,
                "query": json.dumps(query_options, ensure_ascii=False, separators=(",", ":")),
            }
            source_url = section.get("source_url")
            if isinstance(source_url, str) and source_url.strip():
                tab["url"] = source_url.strip()
            tabs.append(tab)
    if not tabs:
        tabs.append({"title": "الرئيسية", "query": "{}"})
    return tabs


def add_query_bridge(source: str) -> str:
    if BRIDGE_MARKER in source:
        return source
    return source.rstrip() + "\n\n" + BRIDGE


def append_report_note(report: str, has_adapter: bool) -> str:
    marker = "## ملاحظة عقد Hikari (نسخة التبويبات)"
    if marker in report:
        return report
    if has_adapter:
        note = (
            "\n\n" + marker + "\n"
            "يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي "
            "`scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة "
            "جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل "
            "`home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. "
            "حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.\n"
        )
    else:
        note = (
            "\n\n" + marker + "\n"
            "لا يوجد JavaScript قابل للتشغيل في هذه الحزمة، لذا `tabs` فارغة و`home_sections` "
            "تبقى بيانات وصفية فقط حتى يتوفر adapter قابل للتحقق. غياب JavaScript يصف ملفات هذه الحزمة، "
            "ولا يعني أن الموقع متوقف أو غير متاح؛ ونتائج HTTP في سجل الرصد تخص بيئة الفحص فقط.\n"
        )
    return report.rstrip() + note


def normalize_archive_status(manifest: dict, has_adapter: bool) -> None:
    """Keep archive-content status distinct from website reachability."""
    if manifest.get("status") == "blocked":
        manifest["status"] = "adapter-present" if has_adapter else "no-adapter-in-archive"


def read_live_checks(path: Path) -> dict[str, dict]:
    result: dict[str, dict] = {}
    if not path.exists():
        return result
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            result[row.get("source_id", "")] = row
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--master", type=Path, default=ROOT / "hikari-private-sources-master.zip")
    args = parser.parse_args()

    adapters = ROOT / "adapters"
    manifests = ROOT / "manifests"
    reports = ROOT / "reports"
    packages = ROOT / "packages"
    for directory in (adapters, manifests, reports, packages):
        directory.mkdir(parents=True, exist_ok=True)
    checks = read_live_checks(ROOT / "SITE-CHECKS.csv")
    manifest_paths = sorted(manifests.glob("*-plain.json"))
    if not manifest_paths:
        raise SystemExit("No *-plain.json manifests found")

    built: list[tuple[str, Path, dict, bool, list[dict]]] = []
    all_tabs: list[tuple[str, dict]] = []
    for manifest_path in manifest_paths:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        source_id = str(manifest.get("server_id", "")).strip()
        if not source_id:
            raise SystemExit(f"Missing server_id in {manifest_path.name}")
        if source_id in DEFERRED_IDS:
            continue

        js_path = adapters / f"{source_id}.js"
        report_path = reports / f"{source_id}.md"
        has_adapter = js_path.exists()
        normalize_archive_status(manifest, has_adapter)
        if has_adapter:
            source = js_path.read_text(encoding="utf-8")
            embedded = manifest.get("js_scrape", "")
            if not embedded:
                raise SystemExit(f"Manifest has no readable js_scrape: {manifest_path.name}")
            if embedded != source and BRIDGE_MARKER not in source:
                raise SystemExit(f"Standalone JS differs from manifest: {source_id}")
            source = add_query_bridge(source)
            js_path.write_text(source, encoding="utf-8")
            manifest["js_scrape"] = source
        elif manifest.get("js_scrape"):
            raise SystemExit(f"Manifest embeds JS but standalone file is missing: {source_id}")

        tabs = build_tabs(manifest, has_adapter)
        manifest["tabs"] = tabs
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        report = report_path.read_text(encoding="utf-8") if report_path.exists() else f"# {source_id}\n\nلا يوجد تقرير لهذا المصدر.\n"
        report = append_report_note(report, has_adapter)
        report_path.write_text(report, encoding="utf-8")

        package_path = packages / f"{source_id}.zip"
        with zipfile.ZipFile(package_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            if has_adapter:
                archive.write(js_path, f"{source_id}/{js_path.name}")
            archive.write(manifest_path, f"{source_id}/{manifest_path.name}")
            archive.write(report_path, f"{source_id}/README.md")
        built.append((source_id, package_path, manifest, has_adapter, tabs))
        all_tabs.extend((source_id, tab) for tab in tabs)

    index_path = ROOT / "INDEX.csv"
    with index_path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow([
            "source_id", "baseUrl", "checkUrl", "status", "adapter", "manifest",
            "report", "package_zip", "tabs_count", "live_base_status", "live_base_class",
            "live_check_status", "live_check_class",
        ])
        for source_id, _, manifest, has_adapter, tabs in built:
            links = manifest.get("links") or {}
            live = checks.get(source_id, {})
            writer.writerow([
                source_id, links.get("baseUrl", ""), links.get("checkUrl", ""),
                manifest.get("status", "plain-source" if has_adapter else "no-adapter-in-archive"),
                f"adapters/{source_id}.js" if has_adapter else "",
                f"manifests/{source_id}-plain.json", f"reports/{source_id}.md",
                f"packages/{source_id}.zip", len(tabs),
                live.get("base_http_status", ""), live.get("base_class", ""),
                live.get("check_http_status", ""), live.get("check_class", ""),
            ])

    tabs_path = ROOT / "HIKARI-TABS.csv"
    with tabs_path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["source_id", "title", "query", "url"])
        for source_id, tab in all_tabs:
            writer.writerow([source_id, tab.get("title", ""), tab.get("query", ""), tab.get("url", "")])

    master = args.master.resolve()
    master.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(master, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        root_files = [
            ROOT / "README.md", ROOT / "STANDARD.md", index_path,
            ROOT / "HOME-SECTIONS.csv", tabs_path, ROOT / "SITE-CHECKS.csv",
            ROOT / "templates" / "adapter-template.js", ROOT / "tools" / "build_archives.py",
        ]
        for path in root_files:
            if path.exists():
                archive.write(path, path.relative_to(ROOT).as_posix())
        for source_id, package_path, manifest, has_adapter, _ in built:
            archive.write(package_path, f"packages/{package_path.name}")
            manifest_path = manifests / f"{source_id}-plain.json"
            report_path = reports / f"{source_id}.md"
            archive.write(manifest_path, f"manifests/{manifest_path.name}")
            archive.write(report_path, f"reports/{report_path.name}")
            if has_adapter:
                js_path = adapters / f"{source_id}.js"
                archive.write(js_path, f"adapters/{js_path.name}")

    print(f"Built {len(built)} package ZIPs; {sum(len(t) for _, _, _, _, t in built)} Hikari tabs; master: {master}")


if __name__ == "__main__":
    main()
