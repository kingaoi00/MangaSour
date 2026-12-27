# wuxiaworld — تقرير التحقق وإعادة البناء

## النطاق والحالة
- `source_id`: `wuxiaworld`؛ `baseUrl`: https://wuxiaworld.site؛ `checkUrl`: https://wuxiaworld.site/novels-list?sortBy=rating&sortOrder=desc.
- مصدر واحد فقط: موقع wuxiaworld.site. صفحات عامة تم جلبها دون تسجيل دخول؛ لم تظهر مطالبة تسجيل دخول أو CAPTCHA في الصفحات المفحوصة.

## أقسام قوائم الأعمال المثبتة
1. **All Novels** — https://wuxiaworld.site/novels-list (الرابط ظاهر في التنقل؛ صفحة الفهرس تعرض 5,257 رواية ومرشحات مسماة Genre, Status, Origin, Type, Chapters, Rating, Tags. قيم المرشحات أو endpoints منفصلة غير مدعاة لأنها لم تُستخرج كروابط/قيم مثبتة).
2. **Popular Right Now** — https://wuxiaworld.site/novels-list?sortBy=rating&sortOrder=desc (مرتبط صراحة من الصفحة الرئيسية تحت عنوان Popular Right Now).
3. **Latest Releases** — https://wuxiaworld.site/novels-list?sortBy=createdAt&sortOrder=desc (مرتبط صراحة من الصفحة الرئيسية تحت عنوان Latest Releases).
4. **Weekly Rankings** — https://wuxiaworld.site/novels-list?sortBy=rating&sortOrder=desc (عنوان منفصل ظاهر على الرئيسية، ورابطه يطابق رابط popular؛ لذلك لا نخترع معاملًا مختلفًا).
5. **Latest Chapter Updates** — https://wuxiaworld.site/latest-updates (رابط Updates ظاهر بالتنقل، والصفحة العامة تعرض عنوان Latest Chapter Updates و240 رواية ذات تحديثات حديثة).

صفحة الفهرس ذات الترتيب المتحقق تعرض روابط صفحات مثل `?sortBy=rating&sortOrder=desc&page=2` و`page=3`؛ يدعم adapter `options.page` على الأقسام التي تقبل URL فهرس الروايات. لم يُثبت دعم pagination لـ `/latest-updates` لذلك لا يضيف الكود معامل صفحة له. لم نضف قوائم مستقلة لـ Completed أو أنواع/تصنيفات مفردة: أسماء المرشحات ظهرت، لكن قيم الاختيار وروابطها لم تثبت.

## التنفيذ
`wuxiaworld.js` يحافظ على `scrapeHome()` الافتراضي كما كان (الرئيسية `/`)، ويقبل `scrapeHome({section, page})` للأقسام المثبتة، ويعرض `getHomeSections()` القائمة نفسها الموجودة في top-level `home_sections` بالـmanifest. بقيت وظائف البحث والتفاصيل والفصول والصفحات دون تغيير. تمت مطابقة `js_scrape` حرفيًا مع ملف JS.

## الأدلة والقيود
- الرئيسية: https://wuxiaworld.site/ — روابط All Novels وUpdates، وعناوين Popular Right Now وLatest Releases وWeekly Rankings وروابطها الدقيقة.
- الفهرس: https://wuxiaworld.site/novels-list?sortBy=rating&sortOrder=desc — فلاتر التصفح وصفحات pagination؛ لا تُعد أسماء الفلاتر وحدها دليلًا على قيم أو endpoints لكل خيار.
- صفحة التحديثات: https://wuxiaworld.site/latest-updates — قائمة عامة بعنوان Latest Chapter Updates.
- المصدر المستخدم هو `wuxiaworld.site` كما في الحزمة، لا نطاق آخر يحمل اسمًا مشابهًا. قد تتغير واجهة الموقع لاحقًا.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
