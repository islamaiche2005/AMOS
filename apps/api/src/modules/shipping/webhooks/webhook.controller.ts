import { Controller, Post, Param, Body, Headers, BadRequestException, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { WebhookService } from './webhook.service';

@Controller('v1/shipping/webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(private readonly webhookService: WebhookService) {}

  @Post(':providerId')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Param('providerId') providerId: string,
    @Headers('x-signature') signature: string, // Providers might use different headers; the service handles specifics
    @Body() payload: any
  ) {
    this.logger.log(`Received webhook for provider: ${providerId}`);
    
    // We pass all headers down so the service can extract the correct signature based on provider
    const result = await this.webhookService.processWebhook(providerId, payload, signature);
    
    return { received: true, ...result };
  }
}
