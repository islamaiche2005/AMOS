import { BaseAuthStrategy, AuthContext } from '../shipping-auth.strategy';
import { HttpRequestOptions } from '../../../http/shipping-http.types';
import { ProviderAuthenticationError } from '../../errors/shipping-provider.errors';

export class CustomHeaderAuthStrategy extends BaseAuthStrategy {
  constructor(private readonly headerMappings: Record<string, string>) {
    super();
  }

  async applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions> {
    const headers: Record<string, string> = {};

    for (const [headerName, credentialKey] of Object.entries(
      this.headerMappings,
    )) {
      const value = context.credentials[credentialKey];
      if (!value) {
        throw new ProviderAuthenticationError(
          `Missing custom header credential: ${credentialKey}`,
          context.providerCode,
        );
      }
      headers[headerName] = value;
    }

    return this.mergeHeaders(options, headers);
  }
}
