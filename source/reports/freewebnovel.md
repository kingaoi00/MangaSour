# FreeWebNovel — تقرير أقسام الصفحة الرئيسية

## المصدر والروابط
- `source_id`: `freewebnovel`
- `baseUrl`: https://freewebnovel.com
- `checkUrl`: https://freewebnovel.com/sort/most-popular

## الأدلة العامة التي تم فحصها
روابط القوائم والتسميات ظهرت في الصفحة الرئيسية https://freewebnovel.com . وتم فحص صفحات القوائم علنًا دون تسجيل دخول أو تجاوز CAPTCHA:

- Latest Novels: https://freewebnovel.com/sort/latest-novel — عنوان الصفحة وقائمة الأعمال ظهرا.
- Latest Release: https://freewebnovel.com/sort/latest-release — ظهر عنوان Latest Release Novels وقائمة الروايات.
- Most Popular: https://freewebnovel.com/sort/most-popular — عنوان Most Popular Novels وروابط الروايات، كما ظهر رابط COMPLETED.
- Completed Novels: https://freewebnovel.com/sort/completed-novel — ظهر عنوان Completed Novels وقائمة أعمال مكتملة.
- Latest Release — English Novel: https://freewebnovel.com/sort/latest-release/english-novel — ظهرت صفحة Latest Release Novels مع روابط English Novel.
- Latest Release — Chinese Novel: https://freewebnovel.com/sort/latest-release/chinese-novel — ظهرت قائمة Latest Chinese Novels.
- Most Popular — Completed: https://freewebnovel.com/sort/most-popular/completed — ظهرت صفحة List of Completed Most Popular Novels.

صفحة الموقع الرئيسية تعرض أيضًا أجناسًا (Genres) منفصلة وروابطها من نمط `/genre/{name}`، لكن لم تُفحص صفحات كل جنس كقائمة مستقلة في هذه المهمة؛ لذلك لم تُدرج كأقسام scrapeHome مؤكدة. لم تُثبت صيغة ترقيم عامة في الأدلة المستخرجة. `scrapeHome({page:n})` لا يخمن query parameter أو URL: للصفحات بعد الأولى يتبع فقط رابط ترقيم مطابقًا ظاهرًا في HTML للقائمة، وإلا يعيد خطأ واضحًا. لذلك لا تُدّعى قابلية الترقيم دون وجود رابط فعلي.

## التنفيذ
أُضيفت `home_sections` top-level إلى manifest، وأضيفت `getHomeSections()` إلى كائن `Scraper`. يدعم `scrapeHome(options)` الأقسام السبعة المثبتة، مع الحفاظ على السلوك الافتراضي الحالي (`popular`). بقيت وظائف البحث والتفاصيل والفصول والصفحات كما كانت. نص `js_scrape` في manifest مولّد مباشرة من ملف JS حرفيًا.

## حدود التحقق
تم التحقق من صفحات عامة بواسطة استخراج الويب. لا يثبت ذلك أن طلبات HTTP الخام من بيئة التطبيق ستنجح؛ التقرير السابق في الحزمة أفاد باستجابة 403 لطلبات HTTP الخام. لم تتم محاولة تجاوز الحظر أو CAPTCHA أو تسجيل الدخول. صيغة الصفحات اللاحقة لم تثبت، لذا تُستخدم روابط ترقيم ظاهرة فقط إن وجدت. لم تُختبر محددات DOM ضد بيئة التطبيق.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
