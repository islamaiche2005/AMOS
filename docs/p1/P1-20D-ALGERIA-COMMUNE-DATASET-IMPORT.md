# P1-20D — Algeria Commune Dataset Import

Status: **PASS**
Validated: 2026-09-13
Database: local development only (`amos_dev`, `public`, `localhost:5432`)

## 1. Owner source decision

The owner-provided delivery-company script is the authoritative source for this batch. Its Wilaya numbering, branch membership, Commune ordering, Arabic strings, punctuation, duplicates, and whitespace are preserved exactly. No external source was used to correct or normalize geography.

## 2. Source artifact and snapshot

- Supplied source: `C:\Users\DELL\.codex\attachments\761dafba-49f4-4c37-ab7a-fc37add01026\pasted-text.txt`
- Source SHA-256: `2200FD0947785CB7692F9E489471EE7EC37E37462E64F398B62C099DC529F084`
- Canonical artifact: `packages/shared/src/data/algeria-communes.ts`
- Extractor: `packages/shared/scripts/extract-owner-communes.cjs`
- Source version: `owner-delivery-script@2026-09-13`
- Stable verification timestamp: `2026-09-13T00:00:00.000Z`
- Canonical row SHA-256: `2FF566EF8DD4C8EE537F28BE42E9F641F1927AE97270A81D90246B9AEA4ED4E6`

The canonical artifact contains every extracted source string and branch association and is sufficient to inspect the approved import snapshot. Re-running the static extractor with the unchanged supplied source produced the identical artifact and checksum.

## 3. Extraction method and rules

The extractor performs static TypeScript-AST parsing over the isolated location-data section; it does not execute the supplied script. It requires exactly 58 string-literal Wilaya entries and 58 matching conditional branches. Branch labels must match the corresponding source list entry exactly.

Wilaya source numbers remain two-character strings (`"01"` through `"58"`) in the canonical artifact. Conversion to numeric `1` through `58` occurs only while resolving the existing numeric `Wilaya.code` database field. Array position is never used to renumber a Wilaya, and no Commune is moved between branches.

## 4. Extraction results

- Wilaya branches: 58 of 58
- Commune source entries: 1,600
- Empty Wilaya arrays: 0
- Malformed JavaScript strings: 0
- Exact duplicate strings inside the same Wilaya: 0
- Exact Commune names appearing across multiple Wilayas: 58 findings; preserved
- Entries with leading/trailing source whitespace: 132; preserved
- Rejected source rows: 0

### Commune count by source Wilaya number

| Wilaya | Count | Wilaya | Count | Wilaya | Count | Wilaya | Count |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 01 | 28 | 16 | 56 | 31 | 29 | 46 | 28 |
| 02 | 35 | 17 | 36 | 32 | 22 | 47 | 12 |
| 03 | 24 | 18 | 28 | 33 | 6 | 48 | 38 |
| 04 | 29 | 19 | 64 | 34 | 37 | 49 | 10 |
| 05 | 61 | 20 | 16 | 35 | 34 | 50 | 2 |
| 06 | 53 | 21 | 38 | 36 | 24 | 51 | 6 |
| 07 | 34 | 22 | 54 | 37 | 2 | 52 | 10 |
| 08 | 11 | 23 | 12 | 38 | 22 | 53 | 3 |
| 09 | 25 | 24 | 35 | 39 | 26 | 54 | 2 |
| 10 | 45 | 25 | 12 | 40 | 21 | 55 | 14 |
| 11 | 10 | 26 | 62 | 41 | 27 | 56 | 2 |
| 12 | 26 | 27 | 30 | 42 | 28 | 57 | 8 |
| 13 | 53 | 28 | 49 | 43 | 33 | 58 | 4 |
| 14 | 40 | 29 | 48 | 44 | 37 |  |  |
| 15 | 66 | 30 | 21 | 45 | 12 | **Total** | **1,600** |

## 5. Internal Commune code policy

