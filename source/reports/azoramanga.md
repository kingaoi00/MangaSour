# Azora Manga — تقرير الفحص والتنفيذ

## حالة المصدر
تم فحص مصدر `azoramanga` فقط. `baseUrl`: https://azorafly.com، و`checkUrl`: https://api.azorafly.com/api/posts?page=1&perPage=39&searchTerm=&isNovel=false&tag=popular.

## الأقسام العامة المثبتة
- **الأكثر شعبية** — الصفحة الرئيسية العامة https://azorafly.com/ تعرض عنوان «الأكثر شعبية» وروابط أعمال. قائمة API العامة المثبتة: https://api.azorafly.com/api/posts?page=1&perPage=39&searchTerm=&isNovel=false&tag=popular.
- **أحدث التحديثات** — الصفحة العامة https://azorafly.com/latest-updates تعرض «أحدث التحديثات» وقائمة أعمال مع فصولها وبيانات ترقيم النتائج. API العامة مع `tag=new` أعادت سجلات أعمال عامة: https://api.azorafly.com/api/posts?page=1&perPage=39&searchTerm=&isNovel=false&tag=new.

يدعم `scrapeHome(options)` الخيارين `section: "popular"` و`section: "new"`، إضافة إلى `page` على API نفسه. بقي السلوك الافتراضي (الشائع) كما كان، كما يظل أسلوب الاستدعاء الرقمي القديم للصفحة متوافقًا. يعيد `getHomeSections()` قائمة الأقسام نفسها الموجودة في `home_sections` بالـmanifest.

## ما لم يثبت
لم يتم العثور ضمن الصفحات العامة المفحوصة على دليل كافٍ لقوائم منفصلة للمكتمل، أو لأنواع المحتوى، أو تصنيفات مستقلة يمكن ربطها بمعاملات API مؤكدة؛ لم تتم إضافتها. لا يُثبت نجاح `tag=new` وحده أن ترتيبه مطابق تمامًا لترتيب صفحة آخر التحديثات؛ يثبت فقط وجود استجابة قائمة عامة لهذا المعامل. لا يجري السكريبر تسجيل دخول أو تجاوز CAPTCHA.

## بقية قدرات المصدر والقيود
حُفظت وظائف البحث والتفاصيل والفصول والصفحات كما كانت. يظل `scrapePages` غير متاح لأن بنية صور القارئ لم تُثبت. بيانات التفاصيل والفصول تعتمد على سجلات API العامة المضمنة. لم تُضف أي مصادر أخرى.

`js_scrape` في `azoramanga-plain.json` يطابق نص `azoramanga.js` حرفيًا.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
