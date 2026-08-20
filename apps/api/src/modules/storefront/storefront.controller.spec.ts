import { CSRF_EXEMPT_KEY } from '../../common/decorators/csrf.decorator';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { StorefrontController } from './storefront.controller';

describe('StorefrontController', () => {
  const service = {
    getStore: jest.fn(),
    listProducts: jest.fn(),
    getProduct: jest.fn(),
    getSitemap: jest.fn(),
    listWilayas: jest.fn(),
    checkoutOrder: jest.fn(),
  };
  const controller = new StorefrontController(service as any);

  beforeEach(() => jest.clearAllMocks());

  it('is explicitly public and CSRF-exempt for its anonymous, non-session authority boundary', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, StorefrontController)).toBe(true);
    expect(Reflect.getMetadata(CSRF_EXEMPT_KEY, StorefrontController)).toBe(true);
  });

  it('delegates catalog reads with the explicit public store identifier', () => {
    controller.listProducts('store-1', { page: 1, limit: 12 });
    expect(service.listProducts).toHaveBeenCalledWith('store-1', { page: 1, limit: 12 });
  });

  it('does not accept tenant identity or authoritative store identity from checkout body', () => {
    const dto = {
      fullName: 'Amina', phone: '0555123456', wilaya: '16', commune: 'Alger',
      addressLine: '10 Rue', deliveryMode: 'HOME' as const,
      items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 1 }],
    };
    controller.checkout('store-route', 'idem-1', dto);
    expect(service.checkoutOrder).toHaveBeenCalledWith('store-route', 'idem-1', dto);
  });

  it('returns the canonical Algeria Commerce Pack Wilaya projection', () => {
    service.listWilayas.mockReturnValue([{ code: 16 }]);
    expect(controller.listWilayas()).toEqual([{ code: 16 }]);
  });

  it('delegates the bounded sitemap projection to the same store boundary', () => {
    controller.sitemap('store-1');
    expect(service.getSitemap).toHaveBeenCalledWith('store-1');
  });
});
