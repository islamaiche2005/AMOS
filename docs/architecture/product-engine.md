# Product Engine Architecture

The Product Engine is the core of AMOS's e-commerce capabilities. It is designed to be highly scalable, strictly typed, and future-proof to support complex B2B and B2C operations across multiple tenants.

## 1. Entity Relationships

The architecture follows a strict Aggregate Root pattern where the `Product` is the root, but taxonomy entities are shared globally across the `Tenant`.

```mermaid
erDiagram
    TENANT ||--o{ CATEGORY : defines
    TENANT ||--o{ BRAND : defines
    TENANT ||--o{ COLLECTION : defines
    TENANT ||--o{ TAG : defines
    TENANT ||--o{ ATTRIBUTE : defines
    
    STORE ||--o{ PRODUCT : owns
    
    PRODUCT ||--|{ PRODUCT_VARIANT : has
    PRODUCT ||--o{ PRODUCT_IMAGE : has
    PRODUCT }|--o{ CATEGORY : belongs_to
    PRODUCT }|--o| BRAND : has
    PRODUCT }|--o{ COLLECTION : featured_in
    PRODUCT }|--o{ PRODUCT_TAG : tagged_with
    
    ATTRIBUTE ||--|{ ATTRIBUTE_VALUE : contains
    
    PRODUCT_VARIANT }|--o{ VARIANT_ATTRIBUTE_VALUE : defined_by
    PRODUCT_VARIANT ||--o{ INVENTORY_LEVEL : stocked_in
```

## 2. Core Models

### Products
- Represents the base catalog item scoped at the `Store` level.
- Contains shared properties: Title, Description, Brand.
- Owns one or more Variants (even simple products have exactly 1 default variant).
- **SEO Optimization**: Dedicated columns for `metaTitle`, `metaDescription`, `canonicalUrl`, `ogTitle`, `ogDescription`, `ogImage`, `twitterTitle`, `twitterDescription`, `twitterImage` to ensure fast and valid indexing.
- **Visibility**: Uses a strict `ProductVisibility` enum (`DRAFT`, `PRIVATE`, `PUBLIC`, `ARCHIVED`) rather than unstructured JSON.

### Product Variants
- The actual sellable and stockable entity.
- Contains unique identifiers: SKU, Barcode.
- Contains base retail price, compareAtPrice, costPrice (Future readiness for Wholesale, VIP, and Distributor tiers).
- Contains physical dimensions (weight, length, width, height).
- Flags: `isDigital`, `requiresShipping`, `isSubscription`.
- Linked to `InventoryLevel` across multiple warehouses.

### Taxonomies & Organization (Tenant-Scoped)
- **Category:** Hierarchical (parent/child) tree. Uses an adjacency list (`parentId`) but repository design allows future migration to Closure Tables without API changes.
- **Collection:** Products can be manually assigned or dynamically grouped based on `ruleSet` JSON (Smart Collections).
- **Brand:** Manufacturer or brand representation.
- **Tag:** Dedicated `Tag` entity with a junction `ProductTag` to avoid unstructured JSON arrays.

### Attributes System (Tenant-Scoped)
To support dynamic characteristics like "Color: Red, Size: XL" without hardcoding columns:
- **Attribute:** Defines a characteristic (e.g., "Color").
- **AttributeValue:** Defines possible values (e.g., "Red", "Blue").
- **VariantAttributeValue:** Junction linking a `ProductVariant` to an `AttributeValue`.

## 3. Extensibility & Future-Proofing

- **Strict Relational Design:** No legacy JSON arrays are used for relationships. Categories and tags must be strictly relational.
- **Pricing Tiers:** Base pricing exists on Variant. Future promotions and tiers can interact without rewriting the variant model.
- **Inventory Events:** Any change in stock generates a `StockMovement` strictly ensuring accountability.

## 4. Tenant Isolation

As with all AMOS modules, every entity belongs to a `tenantId`.
- **Tenant Scope:** Category, Brand, Collection, Tag, Attribute, Attribute Value. (Allows multiple stores in one tenant to share the same taxonomy).
- **Store Scope:** Product, Product Variant, Inventory. (Keeps pricing, publishing, and physical availability independent per store).

## 5. Performance Considerations & Indexing

- Heavy use of compound indexes for common queries: `@@index([tenantId, storeId, status])`.
- Categorization lookups are optimized using materialized paths or simple parent-child foreign keys depending on depth requirements.
- Full-text search capabilities will be supported natively via PostgreSQL `tsvector` or dedicated search engines (Algolia/MeiliSearch) via the `metadata` column in the future.
