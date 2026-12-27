# violetmanga — تحديث أقسام القوائم

## النطاق
تم تحديث حزمة `violetmanga` وحدها. أبقينا بقية وظائف البحث والتفاصيل والفصول والصفحات كما كانت. يوجّه `scrapeHome()` دون خيارات إلى الصفحة الرئيسية كما في السلوك السابق، ويدعم `options.section` و`options.page` للقوائم المؤكدة. تعرض `getHomeSections()` قائمة الأقسام نفسها الموجودة في `home_sections` بالـ manifest.

## الأدلة العامة التي تحقّقنا منها
- الصفحة الرئيسية: https://violetmanga.com/ — تعرض أقسام Popular Today وBrowse by Genre وNew Series وLatest Manga وLatest Comics وLatest Novels وCompleted Series؛ رابط View All المرئي لـ New Series هو https://violetmanga.com/comics/?status&type&order=latest. وجود عناوين Latest Manga/Comics/Novels وCompleted Series على الرئيسية لا يثبت بحد ذاته روابط قوائم مستقلة لها، لذلك لم ننشئ endpoints تخمينية لها.
- الشائع: رابط الفحص المحدد https://violetmanga.com/comics/?order=popular يفتح Manga Lists ويعرض قائمة أعمال.
- الأحدث: رابط View All المعلن من الصفحة الرئيسية https://violetmanga.com/comics/?status&type&order=latest يفتح قائمة أعمال، وتمت ملاحظة أسماء سلاسل وروابطها.
- المكتمل: https://violetmanga.com/comics/?status=completed&type&order=latest يعرض عناصر موسومة Completed، منها `A Terminally Ill Villainess Refuses To Be Adopted` و`My Husband Hides His Beauty`.
- نوع Manga: https://violetmanga.com/comics/?type=manga يعرض عناصر موسومة MANGA. نوع Manhwa: https://violetmanga.com/comics/?type=manhwa يعرض عناصر MANHWA. نوع Novel: https://violetmanga.com/comics/?type=novel يعرض عناصر Novel وروابط أعمال.
- الترقيم: الرابط https://violetmanga.com/comics/?status&type&order=latest يعرض روابط pagination تتضمن `page=2` و`page=26`. طلب `https://violetmanga.com/comics/?status&type&order=latest&page=2` يعرض أعمالًا تختلف عن الصفحة الأولى؛ لذلك يستخدم adapter معامل `page`. أما صيغة المسار `/comics/page/2/` ومعامل `paged=2` فلم تثبت كطريقة ترقيم صحيحة.

## الأقسام المثبتة في الحزمة
معرّفات `home_sections` وخياراتها هي `popular`، `latest`، `completed`، `type-manga`، `type-manhwa`، `type-novel`. قيمة `options.section` هي المعرف الثابت نفسه؛ وتُضاف `page` إلى عنوان القائمة عند تمرير `options.page` أكبر من 1. لم ندرج قوائم Genre أو صفحات منفصلة لفئات أخرى، لأن أسماء عواملها/روابطها الفعلية لم تثبت بما يكفي من الفحص العام.

## قيود الفحص
فُحصت صفحات عامة فقط؛ لم نتجاوز تسجيل الدخول أو CAPTCHA. لم تظهر مطالبة تسجيل دخول أو CAPTCHA في صفحات القوائم المستخدمة. لا يزعم هذا التحديث التحقق من كل عنصر في قوائم النوع، ولا من أقسام الصفحة الرئيسية التي لا تقدم رابط قائمة مؤكّدًا.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
