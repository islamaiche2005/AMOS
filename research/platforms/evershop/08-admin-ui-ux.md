# تدقيق واجهة وتجربة لوحة الإدارة

## ما شوهد فعليًا

تمت معاينة Dashboard، Create Product، Page Builder، Shipping، Shipping Providers وPayments على واجهة عاملة بعرض يقارب 832px.

الهيكل ثابت ومتسق:

- Header علوي مع Search وAccount.
- Sidebar بمجموعات Quick Links، Catalog، Blog، Sale، Customer، Promotion، CMS، Storefront، Setting.
- Main content بCards، Tables وForms.
- Footer يظهر الإصدار.

## الانطباع التصميمي

الواجهة حديثة ونظيفة، بمساحات بيضاء جيدة، primary أخضر/teal، حدود خفيفة، Cards مدورة قليلًا، وأيقونات متناسقة. مكتبة UI مشتركة مبنية فوق Base UI/CVA/Tailwind tokens تحسن الاتساق في Button/Card/Input/Dialog/Sidebar/Table.

## نقاط القوة

### بنية المعلومات

- التجميع الجانبي واضح حسب وظيفة التاجر.
- Quick Links إلى New Product/New Coupon مفيدة.
- Settings navigation يشرح كل قسم بسطر وصف.
- Shipping فصل Zones/Packages عن Providers/Methods، وهو قرار مفهوم.

### Product form

- تقسيم واضح إلى General، Status، Inventory، Shipping، Attributes، SEO، Media، Custom fields.
- Search result preview للSEO.
- Package إلزامية ظاهرة و`+ New package` في السياق نفسه.
- اختيار Status/Visibility/Manage stock مناسب.
- Metafields متاحة دون مغادرة المنتج.

### Page Builder

- Toolbar قوي: page switcher، Globals، device preview، undo/redo، preview، publish/rollout.
- Widget library مصنفة ووصف كل Widget واضح.
- Layers/Pages tabs وiframe preview.
- Draft/rollout concepts تظهر في UI بدل أن تكون API خفية.

### الوصول الأساسي

DOM أظهر labels/roles جيدة للعديد من الحقول، radiogroups، switches، headings، tables وbuttons. Buttons في UI library تملك focus-visible ring واضح.

## المشكلات

### 1. الاستجابة — مرتفعة

`admin/global.scss` يثبت sidebar ويضع `margin-left: 15rem` وpadding ثابتًا، بلا media query للحالة الضيقة. عند 832px ظهرت Create Product بعمودين مضغوطين، وFeedback button يغطي جزءًا من المحتوى. لا يوجد دليل على mobile navigation بديل.

التوصية: collapsible drawer تحت 1024px، main margin منطقي، Cards تتحول إلى عمود واحد، وإخفاء/تصغير feedback floating action.

### 2. RTL — مرتفعة للجزائر

الـSidebar/Header/main تعتمد `left`, `margin-left`, `padding-left/right`. body الفعلي `direction:ltr`. Admin العربية ستحتاج logical properties، اتجاه Sidebar، tables/actions، drag/drop واختبارات كاملة.

### 3. ازدحام Create Product

النموذج غني لكنه طويل. Status card الجانبية جيدة على desktop، لكنها تضيق المساحة. الأفضل:

- sticky action bar Save/Cancel.
- sections قابلة للطي مع error count.
- responsive single column.
- autosave draft أو unsaved changes guard.
- فصل Advanced/SEO/Recommendations إلى tabs إن بقي طول الصفحة كبيرًا.

### 4. Copy quality

أخطاء مؤكدة:

- `Dislay Name` في Stripe/PayPal/COD.
- `Look like you just started` بدل صياغة سليمة.
- Copyright ما زال 2022 رغم إصدار 2.2.1 في 2026.

هذه تقلل الثقة خصوصًا في منتج تجاري.

### 5. Secrets UX — حرجة أمنيًا

Secret Key inputs عادية، وتُملأ بالقيمة المخزنة في DB للمشرف. يجب استبدالها بحالة Configured + Rotate، وعدم إرسال القيمة أصلًا.

### 6. Empty states

Dashboard empty state مفهوم، لكن الصفحة الرئيسية للمتجر فارغة وPage Builder canvas خالٍ بلا onboarding بارز. Shipping Providers يشرح الخطوة السابقة جيدًا؛ ينبغي تعميم هذا النمط على Dashboard/Page Builder.

### 7. Navigation scale

Sidebar طويلة، وفي العرض الحالي لها scroll مستقل رفيع. مع Extensions أكثر ستصبح صعبة. اقترح collapsible groups، pinned favorites، وSearch فعلي يعيد routes/actions.

### 8. صلاحيات وأثر الأفعال

الواجهة لا توضح role/permission قرب العمليات الحساسة. يلزم تأكيدات دقيقة وAudit identity لـrefund/capture/cancel/publish/theme activation.

## Accessibility

نقاط جيدة: semantic headings/tables/labels وfocus ring.  
نقاط غير محسومة:

- contrast الحسابي لم يقس بأداة WCAG.
- بعض icon-only links في DOM بلا accessible name واضح.
- charts تحتاج text alternatives.
- drag/drop Page Builder يحتاج keyboard equivalent واضح.
- floating feedback قد يغطي controls.
- responsive/mobile وscreen reader لم يختبرا end-to-end.

الحالة: **متوسطة**، وليست WCAG 2.1 AA مؤكدة.

## تصميم لوحة جزائرية مقترح

- العربية والفرنسية switch في Admin مع direction صحيح.
- Dashboard cards: طلبات اليوم، confirmation queue، فشل التسليم، COD pending/remittance، شحنات Yalidine/DHD حسب الحالة، مخزون منخفض.
- Order grid filters: wilaya، commune، carrier، desk/home، confirmation، COD risk، delivery attempts.
- Customer page: history of successful/failed COD deliveries.
- Address field: Wilaya ثم Commune ثم Office، مع codes لا labels فقط.
- Bulk actions: confirm، assign carrier، create labels، print manifest، export remittance.

## الأولويات

1. Responsive admin shell وRTL primitives.
2. إزالة secret exposure.
3. تصحيح copy/localization.
4. Order/Shipping operational UX للجزائر.
5. Accessibility audit آلي + يدوي.
