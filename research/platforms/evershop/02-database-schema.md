# مخطط قاعدة البيانات

## النهج

تمت إعادة بناء المخطط المنطقي من ملفات migrations المتسلسلة، لا من اتصال مباشر بقاعدة البيانات. لذلك الجداول المحذوفة تاريخيًا مثل `product_category` و`shipping_method` و`shipping_zone_method` و`user_token_secret` لا تعتبر جزءًا من المخطط النهائي.

## مجموعات الجداول

### الهوية والجلسات

- `admin_user`: حسابات المشرفين، status، role، password hash.
- `session`: تخزين `express-session` في PostgreSQL مع فهرس expiry.
- `customer_group`, `customer`, `customer_address`, `reset_password_token`.

### الكتالوج

- `attribute`, `attribute_option`, `attribute_group`, `attribute_group_link`.
- `variant_group`: حتى خمسة Attribute IDs تعرف أبعاد المجموعة.
- `product`: SKU، price، weight، status، visibility، tax class، category، variant group، package، meta_data.
- `product_description`: name، description، url_key، meta title/description.
- `product_inventory`: one-to-one مع المنتج.
- `product_attribute_value_index`: قيم attributes القابلة للبحث/الفلترة.
- `product_custom_option`, `product_custom_option_value`.
- `product_image`: معرض صور one-to-many مع `is_main` ومقاسات مشتقة.
- `category`, `category_description`: شجرة عبر parent_id.
- `collection`, `product_collection`: many-to-many.
- `package`: أبعاد الطرد وtare weight، مع default واحد فقط.
- `product_link`, `product_stat`, `product_relation`, `product_stat_meta`: recommendations/co-purchase.
- `url_rewrite` و`url_redirect`: canonical routing وتحويل المسارات القديمة.

### السلة والطلب

- `cart`, `cart_address`, `cart_item`.
- `order`, `order_address`, `order_item`, `order_activity`.
- `payment_transaction`.
- `shipment`, `shipment_item`.

السلة والطلب يحفظان snapshots مالية وعناوين وعناصر بدل الاعتماد الكامل على الحالة الحالية للمنتج. `order_item.product_id` تاريخيًا ليس FK صارمًا، وهي خاصية صحيحة لحفظ السجل بعد حذف المنتج.

### الشحن

- `shipping_zone`.
- `shipping_zone_country`, `shipping_zone_province`.
- `shipping_zone_provider`: ربط provider بالzone مع JSONB config.
- `core_shipping_method`, `core_shipping_method_rate`.
- `package` في catalog، و`cart.packages` JSONB كpacking proposal.

لا يوجد جدول postcode zones، وحقل postcode في عقد resolution محجوز وغير مستخدم.

### CMS وPage Builder

- `cms_page`, `cms_page_description`.
- `widget_instance`, `widget_placement`.
- `changeset`, `changeset_operation`, `rollout_plan`.
- `theme_install_state`, `theme_install_log`.

كل Theme/Changeset/Placement يحمل theme isolation. `changeset_operation` يخزن old/new payload وURN وroute/order لتطبيق overlay أو publish.

### العروض والإعدادات والضرائب

- `coupon`: conditions/targets/actions في JSONB.
- `landing_page`.
- `setting`: key/value store.
- `tax_class`, `tax_rate`: country/province/postcode/priority/percentage.
- `metafield_definition`, `metafield_shop`; قيم entities نفسها تحفظ عادة في `meta_data` JSONB.

### المحتوى والمدونة والأحداث

- Blog categories/tags/posts/descriptions/post_tag/comments/reactions.
- `event`: queue داخل PostgreSQL.

## العلاقات الأساسية

```text
attribute_group 1---* attribute_group_link *---1 attribute
variant_group 1---* product
product 1---1 product_inventory
product 1---* product_image
product *---1 category
product *---* collection
product *---1 package

cart 1---* cart_item
cart 1---* cart_address
cart -> order (snapshot on placement)
order 1---* order_item
order 1---* order_activity
order 1---* payment_transaction
order 1---* shipment 1---* shipment_item *---1 order_item

shipping_zone *---* country/province rows
shipping_zone *---* shipping provider registry attachments
core_shipping_method *---* shipping_zone through rate rows

widget_instance 1---* widget_placement
changeset 1---* changeset_operation
changeset 1---0..1 rollout_plan
```

