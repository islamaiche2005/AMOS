# AMOS P1-1 — Algeria Commerce Pack Foundation

Date: 2026-08-13

## Verdict

**PASS**

## Baseline

- Branch: `main`
- Baseline commit: `9e6082ac43412299935ad3a4df73f3262423a9d7`
- P0 closure baseline was clean and pushed before P1-1 began.
- The working tree was clean at the start of this batch.

## Architecture decision

The Algeria Commerce Pack is implemented as a stateless, first-party internal NestJS module. It owns Algeria-specific reference data, validation, normalization, and compatibility mapping without placing country rules in the universal commerce core.

The module includes a safe App Runtime-ready descriptor with store installation scope, but P1-1 does not create an installation, persist configuration, or consume durable events.

Existing AMOS foundations are reused:

- the shared 58-Wilaya reference list;
- the existing Prisma `Wilaya` model as the future persistence boundary;
- the existing `CurrencyCode.DZD` value;
- the existing generic delivery type at the compatibility edge;
- the existing App Runtime manifest and installation concepts.

No new persistence layer or competing inventory, geography, delivery, or integration model was introduced.

## Files changed

- `apps/api/src/app.module.ts`
- `apps/api/src/modules/algeria-commerce-pack/algeria-commerce-pack.constants.ts`
- `apps/api/src/modules/algeria-commerce-pack/algeria-commerce-pack.module.ts`
- `apps/api/src/modules/algeria-commerce-pack/algeria-commerce-pack.service.ts`
- `apps/api/src/modules/algeria-commerce-pack/algeria-commerce-pack.service.spec.ts`
- `apps/api/src/modules/algeria-commerce-pack/algeria-commerce-pack.types.ts`
- `docs/p1/P1-1-ALGERIA-COMMERCE-PACK-FOUNDATION.md`

## Wilaya model and reference data

The Pack derives its Wilaya view from `packages/shared/src/constants/wilayas.ts`, which contains exactly 58 entries with numeric codes 1 through 58 and Arabic, French, and Latin/English display names.

The Pack exposes stable derived identifiers without duplicating the underlying list:

- `code`: numeric code, such as `1`;
- `codeString`: zero-padded code, such as `01`;
- `id`: stable Pack identifier, such as `dz-wilaya-01`;
- localized Arabic, French, and Latin names.

Resolution accepts the stable identifier, numeric code, or zero-padded code. Unknown values fail closed.

## Commune boundary

No complete, authoritative commune dataset was found in the repository. P1-1 therefore defines a typed commune contract and exposes an intentionally empty dataset.

- No commune names or Wilaya relationships were fabricated.
- Commune lookup and Wilaya-to-commune validation fail closed.
- Free-text communes are not silently accepted as authoritative reference data.
- Importing and validating an authoritative dataset is deferred.

## Algerian phone normalization

The Pack accepts Algerian mobile numbers beginning with `05`, `06`, or `07` in these common forms:

- national: `0XXXXXXXXX`;
- international: `+213XXXXXXXXX`;
- international prefix: `00213XXXXXXXXX`;
- compact country-code form: `213XXXXXXXXX`;
- the same forms with normal presentation separators.

Valid input is normalized to both:

- canonical E.164: `+213XXXXXXXXX`;
- canonical national: `0XXXXXXXXX`.

Invalid prefixes, lengths, country codes, and non-phone content are rejected.

## Currency policy

`DZD` is the Algeria Commerce Pack default only. No universal AMOS currency default was changed.

## Delivery modes

The Pack exposes provider-neutral Algeria delivery modes:

- `HOME`
- `STOP_DESK`

At the existing generic compatibility edge only, `HOME` maps to `HOME` and `STOP_DESK` maps to the legacy generic `OFFICE` value. This does not embed any courier office identifiers or provider-specific routing rules.

## App Runtime boundary

The first-party descriptor uses:

- key: `amos.algeria-commerce-pack`;
- installation scope: store;
- country: `DZ`;
- explicit empty permissions;
- declared commerce, geography, phone, currency, and delivery-mode capabilities;
- no secrets, credentials, external endpoints, or executable third-party code.

P1-1 does not automatically create an `AppDefinition` or `AppInstallation`. Activation and persisted configuration remain explicitly deferred.

## Service boundary

The service provides:

- Wilaya listing and resolution;
- commune listing, resolution, and relationship validation;
- Algerian mobile phone normalization and validation;
- delivery-mode validation and legacy compatibility mapping;
- the Pack-local DZD default.

No controller, checkout cutover, order-flow change, or frontend integration was added.

## Verification

- New Algeria Commerce Pack suite: **27/27 tests passed**.
- Combined targeted regression: **5/5 suites, 63/63 tests passed**.
- Covered App Runtime, orders, shipping manager, and shipping provider registry regressions.
- Production API build: **PASS**.
- `git diff --check`: **PASS** before final documentation; repeated during final integrity verification.

## Prisma and database status

- Prisma schema changed: **NO**.
- Migration created or applied: **NO**.
- Database rows modified: **NO**.
- Dependencies installed or changed: **NO**.

## Deferred work

- authoritative commune dataset import and provenance validation;
- checkout and order-creation integration;
- persisted App Runtime definition/installation activation;
- Algeria COD workflow defaults;
- courier office and Stop Desk mappings;
- localized delivery pricing and serviceability rules;
- frontend checkout and administration UI;
- any migration from the legacy generic delivery enum.

## Final gate

The foundation is additive, provider-neutral, store-scope ready, and isolated from the universal commerce core. All targeted tests and the production build pass. P1-1 verdict: **PASS**.
