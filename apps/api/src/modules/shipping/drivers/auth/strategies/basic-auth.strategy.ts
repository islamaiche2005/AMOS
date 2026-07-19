import { BaseAuthStrategy, AuthContext } from '../shipping-auth.strategy';
import { HttpRequestOptions } from '../../../http/shipping-http.types';
import { ProviderAuthenticationError } from '../../errors/shipping-provider.errors';

export class BasicAuthStrategy extends BaseAuthStrategy {
  constructor(
    private readonly usernameKey: string = 'username',
    private readonly passwordKey: string = 'password',
  ) {
    super();
  }

  async applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions> {
    const username = context.credentials[this.usernameKey];
    const password = context.credentials[this.passwordKey];

    if (!username || !password) {
      throw new ProviderAuthenticationError(
        'Missing Basic Auth credentials',
        context.providerCode,
      );
    }

    const token = Buffer.from(`${username}:${password}`).toString('base64');
    return this.mergeHeaders(options, { Authorization: `Basic ${token}` });
  }
}
