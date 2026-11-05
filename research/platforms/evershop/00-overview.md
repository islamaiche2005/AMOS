# نظرة عامة على التدقيق العميق لـ EverShop

تاريخ التدقيق: 2026-08-16  
المشروع المفحوص: EverShop 2.2.1  
نطاق المصدر: `packages/evershop/src` مع الحزم، الاختبارات، الترجمات، ملفات التهيئة وملفات migrations ذات الصلة.

## الخلاصة التنفيذية

EverShop هنا ليس متجرًا جاهزًا للسوق الجزائري بمجرد تغيير العملة واللغة، لكنه أساس تقني قوي وقابل للتوسعة. بنيته عبارة عن Modular Monolith فوق Express وReact SSR/PostgreSQL، مع وحدات مستقلة وظيفيًا، Routes قائمة على الملفات، GraphQL وREST، Hooks/Processors، Events/Subscribers، Extensions، Themes وPage Builder متقدم.

أقوى ما في المشروع هو الفصل بين Core وExtensions، نموذج المنتج والـMetafields، طبقة الشحن الجديدة ذات `ShippingProvider` و`Carrier`، والمعالجة transactionally للطلبات والشحنات. أكبر الفجوات أمام الجزائر هي: العربية وRTL، مرجع الولايات القديم (48 ولاية فقط)، غياب البلديات كنموذج بيانات، عدم وجود موصلات Yalidine/DHD، وCOD بسيط بلا قواعد مخاطر/مناطق/رسوم/فشل تسليم.

توجد أيضًا أولويات أمنية وتشغيلية لا ينبغي تأجيلها قبل الإنتاج: Cookie جلسة غير Secure في الإنتاج كما هو مكتوب حاليًا، Secret افتراضي ضعيف، غياب حماية CSRF وHelmet/CSP، أسرار دفع مخزنة في جدول settings تُعاد للمشرف وتظهر في Inputs عادية، وعدم تطبيق حدود عمق/تعقيد GraphQL. توجد أخطاء تقنية إضافية عالية الأثر: توليد `order_number` قابل للتصادم عند التزامن، إعداد `reStockAfterCancellation` لا يُحترم في تنفيذ الإلغاء، واستخدام `validateSchema` بدل `validate` للتحقق من GraphQL document.

## ما تم فحصه

- 2,867 ملفًا تقريبًا خارج build و`node_modules`.
- الحزم الثلاث: `@evershop/evershop` و`@evershop/postgres-query-builder` و`create-evershop-app`.
- 18 وحدة Core: auth، base، blog، catalog، checkout، cms، cod، customer، graphql، oms، pageBuilder، paypal، promotion، setting، stripe، tax وغيرها.
- 152 REST API route: 115 private و37 public، إضافة إلى 53 صفحة Admin و29 صفحة Storefront.
- ملفات migrations والعلاقات والقيود والفهارس، دون تشغيل أي migration.
- التدفقات: المنتج، variants، cart، checkout، order، payment، shipment، cancellation، refund، Page Builder، themes، localization.
- الواجهة الفعلية على `http://localhost:3000/` و`/admin` وصفحات المنتجات والإعدادات والشحن والدفع وPage Builder.
- الأمن والأداء وقابلية التوسعة، مع بحث خاص باحتياجات الجزائر.

## درجات اليقين المستعملة

- **CONFIRMED**: مثبت مباشرة من المصدر أو من DOM/واجهة تعمل فعليًا.
- **INFERRED**: استنتاج معماري قوي من أكثر من مسار أو عقدة، لكن لم يُنفذ end-to-end.
- **UNKNOWN**: لا توجد أدلة كافية أو يلزم اختبار يكتب في قاعدة البيانات/اتصال خارجي.

## حالة البيئة الفعلية

- لوحة الإدارة عاملة ومصادق عليها، الإصدار المعروض 2.2.1.
- المتجر يعمل، لكنه خالٍ بصريًا تقريبًا من محتوى الصفحة الرئيسية والمنتجات.
- لوحة المعلومات تعرض 0 طلبات و0 مبيعات ولا توجد Best Sellers.
- مزود الشحن المسجل في الواجهة هو Core Shipping فقط؛ لا توجد Methods ولا Zones منشأة.
- توجد حزمة افتراضية `Standard Box` بمقاس `30 × 25 × 10 cm` ووزن فارغ `0 kg`.
- Stripe وPayPal وCOD معطلة في الإعدادات الحالية.
- Page Builder يعرض مكتبة فعلية من 26 Widget ضمن Content/Commerce/Navigation/Marketing/Layout.

## حدود التدقيق

- لم يوجد مجلد `wiki/` رغم أن `CLAUDE.md` والمصدر يحيلان إليه بكثافة؛ لذلك عوملت تعليقات المصدر والاختبارات والعقود كمرجع أساسي. هذه فجوة توثيقية مؤكدة.
- لا توجد بيانات كتالوج منشورة تسمح بفحص Product Detail/Listing/Checkout بصريًا بصورة كاملة.
- لم يُنشأ طلب تجريبي، لأن ذلك سيكتب Cart/Order/Payment/Inventory في قاعدة البيانات ويتعارض مع شرط عدم تعديلها.
- لم تُستدع APIs خارجية لناقل أو بوابة دفع.
- لم تُنفذ migrations أو build أو test suite لتجنب أي مخرجات مبنية أو كتابة غير ضرورية.
- لا توجد metadata لـGit في نسخة العمل، لذلك تعذر استخدام `git status`; التحقق تم بمراجعة الملفات المنشأة داخل `research/evershop-deep-audit/` فقط.
- فتح صفحة Page Builder هو GET، لكن تنفيذها يستدعي `getOrCreateDraftChangeset` وقد ينشئ Draft فارغًا إن لم يوجد. الواجهة أعادت Draft UUID موجودًا، لكن **UNKNOWN** هل كان سابقًا أم أن GET أنشأه. هذه بحد ذاتها ملاحظة تصميمية: GET ذو side effect محتمل.

## حكم الملاءمة للجزائر

| المجال | الحالة | الحكم |
|---|---|---|
| DZD وDZ | موجودان | مناسب أساسًا |
| الولايات | 01–48 فقط | غير مكتمل، يجب إضافة 49–58 |
| البلديات | City نص حر | غير كافٍ للناقلين المحليين |
| العربية | خيار `ar` فقط بلا حزمة ترجمة | غير جاهز |
| RTL | لا `dir=rtl` واستعمال واسع لـleft/right | غير جاهز |
| COD | موجود مع Capture يدوي | أساس جيد، لكنه بدائي للسوق المحلي |
| Yalidine/DHD | غير موجودين | يحتاجان Extensions |
| مكتب/منزل | يمكن تمثيله كMethods | يحتاج موصل وبيانات metadata |
| تتبع/ملصقات | عقود Carrier جاهزة | مناسب للدمج |
| Theme محلي | النظام جاهز | يحتاج Theme جديد لا تعديل Core UI |

## الملفات الناتجة

التقارير 01–16 تفصل المعمارية، قاعدة البيانات، المنتج، دورة الطلب، الشحن، COD، التعريب، UX، Page Builder، Themes، API/Security/Performance، فجوات الجزائر وخريطة التنفيذ والتوصيات.
