# mtl-novel — التحقق والتنفيذ

## المصدر
`source_id=mtl-novel`، `baseUrl=https://mtl-novel.com`، `checkUrl=https://mtl-novel.com/novel/?orderby=view&order=desc`. لم يُضف أو يُفحص أي مصدر آخر.

## أقسام ثبتت علنًا
- **Popular / الأكثر مشاهدة:** صفحة Novel List بعنوان `Order by Date Name Views`؛ رابط الفحص الموثق نفسه يعرض فرز المشاهدات تنازليًا: https://mtl-novel.com/novel/?orderby=view&order=desc. أضيف كقسم `popular` بميزة `scrapeHome({section:"popular"})`.
- الصفحة الرئيسية https://mtl-novel.com/ تعرض أقسام واجهة معنونة `New Novels` و`Recently Updated` و`Novel Ranking` و`Random Novels`. هذا إثبات لوجود مجموعات معروضة في الصفحة فقط، وليس دليلًا على رابط مستقل أو selector/معامل موثوق لكل مجموعة؛ لذلك لم تُضف كأقسام قابلة للاستدعاء.
- صفحة القائمة نفسها تعرض أدوات `Order by Date Name Views` و`Order Ascending Descending` و`Status` و`Genres`، وتعرض روابط تصنيفات فعلية مثل https://mtl-novel.com/genre/action/. لم يثبت عبر الاستخراج عناوين/قيم خيارات الحالة كاملة أو صيغة URL مستقلة لكل خيار، لذا لم تُخترع endpoints ولم تُدرج هذه القوائم في manifest.

## حدود التحقق
أداة استخراج صفحات الويب نجحت في قراءة الصفحة الرئيسية وصفحة الفهرس العامة. طلبات HTTP مباشرة من بيئة التنفيذ أعادت 403 (كما وثق التقرير السابق)؛ لم تتم محاولة تجاوز الحجب أو CAPTCHA أو تسجيل الدخول. لم يثبت ترقيم صفحات أو طريقة URL له، لذلك adapter يدعم الصفحة الأولى فقط ويرجع خطأ صريحًا عند `page` غير 1. لم يتم اعتبار اختبارات سابقة لفصل أو بحث دليلًا على أقسام الصفحة الرئيسية.

## التنفيذ
تم الحفاظ على وظائف `scrapeSearch` و`scrapeDetails` و`scrapeChapters` و`scrapePages` كما كانت. `scrapeHome(options)` يحتفظ بالسلوك الافتراضي للصفحة الرئيسية، ويستخدم URL الفهرس المثبت لقسم `popular`، ويتحقق من page/section دون اختراع مسارات. أضيفت `getHomeSections()` وتعيد القائمة نفسها الموجودة في `home_sections`. نص `js_scrape` في manifest مطابق حرفيًا لملف JS.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
