# Arenascans: فحص وتنفيذ

## بيانات المصدر
المصدر `arenascans`، `baseUrl=https://arenascan.com`، و`checkUrl=https://arenascan.com/manga/?order=popular`. التحديث يخص حزمة المصدر فقط؛ لم يُعدّل التطبيق.

## أدلة الأقسام العامة
تمت معاينة الصفحة الرئيسية العامة https://arenascan.com/، وظهرت فيها روابط «View All» لهذه القوائم: 

- **Popular Today** — الرابط المرئي يقود إلى https://arenascan.com/manga/ ؛ مسار الفرز المتحقق من `checkUrl` هو https://arenascan.com/manga/?order=popular.
- **New Series** — https://arenascan.com/manga/?order=latest (الرابط الظاهر تحت عنوان القائمة).
- **Latest Update** — https://arenascan.com/manga/?order=update (الرابط الظاهر تحت عنوان القائمة).
- **Completed Series** — https://arenascan.com/manga/?status=completed&order=update (الرابط الظاهر تحت عنوان القائمة).

كما فُحصت صفحة Comics https://arenascan.com/manga/?order=popular؛ ظهرت مرشحات Status وType وGenres، وقائمة أصناف/أنواع مصنفة. لم تُنشأ تبويبات منفصلة لكل مرشح، إذ لم يثبت وجود قوائم رئيسية مستقلة بهذه الأصناف ولا استُعملت معاملات غير ظاهرة/غير متحققة.

## التنفيذ
`arenascans.js` يحافظ على `scrapeHome()` الافتراضي (الصفحة الرئيسية) وبقية وظائف البحث والتفاصيل والفصول والصفحات كما كانت. أضيف اختيار `options.section` للأقسام الأربعة أعلاه و`getHomeSections()` المطابقة لمصفوفة `home_sections` في manifest. يقبل `options.page` القيمة 1؛ أما الصفحات الأعلى فلا تُطلب لأن رابط/نمط pagination لم يمكن إثباته من الصفحات العامة التي فُحصت. الأقسام غير المعروفة تُرفض بوضوح.

تمت مزامنة `js_scrape` حرفيًا مع نص `arenascans.js`. لا توجد محاولة لتجاوز تسجيل الدخول أو CAPTCHA؛ لم تظهر حاجة إليهما أثناء التحقق المذكور. لم تُضف مصادر أخرى.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
