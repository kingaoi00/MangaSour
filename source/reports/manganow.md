# MangaNow (manganow) — تحديث أقسام الصفحة الرئيسية

## الروابط والفحص العام
- `baseUrl` و`checkUrl`: https://manganow.to
- الصفحة الرئيسية التعريفية: https://manganow.to/ (استجابة عامة). صفحة القوائم الفعلية: https://manganow.to/home.
- فُحصت صفحات القوائم العامة بتاريخ 2026-12-27 عبر طلبات HTTP عامة دون تسجيل دخول أو تجاوز CAPTCHA.

## الأقسام التي ثبتت
- صفحة `/home` تحتوي عناوين أقسام فعلية: Trending وRecommended وLatest Updates وMost Viewed وCompleted. أظهر HTML العام حاويات `<section>` لكل قسم، وبطاقات `a.manga-poster` ضمنها؛ يتعامل adapter مع العناصر بحسب عنوان القسم في الصفحة.
- قوائم عامة منفصلة: [Latest Updated](https://manganow.to/latest-updated)، [New Release](https://manganow.to/new-release)، [Most Viewed](https://manganow.to/most-viewed)، و[Completed](https://manganow.to/status/completed). ظهرت قوائم عمل في صفحاتها.
- صفحات الأنواع المتحققة: [Manga](https://manganow.to/type/manga)، [Manhua](https://manganow.to/type/manhua)، [Manhwa](https://manganow.to/type/manhwa)، [Oel](https://manganow.to/type/oel)، [Web-comic](https://manganow.to/type/web-comic)، [Webtoon](https://manganow.to/type/webtoon). استجابت كل صفحة عامة بعناوين الأنواع وبطاقات/قوائم الأعمال.
- تأكد نمط ترقيم الصفحات من روابط HTML الفعلية `?page=2` وما بعدها في `/latest-updated` و`/new-release` و`/most-viewed` و`/status/completed` و`/type/manga` و`/type/manhua` و`/type/manhwa`. يدعم `scrapeHome({section, page})` هذه المسارات فقط، ويرفض رقم صفحة غير 1 في بقية المسارات لأن pagination لم يظهر بها في الفحص.
- نوعيات الترتيب داخل `/type/oel` تعرض روابط `sort=default`, `sort=latest-updated`, `sort=score`, `sort=name-az`, `sort=release-date`, `sort=most-viewed`؛ لم تُضف كأقسام مستقلة، إذ إنها خيارات فرز وليست أقسام قوائم مستقلة.

## حدود التحقق
لم ندرج روابط الأنواع الفرعية/الأنواع التصنيفية (genre) كأقسام للواجهة: ظهرت روابطها في القوائم، لكن لم يتم التحقق من قوائم كل تصنيف منفردًا. لم تُضف مسارات غير مثبتة. لم يتطلب التحقق تسجيل دخول أو CAPTCHA، ولم تتم محاولة تجاوز أي حماية.

## التنفيذ والتحقق
- بقيت وظائف البحث والتفاصيل والفصول والصفحات كما كانت؛ أضيف دعم `section` و`page` إلى `scrapeHome(options)` و`getHomeSections()` ليرجع قائمة manifest نفسها.
- `manganow-plain.json` يحتوي مصفوفة top-level `home_sections`، و`js_scrape` مطابق حرفيًا لنص `manganow.js`.
- التحقق: `node --check manganow.js` وقراءة JSON والتحقق من تطابق النص أُجريت قبل بناء الحزمة.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
