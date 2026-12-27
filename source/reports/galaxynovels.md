# galaxynovels — تقرير فحص وتنفيذ

## سجل المصدر
من صف `galaxynovels` في `/workspace/hikari_manhwa_sources.csv`: `baseUrl=https://galaxynovels.com`، `checkUrl=https://galaxynovels.com/novels/?sort=popular`، والتصنيف «روايات نصية» (ثقة عالية في inventory). لم تُفتح حمولة إصدار أو ملفات محظورة.

## الصفحات العامة التي تم التحقق منها
- https://galaxynovels.com/ — صفحة الموقع، عرض روايات حديثة وروابطها.
- https://galaxynovels.com/novels/?sort=popular — فهرس «الأكثر شهرة»؛ عناوين وروابط روايات في نمط `/novel/{slug}/`.
- https://galaxynovels.com/?s=shadow&post_type=novel — نتائج بحث فعلية، تفاصيل موجزة، عدد الفصول والحالة والتصنيفات؛ الرابط يؤكد صيغة البحث `s` و`post_type=novel`.
- https://galaxynovels.com/novel/shadow-slave/ — تفاصيل «عبد الظل»، عنوان، وصف، بيانات وتصنيفات وروابط فصول بالشكل `/novel/{slug}/chapter-{number}/{slug}/`، وترقيم إضافي `chapter_page=2`.
- https://galaxynovels.com/novel/shadow-slave/chapter-1/ — لم تُستخرج الصفحة عبر أداة الويب. طلب HTTP مباشر للصفحة، وللفهرس والتفاصيل من بيئة التنفيذ، أعاد HTTP 403.

## التنفيذ
أنشئ `adapters/galaxynovels.js` بواجهة `Scraper` المطلوبة. يغطي الصفحة الرئيسية والفهرس السطحي، البحث، تفاصيل الرواية وروابط الفصول، ومحاولة جلب نص الفصل عبر عناصر HTML الدلالية. المحتوى `contentType: "novel"`. يعتمد فقط على HTML عام وDOMParser ونداء `window.HikariBridge.nativeHttpGet`؛ لا imports ولا API غير متحققة ولا تجاوز لأي حاجز.

تم تشغيل `node --check /workspace/hikari_private_sources/adapters/galaxynovels.js` ونجح دون أخطاء. أُنشئ manifest غير مشفر `manifests/galaxynovels-plain.json` يتضمن النص الكامل للسكريبر؛ هذا لا يثبت توافقه مع تطبيق يتطلب حمولة مشفرة.

## النتيجة والقيود
تنفيذ جزئي (`partial`): يمكن بناء عمليات الفهرس/البحث/التفاصيل/روابط الفصول على السمات المرئية التي ظهرت في الصفحات العامة. جلب نص الفصل غير مؤكد: صفحة الفصل لم تُستخرج وأعاد HTTP المباشر 403؛ لا توجد محددات موثقة لمحتوى الفصل، لذلك يستخدم السكريبر عناصر دلالية عامة `article` أو `main` فقط، ويرجع خطأ واضحًا إن لم يجدها. لا تتجاوز هذه النتيجة CAPTCHA أو تسجيل الدخول أو حجب الوصول. قد تختلف واجهة HikariBridge الفعلية عن شكل الاستجابة المفترض.


## تحقق الأقسام العامة (27 ديسمبر 2026)

فُحصت الصفحات العامة التالية مباشرة: [الرئيسية](https://galaxynovels.com/)، [الأكثر شهرة](https://galaxynovels.com/novels/?sort=popular)، و[أضيف حديثًا](https://galaxynovels.com/recent/). تحتوي الرئيسية على القسمين مع رابط «عرض المزيد» إلى الفهرسين المذكورين، كما يعرض الفهرس الشائع قائمة روايات فعلية وتعرض صفحة recent روايات فعلية. لذلك أُضيفت إلى `home_sections` و`Scraper.getHomeSections()` معرفات `popular` و`recent`، ويستخدم `scrapeHome({section: ...})` الرابط العام الموافق. بقي استدعاء `scrapeHome()` بلا خيارات على الصفحة الرئيسية حفاظًا على السلوك السابق.

لم يُثبت ترقيم صفحات قائمتي الأقسام: لا رابط صفحة ثانية أو معامل موثوق ظاهر في النص المستخرج، لذا `options.page` مقبول للصفحة الأولى (1) لكن الطلبات اللاحقة تُرجع خطأ توضيحيًا بدل تخمين endpoint أو معامل. رابط `/genres/` لم ينتج محتوى قابلًا للتحقق؛ لم تُضف قوائم أنواع/تصنيفات أو قوائم «مكتمل»/«مستمر» منفصلة. ظهرت حالات الروايات كوسوم داخل الفهرس الشائع فقط، وهذا لا يثبت قوائم مستقلة. لم يُتجاوز تسجيل دخول أو CAPTCHA.

الـ`js_scrape` في manifest أُنشئ مباشرة من نص ملف `galaxynovels.js` المحدّث.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
