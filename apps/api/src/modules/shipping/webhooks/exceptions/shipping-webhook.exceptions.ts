export class ShippingWebhookException extends Error {
  constructor(
    message: string,
    public readonly providerCode: string,
    public readonly reason: string,
  ) {
    super(`[ShippingWebhook] ${providerCode}: ${message}`);
    this.name = 'ShippingWebhookException';
  }
}

export class WebhookPayloadValidationException extends ShippingWebhookException {
  constructor(providerCode: string, details: string) {
    super(`Invalid payload: ${details}`, providerCode, 'INVALID_PAYLOAD');
  }
}

export class WebhookSignatureException extends ShippingWebhookException {
  constructor(providerCode: string) {
    super('Webhook signature verification failed.', providerCode, 'INVALID_SIGNATURE');
  }
}

export class WebhookProviderNotFoundException extends ShippingWebhookException {
  constructor(providerCode: string) {
    super(`No webhook parser registered for provider: ${providerCode}`, providerCode, 'PROVIDER_NOT_FOUND');
  }
}
