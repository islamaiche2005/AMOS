import { BaseAuthStrategy, AuthContext } from '../shipping-auth.strategy';
import { HttpRequestOptions } from '../../../http/shipping-http.types';
import { ProviderAuthenticationError } from '../../errors/shipping-provider.errors';

export class BearerTokenAuthStrategy extends BaseAuthStrategy {
  constructor(private readonly credentialKey: string = 'token') {
    super();
  }

  async applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions> {
    const token = context.credentials[this.credentialKey];
    if (!token) {
      throw new ProviderAuthenticationError(
        `Missing required Bearer token credential: ${this.credentialKey}`,
        context.providerCode,
      );
    }

    return this.mergeHeaders(options, { Authorization: `Bearer ${token}` });
  }
}
