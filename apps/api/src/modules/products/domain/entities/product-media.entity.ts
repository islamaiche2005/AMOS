import { ProductMediaType } from '../enums/product-media-type.enum';

export class ProductMedia {
  constructor(
    public readonly id: string,
    public readonly storageProvider: string,
    public readonly storageKey: string,
    public readonly url: string,
    public readonly type: ProductMediaType,
    public readonly altText?: string,
    public readonly displayOrder: number = 0,
    public readonly isPrimary: boolean = false,
  ) {}
}
