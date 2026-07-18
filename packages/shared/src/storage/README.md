# Storage Abstraction

This package provides a standardized `IStorageProvider` interface.
Future implementations can include:
- `LocalStorageProvider`
- `S3StorageProvider` (AWS S3)
- `R2StorageProvider` (Cloudflare R2)
- `MinIOStorageProvider`

This ensures that the domain logic does not depend directly on AWS SDK or `fs`.
