# lagoonscans — فحص الأقسام وتحديث الحزمة

## الصفحات العامة التي جرى التحقق منها

- [الصفحة الرئيسية](https://lagoonscans.com/) تعرض قسم **Popular Today** وقسم **Latest Update**؛ رابط «View All» لقسم Latest Update هو [https://lagoonscans.com/manga/?order=update](https://lagoonscans.com/manga/?order=update).
- [فهرس Popular](https://lagoonscans.com/manga/?order=popular) يعرض قائمة Manga Lists وروابط أعمال عامة.
- رابط Latest Update أعلاه جُلب مباشرةً وأعاد قائمة عناوين عامة، متسقة مع عناصر Latest Update الظاهرة في الرئيسية. تم لذلك اعتماد القسمين `popular` و`latest` فقط.
- تظهر في صفحة Manga Lists عناصر Genre وStatus وType وOrder by، لكن الاستخراج العام لم يكشف خيارات كل قائمة أو معلمات URL مؤكدة لها؛ لم تُنشأ أقسام مستقلة أو مرشحات تخمينية.
- لا يوجد دليل متحقق على ترقيم صفحات، لذا لم يُضف سلوك `page`. تمرير `options.page` لا يغير الطلب.

## التغيير

أضيف `home_sections` إلى manifest و`getHomeSections()` إلى Scraper. `scrapeHome(options)` يستعمل المسارين المرصودين فقط: `section: "popular"` لعنوان `/manga/?order=popular` و`section: "latest"` لعنوان `/manga/?order=update`. الاستدعاء بلا خيارات يحافظ على سلوكه السابق ويقرأ الصفحة الرئيسية. بقيت وظائف البحث والتفاصيل والفصول والصفحات كما كانت. نص `js_scrape` في manifest مطابق حرفيًا لملف JavaScript.

## القيود والتحقق

التحقق اعتمد على صفحات HTML عامة مستخرجة، دون تسجيل دخول أو تجاوز CAPTCHA. اختلاف نص «Order by Default» الظاهر في صفحة الفهرس عن تباين نتائج القائمتين يجعلنا لا ندّعي صحة باقي خيارات الفرز. لا يمكن إثبات خيارات Genre/Status/Type أو الترقيم من الأدلة المتاحة.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
