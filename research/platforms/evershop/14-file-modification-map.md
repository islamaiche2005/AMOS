# خريطة الملفات المقترح تعديلها لاحقًا

هذه خريطة تنفيذ فقط؛ لم يُعدل أي ملف من الملفات أدناه في هذا التدقيق.

## 1. إصلاحات Core P0

### Session والأمن

- `packages/evershop/src/bin/lib/addDefaultMiddlewareFuncs.ts`
  - secure/httpOnly/sameSite، saveUninitialized، CSRF middleware، session policy.
- `packages/evershop/src/modules/auth/services/getCookieSecret.ts`
  - إزالة fallback وإلزام secret قوي.
- `packages/evershop/src/bin/lib/app.js`
  - HTTPS/proxy/security headers integration.
- `packages/evershop/package.json`
  - إضافة Helmet/CSRF/shared rate store dependencies إن اختيرت.

### GraphQL

- `packages/evershop/src/modules/graphql/services/graphqlMiddleware.js`
  - `validate` بدل `validateSchema`، depth/complexity، error policy، GET semantics.
- `packages/evershop/src/modules/graphql/api/graphql/route.json`
- `packages/evershop/src/modules/graphql/api/adminGraphql/route.json`
  - قصر methods إذا لم ينفذ GET وفق المواصفة.

### Payment secrets

- `packages/evershop/src/modules/stripe/graphql/types/StripeSetting/StripeSetting.admin.resolvers.js`
- `packages/evershop/src/modules/paypal/graphql/types/PaypalSetting/PaypalSetting.admin.resolvers.js`
- `packages/evershop/src/modules/stripe/pages/admin/paymentSetting/StripePayment.tsx`
- `packages/evershop/src/modules/paypal/pages/admin/paymentSetting/PaypalSetting.tsx`
  - configured flags/masking/rotate semantics، لا plaintext.
- Setting update service/resolvers ذات الصلة لتجنب حفظ masked placeholder.

### Order correctness

- `packages/evershop/src/modules/checkout/services/orderCreator.ts`
  - sequence/idempotency/locking.
- migration جديدة في `packages/evershop/src/modules/checkout/migration/`
  - order number sequence + indexes + idempotency column/constraint.
- `packages/evershop/src/modules/oms/services/cancelOrder.ts`
  - احترام `reStockAfterCancellation` واستخدام parameterized update.

### Page Builder safe GET

- `packages/evershop/src/modules/pageBuilder/pages/admin/pageBuilderEdit/index.ts`
- `packages/evershop/src/modules/pageBuilder/services/getOrCreateDraftChangeset.ts`
  - فصل read/open عن create-on-first-mutation.
- API operation create path لإنشاء Draft عند أول write.

## 2. `ar-DZ` وRTL Core

- `packages/evershop/src/components/common/locale/LanguageOption.jsx`
  - `ar-DZ`/canonical locale metadata.
- helper جديد تحت `packages/evershop/src/lib/locale/`
  - direction + canonical BCP47.
- `packages/evershop/src/lib/response/render.ts`
- `packages/evershop/src/components/common/react/server/render.tsx`
  - `lang` و`dir`.
- `packages/evershop/src/modules/oms/subscribers/**/` email templates
  - dynamic language/direction.
- `packages/evershop/src/lib/locale/provinces.ts`
  - DZ-49..DZ-58 وتصحيح aliases.
- tests تحت `packages/evershop/src/lib/locale/tests/` أو المسار المتبع.

### CSS logical conversion

- `packages/evershop/src/modules/base/pages/admin/all/global.scss`
- `packages/evershop/src/modules/base/pages/frontStore/all/global.scss`
- `packages/evershop/src/modules/cms/pages/admin/all/Navigation.scss`
- `packages/evershop/src/components/admin/NavigationItem*.scss`
- `packages/evershop/src/components/frontStore/catalog/Media.scss`
- بقية نتائج البحث عن left/right/margin-left/padding-right.

الأفضل إنشاء lint/check يمنع physical properties الجديدة في components direction-sensitive.

## 3. ملفات الترجمة

إنشاء:

