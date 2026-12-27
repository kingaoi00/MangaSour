# weebcentral — تقرير التنفيذ

## بيانات المصدر
- `source_id`: `weebcentral`
- `baseUrl`: https://weebcentral.com
- `checkUrl`: https://weebcentral.com/search/data?sort=Latest+Updates&order=Descending&official=Any&anime=Any&adult=Any&offset=0

## أقسام الصفحة الرئيسية التي تم التحقق منها
1. **Latest Updates** — يعرضها الموقع على الصفحة الرئيسية، كما أن `checkUrl` العام أعاد قائمة نتائج فعلية بروابط `/series/` وبيانات مثل النوع والحالة والوسوم. استُخدم مسار الفحص كما هو، مع `offset=0` فقط.
2. **Hot Updates** — الصفحة الرئيسية تربط صراحةً إلى https://weebcentral.com/hot-updates، والصفحة العامة تعرض قائمة أعمال/فصول تحت عنوان Hot Updates.

تعرّف `manifest.home_sections` هذين القسمين فقط. يدعم `Scraper.getHomeSections()` إعادة قائمة الخيارات ذاتها، ويدعم `scrapeHome(options)` `options.section` و`options.page`. السلوك دون خيارات بقي كما كان. الصفحة الأولى فقط مدعومة في نمط الأقسام؛ رفض الصفحات الأعلى مقصود لأن دليل التحقق المتاح لا يثبت pagination/offset لها.

## ما لم يُضف
تُظهر الصفحة الرئيسية كذلك أسماء «Hot Series» مع Weekly/Monthly/All-time و«Recently Added» و«Recommendations»، لكن الأدلة العامة التي فُحصت لا تثبت عناوين صفحات/معلمات تحميل قوائم منفصلة لتلك التبويبات. كما تعرض Advanced Search حقولًا وصفية/أنواعًا وحالات، لكنها ليست دليلًا على قوائم تصنيف منفصلة جاهزة. لذلك لم تُحوّل هذه التسميات إلى أقسام أو endpoints تخمينية.

## القيود والتحقق
- لا يتطلب فحص الصفحات العامة تسجيل الدخول؛ لم يتم تجاوز CAPTCHA أو أي حجب.
- لا يثبت استخراج الصفحات المعروض بنية HTML الخام أو أصناف DOM خاصة بالموقع. لم يتم التحقق من offsets بعد الصفر ولا من روابط pagination.
- الوظائف الأخرى للمصدر بقيت دون تغيير.
- تم التحقق من صياغة JavaScript باستخدام `node --check` ومن صحة JSON، كما تمت مقارنة `js_scrape` نصيًا بملف `weebcentral.js` للتأكد من التطابق الحرفي.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
