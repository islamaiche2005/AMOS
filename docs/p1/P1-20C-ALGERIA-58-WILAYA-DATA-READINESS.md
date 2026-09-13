# P1-20C — Algeria 58-Wilaya Data Reconciliation & Dataset Readiness

## 1. Original database state

- Baseline commit: `dbaac97dd614cc05cc8b1d93dffcad4bef819bf7` on `main`, matching `origin/main`.
- Local target: `localhost:5432`, database `amos_dev`, schema `public`.
- Before reconciliation: 8 Wilayas with codes `1, 2, 3, 4, 5, 6, 16, 31`.
- Existing dependencies: code 1 had 6 `ShippingRate` rows and 14 `OrderAddress` rows. All other counted Wilaya relations were zero.
- `Commune`, `ProviderWilayaMapping`, `ProviderCommuneMapping`, and `PickupPoint` counts were all zero.

## 2. Static catalog source

The canonical source is `packages/shared/src/constants/wilayas.ts`, exported as `ALGERIAN_WILAYAS`. It is already the source used by the AMOS Algeria commerce pack and storefront checkout catalog.

Internal provenance/version: `amos-shared-58@2026-09-13`. Source SHA-256: `CA348C7D34EADC552C96F21A856A863EE5096845AF87724E2788B054EEB971B7`. These identify the repository-owned catalog and validation date; they are not a claim of external-government certification.

The catalog contains exactly 58 rows, every unique numeric code from 1 through 58, and non-empty Arabic, French, and English names. No contradictory complete AMOS catalog was found.

## 3. Seed gap

The original Prisma seed duplicated only codes 1–6, 16, and 31. Its code-6 English value was `Béjaïa`, while the complete shared catalog uses `Bejaia`. This was the only source/database mismatch.

## 4. Canonical data decision

The complete shared catalog is accepted as the current AMOS internal canonical source because runtime Algeria location selection already derives from it, its code domain is complete and unique, and its names pass internal consistency checks.

EcomFlow was reviewed only as secondary evidence. Its location dataset explicitly has unknown provenance and unresolved redistribution rights, so none of its rows or spellings were imported. No external dataset was fetched.

## 5. Exact reconciliation behavior

- `wilaya-seed.ts` imports the shared catalog rather than duplicating rows.
- It validates count, exact code domain, uniqueness, and non-empty localized names before creating any Prisma operation.
- All 58 rows are upserted by the stable unique numeric `code` in one transaction.
- Existing rows update only `nameAr`, `nameFr`, and `nameEn`; IDs and relations are never included in updates.
- Missing rows use Prisma's existing UUID default.
- `seed.ts` delegates to this reconciler.
- `seed:wilayas` runs only this reconciler, avoiding unrelated full-seed domains.

## 6. UUID preservation

All eight original UUIDs were preserved:

| Code | Original and final UUID |
|---:|---|
| 1 | `eb182ec3-cd81-456c-b983-b2d7acd1679e` |
| 2 | `7669ae88-bb53-4f75-b32b-5ffbde5aa862` |
| 3 | `50ea4177-ea55-47a3-9355-fbdec7f2dad8` |
| 4 | `4fbf390a-58e3-471e-b85c-2347648adf54` |
| 5 | `6c8372f7-f124-4799-a855-fa6cc9695267` |
| 6 | `552f0355-c1a9-41fa-ab1a-e092bdd29457` |
| 16 | `0c3076d3-8e6b-49c0-a5e4-b64429754e90` |
| 31 | `61bfafc1-6e40-4fb4-8dcd-248f3bb3933d` |

The 6 shipping-rate and 14 order-address references remained attached to code 1's original UUID.

## 7. Idempotency strategy

The dedicated reconciler was run twice. A complete ordered snapshot of all 58 `(code, UUID)` pairs was identical before and after the second run. Count remained 58, no duplicate appeared, and all names continued to match the canonical source.

## 8. Before and after counts

| Entity | Before | After second run |
|---|---:|---:|
| Wilaya | 8 | 58 |
| Commune | 0 | 0 |
| ProviderWilayaMapping | 0 | 0 |
| ProviderCommuneMapping | 0 | 0 |
| PickupPoint | 0 | 0 |

Exactly 50 missing Wilaya rows were added. The only existing text correction was code 6 `nameEn`, from `Béjaïa` to canonical `Bejaia`.

