# Rokari — تحقق أقسام قوائم الأعمال

## النطاق

عُدّلت حزمة `rokari` وحدها. لم يُضف أي مصدر آخر. ملفات الحزمة الثلاثة هي `rokari.js` و`rokari-plain.json` و`README.md`.

## الأدلة العامة التي تم التحقق منها

- `https://rokaricomics.com` الصفحة العامة تعرض روابط إلى «Popular Today» و«Latest Update»، ورابط «View All» لقائمة التحديثات إلى `https://rokaricomics.com/manga/?order=update`.
- `https://rokaricomics.com/manga/?order=popular` يعرض «Manga Lists» وقائمة أعمال وروابط أعمال، وترقيم الصفحة التالية `?page=2&order=popular`. هذا هو عنوان `checkUrl` الأصلي، لذا بقي السلوك الافتراضي popular.
- `https://rokaricomics.com/manga/?order=latest` يعرض قائمة مستقلة بترتيب أحدث/أصغر فصول، ورابط الصفحة التالية `?page=2&order=latest`.
- `https://rokaricomics.com/manga/?order=update` يعرض قائمة تحديثات حديثة مختلفة، ورابط الصفحة التالية `?page=2&order=update`.
- `https://rokaricomics.com/manga/list-mode` ظاهر كرابط «Text Mode» من قائمة الصور، ويعرض قائمة أبجدية بروابط الأعمال مع رابط «Image Mode». لم أضفه كتَبويب لأن تنسيق المحتوى النصي مختلف ولا يطابق محلل بطاقات الصور الحالي.
- `https://rokaricomics.com/genres/drama/` صفحة عامة لفهرس نوع Drama، لكن لم أضف جميع التصنيفات كأقسام؛ لم أتحقق من قائمة التصنيفات الكاملة أو أن محلل بطاقات الصور الحالي يتعامل مع صفحة التصنيف. كذلك مرشحا Status وType ظاهران في قائمة الأعمال، لكن لم تُثبت قيم خياراتهما ولا آلية طلب صحيحة.

تم اختبار `https://rokaricomics.com/manga/?status=completed`؛ لم تعرض استجابة الاستخراج دليلًا موثوقًا على أن هذا معامل صالح لقائمة المكتمل، لذا لم يُسجل كمصدر قسم. لم أستنتج endpoints أو أُنشئ أقسامًا افتراضية.

## التعديل

أضيفت إلى manifest مصفوفة `home_sections` بثلاثة أقسام مثبتة: `popular` و`latest` و`updates`. يدعم `scrapeHome(options)` هذه القيم عبر معاملات `order` المثبتة، ويدعم `page` للصفحات الأعلى من الأولى. يستمر `scrapeHome()` دون خيارات باستخدام `order=popular` كما قبل. أضيف `getHomeSections()` إلى `Scraper` ليعيد قائمة الأقسام نفسها. بقيت بقية وظائف المصدر كما هي. قيمة `js_scrape` في manifest مطابقة حرفيًا لملف JavaScript.

## القيود

استخراج الويب أتاح محتوى الصفحات العامة المذكورة دون تسجيل دخول أو CAPTCHA. محاولة جلب HTML الخام مباشرة عبر urllib أعادت HTTP 403، لذلك لم يُستخدم التفاف أو تجاوز للحجب. لم تُختبر كل قيم المرشحات أو صفحاتها، ولم يُدرج قسم المكتمل أو تصنيفات أخرى دون إثبات. لم يُختبر المحول داخل تطبيق Hikari.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
