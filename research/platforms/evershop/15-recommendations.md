# التوصيات وخطة العمل

## مبدأ التنفيذ

لا تنشئ fork كبيرًا لـEverShop. اجعل التغييرات العامة الصحيحة في Core، والتكاملات المحلية في Extensions، والهوية في Theme. كل Phase يجب أن ينتج vertical slice قابلًا للاختبار لا ملفات متفرقة.

## Phase 0 — بوابة الأمان والصحة

### الأعمال

- Cookie/secret/session hardening.
- CSRF + Helmet/CSP/HSTS policy.
- إزالة payment secret exposure.
- GraphQL validation/depth/complexity.
- order number sequence + place-order idempotency.
- إصلاح restock config.
- جعل Page Builder GET غير كاتب.
- backup/restore وmigration rehearsal.

### معايير الخروج

- security tests وheaders automated.
- لا secret في GraphQL/HTML/logs.
- parallel order test بلا duplicate number/order.
- CSRF test للAdmin mutations.
- query complexity rejected بحد واضح.

## Phase 1 — Localization foundation

### الأعمال

- canonical `ar-DZ` + direction helper.
- HTML/Admin/Storefront/Emails RTL.
- logical CSS migration.
- CSV Arabic coverage وFrench QA.
- 58 ولاية.
- قرار product/CMS content localization.

### معايير الخروج

- critical routes بالعربية/الفرنسية.
- لا overflow عند mobile/desktop.
- screenshots regression LTR/RTL.
- translation coverage report.
- SEO lang/dir/hreflang صحيح.

## Phase 2 — Address وCOD

### الأعمال

- Algeria address extension وcommunes.
- phone +213 normalization/OTP.
- COD eligibility/risk/confirmation.
- custom operational statuses وdelivery attempts.
- Admin filters/bulk actions.

### معايير الخروج

- اختيار Wilaya/Commune ثابت codes.
- لا COD في منطقة/مبلغ غير مسموح.
- confirmation audit trail.
- repeat failure affects policy بشكل قابل للتفسير.

## Phase 3 — Yalidine vertical slice

### الأعمال

- Provider quotes Home/Desk.
- Desk selector.
- Carrier label/tracking/status.
- signed webhook + polling fallback.
- retries/idempotency/reconciliation.
- Admin create/bulk operations.

### معايير الخروج

- sandbox contract tests مسجلة.
- order snapshot يحفظ service/office/quote.
- duplicate webhook لا يكرر transaction/status activity.
- failed API لا يسقط Checkout إذا Core fallback متاح.
- status mismatches مرئية.

## Phase 4 — Theme والإطلاق التجريبي

### الأعمال

- `algeria-store` theme.
- starter `theme.json` content.
- Product/Checkout carrier-aware UX.
- legal/trust/support content.
- analytics، Web Vitals، funnel events.

### معايير الخروج

- Homepage غير فارغة.
- LCP/CLS/INP budgets محددة ومقاسة.
- accessibility keyboard/contrast/screen reader.
- SEO/content QA.
- Pilot runbook/support/rollback.

## Phase 5 — التوسع

- DHD connector.
- RMA/returns.
- invoicing/reconciliation exports.
- online local payment.
- multi-parcel/cartonization إن أثبتت الحاجة.
- caching/index tuning من قياسات حقيقية.

## Backlog تقني مرتب

### P0

1. Session cookie وsecret.
2. CSRF/security headers.
3. Secret storage/rendering.
4. GraphQL validate/limits.
5. Order idempotency/number race.
6. 58 ولاية وRTL.
7. COD/Yalidine address correctness.

### P1

1. Shared rate limiting/WAF.
2. Order/customer/status indexes بعد EXPLAIN.
3. Returns/failed delivery/remittance.
4. Product content localization.
5. Admin responsive shell.
6. SSR asset/dictionary caching.

### P2

1. multi-parcel.
2. advanced recommendations tuning.
3. Page Builder approval/collaboration.
4. Theme locale-specific content protocol.

## استراتيجية الاختبار

- Unit: providers، status maps، eligibility، phone/address، money rounding.
- Contract: recorded carrier sandbox responses، webhook signatures.
- Integration: PostgreSQL transactions/migrations/idempotency.
- E2E: Arabic/French checkout، Home/Desk، COD، cancel/return.
- Concurrency: last stock، duplicate order، duplicate webhook.
- Visual: RTL/LTR breakpoints.
- Security: authz/IDOR/CSRF/XSS/upload/GraphQL cost.
- Performance: k6/Artillery، pg_stat_statements، event lag، carrier p95.

## قرارات يجب حسمها قبل coding الواسع

1. هل أسماء/وصف المنتجات وCMS ثنائية اللغة؟
2. متى يعتبر COD مدفوعًا: delivery أم remittance؟
3. من هو Carrier الأول وما capabilities الحقيقية المتاحة في API contract؟
4. هل Desk اختيار مكتب محدد أم أقرب مكتب تلقائي؟
5. هل Core fork upstreamable أم المنتج سيحافظ على patch set داخلي؟
6. ما سياسة الإرجاع وإعادة المخزون بعد failed delivery؟

## قواعد هندسية

- money كDecimal/integers موحدة، لا float مبعثر.
- كل external mutation idempotent.
- codes ثابتة؛ labels مترجمة.
- secrets خارج DB/UI قدر الإمكان.
- لا business logic في Theme.
- لا carrier-specific branching في Core.
- migration forward-only مع backups.
- `UNKNOWN` يتحول إلى test/decision، لا افتراض ضمني.