## 9. Exact 58-code audit and coverage

“Original seed” and “DB before” describe the pre-P1-20C state. All rows are present in the static source and final database.

| Code | Arabic | French | English | Existing DB UUID before | Static | Original seed | DB before | Mismatch |
|---:|---|---|---|---|:---:|:---:|:---:|:---:|
| 1 | أدرار | Adrar | Adrar | eb182ec3-cd81-456c-b983-b2d7acd1679e | yes | yes | yes | no |
| 2 | الشلف | Chlef | Chlef | 7669ae88-bb53-4f75-b32b-5ffbde5aa862 | yes | yes | yes | no |
| 3 | الأغواط | Laghouat | Laghouat | 50ea4177-ea55-47a3-9355-fbdec7f2dad8 | yes | yes | yes | no |
| 4 | أم البواقي | Oum El Bouaghi | Oum El Bouaghi | 4fbf390a-58e3-471e-b85c-2347648adf54 | yes | yes | yes | no |
| 5 | باتنة | Batna | Batna | 6c8372f7-f124-4799-a855-fa6cc9695267 | yes | yes | yes | no |
| 6 | بجاية | Béjaïa | Bejaia | 552f0355-c1a9-41fa-ab1a-e092bdd29457 | yes | yes | yes | yes (`nameEn`) |
| 7 | بسكرة | Biskra | Biskra | — | yes | no | no | no |
| 8 | بشار | Béchar | Bechar | — | yes | no | no | no |
| 9 | البليدة | Blida | Blida | — | yes | no | no | no |
| 10 | البويرة | Bouira | Bouira | — | yes | no | no | no |
| 11 | تمنراست | Tamanrasset | Tamanrasset | — | yes | no | no | no |
| 12 | تبسة | Tébessa | Tebessa | — | yes | no | no | no |
| 13 | تلمسان | Tlemcen | Tlemcen | — | yes | no | no | no |
| 14 | تيارت | Tiaret | Tiaret | — | yes | no | no | no |
| 15 | تيزي وزو | Tizi Ouzou | Tizi Ouzou | — | yes | no | no | no |
| 16 | الجزائر | Alger | Algiers | 0c3076d3-8e6b-49c0-a5e4-b64429754e90 | yes | yes | yes | no |
| 17 | الجلفة | Djelfa | Djelfa | — | yes | no | no | no |
| 18 | جيجل | Jijel | Jijel | — | yes | no | no | no |
| 19 | سطيف | Sétif | Setif | — | yes | no | no | no |
| 20 | سعيدة | Saïda | Saida | — | yes | no | no | no |
| 21 | سكيكدة | Skikda | Skikda | — | yes | no | no | no |
| 22 | سيدي بلعباس | Sidi Bel Abbès | Sidi Bel Abbes | — | yes | no | no | no |
| 23 | عنابة | Annaba | Annaba | — | yes | no | no | no |
| 24 | قالمة | Guelma | Guelma | — | yes | no | no | no |
| 25 | قسنطينة | Constantine | Constantine | — | yes | no | no | no |
| 26 | المدية | Médéa | Medea | — | yes | no | no | no |
| 27 | مستغانم | Mostaganem | Mostaganem | — | yes | no | no | no |
| 28 | المسيلة | M'Sila | Msila | — | yes | no | no | no |
| 29 | معسكر | Mascara | Mascara | — | yes | no | no | no |
| 30 | ورقلة | Ouargla | Ouargla | — | yes | no | no | no |
| 31 | وهران | Oran | Oran | 61bfafc1-6e40-4fb4-8dcd-248f3bb3933d | yes | yes | yes | no |
| 32 | البيض | El Bayadh | El Bayadh | — | yes | no | no | no |
| 33 | إليزي | Illizi | Illizi | — | yes | no | no | no |
| 34 | برج بوعريريج | Bordj Bou Arréridj | Bordj Bou Arreridj | — | yes | no | no | no |
| 35 | بومرداس | Boumerdès | Boumerdes | — | yes | no | no | no |
| 36 | الطارف | El Tarf | El Tarf | — | yes | no | no | no |
| 37 | تندوف | Tindouf | Tindouf | — | yes | no | no | no |
| 38 | تيسمسيلت | Tissemsilt | Tissemsilt | — | yes | no | no | no |
| 39 | الوادي | El Oued | El Oued | — | yes | no | no | no |
| 40 | خنشلة | Khenchela | Khenchela | — | yes | no | no | no |
| 41 | سوق أهراس | Souk Ahras | Souk Ahras | — | yes | no | no | no |
| 42 | تيبازة | Tipaza | Tipaza | — | yes | no | no | no |
| 43 | ميلة | Mila | Mila | — | yes | no | no | no |
| 44 | عين الدفلى | Aïn Defla | Ain Defla | — | yes | no | no | no |
| 45 | النعامة | Naâma | Naama | — | yes | no | no | no |
| 46 | عين تموشنت | Aïn Témouchent | Ain Temouchent | — | yes | no | no | no |
| 47 | غرداية | Ghardaïa | Ghardaia | — | yes | no | no | no |
| 48 | غليزان | Relizane | Relizane | — | yes | no | no | no |
| 49 | تيميمون | Timimoun | Timimoun | — | yes | no | no | no |
| 50 | برج باجي مختار | Bordj Badji Mokhtar | Bordj Badji Mokhtar | — | yes | no | no | no |
| 51 | أولاد جلال | Ouled Djellal | Ouled Djellal | — | yes | no | no | no |
| 52 | بني عباس | Béni Abbès | Beni Abbes | — | yes | no | no | no |
| 53 | عين صالح | In Salah | In Salah | — | yes | no | no | no |
| 54 | عين قزام | In Guezzam | In Guezzam | — | yes | no | no | no |
| 55 | توقرت | Touggourt | Touggourt | — | yes | no | no | no |
| 56 | جانت | Djanet | Djanet | — | yes | no | no | no |
| 57 | المغير | El M'Ghair | El Mghair | — | yes | no | no | no |
| 58 | المنيعة | El Meniaa | El Meniaa | — | yes | no | no | no |

