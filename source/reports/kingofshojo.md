# kingofshojo — التحقق والتنفيذ
## تعريف المصدر
- `baseUrl`: https://kingofshojo.com
- `checkUrl`: https://kingofshojo.com/manga
- المصدر المرفق يحوي adapter مستقلًا (`kingofshojo.js`)؛ حُدث داخل الحزمة فقط، دون تعديل التطبيق.

## أدلة التحقق العام
عاينت الصفحات بتاريخ 2026-12-27 دون تسجيل دخول أو تجاوز CAPTCHA:
- https://kingofshojo.com/manga/ — صفحة Manga Lists عامة. تعرض نموذج تصفية GET إلى `/manga/`؛ حقول radio موثقة: `status` بقيم فارغة/`ongoing`/`completed`/`hiatus`، و`type` بقيم فارغة/`manga`/`manhwa`/`manhua`/`comic`/`novel`، و`order` بقيم فارغة/`title`/`titlereverse`/`update`/`latest`/`popular`. تتضمن القائمة بطاقات عناوين.
- https://kingofshojo.com/manga/page/2/ — استجابة عامة 200؛ العنوان يحدد Page 2، والبطاقات موجودة.
- اختُبرت علنًا عناوين `/manga/?status=completed` و`/manga/?type=manga` و`/manga/?order=popular`، وكلها أعادت صفحة قائمة وبطاقات (HTTP 200).
- https://kingofshojo.com/genres/manga/ — رابط تصنيف مباشر ظاهر ضمن روابط الموقع العامة؛ أضيف هذا التصنيف المفرد كمسار مثبت، وليس تخمينًا لتصنيفات غير مفحوصة.
- الصفحة الرئيسية https://kingofshojo.com تعرض أقسام الصفحة الرئيسية “Popular Today” و“Latest Update” و“Recommendation” و“Popular Series”، لكنها ليست صفحات قوائم مستقلة موثقة كمسارات؛ لذلك لم تُضاف كتَبويبات قابلة للاستخراج.

## الأقسام المدعومة
`home_sections` في manifest يعكس خيارات نموذج التصفية المرصودة: الحالة (Ongoing/Completed/Hiatus)، النوع (Manga/Manhwa/Manhua/Comic/Novel)، والترتيب (A–Z/Z–A/Recently updated/Recently added/Popular)، إضافة إلى القائمة الافتراضية وتصنيف Manga. الأقسام تستخدم `options.section` بمعرّفات ثابتة؛ `options.page` يمرر رقم الصفحة. تبويب `all` يحافظ على السلوك الافتراضي السابق، والاستدعاء الرقمي القديم لـ `scrapeHome(page)` يظل مقبولًا.

لم تُدرج كل قيم genres لأن النموذج يحتوي قائمة طويلة من معرفات تصنيف غير مناسبة للتحويل إلى slugs دون تحقق لكل تصنيف. لم تُخترع endpoints إضافية.

## ما نُفذ
- أضيف `getHomeSections()` إلى `Scraper` لإرجاع مصفوفة الأقسام نفسها الموجودة في manifest.
- يدعم `scrapeHome(options)` خيارات القسم والصفحة باستخدام مفاتيح/قيم النموذج المرصودة ومسار الترقيم المرصود، مع الإبقاء على السلوك الافتراضي.
- بقيت وظائف البحث والتفاصيل والفصول والصفحات كما كانت.
- `js_scrape` في manifest نُسخ حرفيًا من ملف JS.

## القيود
التحقق لقطة عامة في تاريخ الفحص ولا يضمن استمرار سلوك الموقع مستقبلًا. لم يُختبر إرسال كل قيمة من radio منفردة، لكن أسماء الحقول وخياراتها مأخوذة مباشرة من النموذج العام، واختُبرت عينات من query params. لا يتجاوز السكريبر تسجيل الدخول أو CAPTCHA.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
