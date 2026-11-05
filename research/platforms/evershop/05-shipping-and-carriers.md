# الشحن والناقلون

## فصل مفاهيمي مهم

EverShop يفصل بين:

- **ShippingProvider**: يعرض طرق الشحن وسعرها وموعدها أثناء Checkout.
- **Carrier**: ينفذ fulfillment بعد الطلب؛ tracking URL، label، void، live status، pickup.

موصل Yalidine أو DHD الجيد ينبغي أن يسجل الاثنين: Provider للتسعير/المكاتب، وCarrier للشحنة والتتبع/الملصق/webhook.

## ShippingProvider contract

`packages/evershop/src/types/shippingProvider.ts` يحدد:

- code/name/description.
- `zoneConfigFields` لبناء Admin form دون UI مخصص.
- `getMethods(ctx)` إلزامي.
- `validateMethod` اختياري.
- quote TTL وtimeout.

السياق immutable DTO:

- origin/destination.
- resolved zone.
- items: SKU/name/qty/weight/unit price/dimensions.
- totalWeight وtotalValue وcurrency.
- zoneConfig، بينما secrets تُقرأ من environment داخل Extension.

Provider يجب أن يعيد السعر بعملة Cart نفسها. لا يوجد conversion متعدد العملات.

## Zone resolution

Zone تطابق destination إذا:

1. البلد موجود في `shipping_zone_country`.
2. لا توجد قيود Province لذلك البلد، أو Province موجودة في `shipping_zone_province`.

يمكن أن تتداخل Zones، ويستدعي orchestrator كل المزودين المرتبطين بكل Zone. Postcode موجود في interface لكنه `Reserved` وغير مستخدم في v1. لا يوجد ترتيب/أولوية واضح يمنع duplicate coverage؛ النتائج deduplicate حسب provider+method ثم ترتب بالكلفة.

## Core Shipping

المزود المدمج يدعم:

- Methods إدارية.
- Rate لكل Zone.
- flat cost.
- price-based tiers.
- weight-based tiers.
- شروط `[min,max)` تمنع تداخل الحدود.
- default carrier code وservice code كـfulfillment hints.

الواجهة الفعلية أكدت أن Core هو المزود الوحيد المسجل حاليًا، ولا توجد Methods أو Zones. Admin يعرض Pages منفصلة للZones/Packages وProviders/Methods.

## Quote orchestration

- تحميل Zones والattachments.
- بناء context مرة لكل provider-zone.
- استدعاء providers بالتوازي مع `Promise.allSettled`.
- 5 ثوان افتراضيًا لكل provider، قابل للتعديل.
- فشل Provider لا يسقط بقية الطرق.
- snapshot يشمل provider/method/name/cost/carrier/service/delivery/metadata/fingerprint/time.
- إعادة quote عند تغير address/items/weight/value أو انتهاء TTL.

هذه بنية قوية جدًا للوصلات الخارجية.

## Packages وPacking

- كل منتج قابل للشحن يجب أن يملك `package_id`.
- package يحمل L/W/H وtare weight ووحدة Store-wide.
- Cart يحفظ `packages` JSONB.
- الاستراتيجية الافتراضية بسيطة: **طرد واحد** بأبعاد أكبر package حسب الحجم، وtare الخاص به، ووزن البضائع الإجمالي.
- Extension يستطيع استبدال `cartPackages` processor بخوارزمية cartonization.
- عند إنشاء label لشحنة جزئية، يعاد حساب طرد واحد من items تلك الشحنة.

القيد: Carrier `CreateLabelInput` يحمل `parcel` مفردًا، لا parcels متعددة. تعدد الشحنات مدعوم، لكن multi-parcel label داخل Shipment واحدة يحتاج توسيع العقد أو إنشاء Shipment لكل Parcel.

## Carrier contract

Carrier registry in-memory فقط، يقفل بعد bootstrap، ولا يوجد جدول carrier/enable toggle. العقد يدعم اختياريًا:

- `generateTrackingUrl`.
- `createLabel`.
- `voidLabel`.
- `fetchStatus`.
- `schedulePickup`.

Capabilities تنعكس على Admin لإظهار الأفعال المناسبة. shipment يحفظ tracking number، label URL/format، carrier shipment ID، metadata وtracking URL.

## تصميم Yalidine المقترح

### ShippingProvider `yalidine`

- zoneConfigFields: API center/account reference غير سري، markup، desk/home enable، allowed/blocked wilayas، free-shipping threshold اختياري.
- secrets: environment فقط.
- `getMethods`: تحويل `DZ-xx` والـcommune إلى codes Yalidine، ثم إرجاع `yalidine_home` و`yalidine_desk` حسب التغطية.
- method metadata: agency/desk id، quote id، raw service code، delivery estimate.
- TTL قصير إذا كان السعر API-live، أو بلا TTL إذا كانت rates محلية ثابتة.

### Carrier `yalidine`

- `createLabel`: إنشاء parcel/shipment وتسلم tracking/label.
- `generateTrackingUrl`.
- `fetchStatus` أو webhook mapping.
- mapping حالات الناقل إلى shipped/delivered/canceled أو custom codes ذات phase.
- idempotency key مشتق من order/shipment، وتخزين carrier reference في metadata.

## تصميم DHD المقترح

نفس البنية مع codes الخاصة بـDHD. لا تضع شرطًا `if carrier ===` في Core. كل موصل Extension مستقل يسجل code، config fields، REST webhook وتوقيعه، وstatus map.

## مكتب مقابل منزل

يمثلان كـShipping Methods منفصلين تحت Provider واحد:

- Home: يحتاج address + commune.
- Desk: يحتاج اختيار agency/office ID؛ يعاد في metadata ويحفظ في snapshot/order.

واجهة Checkout تحتاج component/GraphQL extension لإظهار اختيار المكتب ديناميكيًا؛ `ShippingMethod.metadata` وحدها لا تبني UI selector تلقائيًا.

## الأمن والموثوقية للوصلات

- مفاتيح API في environment/secret manager، لا `zoneConfig`.
- webhook public route مع raw body وتوقيع/HMAC وtimestamp/replay protection.
- idempotent inbound event handling.
- timeouts/retries مع jitter/circuit breaker، وعدم حجب بقية Providers.
- log redaction للهواتف والعناوين/tokens.
- mapping table/versioned reference data للولايات والبلديات والمكاتب.
- job polling fallback عندما لا يوجد webhook.
- reconciliation dashboard للشحنات التي اختلفت حالتها.

## ما يحتاج Core وما يمكن Extension

### Core

- إضافة الولايات 49–58.
- خيار postcode/commune-aware zone matching إذا أريد تعميمه.
- multi-parcel label contract إذا كان مطلبًا.
- تحسين address schema/validation ليقبل commune code رسميًا.

### Extension

- Yalidine وDHD بالكامل.
- desk selector، status mapping، webhooks، labels، tracking، pickup.
- pricing markup/free-shipping policy.
- packing algorithm وdelivery restrictions.

## درجة الجاهزية

- البنية الداخلية للدمج: **عالية**.
- Core Shipping الحالي للجزائر: **منخفضة** بلا Zones/Methods.
- بيانات العنوان: **متوسطة إلى منخفضة** بسبب 48 ولاية ولا communes.
- Yalidine/DHD end-to-end: **UNKNOWN** حتى بناء موصل واختباره في sandbox الناقل.
