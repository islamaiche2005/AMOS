import { ShippingWebhookContext } from '../context/shipping-webhook.context';

/**
 * Security extension point for webhook verification.
 * Each provider may implement its own signature/replay protection strategy.
 */
export interface WebhookSecurityVerifier {
  verifySignature(context: ShippingWebhookContext, secret: string): boolean;
  verifyTimestamp(context: ShippingWebhookContext, toleranceMs: number): boolean;
}
