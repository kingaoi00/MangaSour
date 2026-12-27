# Mangakatana package

## Evidence and verified home sections

Checked the public package `baseUrl` [https://mangakatana.com/](https://mangakatana.com/) and `checkUrl` [https://mangakatana.com/latest](https://mangakatana.com/latest) on 2026-12-27. The base page showed current listing cards and public `/genre/<slug>` links for the genres recorded in `home_sections`. The `/latest` page returned manga cards and visibly exposed filters for Genres, Chapters, Order by, and Status (Cancelled, Ongoing, Completed); the filter form also stated bookmarks require login. No login-only bookmarks view is included.

Verified list routes included here: `/` (home), `/latest`, and the exact linked `/genre/<slug>` routes for each genre in `home_sections` (e.g. [Action](https://mangakatana.com/genre/action), [Comedy](https://mangakatana.com/genre/comedy), [Romance](https://mangakatana.com/genre/romance)). The HTML extraction confirmed those links on the public base page.

Pagination URL syntax was not established from the observed pages, so `scrapeHome({section, page})` accepts only page 1; any other page returns an explicit error rather than guessing a URL. Although latest-page filters expose status and ordering controls, their submission parameter encoding was not verifiably observed, so those filters are not advertised as independent home sections. `getHomeSections()` returns exactly the manifest section list.

## Package contents

`mangakatana.js` remains the adapter. `mangakatana-plain.json` carries the same JavaScript verbatim in `js_scrape`; it also includes the evidence-backed top-level `home_sections`. Other scraper operations are unchanged.

Some categories are omitted from this release’s selectable home sections. The adapter retains generic `/genre/<slug>` routing; adding a verified section later requires no code-level blacklist.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
