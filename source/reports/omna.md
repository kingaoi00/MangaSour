# omna — onma.me

## بيانات الجرد
- `source_id`: `omna`
- `baseUrl`: https://onma.me
- `checkUrl`: https://onma.me/manga-list
- التصنيف في inventory: محتوى مصوّر: مانغا/مانهوا/كوميكس (ثقة عالية).

## الأدلة التي فُحصت مباشرة
- https://onma.me/ — الصفحة العامة تعرض آخر الأعمال والفصول وروابطها.
- https://onma.me/manga-list — فهرس أبجدي؛ تظهر لكل عمل بطاقة مرتبطة بـ`/manga/{slug}` مع غلاف وبيانات تقييم/زيارات ونوع/وسوم ورابط آخر فصل. في HTML ظهر غلاف داخل `.chapter-container` و`a.thumbnail`.
- https://onma.me/search?q=akame — استجابة JSON صالحة تتضمن `suggestions` وعناصر `value` و`data`. كود الموقع نفسه يربط `autocomplete` بنقطة `/search` ويستخدم `data` لتكوين `/manga/SELECTION`.
- https://onma.me/manga/akame-ga-kill — صفحة تفاصيل عامة بها عنوان ووصف وبيانات العمل وقائمة الفصول بروابط `/manga/{slug}/{chapter}`. وصف الصفحة متاح كذلك في `meta[name=description]`.
- https://onma.me/manga/akame-ga-kill/78 — فصل عام يحوي صورًا عبر `img[data-src]`؛ عنوان الصورة في `alt` ومسار الصور الظاهر `/uploads/manga/{slug}/chapters/{chapter}/...`.
- https://onma.me/robots.txt — يسمح عمومًا بـ`/` لكنه يعلن `Disallow: /search` و`/download` و`/filterList` وغيرها. لم يُستخدم مسار download أو أي وسيلة لتجاوز التحكم. endpoint البحث استُعلم منه مرة واحدة لأنه نقطة عامة مرتبطة صراحةً بحقل autocomplete في المصدر، لكن توجيه robots مذكور كقيد احترامًا لتوجيهات الموقع.
- https://www.onma.me/sitemap.xml — sitemap index عام ومتاح.

## التنفيذ
أُنشئ `adapters/omna.js` كسكريبر JavaScript مستقل بلا imports أو تشفير. يعتمد على `window.HikariBridge.nativeHttpGet(url, headersJson)` و`DOMParser` لصفحات HTML و`JSON.parse` لاستجابة البحث. الواجهة المصدّرة: `scrapeHome`, `scrapeSearch`, `scrapeDetails`, `scrapeChapters`, `scrapePages`. جميع النتائج تبين `contentType: "image"`. شُغّل `node --check` بنجاح.

الـmanifest في `manifests/omna-plain.json` يضم `server_id`, `version`, `file_name`, `links` و`js_scrape` كاملًا نصًا واضحًا. هذا manifest غير مشفر ولا يوجد ادعاء بقبوله من التطبيق إذا كان التطبيق يتطلب حمولة مشفرة.

## القيود/التحفظات
- لم يُنفّذ السكريبر داخل HikariBridge؛ فحص Node هنا نحوي فقط، لذلك يلزم التحقق من شكل استجابة nativeHttpGet عند التكامل.
- البحث المرئي يُرجع JSON من suggestions؛ محتوى العينة المعادة بدا قائمة اقتراحات واسعة لا ضمانًا بتصفية الخادم حسب النص. الكود يمرر الاستعلام في `q` كما يفعل عنوان النقطة.
- لم تُستدعَ مسارات الحظر في robots.txt لتفادي download أو filterList، ولم تُتجاوز CAPTCHA/تسجيل دخول/قيود وصول.
- التحقق من صور الفصول اقتصر على الصفحة العامة المذكورة؛ لم تُنزّل الصور.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
