import { Injectable, NotImplementedException } from '@nestjs/common';
import { IPaymentProvider } from './payment.provider.interface';
import { StripeProvider } from './stripe.provider';
import { PaddleProvider } from './paddle.provider';
import { ManualPaymentProvider } from './manual-payment.provider';

export enum PaymentProviderType {
  STRIPE = 'STRIPE',
  PADDLE = 'PADDLE',
  MANUAL = 'MANUAL'
}

@Injectable()
export class PaymentProviderFactory {
  private providers = new Map<PaymentProviderType, IPaymentProvider>();

  constructor(
    private stripeProvider: StripeProvider,
    private paddleProvider: PaddleProvider,
    private manualProvider: ManualPaymentProvider
  ) {
    this.registerProvider(PaymentProviderType.STRIPE, this.stripeProvider);
    this.registerProvider(PaymentProviderType.PADDLE, this.paddleProvider);
    this.registerProvider(PaymentProviderType.MANUAL, this.manualProvider);
  }

  public registerProvider(type: PaymentProviderType, provider: IPaymentProvider) {
    this.providers.set(type, provider);
  }

  public getProvider(type: PaymentProviderType | string): IPaymentProvider {
    const provider = this.providers.get(type as PaymentProviderType);
    if (!provider) {
      throw new NotImplementedException(`Payment provider ${type} is not supported or not registered`);
    }
    return provider;
  }
}
