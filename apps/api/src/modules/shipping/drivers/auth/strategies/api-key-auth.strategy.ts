import { BaseAuthStrategy, AuthContext } from '../shipping-auth.strategy';
import { HttpRequestOptions } from '../../../http/shipping-http.types';
import { ProviderAuthenticationError } from '../../errors/shipping-provider.errors';

export class ApiKeyAuthStrategy extends BaseAuthStrategy {
  constructor(
    private readonly headerName: string = 'x-api-key',
    private readonly credentialKey: string = 'apiKey',
  ) {
    super();
  }

  async applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions> {
    const apiKey = context.credentials[this.credentialKey];
    if (!apiKey) {
      throw new ProviderAuthenticationError(
        `Missing required API key credential: ${this.credentialKey}`,
        context.providerCode,
      );
    }

    return this.mergeHeaders(options, { [this.headerName]: apiKey });
  }
}
