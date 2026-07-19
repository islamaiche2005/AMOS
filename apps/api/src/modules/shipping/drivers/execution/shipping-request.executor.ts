import { Injectable } from '@nestjs/common';
import {
  ShippingProviderAuthStrategy,
  AuthContext,
} from '../auth/shipping-auth.strategy';
import {
  ShippingRequestContext,
  PreparedExecutionObject,
} from './shipping-request.context';

@Injectable()
export class ShippingRequestExecutor {
  /**
   * Prepares a request for execution.
   * Applies the authentication strategy and builds the final context.
   * Does NOT execute the actual HTTP request.
   */
  async prepareRequest(
    baseContext: ShippingRequestContext,
    authStrategy: ShippingProviderAuthStrategy,
    authContext: AuthContext,
  ): Promise<PreparedExecutionObject> {
    const authenticatedOptions = await authStrategy.applyAuth(
      baseContext.options,
      authContext,
    );

    const finalContext: ShippingRequestContext = {
      ...baseContext,
      options: authenticatedOptions,
    };

    return {
      context: finalContext,
      providerCode: authContext.providerCode,
    };
  }
}
