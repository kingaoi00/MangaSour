# Mangack — تقرير التحقق من أقسام القوائم العامة

## المصدر والنطاق

تم فحص المصدر `mangack` فقط، باستخدام الروابط الواردة في manifest (`baseUrl` و`checkUrl`: https://mangack.com). لم يُضف أي مصدر آخر. أُبقيت وظائف البحث والتفاصيل والفصول والصفحات كما هي، وأضيف فقط دعم الأقسام العامة المثبتة.

## الأدلة والصفحات المثبتة

- https://mangack.com/home/ — يعرض قسم **New Comics** ثم رابط «Show more...» إلى `/newest/`، ويعرض **Latest Chapters** ثم رابط «Show more...» إلى `/updates/`.
- https://mangack.com/newest/ — عنوان الصفحة **Newest Manga** وقائمة فعلية بروابط الأعمال من `/manga/.../`.
- https://mangack.com/updates/ — عنوان الصفحة **Latest Updates** وقائمة فعلية لأعمال مع روابط فصولها.
- الصفحة الرئيسية https://mangack.com/ لم تُثبت منها تبويبات إضافية للفهرس. لا توجد أدلة كافية هنا لإضافة قوائم Popular أو Completed أو تصنيفات/أنواع مستقلة.

الروابط أعلاه صفحات عامة تمت قراءتها دون تسجيل دخول أو تجاوز CAPTCHA. لا تُستنتج معلمات صفحات أو endpoints إضافية من هذه الأدلة.

## التعديل

أضيفت `home_sections` إلى manifest بقسمي `newest` و`latest_updates`. يدعم `scrapeHome(options)` `options.section` بهذين المعرّفين، ويستخدم المسارين المثبتين `/newest/` و`/updates/`. يظل الاستدعاء بلا خيارات كما كان: `https://mangack.com/home`. أضيف `getHomeSections()` ليعيد تعريفات الأقسام ذاتها.

لم يُثبت ترقيم صفحات أو روابط pagination في الصفحات التي فُحصت؛ لذلك لا تُنشأ خيارات page وهمية. يُرفض `page` غير 1 برسالة صريحة، ولا يغيّر `page: 1` المسار. الأقسام الأخرى غير مثبتة ولم تُضف.

## التحقق

`node --check mangack.js` وقراءة JSON صالحة. تم التحقق آليًا من أن قيمة `js_scrape` تطابق نص `mangack.js` حرفيًا. لم يُختبر التنفيذ ضمن تطبيق Hikari أو `HikariBridge` الفعلي.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
