# تدقيق واجهة وتجربة المتجر

## ما شوهد فعليًا

الصفحة الرئيسية الحالية تعرض:

- Logo أعلى اليسار.
- Search، Sign in، Cart حسب DOM.
- Main فارغ فعليًا.
- Footer فارغ تقريبًا مع أيقونات Visa/Mastercard/PayPal وCopyright.

لا توجد منتجات/Collections/Widgets منشورة، لذلك لا يمكن الحكم بصريًا على Product Listing، Product Detail، Cart وCheckout في هذه البيئة. نتائج تلك الأجزاء مبنية على المصدر وComponents وليست اختبارًا بصريًا مكتملًا.

## النظام البصري

- Tailwind 4 + Sass + CSS variables.
- palette Storefront حيادية سوداء/بيضاء، radius `0.325rem`.
- system font stack، body 16px/1.5.
- heading scale من 14–36px حسب المستوى/breakpoint.
- page width 1200px مع gutters 16/24px.
- Storefront light-only حاليًا؛ dark tokens غير فعالة عمدًا.
- UI components مشتركة مع focus/disabled/loading states.

الأساس minimal ومناسب لبناء Brand محلي، لكنه ليس Brand جزائريًا أو Store جاهزًا بحد ذاته.

## مكونات التجارة

المصدر يوفر:

- catalog listing/cards/search/filter/pagination.
- media gallery بresponsive image proxy.
- price/tax/inventory/options/variants.
- cart وmini-cart.
- checkout contact/address/shipping/payment/order summary.
- account/login/orders/tracking.
- recommendations widgets.

Page Builder يضيف 26 Widget منها Banner، Slideshow، Category Mosaic، Tiered Categories، Bento Grid، Split Feature، Announcement، Coupon، Trust Strip، Collection products/stack/spotlight، Product hero وRecommendations.

## نقاط القوة

- SSR وHTML كاملان مناسبين للSEO وأداء أولي جيد.
- Images لها srcset/width/height/aspect ratio لتقليل CLS.
- Widgets غنية تكفي لإنشاء Homepage تجارية دون coding لكل قسم.
- semantic header/main/footer موجودة.
- route-specific client assets تقلل تحميل ما لا تحتاجه الصفحة.
- focus states في UI primitives جيدة.

## نقاط الضعف

### 1. Default experience فارغة

متجر جديد يعرض مساحة بيضاء ضخمة بلا onboarding/template content. Theme manifest يستطيع حل ذلك، لكن لا يوجد Theme فعال في نسخة المصدر. يجب توفير starter theme/content للجزائر أو empty-state خاص بالمشرف لا يظهر للعميل.

### 2. Header visual inconsistency

DOM أكد Search/Sign in/Cart، لكن لقطة الصفحة أظهرت Logo بوضوح وبقية Header باهتة/غير بارزة. يلزم فحص contrast/position بعد إضافة content وفي أحجام متعددة.

### 3. RTL غير موجود

لا `dir=rtl`، وهناك physical positions في media gallery وnavigation/forms. Theme وحده لا يكفي من دون Core direction seam.

### 4. محتوى متعدد اللغات

UI dictionary متعدد اللغات، لكن اسم/وصف المنتج وCMS content لا يملكان locale model واضحًا. متجر عربي/فرنسي قد يعرض content بلغة واحدة في واجهتين.

### 5. Trust/Local conversion

Default footer يعرض PayPal/بطاقات، وهي ليست أفضل رسائل للسوق الجزائري حيث COD والناقل المحلي أهم. يلزم:

- Trust strip: الدفع عند الاستلام، توصيل 58 ولاية، فحص/استبدال حسب السياسة.
- Yalidine/DHD branding حسب الاتفاق.
- الهاتف/WhatsApp/support hours.
- سياسة التوصيل والإرجاع بالعربية/الفرنسية.

### 6. Checkout المحلي

العنوان generic country/province/city/postcode. يلزم Wilaya/Commune/Desk selector، phone validation، delivery price/ETA واضحان، واختيار Home vs Office. نجاح Checkout الجزائري يعتمد على هذا أكثر من تحسينات زخرفية.

## Responsive

Storefront SCSS يتضمن breakpoints 768 و1024، وWidgets تستخدم responsive Tailwind. لكن لم يتم تغيير viewport فعليًا إلى mobile، ولم توجد بيانات تعرض grids/forms؛ لذلك mobile readiness **UNKNOWN**. يجب اختبار 320/375/768/1024/1440 مع العربية والفرنسية.

## Accessibility

- Header landmarks وأسماء Search/Sign in/Cart موجودة.
- Image component يفرض `alt` في type.
- buttons تستخدم Base UI وfocus ring.

لكن لا يوجد تدقيق WCAG كامل، ولا اختبار keyboard للـmini-cart/filters/variants/checkout/Page Builder widgets. يجب قياس contrast، target sizes، error announcements وscreen-reader flow.

## تصور Theme جزائري

- typography عربية حديثة self-hosted مع fallback system، وفرنسية متناسقة.
- ألوان هادئة وهوية مستقلة عن الأخضر الافتراضي للAdmin.
- Header: language، search واضح، account/cart، contact/WhatsApp اختياري.
- Homepage: Announcement -> Hero -> Category mosaic -> collection stack -> trust strip -> COD/shipping explainer -> featured products -> FAQ.
- Product: stock/variant، delivery estimator حسب Wilaya/Commune، desk/home، COD eligibility، warranty/returns.
- Checkout: خطوات قصيرة، phone-first، address cascading، summary sticky، confirmation message واضح.
- Footer: legal/company/contact/delivery/payment language-specific.

## الحكم

Core Storefront هو toolkit جيد، لكن الواجهة الحالية ليست إطلاقًا صالحًا للسوق. الجودة النهائية ستعتمد على Theme content + localization + carrier-aware checkout، لا على تعديلات مباشرة عشوائية في Core components.
