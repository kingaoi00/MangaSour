# Hentai18 — مصدر مصنّف للبالغين

- الموقع: https://hentai18.net/
- المعرف: `hentai18`؛ بيانات المصدر من الحزمة الحالية، مع بقاء الوظائف الأصلية الأخرى دون تغيير.
- `is_adult: true` تصنيف للمصدر فقط.

## الأقسام العامة التي تم التحقق منها

فُحصت صفحات HTML العامة بتاريخ 2026-12-27. صفحة البداية والرابط `checkUrl` (`/category/manga`) متاحان عبر القراءة العامة، وكل صفحة أدناه تعرض عنوان قائمة وبطاقات أعمال عامة. أضيفت هذه الأقسام فقط إلى `home_sections`، ويقبل `scrapeHome(options)` معرّف `section` ورقم `page` عبر معامل `?page=N` (بدءًا من الصفحة 2). ترك استدعاء `scrapeHome()` دون خيارات على السلوك الافتراضي الحالي: `/category/manga`.

| المعرّف | الاسم | الصفحة العامة المثبتة |
|---|---|---|
| `latest` | Latest updates | https://hentai18.net/new-manga-hentai |
| `top` | Top / most viewed | https://hentai18.net/top-hentai |
| `completed` | Completed | https://hentai18.net/completed-manhwa-hentai |
| `manga` | Manga | https://hentai18.net/category/manga |
| `manhwa` | Manhwa | https://hentai18.net/category/manhwa |
| `doujinshi` | Doujinshi | https://hentai18.net/category/doujinshi |
| `raw` | Manhwa Raw | https://hentai18.net/manhwa-raw |

تثبت صفحات القوائم وجود تصفح بالصفحات لبعضها (مثل `/category/manga?page=8` و`/completed-manhwa-hentai?page=8`)، وتستخدم الإضافة نمط `?page=N` نفسه دون تخمين معاملات فرز إضافية. صفحات `top-hentai` و`completed-manhwa-hentai` و`new-manga-hentai` عرضت بطاقات أعمال HTML عامة. نصوص الموقع تصف أدوات ترتيب/وسوم، لكن لم تُضف فلاتر أو endpoints لها لأن آلية URL الدقيقة لم تُثبت ضمن هذا التحقق. كما لم تُضف tags/genre أو قوائم مؤلفين كأقسام رئيسية.

لم يتم تجاوز تسجيل دخول أو CAPTCHA. `js_scrape` في manifest نُسخ حرفيًا من `hentai18.js`؛ تمت مراجعة JSON وفحص صياغة JS. فحص المصادر الخارجية هو تحقق للصفحات العامة فقط، وليس اختبارًا داخل تطبيق Hikari.

## وظائف المصدر

يحافظ adapter على البحث والتفاصيل والفصول والصفحات كما كانت؛ التغيير يضيف اختيار قوائم منزلية موثقة ودالة `getHomeSections()` لإرجاع تعريفات الأقسام ذاتها.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
