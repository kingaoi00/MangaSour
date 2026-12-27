# Mangabat (mangabats.com) — تقرير الفحص والتنفيذ

## بيانات المصدر

تعتمد الحزمة `baseUrl=https://www.mangabats.com` و`checkUrl=https://www.mangabats.com/manga-list/hot-manga?page=1` كما وردا في manifest الأصلي. التحديث هنا للحزمة فقط؛ لم يُعدّل التطبيق.

## أدلة الصفحات العامة والأقسام المثبتة

جرى فتح الصفحة الرئيسية العامة https://www.mangabats.com/، وظهرت فيها روابط واجهة صريحة للأقسام التالية:

- Newest: https://www.mangabats.com/manga-list/new-manga
- Latest: https://www.mangabats.com/manga-list/latest-manga
- Top read: https://www.mangabats.com/manga-list/hot-manga
- All / Completed / Ongoing: روابط `/genre/all?type=latest&state=all|completed|ongoing&page=1`.
- قائمة التصنيفات الظاهرة على الصفحة الرئيسية، وكلها روابط `/genre/<slug>`: Action, Adaptation, Adult, Adventure, Boys Love, Childhood friends, Comedy, Demons, Doujinshi, Drama, Ecchi, Erotica, Fantasy, Full Color, Gender bender, Harem, Heartwarming, Hentai, Historical, Isekai, Josei, Long Strip, Magic, Manga, Manhua, Manhwa, Martial arts, Mature, Mecha, Monsters, Mystery, Netorare, Office Workers, One shot, Pornographic, Psychological, Reincarnation, Revenge, Romance, School life, Shoujo, Shounen, Slice of life, Sm bdsm, Smut, Supernatural, Super Power, Survival, Time Travel, Tragedy, Transmigration, Vampires, Villainess, Webtoons, Yaoi, Yuri.

صفحة checkUrl العامة https://www.mangabats.com/manga-list/hot-manga?page=1 أعادت قائمة الأعمال وعنوان Hot Manga، وتظهر breadcrumb تصنيف All وحالة All وTop read. لا توجد هنا ادعاءات باختبار كل صفحة تصنيف على حدة؛ الروابط مثبتة بظهورها على الصفحة العامة، واستخدم السكريبر نمط المسار كما هو معلن علنًا.

## التغييرات

أضيفت `home_sections` إلى أعلى manifest، وأصبحت `scrapeHome(options)` تقبل `options.section` و`options.page`، مع الإبقاء على `scrapeHome()` الافتراضي للصفحة الرئيسية. الخيارات المدعومة هي معرفات العناصر في المصفوفة فقط؛ الصفحات الأخرى تبني رابطها من المسار/المعاملات التي ظهرت علنًا. أضيفت `getHomeSections()` إلى `Scraper` لإرجاع المصفوفة نفسها. بقيت وظائف البحث والتفاصيل والفصول والصفحات كما كانت. قيمة `js_scrape` نُسخت حرفيًا من ملف JS.

## القيود

مسار البحث المرصود `/search/story/` سبق أن أعاد HTTP 403، ولا يجري تجاوز ذلك أو أي تسجيل دخول/CAPTCHA. الصفحة الرئيسية وحدها لا تثبت أن كل صفحة تصنيف مستقلة متاحة في كل وقت؛ تعذر إثبات الاستجابة المباشرة لكل slug منفردًا ضمن هذا الفحص، ولذلك يمثل manifest روابط الواجهة العامة المرئية لا ضمانًا لاستجابة دائمة. لا توجد إضافة لأي مصدر آخر.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
