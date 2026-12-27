# mangaball — فحص الأقسام العامة

## النطاق
- `source_id`: `mangaball`
- `baseUrl`: `https://mangaball.com`
- `checkUrl`: `https://mangaball.com/recently-updated`

## نتيجة التحقق
لم يمكن إثبات أي قائمة/تبويب عام في هذا التشغيل، ولذلك بقيت `home_sections` فارغة. طلبات الصفحات العامة التي جُرّبت حُوّلت من `.com` إلى `https://mangaball.net` وأعادت HTTP 403 مع صفحة حجب Cloudflare (`Attention Required!`). لم نحاول تجاوز الحجب أو تسجيل الدخول أو حل CAPTCHA. هذا يمنع فحص عناوين الصفحات ومحتواها فعليًا الآن؛ المسارات البديلة لم تُعامل على أنها صالحة لمجرد تخمينها.

الروابط التي تعذر فحص محتواها بسبب الحجب:
- https://mangaball.com/ (الوجهة: https://mangaball.net/)
- https://mangaball.com/recently-updated (الوجهة: https://mangaball.net/recently-updated)
- https://mangaball.com/most-popular (الوجهة: https://mangaball.net/most-popular)
- https://mangaball.com/completed (الوجهة: https://mangaball.net/completed)
- https://mangaball.com/genres (الوجهة: https://mangaball.net/genres)

## تحديث الحزمة
أُبقيت وظائف المصدر الحالية كما هي. أضيف `getHomeSections()` ويعيد القائمة الفارغة نفسها، وقُبل `options` في `scrapeHome(options)` مع الحفاظ على جلب الصفحة الرئيسية الحالي افتراضيًا. لم تُضف أقسامًا ولا منطق URL/معلمات غير مثبت. نص `js_scrape` في manifest مطابق حرفيًا لملف `mangaball.js`.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
