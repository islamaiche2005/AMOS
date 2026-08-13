import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConnectorRegistry } from '../registries/connector.registry';
import { safePersistedErrorMessage } from '../../../common/security/safe-persisted-error';

@Injectable()
export class WebhookManager {
  private readonly logger = new Logger(WebhookManager.name);

  constructor(private readonly connectorRegistry: ConnectorRegistry) {}

  async handleIncomingWebhook(provider: string, payload: unknown, signature: string): Promise<void> {
    this.logger.log(`Received webhook for provider: ${provider}`);
    
    // Find the connector
    // Note: in a real implementation, you might map provider -> connectorId
    // For now, we assume the provider string matches the connectorId
    let connector;
    try {
      connector = this.connectorRegistry.get(provider);
    } catch (err) {
      this.logger.error(`No connector found for provider ${provider}`);
      throw new BadRequestException(`Provider ${provider} not supported`);
    }

    // Verify signature
    const isValid = connector.verifyWebhookSignature(payload, signature);
    if (!isValid) {
      this.logger.error(`Invalid webhook signature for ${provider}`);
      throw new BadRequestException('Invalid signature');
    }

    // Process the payload asynchronously (could be pushed to BullMQ)
    // For now, we await it directly or fire-and-forget
    setImmediate(() => {
      connector.handleWebhook(payload).catch((err) => {
        this.logger.error(`Error processing webhook for ${provider}: ${safePersistedErrorMessage(err)}`);
      });
    });
  }
}
