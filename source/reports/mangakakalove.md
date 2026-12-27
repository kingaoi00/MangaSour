# mangakakalove — تحديث أقسام الصفحة الرئيسية

## مصدر الفحص والمنهج

تم فحص المصدر المحدد فقط: `https://www.mangakakalove.com`. أعادت الصفحة الرئيسية العامة `https://www.mangakakalove.com/` استجابة HTTP 200 في 2026-12-27، وتم استخراج روابط التنقل من HTML المستلم. ظهرت روابط بعناوين ومسارات صريحة:

- **LATEST MANGA** — https://www.mangakakalove.com/manga-list/latest-manga
- **HOT MANGA** — https://www.mangakakalove.com/manga-list/hot-manga
- **NEW MANGA** — https://www.mangakakalove.com/manga-list/new-manga
- **COMPLETED MANGA** — https://www.mangakakalove.com/manga-list/completed-manga

كما أن رابط الفحص الموجود أصلًا في manifest هو https://www.mangakakalove.com/manga-list/hot-manga?page=1. محاولة طلب صفحة hot بهذه الصيغة أعادت HTTP 403؛ لذلك ثبت وجود روابط الأقسام من HTML الصفحة الرئيسية، لكن تعذر التحقق من محتوى صفحات القوائم أو اختبار pagination مباشرة. لم تُخمن تبويبات أخرى أو endpoints، ولم يُتجاوز أي تسجيل دخول أو CAPTCHA.

## التغييرات

أضيفت مصفوفة top-level `home_sections` إلى manifest، بعناصر `id`, `label`, `options` ثابتة. أضيفت `getHomeSections()` إلى `Scraper` لتعيد القائمة ذاتها. تقبل `scrapeHome(options)` معرّف القسم في `options.section` ورقم الصفحة في `options.page` وتطلب المسارات الدقيقة المستخرجة من روابط الصفحة الرئيسية؛ الصفحة الافتراضية دون خيارات ما زالت `BASE + "/"`. نتيجة استخراج عناصر القائمة تعتمد على parser البطاقات الموجود مسبقًا، ولم يجر تعديل بقية وظائف المصدر.

`js_scrape` في manifest نُسخ من نص `mangakakalove.js` حرفيًا. اجتاز الملف فحص `node --check`، واجتاز manifest تحليل JSON. لا ضمان بأن استجابات القوائم ستعمل في بيئات أخرى بسبب استجابة 403 المرصودة.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
