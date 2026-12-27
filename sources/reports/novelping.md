# novelping — تقرير تحديث أقسام قوائم الأعمال

## الحالة
تم العثور على adapter قائم وتحديث الحزمة فقط؛ لم يتم تعديل التطبيق. الصفحات العامة قابلة للقراءة دون تسجيل دخول أو CAPTCHA في الفحص الحالي.

## أدلة الأقسام العامة
- الصفحة الرئيسية: https://novelping.com — تعرض Hot Novel وLatest Release وNovel Completed وروابط التصنيفات.
- Trending: https://novelping.com/sort/hot — عنوان Trending Novels وقائمة كتب ظاهرة.
- Latest updates: https://novelping.com/sort/updates — عنوان Latest Novel Updates وعناصر كتب/فصول.
- Popular: https://novelping.com/sort/popular — عنوان Popular Novels وقائمة كتب؛ رابط الفحص الموجود في manifest.
- Completed: https://novelping.com/sort/complete — عنوان Completed Novels وقائمة كتب.
- Genres: https://novelping.com/novelping-genres/action — صفحة Action Novels عامة بقائمة كتب؛ الصفحة الرئيسية وصفحات القوائم تربط كذلك بفهرس أسماء وروابط تصنيفات مستقل. أدرجت فقط Slugs التي ظهرت كرابط صريح في HTML المستخرج من https://novelping.com/sort/hot (Action, Adult, Adventure, Comedy, Drama, Eastern, Ecchi, Fan-fiction, Fantasy, Game, Gender bender, General, Harem, Historical, Horror, Isekai, Josei, Lgbt+, Litrpg, Magic, Magical realism, Martial arts, Mature, Mecha, Military, Movies, Mystery, Psychological, Realistic, Reincarnation, Romance, School life, Sci-fi, Seinen, Shoujo, Shoujo ai, Shounen, Shounen ai, Slice of life, Smut, Sports, Supernatural, System, Thriller, Tragedy, Urban, Wuxia, Xianxia, Xuanhuan, Yaoi, Yuri). لم يُجر طلب لكل تصنيف فردي؛ صيغة مسار كل واحد مأخوذة من href صريح، أما صلاحية كل قائمة مفردة فليست مؤكدة مباشرة.
- ترقيم صفحات `?page=`: نتائج البحث العامة أظهرت صفحات NovelPing مفهرسة بعنوان Page 3 على `/sort/popular?page=3` وصفحات أخرى؛ لم نضف أرقام صفحات ثابتة، ويقبل adapter رقمًا يحدده المستدعي على مسار قسم متحقق.

## التعديل
أضيفت مصفوفة top-level `home_sections` و`Scraper.getHomeSections()`. يدعم `scrapeHome(options)` المسارات المتحققة في `options.section` و`options.page`، مع بقاء الاستدعاء دون خيارات على الصفحة الرئيسية. أسماء الأقسام الثابتة موضحة في manifest. لا يغير هذا التحديث وظائف البحث/التفاصيل/الفصول/الصفحات.

## غير متحقق / قيود
لا يوجد دليل على كل تبويب حالة (All/Ongoing/Completed) الظاهر بجوار بعض القوائم بوصفه رابطًا ذا URL معلوم؛ لم ننشئ له endpoint أو خيارًا. البحث ما زال يفشل صراحة لأن URL/معلمات نموذج البحث لم تتحقق مستقلًا. لم يتم تجاوز أي تسجيل دخول أو CAPTCHA، ولم تُستخدم endpoints غير ظاهرة. `js_scrape` في JSON طابق نص `novelping.js` حرفيًا عند إنشاء الحزمة.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
