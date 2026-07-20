/**
 * Context for webhook processing.
 * Carries request metadata needed for security validation and audit.
 */
export interface ShippingWebhookContext {
  readonly providerCode: string;
  readonly receivedAt: Date;
  readonly sourceIp?: string;
  readonly headers: Record<string, string>;
  readonly rawPayload: unknown;
  readonly signatureHeader?: string;
}
