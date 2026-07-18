import { Module, Global } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { ContextService } from './context.service';
import { CONTEXT_KEYS } from './context.constants';

@Global()
@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        setup: (cls, req) => {
          // Generate a unique request/correlation ID for every HTTP request
          const requestId = crypto.randomUUID();
          cls.set(CONTEXT_KEYS.REQUEST_ID, requestId);
          cls.set(CONTEXT_KEYS.CORRELATION_ID, requestId);
          cls.set(CONTEXT_KEYS.TRACE_ID, requestId);

          // Extract tenant context from headers or JWT (populated by guards later)
          const tenantIdHeader = req.headers?.['x-tenant-id'];
          if (tenantIdHeader) {
            cls.set(CONTEXT_KEYS.TENANT_ID, String(tenantIdHeader));
          }
        },
      },
    }),
  ],
  providers: [ContextService],
  exports: [ContextService],
})
export class ContextModule {}
