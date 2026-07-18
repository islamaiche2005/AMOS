import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { CONTEXT_KEYS } from './context.constants';

@Injectable()
export class ContextService {
  constructor(private readonly cls: ClsService) {}

  // ── Tenant ──────────────────────────────────────────────

  getTenantId(): string | undefined {
    return this.cls.get(CONTEXT_KEYS.TENANT_ID);
  }

  setTenantId(tenantId: string): void {
    this.cls.set(CONTEXT_KEYS.TENANT_ID, tenantId);
  }

  // ── User ────────────────────────────────────────────────

  getUserId(): string | undefined {
    return this.cls.get(CONTEXT_KEYS.USER_ID);
  }

  setUserId(userId: string): void {
    this.cls.set(CONTEXT_KEYS.USER_ID, userId);
  }

  // ── Store ───────────────────────────────────────────────

  getStoreId(): string | undefined {
    return this.cls.get(CONTEXT_KEYS.STORE_ID);
  }

  setStoreId(storeId: string): void {
    this.cls.set(CONTEXT_KEYS.STORE_ID, storeId);
  }

  // ── Correlation ─────────────────────────────────────────

  getCorrelationId(): string | undefined {
    return this.cls.get(CONTEXT_KEYS.CORRELATION_ID);
  }

  setCorrelationId(correlationId: string): void {
    this.cls.set(CONTEXT_KEYS.CORRELATION_ID, correlationId);
  }

  // ── Trace ───────────────────────────────────────────────

  getTraceId(): string | undefined {
    return this.cls.get(CONTEXT_KEYS.TRACE_ID);
  }

  setTraceId(traceId: string): void {
    this.cls.set(CONTEXT_KEYS.TRACE_ID, traceId);
  }

  // ── Request ─────────────────────────────────────────────

  getRequestId(): string | undefined {
    return this.cls.get(CONTEXT_KEYS.REQUEST_ID);
  }

  setRequestId(requestId: string): void {
    this.cls.set(CONTEXT_KEYS.REQUEST_ID, requestId);
  }

  // ── Bulk ────────────────────────────────────────────────

  /**
   * Populate the context from a queue JobEnvelope.
   * Call this at the start of every processor to restore
   * the originating HTTP context into the worker thread.
   */
  restoreFromEnvelope(envelope: {
    tenantId?: string;
    storeId?: string;
    userId?: string;
    correlationId?: string;
    metadata?: { requestId?: string };
  }): void {
    if (envelope.tenantId) this.setTenantId(envelope.tenantId);
    if (envelope.storeId) this.setStoreId(envelope.storeId);
    if (envelope.userId) this.setUserId(envelope.userId);
    if (envelope.correlationId) this.setCorrelationId(envelope.correlationId);
    if (envelope.metadata?.requestId) {
      this.setRequestId(envelope.metadata.requestId);
      this.setTraceId(envelope.metadata.requestId);
    }
  }
}
