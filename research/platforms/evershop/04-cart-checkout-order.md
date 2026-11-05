# السلة وCheckout ودورة الطلب

## التدفق العام

```text
Create/load Cart by random UUID
  -> add/update items
  -> contact + shipping/billing addresses
  -> resolve zones/providers/methods
  -> select shipping snapshot
  -> choose validated payment method
  -> validate cart
  -> transaction: copy addresses + order + items + activity + disable cart
  -> payment-specific completion/order_placed
  -> shipments/labels/tracking
```

## Cart

Cart ليست مجرد صف؛ تبنى بواسطة DataObject وRegistry من حقول محسوبة ذات dependencies. من أهم الحقول:

- currency، items، quantities، weights.
- `packages` كـJSONB packing proposal.
- tax، discounts، subtotals وgrand total.
- addresses وعناوين الاتصال.
- `shipping_method_data` snapshot كامل.
- payment method validated against registry.

عند أي تغيير مؤثر يعاد فحص بصمة shipping quote. إذا fingerprint نفسها والTTL صالح، يستعمل snapshot دون الاتصال بالمزود. هذه آلية قوية لتفادي تقلب السعر وطلبات API المتكررة.

## الوصول والملكية

عدد من Cart APIs عام ويستقبل Cart UUID. `getCartByUUID` لا يربط السلة بالSession أو customer داخل الخدمة؛ UUID العشوائي يعمل كـbearer capability. هذا ليس ID تسلسليًا سهل التخمين، لكنه يبقى IDOR risk إذا تسرب UUID عبر log/referrer/script.

المسارات `MineCart` الأحدث تضيف سياق العميل، لكن legacy public cart routes لا تزال موجودة. يوصى بإضافة cart secret مستقل/Session binding واختبارات ownership.

## Checkout validation

قبل إنشاء Order:

- Cart بلا errors وغير فارغ.
- Shipping address/method مطلوبان إلا للمنتجات الرقمية.
- Billing address مطلوب إلا إذا grand total صفر.
- Guest checkout يحترم `allowGuestCheckout`.
- customer_id يؤخذ من session في handler وليس من body.
- payment method يعاد فحصه عبر registry.
- zero-total cart يقبل `zero_checkout` فقط.

هذا مستوى validation جيد. لكن idempotency key غير ظاهر في `POST /orders`؛ إعادة الطلب بعد timeout قد تولد طلبين في حالات السباق.

## إنشاء الطلب

`orderCreator.ts` ينفذ transaction واحدة:

1. validate cart.
2. نسخ cart addresses إلى order addresses.
3. إنشاء order snapshots المالية/الشحن/الدفع.
4. إنشاء order items snapshots.
5. حساب shipment rollup؛ الطلب الرقمي يصبح delivered منطقيًا.
6. activity log.
7. تعطيل cart.
8. commit.

Hooks متاحة حول saveOrder/saveOrderItems/disable/createOrder. هذه نقطة مناسبة لإضافة invoice sequence أو fraud/risk metadata، لكن توليد order number نفسه يجب إصلاحه في Core.

## حالات الطلب والدفع والشحن

### Order status

`new -> processing -> completed -> closed`، مع `canceled` terminal.

### Payment status

الأساسي: pending، paid، canceled.  
Stripe يضيف authorized/captured/failed/refunded/partial_refunded.  
PayPal يضيف authorized/captured.

### Shipment rows

الشحنة تكون shipped/delivered/canceled، ويمكن للExtensions تسجيل حالات إضافية شرط ربطها بـphase canonical.

### Order shipment rollup

pending، partially_shipped، shipped، partially_delivered، delivered، partially_canceled، canceled.

`psoMapping` يحول payment + shipment rollup إلى order status. هذا تصميم ناضج يدعم تعدد الشحنات والـpartial fulfillment.

## Multi-shipment

- Shipment يمكن أن يحمل subset من quantities.
- `shipment_item` يربط الشحنة ببنود الطلب.
- يمكن إنشاء أكثر من شحنة لنفس Order.
- label purchase اختياري قبل transaction، مع void تعويضي إذا فشل DB insert.
- tracking URL، carrier shipment ID وmetadata تحفظ على الشحنة.
- تحديث carrier status يمر عبر mapping/phase إلى الحالة الداخلية.

## الإلغاء وإعادة المخزون

الإلغاء يفحص:

- `paymentStatus.isCancelable`.
- `shipmentRollupCancelable` حسب rollup.

ثم يلغي الدفع، يلغي الشحنات غير النهائية، يسجل activity ويعيد المخزون.

خلل مؤكد: Schema التهيئة يتضمن `oms.order.reStockAfterCancellation`، لكن `cancelOrder.ts` يستدعي `reStockAfterCancel` دائمًا ولا يقرأ قيمة الإعداد. لذلك الإعداد لا يغير السلوك فعليًا. يوجد Hook يسمح للExtension بالاعتراض، لكن التصحيح الأنسب Core.

ملاحظة أمنية/تقنية: restock يستخدم SQL string interpolation لقيم قادمة من صفوف DB. ليست مدخلات مباشرة، لكن parameterized query أكثر أمانًا واتساقًا.

## Refunds وReturns

- Stripe يدعم full/partial refund من Admin.
- PayPal/COD لا يظهر لهما refund abstraction موحد.
- لا يوجد RMA/return request/return items/inspection/reason/disposition/refund ledger موحد.
- لا يوجد exchange workflow.
- لا يوجد failed-delivery/return-to-sender workflow خاص بالـCOD.

للسوق الجزائري، هذه فجوة كبيرة لأن فشل التسليم وعودة الطرد جزء أساسي من العمليات.

## البريد والتواصل

توجد Subscribers لإرسال confirmation/shipment emails. بعض templates تحمل `lang=en` و`dir=ltr` ثابتين، ما يمنع تعريب التجربة بالكامل. Notifications ليست نظام omnichannel؛ SMS/WhatsApp يحتاج Extension.

## الأداء والنزاهة

- Transactions تحمي order placement.
- Inventory snapshots/updates موجودة، لكن لم يثبت row-level reservation/locking قوي عند طلبين على آخر كمية؛ يلزم اختبار concurrency.
- `order_number` race مؤكد.
- فهارس order grids/customer history تحتاج مراجعة EXPLAIN.
- public place-order يعيد بيانات الطلب وعنوانيه لمن يحمل Cart UUID؛ capability hardening مطلوب.

## ما لم يُختبر

لم ينفذ Order تجريبي لأن البيئة بلا منتجات والعملية ستعدل Cart/Order/Inventory. لذلك سلامة flow end-to-end في هذه النسخة **UNKNOWN** رغم أن المصدر والاختبارات يثبتان التصميم.

## ملاءمة الجزائر

الأساس مناسب، لكن يلزم Extension لـ:

- تأكيد هاتفي/OTP قبل COD.
- risk score، max COD، blacklist/allowlist.
- delivery attempts وfailed reason وreturn-to-sender.
- commune/wilaya/carrier office snapshot.
- SMS/WhatsApp events.
- COD reconciliation مع remittance الناقل.
- returns/RMA وتعديل المخزون المنضبط.
