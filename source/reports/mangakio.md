# Mangakio — الأقسام العامة التي تم التحقق منها

تمت مراجعة المصدر المحدد فقط، `https://mangak.io`، مع استخدام `checkUrl` الوارد في manifest (`https://mangak.io/home`). لا يتضمن هذا التحديث أي مصدر آخر.

## الأقسام العامة المثبتة

- [Latest Updates](https://mangak.io/latest) — صفحة قوائم عامة بعنوان Latest Updates وبها أعمال وفصول حديثة، ورابط More filters إلى `https://mangak.io/search?sort=latest` وعنصر Load More.
- [Trending Manga](https://mangak.io/trending/manga) — قائمة عامة بعنوان Trending Manga، وبها تبويبا Manga وChapters وخيارا Today وThis week.
- [Hot Chapters](https://mangak.io/trending/chapters) — قائمة عامة بعنوان Hot Chapters؛ تؤكد الصفحة تبويبي Manga وChapters وخياري Today وThis week، وتعرض فصولًا وروابطها.
- [Home](https://mangak.io/home) — الصفحة العامة تعرض أقسامًا ضمن الصفحة نفسها منها Popular Updates وNew Manga وRecently Updated. لم تُعامل كمسارات قوائم مستقلة لأن فحص الرابط أثبت تجميعها في صفحة واحدة.

## التنفيذ والقيود

يدعم `scrapeHome(options)` الخيارات `section: "latest"`, `"trending_manga"`, و`"trending_chapters"`، مع الإبقاء على الصفحة الافتراضية `/home`. وتعيد `getHomeSections()` قائمة الأقسام ذاتها الموجودة في `home_sections` بالـmanifest. لا يُستخدم `options.page`: صفحات القوائم تعرض Load More، لكن الرابط/المعامل الذي يجلب الصفحات التالية لم يثبت من HTML العام، لذلك لم نخترع ترقيم صفحات أو endpoint له. كما لم تُضف عناصر الفرز الزمني كأقسام مستقلة لأن روابطها أو معاملات اختيارها لم تُتحقق.

تم فحص `https://mangak.io/search?type=other` وتعرض Browse ومرشحات (Content rating, Type, Genres, Demographic, Status وغيرها) لكن واجهة HTML المستخرجة لا تثبت endpoint/قيمة لكل مرشح بما يكفي لإضافته كقسم مستقل. `https://mangak.io/completed` لم ينتج محتوى قابلًا للاستخراج؛ لم يُسجل كقسم. البحث بـ`keyword` لم يثبت تصفية النتائج. لم يتم تجاوز تسجيل دخول أو CAPTCHA.

أُبقيت وظائف البحث والتفاصيل والفصول والصفحات دون تغيير وظيفي. نص `js_scrape` في manifest مطابق حرفيًا لملف `mangakio.js`.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
