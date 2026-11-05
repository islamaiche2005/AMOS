# المعمارية التقنية

## النمط العام

EverShop هو **Modular Monolith**: عملية Node/Express واحدة للويب، مع child processes للأحداث والمهام المجدولة، وقاعدة PostgreSQL مشتركة. كل وحدة Core تحمل API وGraphQL وPages وServices وMigrations وSubscribers واختبارات تخص نطاقها.

```text
Browser
  -> Express middleware/router
     -> Admin أو Storefront route
        -> route middleware chain
           -> GraphQL aggregation + services
              -> PostgreSQL
        -> React SSR HTML
        -> route-specific hydration bundle

PostgreSQL event table -> event subscriber child process -> subscribers
Cron child process     -> extension/core cron handlers
```

النمط ليس SPA. كل Route ينتج HTML كاملًا SSR ثم يتم Hydration في العميل. في الإنتاج يوجد Server bundle واحد لكل سياق (`frontStore` أو `admin`) بينما تبقى Client assets route-specific.

## التشغيل والإقلاع

المسار الفعلي يبدأ من `packages/evershop/src/bin/start/index.ts` ثم `bin/lib/startUp.js`:

1. تحميل البيئة والتهيئة.
2. إنشاء Express وHTTP server.
3. تحميل Core modules ثم Extensions حسب priority.
4. تشغيل `bootstrap.js` لكل وحدة/Extension.
5. قفل Hooks وRegistry وCarrier Registry، ومنع mutations المتأخرة.
6. التحقق من Schema التهيئة وتعطيل mutations عليها.
7. تشغيل migrations تلقائيًا.
8. Provision لمتافيلدات Theme الفعال.
9. بدء الاستماع.
10. تشغيل Event subscriber وCron كعمليتين فرعيتين.

أثر مهم: تشغيل الخادم في بيئة جديدة ليس read-only؛ migrations تعمل تلقائيًا. يجب أن تكون سياسة النشر واعية بهذا، مع backup وmigration rehearsal.

## الوحدات والحدود

الوحدات الأساسية مقسمة حسب السياق الوظيفي:

- `catalog`: المنتجات، التصنيفات، المجموعات، attributes، variants، الصور، recommendations.
- `checkout`: Cart، pricing orchestration، addresses، shipping providers/zones/packages، order placement.
- `oms`: حالات الطلب والشحن، multi-shipment، carrier capabilities، fulfillment.
- `customer` و`auth`: العملاء، العناوين، حسابات Admin، sessions وJWT.
- `cms` و`pageBuilder`: الصفحات والWidgets والPlacements والDrafts/Rollouts.
- `setting` و`tax` و`promotion`: تهيئة المتجر، الضرائب، coupons والخصومات.
- `stripe` و`paypal` و`cod`: طرق الدفع كModules مستقلة.
- `graphql` و`base`: البنية العرضية المشتركة.

الفصل جيد عمليًا، لكنه ليس Domain Isolation صارمًا: Modules تستورد خدمات وجداول من بعضها مباشرة، وكلها تشترك في PostgreSQL وRegistry global.

## Routing وMiddleware

كل Route يعرف بواسطة `route.json`، ويتضمن Methods وPath وAccess، وصفحات Storefront قد تعلن `editable: true`.

- API paths تُسبق تلقائيًا بـ`/api`.
- Admin page paths تُسبق بـ`/admin`.
- Middleware functions تأتي من الملفات المحيطة بالRoute، واسم الملف ذو الأقواس يحدد الترتيب والاعتماد.
- Middleware بطول 3 arguments عادي، وبطول 4 لمعالجة الأخطاء.
- Payload schemas من JSON تُفحص بواسطة AJV في مسارات REST ذات body parser القياسي.
- Route access الافتراضي للAPI private؛ يوجد 37 public و115 private.

الأسلوب قوي للتوسعة، لكنه يعتمد على convention ومعرفة دقيقة بالترتيب. الخطأ في الاسم أو signature قد يسبب double-next/headers-sent؛ تعليقات المصدر تبين أن الفريق عالج هذا أكثر من مرة.

## GraphQL

- Storefront endpoint: `/api/graphql` public.
- Admin endpoint: `/api/admin/graphql` private.
- `.admin.graphql` و`.admin.resolvers` لا تدخل Storefront schema.
- Pages لا تنتظر العميل لطلب GraphQL؛ buildQuery يجمع استعلامات المكونات ويشغلها قبل SSR.
- Widget schemas يمكنها إضافة SDL وSettings union ديناميكيًا.
- يوجد Request-scoped loaders لبعض Widget links وMetafield definition cache.

