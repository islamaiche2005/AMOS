import { ForbiddenException } from '@nestjs/common';
import { MetaConnector } from '../providers/meta.connector';
import { WebhookManager } from './webhook-manager.service';

describe('Integration webhook security', () => {
  it('Meta verifier fails closed while its provider contract is unavailable', () => {
    const connector = new MetaConnector({} as any);
    expect(connector.verifyWebhookSignature({}, 'untrusted')).toBe(false);
  });

  it('invalid signatures are rejected before webhook handling', async () => {
    const connector: any = { verifyWebhookSignature: jest.fn().mockReturnValue(false), handleWebhook: jest.fn() };
    const manager = new WebhookManager({ get: jest.fn().mockReturnValue(connector) } as any);
    await expect(manager.handleIncomingWebhook('meta', {}, 'invalid')).rejects.toThrow('Invalid signature');
    expect(connector.handleWebhook).not.toHaveBeenCalled();
  });
});
