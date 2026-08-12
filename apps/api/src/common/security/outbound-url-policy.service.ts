import { BadRequestException, Injectable } from '@nestjs/common';
import { isIP } from 'net';

@Injectable()
export class OutboundUrlPolicyService {
  assertSafe(rawUrl: string): string {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new BadRequestException('Invalid webhook URL');
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new BadRequestException('Webhook URL must use HTTP or HTTPS');
    }
    if (parsed.username || parsed.password) {
      throw new BadRequestException('Webhook URL must not contain credentials');
    }

    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!hostname || this.isInternalHostname(hostname) || this.isUnsafeIp(hostname)) {
      throw new BadRequestException('Webhook URL must resolve to a public host');
    }
    return parsed.toString();
  }

  private isInternalHostname(hostname: string): boolean {
    if (hostname === 'localhost' || !hostname.includes('.')) return true;
    return ['.localhost', '.local', '.internal', '.lan', '.home', '.corp']
      .some((suffix) => hostname.endsWith(suffix));
  }

  private isUnsafeIp(hostname: string): boolean {
    const version = isIP(hostname);
    if (version === 0) return false;
    if (version === 6) {
      const normalized = hostname.toLowerCase();
      if (normalized === '::' || normalized === '::1') return true;
      if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
      if (normalized.startsWith('fe') || normalized.startsWith('ff')) return true;
      if (normalized.startsWith('::ffff:')) return true;
      return false;
    }

    const parts = hostname.split('.').map(Number);
    const [a, b] = parts;
    return a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224;
  }
}