الضعف الأبرز موثق في تقرير الأمن: middleware يستخدم `validateSchema(schema, document)` بدل `validate(schema, document)`، ولا توجد حدود عمق/تعقيد.

## Hooks وProcessors وRegistries

هناك نمطان رئيسيان:

- `hookable` مع `hookBefore`/`hookAfter` لاعتراض خدمات مثل create/update product، order creation، cancellation وlabel purchase.
- `addProcessor/getValue/getValueSync` لبناء pipelines مثل Cart fields، payment methods، validation، configuration schema وpacking.

Registries مستقلة للـWidgets وShipping Providers وCarriers وEntity Scopes. قفلها بعد bootstrap يمنع تغييرات runtime غير المتوقعة.

هذه هي نقطة القوة الأساسية لمشروع الجزائر: يمكن تسجيل Yalidine/DHD وCOD policy وpacking strategy وWidgets دون fork شامل للCore.

## Events وCron

بعض أحداث catalog تنشأ بواسطة PostgreSQL triggers داخل جدول `event`. Child process يستهلك الأحداث ويشغل Subscribers الموجودة في مجلدات حسب اسم الحدث. توجد Events تطبيقية مثل `order_placed`. Extensions يمكنها إضافة Subscribers وCrons.

الإيجابيات:

- عزل الأعمال غير المتزامنة عن request.
- سهولة إضافة email، tracking sync، analytics.
- DB queue أبسط من broker خارجي.

المخاطر:

- لا توجد دلالة واضحة في المصدر المفحوص على dead-letter queue متقدم أو retry policy غني.
- throughput مربوط بPostgreSQL وعملية المستهلك.
- يلزم Observability لقياس event lag والفشل قبل الإنتاج.

## Extensions

المسار المتوقع: `extensions/<name>/src` أثناء التطوير و`dist` في runtime. التهيئة في `system.extensions` تحدد enabled وpriority. Extension يمكنه تقديم:

- bootstrap، REST routes، GraphQL types/resolvers.
- Admin/Storefront pages/components.
- Subscribers وCrons.
- ShippingProvider وCarrier.
- Hooks/Processors وWidget types.
- migrations خاصة به إن اتبع بنية Module المكتشفة بواسطة runtime.

يوجد Sample كامل في `packages/create-evershop-app/sample/extensions/sample`.

## Themes

Theme فعال واحد من `system.theme`. Resolution precedence للمكونات:

1. Theme `dist/components`.
2. Extensions `dist/components`.
3. Core components.

Theme يستطيع إضافة Pages/Components/Public assets و`theme.json` للمحتوى، دون تعديل Core. الفصل بين Theme وExtension واضح: Theme للعرض والمحتوى، Extension للسلوك/التكامل/البيانات.

## الإعدادات والبناء

- `node-config` + environment variables + settings table.
- DB connection من environment variables فقط، Pool max 20، مع SSL modes.
- React 19 في package الفعلي؛ `CLAUDE.md` يذكر React 18، ما يكشف drift توثيقيًا.
- SWC لتجميع source إلى dist، Webpack 5 للSSR/client، Tailwind 4 وSass.
- production chunks منفصلة: admin vendor، storefront vendor، common، context components، route bundle.
- static assets ذات content hash وcache طويل.

## نقاط القوة

- قابلية توسيع حقيقية وليست شكلية.
- transactions في flows الحرجة.
- عقود Types واضحة للشحن والناقلين.
- Page Builder وTheme content protocol متقدمان.
- SSR/MPA مناسب للSEO.
- فصل Admin GraphQL عن Storefront schema.

## نقاط الضعف المعمارية

- convention-heavy وقليل التوثيق المتاح محليًا بعد غياب `wiki/`.
- migrations تلقائية عند startup دون بوابة تشغيل منفصلة.
- state وregistries عالمية داخل العملية؛ التوسع الأفقي يحتاج عناية بالSessions وRate limiting والأحداث.
- بعض docs/comments متقادمة أو متناقضة؛ مثال `Carrier` type comment يذكر جدول carrier، بينما registry والمigration يؤكدان عدم وجوده.
- GET الخاص بمحرر Page Builder قد ينشئ Draft، وهو خلط بين القراءة والكتابة.
- API public Cart يعتمد على UUID كـcapability بدل ownership صريح.

## ما يحتاج Core وما يمكن Extension

يحتاج Core: إصلاح security/session/GraphQL، RTL infrastructure، بيانات الولايات، order number concurrency، GET side effect، وبعض الفهارس.  
يمكن Extension: Yalidine/DHD، COD policy، commune dataset/UI، delivery webhook/polling، Widgets محلية، فواتير/تصدير، وعمليات returns المتخصصة.  
يفضل Theme: هوية بصرية، RTL layout، صفحات Storefront، content manifest.
