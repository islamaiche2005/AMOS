import { BaseAuthStrategy, AuthContext } from '../shipping-auth.strategy';
import { HttpRequestOptions } from '../../../http/shipping-http.types';
import { ProviderAuthenticationError } from '../../errors/shipping-provider.errors';

export class OAuth2AuthStrategy extends BaseAuthStrategy {
  async applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions> {
    // Phase 8.6 Placeholder: Token generation and refreshing logic would go here.
    // E.g., check if token is expired, if so request a new one, then apply as Bearer.

    // For now, assume a static token or require token injection:
    const token = context.credentials['accessToken'];
    if (!token) {
      throw new ProviderAuthenticationError(
        'Missing OAuth2 Access Token (Placeholder)',
        context.providerCode,
      );
    }

    return this.mergeHeaders(options, { Authorization: `Bearer ${token}` });
  }
}
