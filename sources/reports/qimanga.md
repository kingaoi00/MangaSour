# qimanga — أدلة أقسام الصفحة الرئيسية

- `source_id`: `qimanga`
- `baseUrl`: https://qimanga.com
- `checkUrl`: https://api.qimanga.com/api/v1/series?page=1

## أقسام عامة ثبتت

- [Browse](https://qimanga.com/browse): صفحة فهرس عامة تعرض إجمالي السلاسل وخيارات الترتيب Latest / Popular / Newest / A–Z. لم تُضف خيارات الترتيب كأقسام لأن عناوين/معلمات روابطها لم تثبت في الصفحات المفحوصة.
- [Manga](https://qimanga.com/browse?type=MANGA): الصفحة العامة تعرض 158 سلسلة وتحدد المرشح النشط Manga؛ أُضيفت كقسم `type-manga` ويستخدم تنفيذها الصفحة العامة عبر HTML.
- [Completed](https://qimanga.com/browse?status=COMPLETED): الصفحة العامة تصرح بوجود 136 عملًا مكتملًا؛ أُضيفت كقسم `status-completed` ويستخدم تنفيذها الصفحة العامة عبر HTML.
- الصفحة الرئيسية [qimanga.com](https://qimanga.com) تعرض أيضًا `Popular Today` و`Latest Updates` وروابط تصنيف مثل [Action](https://qimanga.com/genres/action) ورابط `View All` إلى `/browse`. لم تثبت صيغة تصفح مستقلة لقائمتي الشعبية والأحدث في واجهة الفهرس المرصودة، لذلك لم ننشئ endpoints أو أقسامًا لهما.

## التنفيذ والقيود

`getHomeSections()` يعيد قائمة التبويبات نفسها التي في top-level `home_sections`. `scrapeHome()` يبقي السلوك الافتراضي الحالي على API `/series?page=1`؛ عند اختيار الأقسام المثبتة يستعمل صفحات `/browse` العامة ذات معاملات `type=MANGA` أو `status=COMPLETED` ويستخرج روابط السلاسل من HTML. معامل الصفحة الاختياري يمرر كـ `page` للصفحات العامة، لكن لم يُتحقق من وجود صفحات لاحقة للمسارات المفلترة.

لم تتم محاولة تسجيل دخول أو تجاوز CAPTCHA/الحجب. فحص API العام أظهر بيانات سلسلة مباشرة، بينما لا يثبت ذلك وجود معاملات تصنيف API؛ لذلك لم نخترع معاملات API. عمليات التفاصيل والفصول والصفحات والبحث بقيت كما كانت. `js_scrape` في manifest مطابق حرفيًا لنص `qimanga.js`.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
