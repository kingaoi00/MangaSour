# mangafox — أدلة إعادة البناء والنتيجة

## تصنيف الجرد
من صف `mangafox` في `/workspace/hikari_manhwa_sources.csv`: `baseUrl=https://fanfox.net`، و`checkUrl=https://fanfox.net`، والتصنيف «محتوى مصوّر: مانغا/مانهوا/كوميكس» (ثقة عالية). اعتُمد الصف فقط لاستخراج هذه البيانات، ولم تُفتح حمولة إصدار أو أي ملفات محظورة.

## صفحات عامة فُحصت
- https://fanfox.net — استجابة HTML عامة؛ تظهر أقسام التحديثات والعناوين، واستمارة البحث `form#searchform` ذات `action="/search"` ومدخل `input[name="title"]`، وروابط التنقل `/releases/`, `/ranking/`, `/directory/`.
- https://fanfox.net/directory/ — عنوان الصفحة «Manga Directory Page 1» وبطاقات داخل `.manga-list-1-list` مع صور `.manga-list-1-cover` وروابط `/manga/<slug>/`.
- https://fanfox.net/search?title=star — عنوان بحث فعلي واستجابة HTML بها `.manga-list-4`؛ استعلام البحث يستخدم `title`.
- https://fanfox.net/manga/star_martial_god_technique/ — صفحة تفاصيل فعلية، تحتوي `.detail-info`, `.detail-info-cover`, `.detail-info-right`، وروابط فصول ضمن `.detail-main-list-main a[href*="/c"]`؛ عنوان وملخص ومؤلف وتصنيفات وحالة «Ongoing» ظهرت في الصفحة.
- https://fanfox.net/manga/star_martial_god_technique/c935/1.html — صفحة قارئ فصل فعلية. markup المرصود يحتوي `.reader-main .reader-main-img` لكن `src` هو `loading.gif` والصورة تُحمّل ديناميكيًا، لذلك لم تُستخرج صورة فعلية ولم تُخمن واجهة API/JS داخلية.

## الوظائف
- `scrapeHome`: فهرس directory وقائمة عناصره وترقيم أساسي.
- `scrapeSearch`: استعلام `title` ونتائج البحث وترقيم أساسي.
- `scrapeDetails`: معلومات العنوان والغلاف والمؤلف والتصنيفات والوصف والحالة وعدد الفصول الظاهر.
- `scrapeChapters`: روابط/عناوين الفصول المعروضة في التفاصيل.
- `scrapePages`: يكتشف الصورة في القارئ إن كانت موجودة في HTML؛ يعيد خطأ صريحًا عند ظهور placeholder فقط.
- نوع المحتوى يوسم `contentType: "image"`.

## القيود والتحقق
لم يظهر CAPTCHA أو تسجيل دخول مطلوبًا في الصفحات العامة التي فُحصت. لم يتم تجاوز أي قيود. قراءة صفحات القارئ غير مكتملة لأن HTML المرصود لا يكشف إلا صورة التحميل placeholder؛ يلزم سلوك تحميل غير متاح من HTML العام وحده. لم يُختبر adapter داخل Hikari، كما أن تفاصيل بعض حقول CSS تستند إلى markup المرصود وتبقى قابلة للتغير. `node --check` نجح. ملف manifest نص واضح غير مشفر، ولا يوجد ادعاء بأن التطبيق يقبله إن كان يتطلب حمولة مشفرة.


## أقسام القوائم التي جرى التحقق منها (2026-12-27)
التحقق من صفحات FanFox العامة أظهر أقسامًا فعلية دون تسجيل دخول أو CAPTCHA: [Latest Updates](https://fanfox.net/releases/)، [Ranking](https://fanfox.net/ranking/)، وصفحة Browse العامة [All](https://fanfox.net/directory/). صفحة Browse تكشف روابط [New Updated](https://fanfox.net/directory/updated/)، [Completed](https://fanfox.net/directory/completed/)، و[Ongoing](https://fanfox.net/directory/ongoing/). كما تكشف في صفحة Browse خيارات الفرز المرصودة: [Alphabetical](https://fanfox.net/directory/?az)، [Popularity](https://fanfox.net/directory/)، [Rating](https://fanfox.net/directory/?rating)، [Chapters](https://fanfox.net/directory/?latest)، و[News](https://fanfox.net/directory/?news). الرابطان الظاهران يطابقان خيار الترتيب الافتراضي popularity. تمت مشاهدة صفحة [Action](https://fanfox.net/directory/action/) وكذلك تبويبات الحالة والفرز عليها، لكن لم تُدرج تصنيفات الأنواع كلها في manifest لأن قائمة النوع الكامل غير موثقة هنا؛ يبقى اختيار الأنواع المنفصلة خارج نطاق الأقسام الثابتة. الصفحة [directory/?page=2](https://fanfox.net/directory/?page=2) ردت بمحتوى قائمة عام، ويُستخدم page= فقط مع مسارات browse status التي تدعمها الشيفرة.

`Scraper.getHomeSections()` يعيد تبويبات Browse والتحكمين Latest Updates وRanking نفسها الممثلة في manifest؛ `scrapeHome({section,page})` يختار المسار المرصود، ويظل الاستدعاء الافتراضي `directory` كما كان. لم يُضف مسار Hot: بالرغم من رابط homepage إلى `/hot/`، الصفحة المباشرة لا تعرض قائمة أعمال في الاستخراج العام (تعرض غلاف الموقع وروابط تذييل فقط). لم تُخمن واجهات أخرى أو endpoints.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
