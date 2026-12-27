# أرشيف تطوير إضافات Hikari

هذه حزمة مراجعة جديدة لأرشيف الإضافات. تضم 85 حزمة ZIP (84 مصدر موقع وملف `extractor`)؛ منها 79 مصدرًا لها JavaScript. جرى إبقاء السجلات الخمسة بلا adapter كما هي، من دون اعتبار ذلك حكمًا على المواقع.

## الإصلاحات المعتمدة

- ضُبط `isAsync` إلى `true` في فهرس التطبيق للـ31 إضافة التي تستخدم نتيجة `nativeHttpGet` كـ Promise، بعد مطابقة التنفيذ مع طريقة بناء الجسر في Hikari. لم تتغير الإضافات الأخرى، و`athreascans` كان مضبوطًا أصلًا.
- MangaDex يستخرج UUID من روابط العنوان والفصل الكاملة، ويعيد `url` لكل عمل وفصل بصيغة يقبلها محلل التطبيق. عند توفر `chapter.data` تُستخدم صور `/data/` الأصلية أولًا؛ ويُستخدم `/data-saver/` فقط إذا لم تتوفر القائمة الأصلية.
- Dilar يستخرج معرف السلسلة أو الفصل من الرابط الكامل، ويعيد تفاصيل السلسلة وحقول الفصول التي يقرأها محلل التطبيق. أضيفت pagination إلى قائمة الشائع باستخدام معامل الصفحة الذي أعاد `currentPage` الصحيح في التحقق. طلب صفحات الفصل بقي على endpoint الرسمي؛ استجابة `DH_REQUIRED` تتطلب جلسة مشفرة، لذلك لم تُخمن آلية لها ولم تُدّعَ إزالتها.

الإضافات ذات ضبط `isAsync` هي: `arenascans`, `demonicscans`, `despair-manga`, `dilar`, `galaxynovels`, `kencomics`, `lavascans`, `lightnovelworld`, `mangagg`, `mangahere`, `mangakio`, `mangalink`, `mangalionz`, `mangaspark`, `mangatek`, `meshmanga`, `mknov`, `mtl-novel`, `novelfull`, `novelping`, `procomic`, `qimanga`, `rocksmanga`, `rokari`, `seanovel`, `sunovels`, `teamx`, `vortexscans`, `wtrlab`, `freewebnovel`, `kawaiimanga`.

## التحقق

- اجتاز `node --check` جميع ملفات JavaScript الـ79.
- اجتازت اختبارات fixtures سلوك MangaDex للروابط الكاملة، تفاصيل العمل والفصول، وتفضيل صور `/data/` مع اختبار احتياطي `data-saver`.
- اجتازت اختبارات fixtures سلوك Dilar للصفحة الثانية، واستخراج المعرفات من الروابط الكاملة، وشكل التفاصيل والفصول؛ وتأكد الاختبار أن `DH_REQUIRED` يبقى ظاهرًا بدل تجاوز حماية الموقع.
- جرى فحص JSON والمطابقة بين `js_scrape` وملفات adapters بعد إعادة بناء الأرشيف. تفاصيل الأدلة والقيود في `reports/mangadex.md` و`reports/dilar.md`.
- نجح `./gradlew :app:compileDebugKotlin` و`./gradlew :app:testDebugUnitTest` بعد تعريف Android SDK المحلي. لا توجد ملفات اختبارات JVM داخل المشروع؛ اكتمل بناء مهمة الاختبار بنجاح.

تُذكر الاستجابات الحية كأدلة محددة فقط: أثبت فحص Apify أن صفحة Dilar الثانية تعيد `currentPage: 2`، وأن بيانات السلسلة `2798` وفصولها تشمل `195719`. طلب صفحات الفصل أعاد `DH_REQUIRED`. تعذر استكمال طلب MangaDex عبر Apify بسبب مهلة، كما أن نتيجة التحقق العامة ليست دليلًا كافيًا على تعطل الخدمة؛ لذلك اختبارات MangaDex هنا سلوكية باستخدام fixtures.

## فهرس الحزم

`INDEX.csv` يسرد الحزم وروابط الفحص، و`HIKARI-TABS.csv` يعرض التبويبات بصيغة Hikari، و`HOME-SECTIONS.csv` يحتفظ بجرد الأقسام السابق، و`SITE-CHECKS.csv` لقطة اتصال من بيئة الفحص. أخطاء 403 وTLS وCloudflare والمهل والـ404 في بيئة الفحص لا تثبت وحدها توقف المواقع أو تعطل مصادر Hikari.

## حدود الاستخدام

هذه نسخة تطويرية واضحة للمراجعة وليست ملف استيراد مباشرًا إلى APK Hikari الذي يفك `js_scrape` عبر طبقة native. تمت مزامنة إصلاحات المصدرين وعلامات `isAsync` مع أصول نسخة المشروع المحلية؛ لم يُبنَ APK ضمن هذه المراجعة. راجع `STANDARD.md` لعقد التبويبات و`tools/build_archives.py` لإعادة بناء الحزم.
