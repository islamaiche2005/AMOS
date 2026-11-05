# تحليل فجوات السوق الجزائري

## ملخص القرار

EverShop مناسب كأساس هندسي، لكنه يحتاج طبقة Productization محلية كبيرة. التقدير النوعي:

- Core commerce maturity: 7/10.
- Extensibility: 9/10.
- Algeria reference/address readiness: 3/10.
- Arabic/RTL readiness: 1/10.
- Local carrier readiness: 2/10 وظيفيًا، 8/10 من ناحية عقود الدمج.
- COD operational readiness: 4/10.
- Production security readiness قبل الإصلاح: 4/10.
- Current visual launch readiness: 2/10 بسبب صفحة فارغة وغياب Theme.

هذه الدرجات تقديرية وليست benchmark آليًا.

## مصفوفة الفجوات

| المجال | الموجود | الفجوة | المسار الأنسب | الأولوية |
|---|---|---|---|---|
| البلد/العملة | DZ وDZD | formatting محلي يحتاج QA | Core setting/Theme | P0 |
| الولايات | 48 ولاية | 49–58 مفقودة | Core reference data | P0 |
| البلديات | city نص حر | codes/names/aliases غائبة | Extension data/UI | P0 |
| العربية | `ar` option فقط | لا `ar-dz` CSV | Core + translations | P0 |
| RTL | لا dir/logical CSS | layout/email/admin مكسور | Core + Theme | P0 |
| الفرنسية | حزمة fr | localization محلي/محتوى | QA + content | P1 |
| Product content | لغة واحدة | عربي/فرنسي للبيانات | Extension أو Core redesign | P0 decision |
| COD | enable/capture | risk/fees/eligibility/reconciliation | Extension | P0 |
| Yalidine | غير موجود | quote/desk/home/label/tracking | Extension | P0 |
| DHD | غير موجود | quote/label/tracking | Extension | P1 |
| Office delivery | metadata ممكن | selector + office data | Extension + Theme | P0 |
| Phone | generic | +213 normalization/OTP | Extension | P0 |
| Failed delivery | cancel shipment فقط | attempts/return/remittance | Extension OMS | P0 |
| Returns/RMA | Stripe refund فقط | returns lifecycle | Extension | P1 |
| Invoices | tax/order data | فاتورة/أرقام/NIF/NIS/RC | Extension | P1 |
| SMS/WhatsApp | email events | قنوات محلية | Extension | P1 |
| SEO Arabic | locale URLs | content localization/RTL metadata | Core + Theme | P1 |
| Admin ops | OMS عام | carrier/COD dashboards وbulk actions | Extension UI | P0/P1 |
| Security | أساس auth/rate limit | cookies/CSRF/CSP/secrets/GraphQL | Core | P0 |

## العنوان الجزائري

النموذج المقترح:

```text
country_code = DZ
wilaya_code  = DZ-01..DZ-58
commune_code = internal stable code + carrier mappings
city/commune_label_ar
commune_label_fr
address_line_1/2
postcode optional
phone_e164
delivery_mode = home | desk
carrier_office_id optional
```

لا تستعمل الاسم كسند تكامل؛ الأسماء تختلف في spelling/accents/transliteration. أنشئ جدول mapping versioned لكل Carrier.

يمكن إبقاء core `city` populated بالنص للcompatibility، مع extension metadata/code في حقول إضافية أو جدول address extension. الأفضل على المدى البعيد دعم `administrative_area_level_2`/commune code في Core address contract.

## دورة COD محلية مقترحة

```text
placed
 -> awaiting_confirmation
 -> confirmed | rejected | unreachable
 -> ready_for_carrier
 -> shipped
 -> out_for_delivery (custom phase=shipped)
 -> delivered
 -> cash_expected
 -> remitted

failure branches:
 -> failed_attempt
 -> rescheduled
 -> returned_to_sender
 -> restocked/exception
```

لا تجعل remittance `payment_status=paid` فور delivery إذا كان التاجر يعتبر الدفع مكتملًا عند استلام تحويل الناقل. يمكن Custom statuses أو reconciliation entity تفصل cash collected عن cash remitted.

## قواعد COD الأساسية

- phone verified.
- max cart value.
- allowed wilaya/commune/carrier/method.
- block high-risk products أو prepayment جزئي.
- customer success/failure ratio.
- duplicate active orders/velocity.
- manual review threshold.
- audit reason لكل رفض/override.

## الناقلون

### بيانات ثابتة

- wilaya/commune/office maps.
- service codes home/desk.
- supported areas وfees عند عدم توفر real-time API.

### Runtime

- quote with TTL.
- create shipment/label idempotently.
- tracking webhook/polling.
- status mapping.
- pickup/manifest إن دعمه API.
- retry/dead-letter/reconciliation.

### UI

- delivery method selector.
- office search by wilaya/commune.
- price + ETA.
- Admin create-label/bulk manifest.
- tracking timeline للعميل.

## Theme وContent

Theme starter يجب أن يأتي بمحتوى حقيقي بدل blank homepage:

- Arabic-first header/footer.
- announcement عن التوصيل والدفع عند الاستلام.
- category mosaic وfeatured collections.
- trust strip.
- FAQ للتوصيل والإرجاع.
- carrier coverage/delivery estimator.
- legal/contact/company data.

## Security gate

لا يوصى بأي Pilot production قبل:

- secure cookies + mandatory secret.
- CSRF وsecurity headers.
- payment secret remediation.
- GraphQL validation/limits.
- order idempotency/number sequence.
- backup/restore test.
- webhook verification/replay protection.
- PII log redaction.

## MVP جزائري واقعي

### يجب أن يتضمن

- ar-DZ + fr، RTL كامل.
- 58 ولاية + communes.
- COD policy + confirmation.
- Yalidine واحد على الأقل، Home/Desk.
- Order/shipment status mapping وتتبع.
- Theme starter غير فارغ.
- security P0.
- dashboard/bulk ops أساسية.

### يمكن تأجيله

- DHD الثاني بعد ثبات abstraction.
- advanced RMA.
- payment online محلي.
- multi-parcel cartonization.
- sophisticated recommendations.
- collaborative Page Builder approvals.

## معايير نجاح Pilot

- 0 duplicate orders في retry/concurrency tests.
- 100% mapping للولايات/البلديات المغطاة بالناقل.
- quote/label webhook idempotent.
- RTL بلا overflow في المسارات الحرجة.
- tracking/status reconciliation ضمن SLA محدد.
- COD confirmation/failure metrics مرئية.
- restore من backup مجرب.
- لا secrets في GraphQL/HTML/logs.
