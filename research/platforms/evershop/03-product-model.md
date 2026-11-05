# نموذج المنتج

## البنية الوظيفية

المنتج entity مستقل يحمل:

- SKU فريد، status، visibility، price، tax class.
- weight و`no_shipping_required` و`package_id`.
- category واحدة وcollections متعددة.
- description/URL/SEO منفصلة في `product_description`.
- inventory منفصلة one-to-one.
- images متعددة مع صورة رئيسية.
- attributes مفهرسة، custom options، metafields في `meta_data`.
- recommendation modes وrelations/stats.

واجهة إنشاء المنتج الفعلية أكدت الأقسام: General Information، Media، Custom fields، SEO، Status/Visibility، Inventory، Shipping/Package، Attribute group/Color/Size. التصميم إداريًا غني ومرتب على Cards، لكنه طويل ويحتاج تحسين استجابة.

## الإنشاء والتحديث

`createProduct.ts` يعمل داخل transaction:

1. تشغيل processor `productDataBeforeCreate`.
2. AJV validation.
3. فرض package على المنتج القابل للشحن.
4. sanitize لوصف EditorJS/raw HTML.
5. إدخال product وdescription.
6. إدخال inventory، attributes، images.
7. commit، مع ترجمة collisions الخاصة بـSKU وURL إلى رسائل مفهومة.

كل مرحلة Hookable قبل/بعد، ما يسمح للExtension بإضافة منطق دون نسخ الخدمة.

`updateProduct.ts` يعالج partial updates، redirects عند تغيير URL/category، propagation لبعض الحقول عبر variant group، attributes والصور، وكل ذلك transactionally.

## Variants

النموذج **siblings داخل variant_group** وليس parent/child:

- المجموعة تحدد حتى خمسة attributes متغيرة.
- كل Variant هو Product كامل مستقل بـSKU/price/inventory/images.
- category وtax class وpackage وبعض خصائص الشحن تنتشر بين الأشقاء.
- package واحدة مشتركة منطقيًا لكل المجموعة.
- attributes غير المتغيرة تنتشر، والمتغيرة تبقى لكل Variant.
- ربط Collection أو حذفه ينتشر على أعضاء المجموعة.

هذا مناسب للألوان/المقاسات في السوق الجزائري، ويعطي مخزونًا مستقلًا لكل تركيبة. القيد هو خمسة أبعاد كحد أعلى، وهو كافٍ لمعظم التجارة.

## Attributes وOptions

يدعم text، textarea، select، multiselect وأنواع أخرى عبر `product_attribute_value_index`. Seed الافتراضي يتضمن Color وSize. Attribute Groups تحدد حقول كل نوع منتج.

ملاحظتان برمجيتان تحتاجان اختبارًا/إصلاحًا:

- إذا لم يوجد attribute code أثناء create/update، الدالة تستخدم `return` فتوقف معالجة بقية attributes بدل `continue`.
- فرع fallback في `insertProductAttributes` يكتب `option_text` دون أن يظهر أنه يثبت product/attribute IDs مثل الفروع الأخرى. هذا **CONFIRMED من المصدر** لكن أثره يعتمد على أنواع attributes التي تصل لهذا الفرع.

## الصور والوسائط

- `product_image` one-to-many، أول صورة تصبح `is_main`.
- الصور الأصلية تحفظ كpaths، والمقاسات المشتقة تُخدم عبر `/images?src=&w=&q=`.
- React `Image` يبني `srcSet` و`sizes` ويثبت width/height/aspect-ratio.
- upload MIME allow-list و10MB افتراضيًا؛ SVG غير مسموح به افتراضيًا.
- التحقق يعتمد على mimetype المبلغ عنه، ولم يثبت فحص byte signature.

## SEO وURLs

- `url_key`, meta title, meta description.
- SSR وcanonical/hreflang عبر locale layer.
- عند تغيير url_key أو category يتم حفظ redirect من المسار القديم في نفس transaction.
- product path قد يكون `/<category-path>/<key>` أو root إذا بلا category.
- `url_rewrite` يختار entity collision بأولوية ثابتة؛ landing page ثم CMS ثم product ثم category.

## Custom fields/Metafields

- UI فعلية تسمح `Add field` و`View JSON`.
- Definitions تضبط owner/namespace/key/type/group، والقيم في `meta_data` JSONB.
- Themes تستطيع إعلان Metafield definitions في `theme.json` وتُضمن عند activation/boot.
- هذا مناسب لحقول الجزائر: marque locale، garantie، origine، code douanier، délai de préparation، fragile، commune exclusions، دون إضافة أعمدة لكل حالة.

## Recommendations

النظام يتضمن related products، frequently bought together، upsell، cross-sell، product links وnightly rebuild/cron. Page Builder يقدم Widgets مقابلة. هذه ميزة قوية مقارنة بمتجر بسيط، لكن فعاليتها **UNKNOWN** بلا بيانات طلبات.

## نقاط القوة

- معاملات كاملة ونقاط Hook واضحة.
- Variant sibling model عملي.
- SEO redirects قوية.
- Package snapshot يربط الكتالوج بالشحن والتسميات.
- Metafields مرنة ومرئية في Admin.
- توصيات مدمجة قابلة للتخصيص.

## الفجوات للجزائر

- لا brand/vendor entity كامل؛ يمكن Metafield أو Extension.
- لا multilingual product description منفصل لكل locale؛ dictionary يترجم UI، لكن المحتوى التجاري متعدد اللغات يحتاج تصميمًا إضافيًا.
- لا أسعار متعددة/قوائم أسعار أو conversion؛ العملة Store-wide.
- لا وحدة واضحة للضمان، facture fields، أو tax identifiers الجزائرية.
- لا product-level carrier restrictions/commune eligibility إلا عبر Metafields + ShippingProvider مخصص.
- لا low-stock reservation policy متقدمة أو backorder workflow ظاهر.

## التوصية

احتفظ بنموذج Core للمنتج، وأضف Extension `algeria-catalog` للـMetafield definitions وvalidation/filters فقط. لا تنشئ fork لنموذج المنتج إلا إذا أصبح تعدد اللغات في المحتوى أو تعدد التصنيفات مطلبًا جوهريًا.
