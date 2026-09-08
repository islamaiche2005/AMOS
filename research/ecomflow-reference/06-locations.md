# Locations and delivery modes

**Review state: FINAL R7 SOURCE AND FIXTURE REVIEW COMPLETE.** The canonical loader and normal/MULTISITE Algeria datasets were statically verified unchanged. Provider API calls were fixture-only; dataset provenance remains `UNKNOWN` and requires license review.

## Four identifiers that must remain separate

| Concept | Meaning | Example/shape | Allowed use |
|---|---|---|---|
| Internal location index | Position/key in the selected EcomFlow country dataset | zero-based key or stored location record | Checkout UI and internal price lookup only |
| Wilaya code | Algerian administrative code, normalized to two digits | `01`…`58` | Provider mapping only after explicit conversion |
| Provider commune code/ID | Courier-owned commune identity | Yalidine/Maystro numeric ID or Ecotrack text | Stored per provider mapping/version |
| Provider desk ID | Courier-owned center/agency identity | Yalidine `center_id` / parcel `stopdesk_id` | Required only for a provider’s `STOP_DESK` shipment when its API requires it |

The loader must never “fix” an internal index by adding one. A location label containing `16 - الجزائر` can yield wilaya `16`; that does not make the array key `16` a provider wilaya code.

## T14 — Location normalization

- **Name:** Explicit location boundary and Arabic/French normalization.
- **EcomFlow source:** `inc/shipping/class-shipping-locations.php`; `class-locations-loader.php`; mapping helpers retained in `ef-shipping-engine.php`.
- **Current behavior:** Resolves exact internal records, extracts valid 01–58 wilaya codes, matches Arabic/French names, and normalizes common Arabic letter variants for controlled fuzzy comparison.
- **Inputs:** Internal dataset key/name, wilaya label/code, commune display name, provider context.
- **Outputs:** Internal location record, two-digit wilaya code, normalized commune text, or explicit invalid-location error.
- **Dependencies:** Selected-country loader, JSON/option data, provider-specific APIs for some IDs.
- **WordPress coupling:** Medium; matching logic is portable, loader/cache/options are WordPress-specific.
- **Security concerns:** Reject out-of-range/ambiguous matches; do not let arbitrary endpoint inputs choose provider URLs; treat Unicode normalization carefully.
- **Good parts:** Makes zero-based lookup explicit, limits wilaya codes, and centralizes formerly duplicated mapping.
- **Known problems:** Substring fuzzy matching can select the wrong commune; historical Maystro text substitutions are heuristic; no canonical mapping version exists.
- **Recommended AMOS design:** Typed `LocationRef` values plus reviewed alias tables, confidence scoring, ambiguity errors, and versioned provider mappings.
- **Classification:** **ADAPT**.

## T15 — Algeria location dataset

- **Name:** Algeria wilaya/commune/checkout-rate seed data.
- **EcomFlow source:** `cities/locations-ar-s.json` in both editions and WordPress location override options.
- **Current behavior:** 58 top-level locations, 1,537 sublocations, and 58 internal stop-desk price records; each location carries display names, active/mode flags, and home/desk price data.
- **Inputs:** Repository JSON seed and administrator edits/overrides.
- **Outputs:** Checkout destination choices and configured flat shipping quotes.
- **Dependencies:** Country selector, location loader, checkout and admin editors.
- **WordPress coupling:** Low in the JSON shape, high in override persistence.
- **Security concerns:** Validate numeric nonnegative prices and active/mode flags; provenance and redistribution rights are unknown.
- **Good parts:** Broad Algeria coverage and separate sublocation/display fields provide a useful migration seed.
- **Known problems:** The internal stop-desk objects are price/display records, not proven courier agency IDs; provider provenance, freshness, spelling authority, and license are undocumented.
- **Recommended AMOS design:** Import only after **NEEDS LICENSE REVIEW**; normalize into versioned administrative data and separate merchant quote zones from courier location mappings.
- **Classification:** **REWRITE**.

Dataset snapshot verified in R5: 58 locations, 1,537 sublocations, 58 internal desk records, normal SHA-256 `A967710D587A7C1B4133C8AD8C15874E828BB4C182E6AFE4068AB7954D99EA35`; normal and MULTISITE copies match.

## HOME and STOP_DESK

- Canonical internal values are `HOME` and `STOP_DESK`.
- Public checkout remains strict: it accepts only exact legacy `home` or `desk` before converting internally. This preserves Security Batch 1 behavior.
- Trusted internal compatibility accepts historical desk aliases such as `stop_desk`, `stopdesk`, `office`, and `agency`, plus known Arabic home/desk text.
- `pickup` is rejected because repository evidence does not establish that it means courier stop-desk delivery.
- Yalidine needs a provider desk/center ID. Ecotrack/DHD and Noest payloads use a `stop_desk` flag. Maystro and ZR use provider delivery-type enums. These are protocol translations, not one shared external ID.

## Price origin and overrides

The public checkout price comes from the selected EcomFlow internal location’s configured home price or first internal desk-price record. Product/offer free-shipping rules may reduce a valid quote to zero. Administrator order entry can deliberately override shipping; automatic conversion/suggestion uses the canonical quote. Provider rate APIs remain separate and do not currently set the checkout price.

## Cache behavior

- The base location loader uses a request-static value and WordPress object cache for one hour; a database option override takes precedence over repository JSON.
- Yalidine/Yalitec remote wilayas, communes, and centers cache for 12 hours with keys isolated by provider origin/API identity.
- Maystro commune responses are stored in the `ef_maystro_communes` option by wilaya without a clear TTL.
- AMOS should store provider mappings with `provider`, external ID, source version, fetched time, expiry, and manual-review state.

## Provenance decision

No dataset is `COPY AS-IS`. Algeria data is a useful migration input but has **UNKNOWN provenance** and **NEEDS LICENSE REVIEW**. Other country files were outside the deep R5 data review and require a separate inventory, rights check, schema validation, and freshness assessment.
