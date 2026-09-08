# Media and images

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE.** Sources: `functions-core.php`, `inc/fix-images.php`, product editor/templates, `assets/js/lazy-images.js`, `inc/performance/class-optimizer.php`, importer/upload handlers, and disposable browser rendering.

## T17 — Product media relationships

- **Name:** Product primary image and ordered gallery.
- **EcomFlow source:** WordPress `_thumbnail_id`, `_product_image_gallery`, legacy `product_gallery`, attachment APIs, and WooCommerce importer.
- **Current behavior:** Uses attachment IDs for the primary image and comma-separated/serialized IDs for galleries, with legacy URL/meta fallbacks in some renderers and import paths.
- **Inputs:** Uploaded/imported attachment IDs, gallery ordering, product ID, optional external/legacy URL.
- **Outputs:** Primary image, ordered gallery, responsive WordPress image metadata, and product/upsell display URLs.
- **Dependencies:** WordPress media library, filesystem/uploads, attachment metadata generation, product templates.
- **WordPress coupling:** Very high.
- **Security concerns:** Validate MIME by content, restrict remote ingestion origins, prevent SSRF, cap size/dimensions, sanitize SVG or forbid it, and preserve ownership/authorization.
- **Good parts:** Stable media IDs and an explicit primary-versus-gallery relationship are reusable domain concepts.
- **Known problems:** Multiple gallery representations, URL fallbacks, attachment deletion side effects, and no clear asset provenance/license record.
- **Recommended AMOS design:** `MediaAsset` records with immutable storage key, variants, content hash, provenance/license, moderation state, and ordered product-media joins.
- **Classification:** **REWRITE**.

## T18 — Image optimization and lazy-loading intent

- **Name:** Modern image derivation, responsive loading, and LCP priority.
- **EcomFlow source:** WebP output filter in `functions-core.php`, `inc/fix-images.php`, performance classes, content-image rewrite, and `assets/js/lazy-images.js`.
- **Current behavior:** Requests WebP for JPEG/PNG derivatives, adds lazy loading to non-priority images, and preloads likely hero/LCP images. `inc/fix-images.php` runs once and seeds three demo slider URLs from bundled WebP files behind option flags; the current source does not title-match and rewrite product attachments.
- **Inputs:** Uploaded image, attachment metadata, render context, hero/first-image decision.
- **Outputs:** Optimized derivatives and loading/preload attributes.
- **Dependencies:** WordPress image editor, DOM/content filters, browser image behavior, uploads filesystem.
- **WordPress coupling:** High in implementation; policy is portable.
- **Security concerns:** Resource exhaustion during conversion, malformed media, remote URL ingestion, and destructive attachment replacement.
- **Good parts:** WebP, responsive dimensions, lazy loading, and explicit LCP priority are sound goals.
- **Known problems:** Duplicate optimization filters can conflict; blanket lazy loading may hurt LCP; demo slider seeding still mutates options from an `init` lifecycle and bundled asset rights are not recorded.
- **Recommended AMOS design:** Asynchronous media pipeline producing AVIF/WebP/fallback variants, measured responsive sizes, explicit hero priority, and no runtime dummy-data mutation.
- **Classification:** **ADAPT**.

## Dummy versus production media

Bundled demo WebP files and the title-to-file replacement map are seed/demo assets with unknown production suitability. They must be separated from merchant uploads and are **NEEDS LICENSE REVIEW**. Do not infer that a file currently attached to a product has production rights merely because it exists in the ZIP.

## R6 source-backed media findings

- The product editor reads the primary image through `get_post_thumbnail_id()` and the gallery from `_product_image_gallery`; the gallery is displayed in stored comma-separated order.
- Hidden upload targets exist for thumbnail, gallery, variation, offer, and Quill content images. `inc/admin-dashboard-ajax-upload.php` accepts JPEG/JPG/PNG/GIF/WebP MIME labels, calls `wp_handle_upload`, inserts an attachment, and generates WordPress attachment metadata.
- Variation definitions and combinations live in `_product_variations` and `_product_combinations`; option JSON can persist `image_id` and `image_url`, but there is no normalized variant-media foreign key or ownership lifecycle.
- WooCommerce import reads attachment/stock/catalog data into EcomFlow meta. Legacy gallery aliases and URL fallbacks remain in rendering/import paths.
- WebP generation intent appears in image-editor filters; lazy loading is applied to non-priority images and hero/LCP paths are separately preloaded or prioritized. These overlapping filters require measured consolidation.
- `inc/fix-images.php` currently performs one-time demo slider URL seeding from bundled images. That behavior mixes demo seeding with runtime initialization and must not become an AMOS production lifecycle rule.

## T40 — Media asset and variant relationship

- **Name:** Provenance-aware product media graph.
- **EcomFlow source:** `inc/admin-product-editor.php`, `inc/admin-dashboard-ajax-upload.php`, `inc/fix-images.php`, `inc/wc-importer.php`, product templates, performance classes, and `assets/js/lazy-images.js`.
- **Current EcomFlow behavior:** WordPress attachments provide a primary image and ordered gallery; uploads generate attachment metadata; other editor targets can associate images with variations/offers/content; WebP/lazy/LCP filters optimize delivery; dummy-image repair mutates known products.
- **Inputs:** Uploaded files, WordPress attachment IDs, ordered gallery IDs, product/variation/offer context, imported legacy values, bundled demo files.
- **Outputs:** Original attachment, derivatives/metadata, product primary/gallery display, and possible variation/offer imagery.
- **Business rules:** Primary and gallery roles are distinct; gallery order matters; responsive/lazy behavior depends on render priority; demo images are not proof of production rights.
- **Dependencies:** WordPress uploads, image editor, attachment posts/meta, filesystem, product editor/rendering, importer.
- **Persistence model:** `_thumbnail_id`, `_product_image_gallery`, legacy gallery/url fields, attachment metadata, JSON-like variation/offer fields.
- **WordPress coupling:** Very high.
- **Security concerns:** Validate file content and size, prevent SSRF in remote import, isolate SVG, authorize attachment ownership, and record provenance/license.
- **Reusable concept:** Stable media identity, explicit product role/order, generated derivatives, and LCP-aware delivery.
- **Recommended AMOS architecture:** `MediaAsset`, `MediaDerivative`, and ordered `ProductMedia` joins, with optional variant/offer foreign keys, content hash, source, uploader, rights/license, moderation state, and immutable storage key.
- **Classification:** **REWRITE**.

Final evidence: variant option JSON carries `image_id`/`image_url`; `_thumbnail_id` is primary and `_product_image_gallery` is ordered attachment IDs; the importer reuses WooCommerce attachment IDs. Permanent product deletion force-deletes the featured attachment but only clears gallery metadata, so shared featured media can be destroyed while gallery files can be orphaned. Derivative quality, GIF preservation, complete legacy URL precedence, and bundled demo-media rights remain **UNKNOWN** and require policy/license review. R7 rendered the disposable attachment successfully at desktop and mobile widths.