## خصائص النزاهة الجيدة

- SKU فريد وprice/weight غير سالبين.
- Inventory one-to-one مع FK cascade.
- package deletion مقيد إذا كان منتج يستعملها، وdefault package واحدة.
- Shipment item يفرض unique `(shipment_id, order_item_id)` وqty موجب.
- Payment transaction يفهرس order ويستعمل uniqueness مع transaction ID في flows الحديثة.
- Widget placements لها فهارس route/area/theme/entity URN وuniqueness واضح.
- Product full-text GIN index موجود، و`url_rewrite.request_path` مفهرس.
- URL rewrite أصبح فريدًا لكل entity UUID، مع redirects للحفاظ على المسار القديم.
- Theme install state يستعمل snapshot وSemVer وthree-way diff.

## مشكلات ومخاطر

### 1. Order number concurrency — CONFIRMED

`orderCreator.ts` يقرأ آخر `order_id` ثم يحسب `10000 + last + 1` داخل transaction بلا lock أو sequence مخصص. طلبان متزامنان يستطيعان إنتاج نفس الرقم. العلاج: PostgreSQL sequence أو identity-derived generated value أو advisory/table lock قصير.

### 2. فهارس OMS غير كافية — CONFIRMED من migrations، الأثر يحتاج EXPLAIN

توجد فهارس FKs لعناصر الطلب والشحنات، لكن لا يظهر فهرس واضح على:

- `order(customer_id, created_at)`.
- `order(status, created_at)`.
- `order(payment_status, shipment_status)`.
- carts النشطة حسب customer/session/status.

قد تصبح grids وتقارير dashboard بطيئة مع حجم كبير. يجب تأكيد ذلك بـ`EXPLAIN (ANALYZE, BUFFERS)` على بيانات ممثلة.

### 3. Settings/secrets — CONFIRMED

جدول `setting` عام، وتُخزن فيه مفاتيح Stripe/PayPal نصيًا إذا لم تأت من config. لا توجد encryption-at-rest على مستوى التطبيق.

### 4. Commune غير ممثلة — CONFIRMED

العنوان يحمل country/province/city/postcode. لا يوجد `commune_code` أو dataset/foreign key، وهو عائق مباشر لموصلات الجزائر التي تتطلب mapping ثابتًا.

### 5. Product category واحدة فقط — CONFIRMED

`product_category` حُذف وانتقل التصميم إلى `product.category_id`. Collections تغطي merchandising، لكن لا يمكن ربط المنتج بعدة تصنيفات taxonomy حقيقية دون Extension/Core change.

### 6. JSONB المرن

JSONB ممتاز لـcoupons، shipping snapshots، settings، metadata وmetafields، لكنه يحتاج schemas/versioning وفهارس GIN عندما يصبح filterable. لا توجد فهارس عامة على كل JSONB، وهو قرار صحيح مبدئيًا لكن يجب عدم بناء استعلامات واسعة فوقه دون migrations مخصصة.

## Migrations

- Runtime يقرأ ملفات `Version-X.Y.Z.js` المجمعة، يرتبها SemVer، وينفذ كل migration في transaction ويسجل الإصدار.
- source TypeScript يحتاج build إلى dist قبل runtime.
- migrations تعمل تلقائيًا أثناء startup.
- لم تُنفذ أي migration في هذا التدقيق.

## توصيات قاعدة البيانات

1. sequence آمنة لـ`order_number` قبل أي إطلاق.
2. إضافة migrations للفهرسة بعد قياس query plans.
3. تخزين الأسرار في environment/secret manager وعدم إرجاعها من GraphQL.
4. إنشاء Extension لمرجع wilaya/commune مع codes الناقلين، أو Core reference-data layer إن كان الهدف دعم الجزائر رسميًا.
5. إضافة idempotency key لعملية place order والدفع.
6. توثيق retention/cleanup لـsessions، events، abandoned carts، old changesets وtheme logs.
7. اختبارات migration من نسخة إنتاجية، مع backup/rollback plan رغم أن Theme installer نفسه يرفض downgrade.
