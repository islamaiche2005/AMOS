import { EcotrackProvider } from './ecotrack.provider';
import { MaystroProvider } from './maystro.provider';
import { NoestProvider } from './noest.provider';
import { YalidineProvider } from './yalidine.provider';
import { ZRExpressProvider } from './zr-express.provider';
import { DhdProvider } from './dhd.provider';
import { EmsProvider } from './ems.provider';
import { MockShippingProvider } from './mock-shipping.provider';

describe('unsupported production webhook verifiers', () => {
  const context: any = { tenantId: 'tenant-1', environment: 'PRODUCTION', configuration: {}, credentials: {} };

  it.each([
    ['Maystro', new MaystroProvider()],
    ['Noest', new NoestProvider()],
    ['Yalidine', new YalidineProvider()],
    ['ZR Express', new ZRExpressProvider()],
    ['Ecotrack', new EcotrackProvider()],
    ['DHD', new DhdProvider()],
    ['EMS', new EmsProvider()],
    ['Mock', new MockShippingProvider()],
  ])('%s fails closed until its official signature contract is implemented', async (_name, provider) => {
    await expect(provider.verifyWebhookSignature(context, {}, 'untrusted')).resolves.toBe(false);
  });
});