- `translations/ar-dz/account.csv`
- `translations/ar-dz/admin.csv`
- `translations/ar-dz/blog.csv`
- `translations/ar-dz/catalog.csv`
- `translations/ar-dz/checkout.csv`
- `translations/ar-dz/general.csv`
- `translations/ar-dz/paypal.csv`
- `translations/ar-dz/store.csv`

وتدقيق `translations/fr/*.csv` للمصطلحات الجزائرية. يفضل script CI لفحص coverage/placeholders/duplicates.

## 4. Extensions جديدة

### `extensions/algeria-address`

```text
src/bootstrap.ts
src/migration/Version-1.0.0.ts
src/services/referenceData/*
src/graphql/types/Wilaya/*
src/graphql/types/Commune/*
src/api/addressLookup/*
src/components/admin/*
src/components/frontStore/checkout/*
src/pages/frontStore/checkout/* overrides/additions
```

المهام: 58 ولاية، communes bilingual، phone normalization، cascading selector، carrier mappings.

### `extensions/yalidine`

```text
src/bootstrap.ts
src/services/YalidineShippingProvider.ts
src/services/YalidineCarrier.ts
src/services/client.ts
src/services/statusMap.ts
src/services/addressMap.ts
src/api/webhook/route.json
src/api/webhook/[rawBody]verify.ts
src/api/webhook/handle.ts
src/graphql/types/*
src/components/frontStore/DeskSelector.tsx
src/components/admin/*
src/crons/reconcileTracking.ts
src/migration/Version-1.0.0.ts
```

### `extensions/dhd`

نفس العقد، code وclient/maps مستقلة. لا تنسخ UI المشتركة؛ استخرج package/utility محايدة إذا تكرر الكثير.

### `extensions/algeria-cod`

```text
src/bootstrap.ts
src/services/eligibility.ts
src/services/riskScore.ts
src/services/confirmation.ts
src/services/remittance.ts
src/migration/Version-1.0.0.ts
src/graphql/types/*
src/api/*
src/pages/admin/orderEdit/*
src/pages/admin/orderGrid/*
src/subscribers/order_placed/*
src/crons/*
```

### `extensions/algeria-oms`

Returns/RMA، delivery attempts، return-to-sender، SMS/WhatsApp، bulk manifests. يمكن دمجه مبدئيًا مع COD ثم فصله إذا اتسع.

### `extensions/algeria-invoicing`

invoice numbering، company/tax fields، PDF/export، credit notes، immutable snapshots.

## 5. Theme

إنشاء `themes/algeria-store/`:

- `package.json`, `tsconfig.json`, `theme.json`.
- `src/pages/all`, `homepage`, `productView`, `cart`, `checkout`.
- `src/components/common` و`frontStore` overrides.
- `public/fonts` وassets.
- Widget starter content وmetafield definitions.

## 6. Shipping Core optional

إذا احتاجت كل الموصلات commune/postcode primitives عامة:

- `packages/evershop/src/types/customerAddress.ts`
- `packages/evershop/src/types/shippingProvider.ts`
- `packages/evershop/src/modules/checkout/services/shipping/resolveZonesForAddress.ts`
- migrations لـpostcode/administrative areas.
- `packages/evershop/src/modules/checkout/pages/admin/shippingSetting/**`.

إذا احتاجت multi-parcel:

- `packages/evershop/src/modules/oms/types/carrier.ts`
- `packages/evershop/src/modules/oms/services/createShipment.ts`
- shipment schema/API/Admin UI.

## 7. Performance/Observability

- `packages/evershop/src/lib/response/render.ts`: cache assets/CSS.
- `packages/evershop/src/lib/locale/dictionary.ts`: webpack-level dictionary slicing.
- migrations للفهرسة.
- instrumentation middleware/services للأزمنة وquery counts وprovider latency/event lag.
- deployment config لـRedis rate store/CDN/WAF/secret manager.

## ترتيب التغيير

1. Core security/correctness tests + fixes.
2. Locale direction/provinces.
3. Algeria address Extension.
4. COD policy + OMS statuses.
5. Yalidine vertical slice end-to-end.
6. Theme + translations/content.
7. DHD، RMA، invoicing، optimizations.
