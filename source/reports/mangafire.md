# Mangafire: فحص المصدر ونتيجته

## بيانات المصدر
- `source_id`: `mangafire`
- `baseUrl`: https://mangafire.to
- `checkUrl`: https://mangafire.to/api/titles?page=1&limit=1
- التصنيف في inventory: محتوى مصوّر: مانغا/مانهوا/كوميكس.
- الحالة: `partial` — صفحات HTML العامة الرئيسية وBrowse قابلة للقراءة، لكن API المحددة في manifest لم تُرجع محتوى قابلًا للاستخراج، ولا يوجد adapter صالح لاسترجاع الأعمال.

## الأدلة العامة
- الصفحة الرئيسية: https://mangafire.to/ — استخراج عام ناجح أظهر عناوين الأقسام الظاهرة `Most Recent Popular` و`Most Follows · New Comics` و`Latest Updates`، كما ظهر في منطقة Latest Updates تسميتا `Hot` و`New` وخيار النوع `All`.
- Browse: https://mangafire.to/browse — استخراج عام ناجح أظهر صفحة تصفح واحدة مع مرشحات Content rating وGenres وType وStatus وLanguages وAuthor / Artist وRelease year وChapters وSort by، وعدّاد 72,333 عنوانًا.
- رابط الفحص المحدد: https://mangafire.to/api/titles?page=1&limit=1 — لم يُستخرج محتوى؛ لا يمكن إثبات شكل بيانات API أو أنه متاح.
- https://mangafire.to/filter — أعاد صفحة 404 بعنوان Page not found.
- https://mangafire.to/search?keyword=one%20piece — لم يُستخرج محتوى.

العناوين الظاهرة على الرئيسية تثبت وجود أقسام عرض ضمن الصفحة، لكنها لا تثبت روابط منفصلة أو معاملات URL يمكن استخدامها لاختيار كل قسم. Browse يثبت وجود مرشحات، لكن الاستخراج العام لا يكشف قيمها الداخلية أو أسماء معاملات الطلب. لذلك لم نضف أي `home_sections` أو خيارات section/page، ولم نخمن endpoints أو قيمًا. لا يمكن دعم عرض تبويبات مستقلة/استخراج قوائم هذه الأقسام على نحو موثوق من الأدلة المتاحة.

## حالة السكريبر
لا يوجد adapter عامل في الحزمة الأصلية؛ جميع عمليات الاستخراج كانت ترجع فشلًا موحدًا. حافظ هذا التحديث على بقية وظائف المصدر وسلوك الفشل الصريح. `scrapeHome(options)` يقبل options دون ادعاء دعم خيارات غير مثبتة، و`getHomeSections()` يعيد القائمة الفارغة المطابقة لـ`home_sections` في manifest. نص `js_scrape` في manifest مطابق حرفيًا لمحتوى `mangafire.js`.

## القيود والسلامة
استُخدمت قراءات عامة فقط. لم يتم تجاوز تسجيل الدخول أو CAPTCHA أو أي قيود وصول. لم تُنشأ وظائف scraping تخمينية، ولا يُثبت فشل استخراج API وحده سبب الحجب أو حالته على الموقع.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
