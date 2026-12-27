# LavaScans — نتيجة فحص الأقسام العامة

## المصدر
- `baseUrl`: https://lavascans.com
- `checkUrl`: https://lavascans.com/browse-manga/
- يوجد adapter قائم في `lavascans.js`؛ تم الحفاظ على بقية وظائف البحث والتفاصيل والفصول والصفحات.

## أقسام قوائم الأعمال التي ثبتت
صفحة [تصفح المانجا](https://lavascans.com/browse-manga/) تعرض علنًا 498 عملًا و140 تصنيفًا وروابط ترتيب بعناوين واضحة. كما جرى فتح روابط الترتيب والتحقق من ظهور قوائم أعمال فعلية:

- الأحدث إضافة — https://lavascans.com/browse-manga/?order=new — يعرض أعمالًا مثل *The Assassin Hero’s Astra Path* و*Omniscient First-Person’s Viewpoint*.
- الأكثر مشاهدة — https://lavascans.com/browse-manga/?order=popular — يعرض أعمالًا مثل *Logging 10.000 Years into the Future* و*The Eternal Supreme*.
- الترتيب الأبجدي — https://lavascans.com/browse-manga/?order=title — رابط الفرز موجود في واجهة التصفح؛ أداة استخراج الصفحة أعادت محتوى واجهة/نموذج الفلاتر بدل قائمة أعمال مرتبة، لذلك لم يُدرج كقسم scrapeable في `home_sections`.

تظهر على صفحة التصفح 140 تصنيفًا مع واجهة «اختر التصنيف»، لكن الاستخراج العام لا يكشف روابط تصنيفات أو معرّفات/معلمات URL موثوقة، لذلك لم تُخترع endpoints ولم تُضف تصنيفات منفصلة. ظهرت أيضًا حالة «مستمر» على بطاقات الأعمال، لكن لا يوجد دليل على تبويب/قائمة منفصلة للأعمال المكتملة.

## الترقيم
جرى فحص `https://lavascans.com/browse-manga/page/2/?order=new` و`https://lavascans.com/browse-manga/?page=2&order=new`. كلاهما أعاد واجهة التصفح ذاتها عبر أداة الفحص بدل صفحة نتائج ثانية قابلة للتحقق. لذلك `scrapeHome` يقبل `options.page` ويتحقق من صحة الرقم، لكنه يرفض الصفحات الأكبر من 1 برسالة صريحة؛ لا ينشئ مسارًا مفترضًا. السلوك الافتراضي بلا خيارات ما زال الصفحة الرئيسية `/`.

## التنفيذ
تحتوي `home_sections` على الأقسام التي ثبتت فعليًا كقوائم أعمال: `latest` و`popular`. ينشئ `getHomeSections()` القائمة نفسها، ويقبل `scrapeHome({section, page})`. خاصية `js_scrape` في manifest مزامنة حرفيًا مع نص `lavascans.js`.

لم يُجر أي تجاوز لتسجيل الدخول أو CAPTCHA. لم تُضف مصادر أخرى.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
