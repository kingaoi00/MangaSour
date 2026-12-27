# Demonicscans — مراجعة أقسام الصفحة الرئيسية

## الحالة والمنهج
تم فحص الصفحات العامة المنشورة عبر روابط `baseUrl` و`checkUrl` في manifest والروابط المباشرة الظاهرة من تنقل الصفحة. لم يُتجاوز تسجيل دخول أو CAPTCHA. التحقق الخارجي أتاح استخراج محتوى الصفحات؛ لم يُختبر التنفيذ داخل تطبيق Hikari أو `nativeHttpGet`.

## أقسام مثبتة
- الرئيسية: https://demonicscans.org/ — تعرض الأعمال وروابط `/manga/`، ويظل هذا سلوك `scrapeHome()` الافتراضي.
- آخر التحديثات: https://demonicscans.org/lastupdates.php?list=1 — عنوان الصفحة «LATEST UPDATES» وروابط أعمال وفصول. كما أن رابط الصفحة الرئيسية «SEE MORE» يفتح https://demonicscans.org/lastupdates.php?list=2؛ عُرضت قائمة أعمال مختلفة. لا نزعم أن الرقمين يمثلان ترقيمًا عامًا كاملًا؛ يدعم adapter فقط الصفحتين اللتين تحققنا منهما.
- عناوين جديدة: https://demonicscans.org/newmangalist.php — عنوان «New Manga» وروابط أعمال وفصول.
- ترجماتنا الأخيرة: https://demonicscans.org/translationlist.php — عنوان «Our Latest Translation» وروابط أعمال وفصول.

أضيفت هذه الأقسام إلى `home_sections` في manifest. يقبل `scrapeHome(options)` `options.section` و`options.page`؛ الصفحة الافتراضية تبقى الرئيسية، و`latest_updates` يقبل `page: 1` أو `page: 2` فقط. الصفحات الأخرى ترفض صفحات إضافية غير مثبتة. أضيفت `getHomeSections()` لتعيد خيارات التبويب نفسها. يقتصر الاستخراج على روابط `/manga/` الظاهرة في HTML.

## ما لم يثبت
صفحة البحث المتقدم https://demonicscans.org/advanced.php تعرض فئات مثل Action وAdventure وFantasy وWebtoons، وخيارات All/Ongoing/Completed/Top Views/Recently added/A To Z. لم نثبت معاملات النموذج أو URLs مستقلة لكل تصنيف/ترتيب؛ لذلك لم تُحوّل إلى tabs أو endpoints ولم يُخمن أي منها. لا يوجد دليل عام مثبت هنا لقائمة مستقلة «الشائع» أو «المكتمل».

بحث الموقع غير مضاف إذ لم تثبت طريقة الإرسال. بقيت وظائف التفاصيل والفصول والصفحات كما كانت؛ تحديدًا لم يثبت استخراج صور الفصل.

## تحقق الحزمة
`js_scrape` في `demonicscans-plain.json` هو النص الحرفي لملف `demonicscans.js`. اجتاز JavaScript `node --check` وJSON فحص محلل Python.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