Final coverage is exactly every code `1..58`, with no missing or duplicate code and no catalog/database name mismatch.

## 10. Tests

Focused tests and regressions: **9 suites, 120 tests, all passing**.

Coverage includes source count/domain/uniqueness/names, fail-closed invalid datasets, simulated seed idempotency and UUID preservation, live two-run snapshot stability, Algeria catalog resolution, storefront Wilaya selection, checkout persisted-Wilaya lookup, shipping pricing, pricing rules, Store shipping modifier/authorization, and CourierAccount eligibility.

## 11. Builds

- `@amos/shared`: PASS.
- `@amos/api`: PASS.
- `@amos/web`: PASS.

## 12. Prisma status

- Schema validation: PASS.
- Migration count: 18.
- Pending migrations: 0.
- No schema change or migration was created for P1-20C.

## 13. Database impact

Local `amos_dev.public` only: 50 Wilaya inserts and one safe canonical text update (`code=6`, `nameEn`). No row was deleted or recreated, no UUID changed, no relation count changed, and no other approved location entity gained rows.

## 14. Commune import status

**NONE — 0 rows created.**

## 15. Provider mapping import status

**NONE — 0 `ProviderWilayaMapping` and 0 `ProviderCommuneMapping` rows created.**

## 16. PickupPoint import status

**NONE — 0 rows created.**

## 17. External calls

External provider and dataset calls: **0**.

## 18. Remaining risks

- **HIGH:** the repository's internal names are now deterministic but have not been certified against an owner-approved, authoritative public-administration source and version.
- **HIGH:** no licensed/versioned Commune dataset is approved, so Commune ingestion and validation remain blocked.
- **HIGH:** no provider-owned location/STOP_DESK dataset or contract is approved; provider mapping remains empty and cannot imply capability readiness.
- **CRITICAL:** none found in the Wilaya reconciliation path.

## 19. Next recommended gate

Open a Commune Dataset Provenance Gate before any import. Require owner approval of one authoritative/licensed source, immutable source artifact and checksum, version/date, exact Wilaya ownership for every Commune, normalization/dispute policy, deterministic stable code strategy, dry-run diff, idempotent import plan, and explicit proof that all 58 persisted Wilaya UUIDs remain unchanged. Provider mappings and STOP_DESK data should remain a separate later provider-contract gate.

## 20. Result

**P1-20C PASS** — AMOS now has a deterministic, idempotent 58-Wilaya local baseline from its existing canonical catalog, with all original UUIDs and relations preserved, no schema migration, no out-of-scope location data, and zero external calls.
