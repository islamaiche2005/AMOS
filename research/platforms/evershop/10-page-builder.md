# Page Builder

## الحالة الفعلية

`/admin/page-builder` يعيد التوجيه إلى أول Route قابل للتحرير، ويفضل Homepage. المحرر الفعلي شوهد داخل iframe مع:

- Page switcher.
- Draft changeset.
- Globals.
- Desktop/Tablet/Phone canvas widths.
- Undo/Redo.
- Preview.
- Publish وMore publish options.
- Widgets/Pages/Layers rail.

## Routes القابلة للتحرير

المصدر أكد على الأقل: homepage، CMS page، landing page، product، category، search، cart، checkout، account، blog home/post/category/tag. Extensions تستطيع إعلان `editable: true` لمسارات جديدة.

## نموذج البيانات

- `widget_instance`: type/name/settings/status/theme.
- `widget_placement`: widget/route/area/sort/entity_urn/theme.
- `changeset`: draft identity/token/theme/user/route cursors/published_at.
- `changeset_operation`: old/new payload، entity URN، route، global order.
- `rollout_plan`: changeset + start/end + snapshot route cursors + theme.

## Drafts وUndo/Redo

يوجد Draft مفتوح واحد لكل `(admin user, theme)`. نفس Changeset قد يحمل عمليات لعدة Routes. Undo/Redo مستقل لكل Route عبر `route_cursors`؛ العمليات بعد cursor هي redo stack.

دالة `getOrCreateDraftChangeset` تعالج race بواسطة partial unique index ثم re-select.

ملاحظة تصميمية مهمة: مجرد GET إلى صفحة المحرر يستدعي `getOrCreateDraftChangeset` وقد يكتب Draft جديدًا. يجب جعل entry read-only قدر الإمكان أو إنشاء Draft عند أول mutation، لا عند فتح الصفحة.

## Preview overlay

بدل تعديل source tables، Preview يقرأ live widgets ثم يطبق العمليات في الذاكرة حسب `change_order`:

- INSERT يضيف.
- UPDATE يدمج إذا entity موجود.
- DELETE يحذف ويزيل placements التابعة.

UUIDs لا IDs التسلسلية هي مفاتيح overlay، وهذا جيد للنشر والThemes.

## Publish

`publishChangeset`:

- transaction واحدة.
- يطبق فقط ops داخل cursor لكل Route.
- يثبت theme على الصفوف الجديدة ويرفض target retagged.
- يضع `published_at` ويحفظ Changeset للتدقيق.
- يحذف rollout plans المرتبطة لأنها أصبحت stale.

لا يظهر workflow approval/multi-user review؛ Admin صاحب Draft يستطيع publish إذا route permission تسمح.

## Rollouts

- schedule start/end.
- يمنع التداخل عالميًا في v1.
- snapshot للـroute cursors وقت الإنشاء.
- يمكن تعديل underlying changeset ثم Sync لحفظ النسخة الحية.
- rollout يحمل theme ويعمل فقط مع Theme المناسب.

هذا أقرب إلى feature/content release scheduling وليس مجرد page editor، وهي نقطة قوة كبيرة.

ملاحظة: overlap query معقدة وتعليق المصدر يسميها approximate رغم قوله إن الفلترة الدقيقة في JS؛ الكود المعروض لا ينفذ فلترة JS لاحقة. يلزم اختبارات interval edge cases قبل الاعتماد التجاري.

## Widget registry

26 Widget مؤكدة في الواجهة:

### Content

Featured blogs، Text block، Brand story، FAQ block.

### Commerce

Related products، Frequently bought together، Upsell، Cart FBT، Collection products، Collection stack، Collection spotlight، Product hero، Category mosaic، Tiered categories.

### Navigation

Menu، Footer menu.

### Marketing

Banner، Simple slideshow، Bento grid، Split feature، Announcement bar، Coupon block، Trust strip.

### Layout

Columns، Separator، Section.

كل Widget يسجل setting component، render component، preview component، defaults، JSON Schema وGraphQL settings type. Registry يتجمد عند أول قراءة؛ الإضافة/التعديل يجب أن يتم في bootstrap.

## Nested layout

Columns/Section تستطيع استقبال Widgets داخل synthetic areas. Theme manifest يتحقق أن parent UUID موجود وأنه Widget من نوع columns عندما يكون area بالشكل الخاص.

## Entity scope

`entityScopeRegistry` يسمح بربط المحرر بEntity محدد عبر `?entity=<uuid>` وURN/preview path. Landing page يسجل scope، والبنية قابلة للتوسعة لEntities أخرى. `pbScope=route` يجبر route-level.

## نقاط القوة

- no direct live mutation أثناء التحرير.
- transactional publish مع audit preservation.
- per-route undo/redo.
- scheduled rollouts.
- theme isolation.
- schemas وpreview components للWidgets.
- iframe يعرض Storefront الفعلي.

## المخاطر/النواقص

- GET side effect.
- no explicit approval workflow/version comments/diff UI مؤكد.
- لا concurrent collaborative editing/locking ظاهر.
- global rollout non-overlap قد يكون مقيدًا أكثر من اللازم.
- content localization per locale غير واضح.
- RTL للEditor وdrag/drop غير مدعوم.
- iframe/preview يحتاج CSP/frame policy مصمم بعناية عند hardening.
- empty homepage لا يقدم starter templates.

## الاستخدام المقترح للجزائر

لا تعدل Page Builder Core للهوية. أضف Theme manifest يحتوي Homepage عربية/فرنسية وWidgets starter، وExtensions تضيف Widgets مثل:

- Wilaya delivery estimator.
- Carrier/desk availability.
- COD trust/confirmation explainer.
- Local brand/value propositions.
- Arabic FAQ/returns/delivery policy.

أما locale-specific widget settings فتحتاج تصميمًا صريحًا؛ إما settings per locale أو placement per localized route، مع منع duplication المربك.
