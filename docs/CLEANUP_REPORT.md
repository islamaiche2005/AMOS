# Repository Cleanup Report

> **Date:** 2026-08-03
> **Status:** Pending Approval
> This report identifies files and modules in the AMOS repository that are temporary, duplicated, outdated, or obsolete.

---

## 1. Safe to Delete

The following files are one-off scripts, debug outputs, and scratch files that provide no ongoing value to the application and clutter the repository.

- **`diff.txt`** (root, ~102KB) - A leftover debug or git diff output file.
- **`check_duplicates.js`** (root) - Temporary helper script.
- **`scratch_check_duplicates.js`** (root) - Temporary helper script.
- **`scratch/`** directory (root) - Contains 40 one-off `fix-*.js`, `gen-*.js`, and `update-*.js` files used during development to quickly test or fix database schema issues.

## 2. Safe to Archive

The following modules represent experimental or deprecated approaches that should be moved out of the active application source tree into an `archive/` or `deprecated/` folder to prevent confusion.

- **`apps/api/src/modules/orders-prototype/`** - An experimental Domain-Driven Design (DDD) prototype for order state machines. Its service file is completely empty, and it duplicates the functionality of the active `orders/` module.

## 3. Should Remain

These modules are the active, production-ready implementations of core functionality.

- **`apps/api/src/modules/orders/`** - The primary, fully implemented module handling transactional order placement, status updates, and audit logging.
- **`apps/api/src/modules/shipping/`** - The fully implemented module handling complex delivery logistics (multi-carrier providers, rate engine, wilaya-based pricing, webhooks).

## 4. Should be Added to `.gitignore`

The following files/patterns should be ignored by Git to prevent accidental commits of temporary data.

- `diff.txt` (if kept for debugging purposes)
- `*.js` in the root directory (to prevent temporary scripts from being committed)
- *(Note: `scratch/` is already present in `.gitignore`, but the directory itself is currently committed to the repository. It should be removed from git tracking via `git rm -r --cached scratch/`)*

## 5. Potential Duplicate Modules

The following areas contain redundant or overlapping code that should be consolidated.

- **`apps/api/src/modules/delivery/`** vs **`apps/api/src/modules/shipping/`**
  - **Issue**: `delivery/` is a scaffolded stub module (3 files) returning `"Phase 3"`, while `shipping/` contains the actual rich implementation (18+ directories) for deliveries.
  - **Action**: Delete or archive `delivery/` to avoid confusion.
- **`apps/web/src/types/`** vs **`packages/shared/src/types/`**
  - **Issue**: The frontend re-declares TypeScript types and enums that are already defined in the `@amos/shared` package.
  - **Action**: Refactor the frontend to import types exclusively from `@amos/shared` and remove the duplicate definitions.
- **API Clients in Frontend**
  - **Issue**: There are three competing API clients in the frontend (`apps/web/src/lib/api-client.ts`, `api.ts`, and `api/products.ts`).
  - **Action**: Standardize on `apps/web/src/lib/api-client.ts`.

## 6. Documentation that Requires Updating

- **`ROADMAP.md`**
  - **Issue**: Highly outdated. It states that Phases 2–5 are incomplete, yet those phases are substantially implemented in the codebase (e.g., store core, product catalog, inventory, orders, and shipping).
- **`README.md`**
  - **Issue**: Does not reference the newly created documentation foundation (`PROJECT_STATE.md`, `AI_PLAYBOOK.md`, `HANDOVER.md`, `DECISIONS.md`) under the Documentation section.
