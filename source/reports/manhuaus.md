# manhuaus — تحقق وتوسعة أقسام الصفحة الرئيسية

## بيانات المصدر
- `source_id`: `manhuaus`
- `baseUrl`: https://manhuaus.club
- `checkUrl`: https://manhuaus.club/manga/?m_orderby=trending

## دليل الأقسام العامة (فُحصت الصفحات العامة في 2026-12-27)
- الرئيسية https://manhuaus.club/ تعرض روابط التنقل All وPopular وLatest وNew، ووحدات Popular today وLatest updates وNew Series.
- فهرس All https://manhuaus.club/manga/?m_orderby=trending يعرض ترتيب Latest (`m_orderby=latest`)، Popular (`views`)، Newest (`new-manga`)، A–Z (`alphabet`)، Rating (`rating`)، وحالة Ongoing وCompleted باستخدام `status=ongoing|completed`. عُرضت صفحات مرقمة بصيغة `/manga/page/N/?m_orderby=...`.
- تحقق مباشر من `https://manhuaus.club/manga/?m_orderby=latest` و`https://manhuaus.club/manga/?m_orderby=views` وأظهرا قوائم أعمال عامة وروابط صفحات الترقيم. تحقق من completed عبر `https://manhuaus.club/manga/?m_orderby=trending&status=completed`؛ الصفحة عامة لكن النتيجة وقت الفحص كانت 0 عمل، لذا ثبوت القسم هو وجود الفلتر والرابط لا وجود نتائج.
- صفحة النوع https://manhuaus.club/manga-genre/action/ عرضت قائمة Action ومرشحات الترتيب والحالة، وروابط لأنواع مستقلة. أُدرجت الأنواع الظاهرة في الفهرس فقط، ومساراتها تستخدم `/manga-genre/{slug}/`؛ الترقيم المشاهد للنوع `/manga-genre/action/page/2/`.
- تمت مراجعة HTML المستخرج من الصفحات العامة؛ لم يُحاول تجاوز تسجيل الدخول أو CAPTCHA. لا يتطلب التصفح العام المرصود تسجيل دخول.

## التنفيذ
يحتوي `home_sections` في manifest و`getHomeSections()` في Scraper على الخيارات المتحققة. يقبل `scrapeHome(options)` `section` و`page`؛ عند غياب `section` يحافظ على السلوك السابق بتحميل الصفحة الرئيسية. الأقسام المُحددة تستخدم فقط صيغ الروابط والمعلمات المشاهدة أعلاه. بقية وظائف البحث والتفاصيل والفصول والصفحات لم تتغير. `js_scrape` في JSON هو النص الحرفي الكامل لملف `manhuaus.js`.

## حدود التحقق
الصفحات المعروفة استجابت علنًا وقت الفحص. جرى اختبار مسارات قوائم متعددة بمخرجات محتوى ظاهرة، لكن لم يُشغّل JavaScript داخل بيئة HikariBridge ولا يمكن ضمان تطابق المحدد `.c-tabs-item` مع كل تحديث للموقع؛ لذلك صلاحية استخراج البطاقات الفعلية وقت التشغيل تعتمد على HTML الذي يعيده المصدر. لم تُضف أقسام أو endpoints غير ظاهرة في الصفحات المفحوصة.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
