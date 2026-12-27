# thunderscans — تقرير الفحص والتنفيذ

## المصدر والتصنيف
المصدر هو `https://en-thunderscans.com`، ورابط الفحص المعطى في manifest هو `https://en-thunderscans.com/comics/?order=popular`. التحقق أُجري على الصفحات العامة دون تسجيل دخول أو CAPTCHA أو محاولة تجاوز قيود.

## أدلة أقسام الصفحة الرئيسية والقوائم
- الصفحة الرئيسية العامة: https://en-thunderscans.com تعرض قسمي **Popular Comics** و**Popular Novels** كرابطين إلى `/comics/` و`/comics/?type=novel`، كما تعرض **Latest Comics**. لذلك أُثبتت latest وpopular وnovel.
- صفحة القوائم العامة المحددة: https://en-thunderscans.com/comics/?order=popular تعرض Manga Lists ومرشحات Genre/Status/Type/Order by. فُحص HTML العام للصفحة (HTTP 200)؛ نموذج القوائم يرسل GET إلى `/comics/`. قيم `status` الفعلية: فارغ، `ongoing`, `completed`, `hiatus`. قيم `type`: فارغ، `manga`, `manhwa`, `manhua`, `comic`, `novel`. وقيم `order`: فارغ، `title`, `titlereverse`, `update`, `latest`, `popular`.
- توجد روابط مباشرة ظاهرة ومتحقق منها لـ Manhwa وManhua، وتؤكد عناصر القائمة قيم أنواع المحتوى. لم تُنشأ أسماء أو معاملات غير ظاهرة في HTML. أُضيفت أقسام latest وpopular وcompleted وongoing وhiatus وmanga وmanhwa وmanhua وcomic وnovel. لا يُعرض `title` و`titlereverse` و`update` كتَبويبات مستقلة لأنها خيارات ترتيب لا أسماء أقسام.
- معامل الصفحة `page` مثبت من رابط التنقل الظاهر `/comics/?order=popular&page=2` (وكذلك رابط الصفحة 42) في HTML للقائمة. عند توفير `options.page` أكبر من 1 يضاف إلى قائمة القسم المختار.

## التنفيذ
`Scraper.getHomeSections()` يعيد قائمة الأقسام ذاتها الموجودة في `home_sections` بالـmanifest. `scrapeHome(options)` يُبقي السلوك الافتراضي القديم (جلب الصفحة الرئيسية) دون تغيير، ويستخدم معرّفات الأقسام المثبتة أعلاه عند تحديد `options.section` ويدعم `options.page`. بقية الوظائف بقيت كما كانت. مزامنة `js_scrape` مع ملف JS حرفية.

## أدلة سابقة وقيود الوصول
- البحث: https://en-thunderscans.com/?s=emperor ؛ تفاصيل سلسلة: https://en-thunderscans.com/comics/demonic-emperor/.
- مثال فصل مقفل: https://en-thunderscans.com/the-assassin-heros-astra-path-chapter-16/؛ السلوك الحالي يمتنع عن محاولة الوصول المدفوع.
- لا يثبت هذا الفحص توفر صور صفحات القراءة لكل فصل؛ لم يُتجاوز قفل أو تسجيل دخول أو CAPTCHA.

## التحقق
تم التحقق من صلاحية JSON، ومن تطابق `js_scrape` حرفيًا مع `thunderscans.js`، واجتاز JavaScript فحص `node --check`.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
