# mangafree — public listing section verification

## Source and verification
The package's configured `baseUrl` and `checkUrl` are both `https://mangafree.info`. A direct public GET to that URL returned HTTP 200 and resolved to `https://eggplants.net/`. The public homepage was reviewed at both `https://mangafree.info/` and `https://eggplants.net/` on 2026-12-27; both displayed the same page.

## Verified home sections
The homepage HTML visibly contains distinct lists headed **LATEST MANGA UPDATES**, **NEW MANGA UPDATES**, and **HOT MANGA UPDATES**. The latter two are separate widgets whose observed element IDs are `manga-popular-slider-12` and `manga-popular-slider-10`; the latest list is the page listing. The homepage also links “Here for more Popular Manga” to `https://eggplants.net/manga/?m_orderby=trending`, whose public page title is “Manga Archive - EGGPLANTSMANGA” and heading is “All Mangas”. These are the only sections exposed in `home_sections`.

- Latest Manga Updates: `https://eggplants.net/`
- New Manga Updates: `https://eggplants.net/` (homepage widget `#manga-popular-slider-12`)
- Hot Manga Updates: `https://eggplants.net/` (homepage widget `#manga-popular-slider-10`)
- Popular Manga: `https://eggplants.net/manga/?m_orderby=trending`

The adapter accepts `scrapeHome({section: "latest"|"new_updates"|"hot_updates"|"popular"})`; its no-argument default remains the existing homepage listing. It exposes `getHomeSections()` with the same section definitions as the manifest. No pagination URL/parameter was verified, so pages beyond the default are not fabricated; `page > 1` returns an explicit failure. Completed-only, genre/type filters, and other archive tabs were not established by the inspected public page and were not added.

## Other adapter behavior
Search, details, chapters, and reader-page scraping remain as in the package's prior adapter. No login or CAPTCHA bypass was attempted. The manifest `js_scrape` field is generated from the adapter text and matches it byte-for-byte.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
