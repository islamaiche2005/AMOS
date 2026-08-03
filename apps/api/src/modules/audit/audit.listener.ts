import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditService } from './audit.service';

@Injectable()
export class AuditListener {
  constructor(private readonly auditService: AuditService) {}

  @OnEvent('billing.invoice.paid')
  handleInvoicePaidEvent(payload: any) {
    this.auditService.logAction({
      tenantId: payload.tenantId,
      userId: payload.userId || 'SYSTEM',
      module: 'BILLING',
      action: 'INVOICE_PAID',
      entityType: 'INVOICE',
      entityId: payload.invoiceId,
      metadata: payload
    });
  }

  @OnEvent('billing.subscription.created')
  handleSubscriptionCreatedEvent(payload: any) {
    this.auditService.logAction({
      tenantId: payload.tenantId,
      userId: payload.userId || 'SYSTEM',
      module: 'BILLING',
      action: 'SUBSCRIPTION_CREATED',
      entityType: 'SUBSCRIPTION',
      entityId: payload.subscriptionId,
      metadata: payload
    });
  }

  // Generic fallback for any audit domain event
  @OnEvent('audit.log')
  handleGenericAuditEvent(payload: any) {
    this.auditService.logAction(payload);
  }
}
