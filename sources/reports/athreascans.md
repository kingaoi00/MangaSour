# athreascans — تقرير التحقق والتنفيذ

## النطاق
تم فحص الحزمة الحالية وحدها (`athreascans.js`, `athreascans-plain.json`, `README.md`) ومصدر Athrea Scans المحدد في manifest. لم يُضف أي مصدر آخر.

## أدلة الصفحات العامة (تحقق مباشر)
- الصفحة الأساسية: https://athreascans.com/ — HTTP 200، وعنوان `Athrea Scans`. ظهرت روابط فئات من نمط `https://athreascans.com/manga/?genre%5B%5D=adult&status=&type=&order=`، وروابط «View All» إلى `https://athreascans.com/manga/?order=update`.
- قائمة الأحدث: https://athreascans.com/manga/?order=update — HTTP 200، عنوان `Manga – Athrea Scans`، و60 بطاقة `a.series[href]`.
- مرشح تصنيف Romance: https://athreascans.com/manga/?genre%5B%5D=romance&status=&type=&order= — HTTP 200 و60 بطاقة.
- مرشح تصنيف Adult: https://athreascans.com/manga/?genre%5B%5D=adult&status=&type=&order= — HTTP 200 و60 بطاقة.
- رابط تحقق manifest الحالي `https://athreascans.com/manga/?order=popular` أُعيد بطلب مباشر HTTP 403 وصفحة «Just a moment...» بلا بطاقات. لم نحاول تجاوز الحماية؛ لذا لم نفعّل تبويب Popular في adapter على الرغم من أن الرابط موجود في manifest.

## الأقسام المفعّلة
`home_sections` يتضمن الأحدث (`order=update`) وكل فئات genre المتميزة التي ظهرت كرابط تصفية على الصفحة العامة الرئيسية (مع إزالة التكرار)؛ تتضمن options قيمة genre واستعمال `scrapeHome(options)` هذه القيمة بصيغة URL المرئية حرفيًا. تم التحقق من الصيغة على Romance وAdult، وليس من استجابة كل تصنيف على حدة. لا يُدّعى دعم «مكتمل» أو أنواع المحتوى أو ترتيب الشائع لعدم وجود دليل عام قابل للتحقق في هذه الجولة.

`getHomeSections()` يعيد القائمة نفسها المضمّنة في manifest. عند غياب options يحافظ `scrapeHome` على السلوك القديم (الصفحة الرئيسية). `options.page` مدعوم كمعامل `page`، لكن لم تظهر pagination قابلة للفحص؛ لذلك لا تدّعي هذه الحزمة التحقق من صفحة ثانية. لم نغيّر البحث أو التفاصيل أو الفصول أو الصفحات.

## سلامة الحزمة
تم توليد `js_scrape` من نص `athreascans.js` نفسه حرفيًا بعد التعديل. تم التحقق من صياغة JSON وJS بواسطة JSON parser و`node --check`. لم تتم محاولة تسجيل دخول أو تخطي CAPTCHA/حماية.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
