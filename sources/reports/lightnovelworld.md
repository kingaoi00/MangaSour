# LightNovelWorld — الأقسام العامة المثبتة

## نطاق التحقق
المصدر الوحيد هو LightNovelWorld، بالاعتماد على الروابط المسجلة في manifest: `baseUrl=https://lightnovelworld.net` و`checkUrl=https://lightnovelworld.net/`. تمت مراجعة صفحات عامة قابلة للقراءة دون تسجيل دخول أو تجاوز CAPTCHA.

## أقسام القوائم المثبتة
- **Series Lists (Latest Update)** — https://lightnovelworld.net/novel/?status=&type=&order=update . صفحة فهرس عامة تحمل عنوان Series Lists وتعرض عناصر Genre وType وStatus وOrder by، ورابط الصفحة التالية `?page=2&status=&type=&order=update`. السكريبر يستخدم الرابط الافتراضي المثبت ويضيف `page` عند الطلب. لم نضف معاملات تصفية status/type/order غير المختبرة.
- **Web Novel** — https://lightnovelworld.net/type/web-novel/ . الصفحة العامة تعرض قائمة أعمال معنونة Web Novel، وتؤكد أن نوع المحتوى منفصل بمسار تصنيف.
- **Action** — https://lightnovelworld.net/genre/action/ . ظهر رابط التصنيف صراحة في بطاقات الصفحة الرئيسية وصفحة Web Novel؛ اعتمدناه للتصنيف المحدد فقط، لا لتوليد قائمة بكل التصنيفات.

## الصفحة الرئيسية وما لم يُفترض
الصفحة https://lightnovelworld.net/ أظهرت أقسامًا مرئية مثل Editor's Choice وTrending This Week وLatest Release، كما أظهرت رابط View All إلى فهرس Series Lists. لم تُثبت روابط مستقلة قابلة للطلب أو صيغة تحديد/تقسيم بطاقات Editor's Choice وTrending This Week وLatest Release، لذا لم نعرضها كخيارات scrape منفصلة ولم نخترع لها endpoints. الفهرس يعرض خيارات Status وType وOrder؛ قيم URL الخاصة بكل اختيار لم تُثبت هنا.

## التنفيذ والتحقق
`Scraper.scrapeHome(options)` يقبل `options.section` و`options.page` للأقسام الثلاثة أعلاه، ويحافظ على السلوك الافتراضي السابق عند غياب `options` (الصفحة الرئيسية). `Scraper.getHomeSections()` يعيد قائمة manifest نفسها. بقية الوظائف لم تتغير. نتيجة كل قسم تستعمل محلل بطاقات الروايات الموجود أصلًا.

تم تضمين نص JS في `js_scrape` حرفيًا من `lightnovelworld.js`. تم التحقق من JSON، ومزامنة النصين، وصياغة JS عبر `node --check`. التحقق هو قراءة صفحات عامة؛ لم يتم اختبار التنفيذ داخل HikariBridge، ولم تُستخدم جلسة دخول أو CAPTCHA.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
