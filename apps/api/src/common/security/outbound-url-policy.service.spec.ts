import { BadRequestException } from '@nestjs/common';
import { OutboundUrlPolicyService } from './outbound-url-policy.service';

describe('OutboundUrlPolicyService', () => {
  const service = new OutboundUrlPolicyService();

  it.each([
    'file:///etc/passwd', 'http://localhost/hook', 'http://127.0.0.1/hook',
    'http://169.254.169.254/latest', 'http://10.0.0.1/hook', 'http://service.internal/hook',
    'http://[::1]/hook', 'http://[::ffff:127.0.0.1]/hook',
  ])('rejects unsafe webhook URL %s', (url) => {
    expect(() => service.assertSafe(url)).toThrow(BadRequestException);
  });

  it('rejects embedded URL credentials', () => {
    expect(() => service.assertSafe('https://user:pass@example.com/hook')).toThrow(BadRequestException);
  });

  it('accepts a public HTTPS webhook URL', () => {
    expect(service.assertSafe('https://hooks.example.com/events')).toBe('https://hooks.example.com/events');
  });
});
