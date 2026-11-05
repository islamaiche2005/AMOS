# API والأمن والأداء

## جرد API

- 152 REST API route.
- 115 private و37 public.
- GraphQL Storefront public على `/api/graphql`.
- GraphQL Admin private على `/api/admin/graphql`.
- Webhook مؤكد: Stripe `/api/stripe/webhook` public بتوقيع.
- Page Builder: 10 APIs خاصة للchangesets/operations/publish/rollouts.
- Checkout: 29 APIs، OMS: 12، Catalog: 27، Customer: 15.

Access private يمر عبر Admin JWT أو Admin session cookie حسب middleware، مع role routes. Storefront customer authentication لها middleware مستقلة.

## أهم النتائج الأمنية

| الدرجة | النتيجة | الدليل/الأثر |
|---|---|---|
| حرجة | Cookie الجلسة تضبط `secure=false` في production | `bin/lib/addDefaultMiddlewareFuncs.ts`; يمكن إرسالها فوق HTTP إذا لم يفرض proxy HTTPS |
| عالية | Secret افتراضي `keyboard cat` | `auth/services/getCookieSecret.ts`; تزوير cookies إذا لم يضبط config |
| عالية | لا CSRF protection ظاهر | Admin pages تعتمد session cookies وREST mutations؛ SameSite غير مضبوط صراحة |
| عالية | أسرار Stripe/PayPal المخزنة تعاد plaintext للمشرف | Admin GraphQL + Inputs عادية |
| عالية | GraphQL query validation خاطئ | `validateSchema(schema, document)` بدل `validate(schema, document)` |
| عالية | لا depth/complexity/cost limits لـGraphQL | public endpoint قابل لاستهلاك CPU/DB ضمن rate limit |
| متوسطة | لا Helmet/CSP/HSTS/X-Frame-Options صريحة | headers defense-in-depth غائبة |
| متوسطة | Cart UUID هو bearer capability | public mutations/order placement بلا binding صريح |
| متوسطة | Rate limiting MemoryStore لكل process | لا يتشارك بين replicas ولا يصد distributed attacks |
| متوسطة | Upload MIME يعتمد على reported mimetype | يلزم magic-byte validation وفحص malware حسب البيئة |
| متوسطة | Page Builder GET يمكنه إنشاء Draft | safe-method semantics وaudit/no-write expectations |

هذه مراجعة source، وليست penetration test. لم يُنفذ استغلال.

## Authentication

### Admin pages

Session في PostgreSQL، يتحقق من `admin_user.status` ثم يزيل password من context. غير المصادق يعاد login.

### Admin API

- JWT bearer access token مع issuer/audience/tokenKind.
- access/refresh secrets منفصلة ومطلوبة.
- يمكن قراءة Admin session cookie الموقعة أيضًا لسياق API.
- roles إما `*` أو route IDs مفصولة بفواصل.

كلمة المرور bcryptjs rounds=10، لكن الحد الأدنى 6 فقط؛ يجب رفعه أو اعتماد passphrase/MFA.

### Customer

JWT/session context متاح، وguest checkout قابل للتهيئة. يجب تدقيق كل public customer/cart route مستقلًا للـownership؛ لم يثبت نظام authorization policy مركزي مماثل لـAdmin.

## Session/Cookie hardening

القيمة الحالية:

- maxAge يوم.
- `saveUninitialized=true` في middleware الأساسي.
- لا sameSite صريح.
- secure=false في production.
- express default httpOnly غالبًا true، لكنه غير موثق صراحة.

الإصلاح:

- secure=true في production خلف HTTPS صحيح.
- httpOnly=true، sameSite=lax أو strict حسب flows، و`__Host-` prefix حيث أمكن.
- cookie secret عشوائي إلزامي، لا fallback.
- saveUninitialized=false.
- session rotation بعد login/privilege change.
- CSRF token للعمليات cookie-authenticated.
- proxy hop validation وHTTPS redirect/HSTS.

## XSS وSanitization

`sanitize-html` يعالج raw EditorJS HTML ويزيل scripts/event handlers/unsafe URLs، مع السماح بعناصر media/iframe وبعض class/id/style. هذا جيد، لكن السماح بـstyle/iframe يزيد surface ويحتاج allowlist domains/CSP.

