# Asura Scans — تقرير أقسام الصفحة الرئيسية

- **المعرّف:** `asurascans`
- **الموقع:** https://asurascans.com
- **نتيجة التحقق:** أمكن التحقق من صفحات قوائم عامة للكوميكس، وتحديث adapter الحالي دون تغيير وظائف التفاصيل والفصول والبحث.

## أدلة الأقسام العامة

1. [Browse Series](https://asurascans.com/browse/comics): صفحة عامة تعرض قائمة الأعمال وعناصر الفلترة الظاهرة `Latest Update`, `Status`, `Type`, `Genres`, `Creator`, و`Minimum Chapters`. استُخدمت كقائمة latest الافتراضية.
2. [Browse page 2](https://asurascans.com/browse/comics?page=2): أعادت مجموعة مختلفة من العناوين؛ لذلك يدعم `options.page` بإضافة معامل `page` العددي للصفحات الأكبر من 1.
3. [Completed](https://asurascans.com/browse?status=completed): عادت قائمة أعمال مع `Status: Completed` وأعمال حالتها completed. ثبتت دلالة `status=completed`.
4. [Genre: Comedy](https://asurascans.com/browse/comics?genres=comedy): عادت قائمة بعدد 92 وعرض `Genres 1`، مع أعمال من تصنيف الكوميديا. يثبت المثال تحديدًا هذا التصنيف دون تعميم كل الأنواع.
5. [الصفحة الرئيسية](https://asurascans.com/): تعرض أقسام Trending Comics وTrending Novels وLatest Updates وPopular؛ كما تعرض قوائم Trending Comics رابط All Comics إلى `/browse/comics`. لم يُضف Popular/Trending كخيارات مستقلة لأن تغيير الفترات (مثل Weekly/Monthly/All) ظَهَر كواجهة تفاعلية ولم يُتحقق من URL/معامل عام موثوق لها.
6. [قائمة الروايات](https://asurascans.com/novels): صفحة عامة تعرض الأعمال الرائجة وآخر التحديثات، لكنها ليست قائمة كوميكس ولم تُدرج في adapter الكوميكس الحالي.

## واجهة الأقسام

يعيد `getHomeSections()` مصفوفة الأقسام نفسها المعرفة في `home_sections` بالـmanifest. الخيارات المعتمدة: `latest` (المسار `/browse/comics`)، `completed` (المعامل `status=completed`)، و`genre_comedy` (المعامل `genres=comedy`). يضاف `page=N` عند `page > 1`. السلوك الافتراضي لـ` scrapeHome()` بلا خيارات يبقى تحميل قائمة الأعمال العامة، لكن عبر رابط Browse Series الذي ثبت علنًا.

## حدود التحقق

- صفحة `/browse` تقول إن البحث والتصفية يتطلبان JavaScript؛ لم نعد بناء أي API أو request مخفي. اختيار URL مقتصر على مسارات/معاملات شوهدت تعمل على صفحات عامة.
- لم تُستنتج أنواع أخرى، حالات أخرى، ولا صفحات ترتيب Popular المتغيرة زمنيًا.
- لم تُتجاوز CAPTCHA أو تسجيل دخول أو أي تقييد وصول.
- لم تتغير وظائف `scrapeSearch`, `scrapeDetails`, `scrapeChapters`, أو `scrapePages` عن النسخة السابقة.

## ملاحظة عقد Hikari (نسخة التبويبات)
يقرأ Hikari مصفوفة `tabs` (`title`, `query`, و`url` الاختياري)، ثم يستدعي `scrapeHome({query, page}, cookies, userAgent)`. يحتوي adapter في هذه الحزمة جسرًا يحول JSON `query` إلى خيارات الدالة الأصلية مع حفظ الترقيم. حقل `home_sections` محفوظ كبيانات وصفية، وليس واجهة التبويبات التي يقرأها إصدار Hikari المفحوص. حالات HTTP في سجل الرصد ملاحظات من بيئة الفحص، وليست اختبار تشغيل داخل Hikari أو دليلًا على توقف الموقع.
