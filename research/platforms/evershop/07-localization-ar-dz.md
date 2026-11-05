# التوطين والعربية الجزائرية `ar-DZ`

## النظام الحالي

الترجمة تعتمد الإنجليزية كمصدر. لكل locale مجلد:

`translations/<locale>/*.csv`

الملفات تُقرأ بترتيب اسمي وتدمج في dictionary مسطح `{ English source: translated text }`؛ آخر ملف يفوز عند التكرار. القاموس يحمل في الذاكرة عند boot. إذا غابت الترجمة تعاد الجملة الإنجليزية.

المجلدات الموجودة: de، el، es، fa، fr، hu، it، mn، nb، ne، nl، pt، ru، sr، ta، vi، zh. لا يوجد `ar` أو `ar-dz`.

Storefront يدعم لغة أساسية ولغات إضافية:

- اللغة الأساسية بلا prefix.
- اللغات الإضافية عبر `/<locale>/...`.
- REST API يستعمل `X-Locale` بدل prefix.
- Admin له لغة مستقلة وغير prefixed.
- hreflang/canonical مبنيان على locale.

## حالة `ar-DZ`

- `LanguageOption.jsx` يعرض `ar` فقط، لا `ar-DZ`.
- normalization يحول locale إلى lowercase، لذلك القيمة العملية الحالية ستكون `ar-dz`.
- HTML يكتب `lang="<locale>"` لكنه لا يكتب `dir`.
- لا توجد قاعدة عامة تحول العربية/الفارسية إلى RTL.
- email templates تتضمن `lang=en` و`dir=ltr` في مواضع.
- CSS/JS يستعمل left/right/margin-left/padding-right وpositions فعلية بكثرة.
- وجود ترجمة `fa` لا يعني RTL؛ البنية نفسها لا تقلب الاتجاه.

الحكم: ترجمة النصوص وحدها غير كافية؛ العربية ستظهر داخل layout LTR مكسور جزئيًا.

## دعم الجزائر الموجود

- Country `DZ` موجود.
- Currency `DZD` موجود.
- Province list يحتوي 48 ولاية فقط (DZ-01 إلى DZ-48 بأسماء لاتينية).
- الولايات الجديدة 49–58 غير موجودة: Timimoun، Bordj Badji Mokhtar، Ouled Djellal، Béni Abbès، In Salah، In Guezzam، Touggourt، Djanet، El M'Ghair، El Meniaa.
- لا يوجد Commune dataset.
- city نص حر، ما لا يكفي لmapping الناقل.

## ملفات الترجمة المطلوبة

إنشاء `translations/ar-dz/` بنفس تقسيم اللغات الحالية:

- `account.csv`
- `admin.csv`
- `blog.csv`
- `catalog.csv`
- `checkout.csv`
- `general.csv`
- `paypal.csv`
- `store.csv`

يجب استخراج union لكل مفاتيح اللغات الحالية ومفاتيح المصدر، ثم QA تلقائي لـmissing/empty/duplicates/placeholders. لا تترجم keys أو placeholders أو HTML structure.

الفرنسية موجودة أصلًا تحت `translations/fr`، وهي مناسبة كلغة ثانية للسوق الجزائري، لكن يلزم تدقيق جودة المصطلحات المحلية.

## تغييرات Core المطلوبة للـRTL

1. `components/common/locale/LanguageOption.jsx`: دعم `ar-dz` كخيار ظاهر `Arabic (Algeria)`، أو تحويل selector إلى قائمة BCP 47 كاملة.
2. helper مركزي `getLocaleDirection(locale)` يعيد `rtl` لـar/fa/he/ur وما يلزم.
3. `lib/response/render.ts` و`components/common/react/server/render.tsx`: `<html lang="ar-dz" dir="rtl">`.
4. تمرير direction في eContext لاستخدامه في widgets/emails.
5. تحويل CSS إلى logical properties: inline-start/end، margin-inline، padding-inline، border-inline، inset-inline.
6. عكس الأيقونات الاتجاهية فقط، وعدم عكس logos/media/graphs عشوائيًا.
7. تحديث email templates بـlang/dir ديناميكيين.
8. اختبار Admin وStorefront وPage Builder في RTL، خصوصًا drag/drop/layers/tooltips.

## BCP 47

الحفاظ على casing canonical `ar-DZ` أفضل للSEO وstandards، لكن الكود الحالي lowercases. يمكن قبول `ar-dz` داخليًا وعرض `ar-DZ` في HTML/hreflang، أو تعديل normalization لفصل storage key عن canonical tag. يجب اتخاذ قرار واحد وتغطيته باختبارات.

## محتوى المنتجات متعدد اللغات

النظام يترجم UI strings، لكنه لا يقدم نموذجًا واضحًا لوصف/اسم المنتج لكل locale؛ `product_description` ليس locale-keyed في المخطط النهائي. لمتجر عربي/فرنسي حقيقي، يلزم:

- إما Extension translation entities/JSONB per locale مع resolvers وAdmin tabs.
- أو Core redesign لـlocalized descriptions.

هذه فجوة أكبر من مجرد CSV، ويجب حسمها مبكرًا.

## UX لغوي مقترح

- العربية الافتراضية، الفرنسية secondary؛ لا تخلط اللغتين في component واحد إلا في معلومات قانونية/علامات معروفة.
- أسماء الولايات والبلديات بArabic + French aliases داخل reference data، مع code ثابت.
- أرقام الهاتف بصيغة جزائرية والتحقق من `+213`/0 محليًا.
- العملة تعرض `دج` أو `DA` حسب locale، مع Intl locale صحيح.
- address order يتغير حسب اللغة، ولا يعتمد على ترتيب الحقول الإنجليزي.

## اختبارات القبول

- كل صفحات routes الأساسية بـ`ar-DZ` و`fr-DZ`/fr.
- لا horizontal overflow عند 320/375/768/1280.
- keyboard navigation وfocus order منطقيان في RTL.
- Cart/Checkout/Emails/PDF invoice إن وجد.
- placeholders/variables محفوظة.
- SEO lang/dir/hreflang/canonical.
- Page Builder preview يطابق اتجاه Storefront.

## Core أم Extension أم Theme

- direction/render canonical/provinces: **Core**.
- ملفات CSV: **Translations asset**.
- product content localization/communes/phone rules: **Extension** ما لم يصبح دعمًا عامًا.
- التصميم البصري والـRTL component overrides: **Theme**، بعد توفير Core direction seam.