`themeConfig.headTags.scripts` يسمح scripts من config الموثوق؛ يجب حصر صلاحية تغييره بالمشغل وعدم إدخاله من content غير موثوق.

## Uploads

- allow-list MIME مع SVG غير مسموح افتراضيًا.
- 10MB افتراضيًا وحدود حسب النوع.
- storage providers: local/S3/Azure/GCS.
- image proxy يسمح hosts حسب config.

ينقص: content sniffing، decompression bomb limits، antivirus workflow، private bucket policies وsigned URLs حسب الاستخدام.

## Rate limiting

- Pages 300/min/IP.
- API 120/min/IP.
- Auth endpoints 8/15min/IP.
- static/health exempt.
- trust proxy numeric.

جيد كشبكة أمان single-node. للإنتاج: Redis/shared store، WAF/CDN، bot rules، account-based throttling وobservability.

## GraphQL

الإيجابيات:

- Admin schema منفصلة.
- request-scoped caches/loaders.
- parse errors تلتقط.

المشكلات:

- يجب استعمال `validate(schema, document, rules)`.
- لا query depth/field count/complexity.
- لا persisted/allowlisted queries.
- GET route معلن، لكن body parser يقرأ body فقط؛ السلوك غير متسق مع GraphQL-over-HTTP.
- error handler يعيد أول error؛ يجب منع stack/details في production.
- introspection/graphiql policy غير ظاهرة.

## REST validation

AJV payloadSchema مستخدم في كثير من routes، وbody parser `inflate:false` يقلل ضغط payload attacks. لكن ليست كل Handlers TypeScript أو بنفس الصرامة؛ ملفات JS legacy عديدة، وبعض errors ترجع `e.message` مباشرة.

## الأداء: نقاط القوة

- SSR + route-specific hydration.
- client chunks content-hashed ومنفصلة للسياق/routes.
- shared vendor/common chunks مع cache سنة للstatic assets.
- responsive image proxy، srcset، width/height وpreload scan.
- PostgreSQL pool max 20.
- GIN product search وURL indexes.
- provider quotes parallel + timeout + fingerprint/TTL cache.
- request-scoped loaders لبعض GraphQL widget links.

## الأداء: المخاطر

### 1. Sync filesystem per production request

`renderProduction` يقرأ `index.json` وكل CSS بـ`readFileSync` لكل request ثم inline CSS. OS cache يخفف، لكن event loop يتوقف ويعاد إرسال CSS في كل HTML. الأفضل cache in-memory عند boot/build fingerprint، أو external CSS مع preload حسب القياس.

### 2. Full translation dictionary

كل صفحة تشحن dictionary locale كاملًا في `eContext`. source يذكر أن slicing أُلغي لعدم اكتماله. مع `ar-dz`/fr وAdmin كبير قد يزيد HTML/parse cost. الحل webpack-level key collector أو chunked dictionaries.

### 3. لا page/data cache واضح

SSR وGraphQL/DB يعادان لكل request. يلزم CDN/HTTP caching للصفحات العامة أو query cache مع invalidation، خصوصًا catalog/category/homepage.

### 4. فهارس Order

لا تظهر فهارس كافية للstatus/customer/date grids؛ يجب قياسها.

### 5. N+1

بعض loaders موجودة، لكن resolver inventory واسع ولم يثبت تغطية كل العلاقات. استخدم query tracing وpg_stat_statements على صفحات catalog/order grids.

### 6. الصور

Image proxy ممتاز مبدئيًا، لكن caching/storage limits وremote host policy يجب ضبطها؛ otherwise resize CPU يمكن استنزافه.

## أولويات الإصلاح قبل الإنتاج

1. Cookie/secret/CSRF/Helmet+CSP.
2. عدم إرجاع payment secrets.
3. GraphQL validate + limits + error policy.
4. shared rate limit/WAF.
5. Cart ownership/idempotency.
6. order number concurrency.
7. performance baseline: k6/Artillery + pg_stat_statements + Web Vitals.
8. cache SSR assets/dictionaries وتدقيق indexes.
