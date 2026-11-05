# الدفع والدفع عند الاستلام

## Payment registry

طرق الدفع تسجل أثناء bootstrap بواسطة `registerPaymentMethod`، وكل Factory يقدم:

- `init()` لإرجاع code/name.
- `validator(context)` لتحديد التوفر.

القائمة تمنع duplicate codes. إذا grand total يساوي صفرًا، يحصر النظام الطرق في `zero_checkout`.

## الطرق المدمجة

### Stripe

- PaymentIntent create.
- authorize-only أو capture.
- webhook بتوقيع Stripe على raw body.
- manual capture من Admin.
- full/partial refund.
- cancel intent عند إلغاء الطلب.
- statuses خاصة مدمجة في OMS mapping.

### PayPal

- create PayPal order.
- authorize/capture flows.
- manual capture للauthorized payment.
- void عند الإلغاء.
- Sandbox/Live setting.

لم يظهر webhook handler لـPayPal في route inventory، لذلك asynchronous reconciliation/chargebacks **UNKNOWN/غير مكتمل من المصدر المفحوص**.

### COD

- تفعيل/تعطيل وDisplay name.
- يظهر كطريقة إذا status=1.
- order placement يطلق `order_placed` مباشرة.
- Admin Capture يحول pending إلى paid، يضيف offline payment transaction وactivity.

هذا يعني أن COD **جاهز وظيفيًا كأساس** ويمكن قبول طلب وتسجيل استلام النقد يدويًا.

## ما ينقص COD للسوق الجزائري

- حد أقصى/أدنى للمبلغ.
- رسوم COD مستقلة.
- تقييد حسب wilaya/commune/method desk/home.
- منع COD لفئات/منتجات معينة.
- phone verification/OTP.
- risk score وblacklist وrepeat-failure history.
- confirmation state قبل fulfillment.
- delivery attempts وfailed/returned statuses.
- remittance/reconciliation مع كشف الناقل.
- partial collection أو اختلاف المبلغ.
- audit trail لمن سجل التحصيل.

يمكن تنفيذ أغلب ذلك في `algeria-cod` Extension عبر validator وorder validation/hooks وmetafields/statuses/Admin components. لكن reconciliation يستحق جداول خاصة لا JSONB فقط.

## أسرار الدفع — Finding عالي

إذا لم تأت المفاتيح من config:

- Stripe secret/endpoint secret وPayPal client secret تحفظ في `setting`.
- Admin GraphQL resolvers تعيد القيمة الكاملة لأي context فيه `user`.
- Admin UI يستخدم `InputField` عاديًا بلا `type=password` أو masked replace.

عندما تأتي من config، يعاد masked value؛ أما DB settings فتعاد plaintext. Storefront schema يفصل admin fields، لكن أي Admin يملك وصول GraphQL المناسب يستطيع قراءتها، كما قد تظهر في DOM/devtools.

التوصية:

1. environment/secret manager هو المسار الافتراضي الوحيد للإنتاج.
2. GraphQL يعيد `configured: true` وlast4 فقط، لا secret.
3. update semantics: empty=keep، explicit rotate فقط.
4. إن لزم DB، encryption envelope بمفتاح خارجي وrotation/audit.
5. `type=password` للواجهة لا يعالج التخزين لكنه يقلل العرض العرضي.

## Stripe webhook

الإيجابيات:

- raw body قبل parsing.
- `constructEvent` بالتوقيع والendpoint secret.
- insertOnUpdate للtransaction يقلل التكرار.
- DB transaction حول الحالة والactivity.

نقاط تحتاج مراجعة:

- logging/redaction عند exceptions.
- event replay/idempotency على event ID، وليس transaction فقط.
- order ID يأتي من PaymentIntent metadata بعد التوقيع، وهو مقبول.

## صحة اختيار الطريقة

حتى لو أرسل العميل method code يدويًا، Cart field يعيد جلب available methods ويضع error إذا الطريقة غير متاحة. Order validator يمنع Cart errors. هذه حماية جيدة.

## فواتير وضرائب محلية

لا يظهر نظام invoice رسمي/numbering/credit note أو حقول NIF/NIS/RC/AI. الضرائب مرنة حسب country/province/postcode، لكنها ليست قالب فاتورة جزائرية. يوصى Extension مستقل للفوترة والتصدير المحاسبي.

## التوصية العملية

- Phase 1 الجزائر: COD + zero checkout فقط، مع Extension قواعد مخاطر وتأكيد.
- Phase 2: بوابة دفع محلية إذا توفرت، كModule يسجل PaymentMethod ولا يعدل Checkout Core.
- احتفظ بـStripe/PayPal disabled إلا للأسواق/العملات المدعومة فعليًا.
- لا تطلق COD بدون دورة failed delivery/reconciliation؛ مجرد Capture يدوي لا يكفي تشغيليًا.