Codes are deterministic and order-preserving: `DZ-<source Wilaya number>-<three-digit source order>`, for example `DZ-01-001` and `DZ-58-004`. These are AMOS internal identifiers only. They are not courier provider Wilaya IDs, provider Commune IDs, pickup-point codes, or STOP_DESK IDs.

## 6. Name compatibility policy

`nameAr` stores the exact owner-source string. Because the existing schema requires non-null `nameFr` and no verified French localization was supplied, `nameFr` temporarily stores that same exact Arabic source string. This fallback is not a verified French translation. `nameEn` remains null.

## 7. Dry run

The pre-mutation dry run resolved every source branch to exactly one persisted Wilaya and reported:

- source / accepted / rejected: 1,600 / 1,600 / 0
- projected inserts / updates / deletes: 1,600 / 0 / 0
- resolved Wilayas: 58
- provider mappings touched: 0
- pickup points touched: 0
- external calls: 0

The pre-import 58-Wilaya UUID snapshot SHA-256 was `028168801B91225E0D2E744AF40A0A544C088555127C784E706AFD3BEE807484`.

## 8. Import and idempotency

The importer resolves each source `wilayaNumber` through numeric `Wilaya.code`, then reconciles by the existing unique key `[wilayaId, code]`. It creates or updates only canonical `Commune` rows, issues no deletes, and skips exact matches.

- DB Commune count before: 0
- First run: 1,600 inserts, 0 updates
- DB Commune count after: 1,600
- Second run: 0 inserts, 0 updates, 1,600 no-ops
- Complete Commune identity/metadata/`updatedAt` snapshot SHA-256 after first and second runs: `D96B31DEB3BF7F9F019B6C4BE1D3FBBE44FCDB538756DEA12989588B18ED5EAB`
- 58-Wilaya UUID snapshot after both runs: `028168801B91225E0D2E744AF40A0A544C088555127C784E706AFD3BEE807484`

The database rows match the artifact exactly for Wilaya relationship, internal code, raw `nameAr`, fallback `nameFr`, null `nameEn`, source, sourceVersion, and fixed verifiedAt. Commune UUIDs, Wilaya UUIDs, metadata, and updatedAt values remained unchanged on the no-op rerun.

## 9. Containment evidence

- `ProviderWilayaMapping`: 0 rows
- `ProviderCommuneMapping`: 0 rows
- `PickupPoint`: 0 rows
- Shipment-provider capability changes: none
- Provider activation: none
- External courier/API calls: 0
- Schema changes: none
- New migrations: none

## 10. Validation

- Focused/regression tests: 11 suites, 121 tests, all passed
- Coverage included extraction invariants, exact numbering/order/names, deterministic codes, duplicate-name preservation, first import, no-op rerun, UUID stability, 58-Wilaya baseline, checkout, shipping pricing, P1-20 CourierAccount, and P1-20B location schema/reference behavior
- `@amos/shared` build: PASS
- `@amos/api` build: PASS
- `@amos/web` build: PASS (one unrelated existing `MediaUploader` hook warning)
- Prisma schema validation: PASS
- Migration status: 18 migrations, 0 pending; database schema up to date
- `git diff --check`: PASS

## 11. Remaining risks

- **HIGH:** The owner-approved script is authoritative for this batch, but its external provenance, currency against courier systems, and general legal/administrative authority were not independently verified. The 132 whitespace-bearing names and legacy/cross-Wilaya overlaps are intentionally preserved and may require presentation-safe handling without mutating canonical values.
- **HIGH:** French Commune localization is not verified; `nameFr` is the documented Arabic fallback.
- **CRITICAL:** None identified within the approved local canonical-import scope.

## 12. Recommended next batch

Review and approve a provider-specific mapping source separately, then import official provider Wilaya/Commune IDs and STOP_DESK locations behind an explicit provider-mapping gate. Do not infer those identifiers from the AMOS internal codes.
