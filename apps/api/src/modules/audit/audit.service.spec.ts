import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('AuditService', () => {
  let service: AuditService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        {
          provide: PrismaService,
          useValue: {
            auditLog: {
              create: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('logAction', () => {
    it('should create an audit log entry', async () => {
      const logData = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        module: 'Auth',
        action: 'auth.login',
        entityType: 'User',
        entityId: 'user-1',
        ipAddress: '127.0.0.1',
        userAgent: 'jest',
      };

      // Mock create to resolve
      (prisma.auditLog.create as jest.Mock).mockResolvedValue({ id: 'log-1' });

      // Call logAction (fire and forget)
      service.logAction(logData);

      // Wait a tick for the async macro-task
      await new Promise(resolve => setImmediate(resolve));

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'user-1',
          module: 'Auth',
          action: 'auth.login',
          entityType: 'User',
          entityId: 'user-1',
          ipAddress: '127.0.0.1',
          userAgent: 'jest',
        }),
      });
    });

    it('should sanitize sensitive data from before, after, and metadata', async () => {
      const logData = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        module: 'Auth',
        action: 'auth.login',
        entityType: 'User',
        entityId: 'user-1',
        before: { password: 'secretpassword', normal: 'value' },
        after: { accessToken: 'jwttoken', nested: { refreshToken: '123' } },
        metadata: { passwordHash: 'hash' }
      };

      (prisma.auditLog.create as jest.Mock).mockResolvedValue({ id: 'log-2' });

      service.logAction(logData);

      await new Promise(resolve => setImmediate(resolve));

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          before: { password: '[REDACTED]', normal: 'value' },
          after: { accessToken: '[REDACTED]', nested: { refreshToken: '[REDACTED]' } },
          metadata: { passwordHash: '[REDACTED]' },
        }),
      });
    });

    it('should catch errors and not crash the application', async () => {
      const logData = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        module: 'Auth',
        action: 'auth.login',
        entityType: 'User',
        entityId: 'user-1',
      };

      // Mock create to reject
      (prisma.auditLog.create as jest.Mock).mockRejectedValue(new Error('DB Error'));

      // Call logAction
      // It should not throw because the try/catch is inside the fire-and-forget
      expect(() => service.logAction(logData)).not.toThrow();

      await new Promise(resolve => setImmediate(resolve));
      // Handled silently
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });

    it('sanitizes persisted error messages', async () => {
      (prisma.auditLog.create as jest.Mock).mockResolvedValue({ id: 'log-3' });
      await service.logAction({
        tenantId: 'tenant-1', module: 'Shipping', action: 'provider.failed',
        entityType: 'Shipment', entityId: 'shipment-1',
        errorMessage: 'authorization=Bearer-token phone=0555000000',
      });
      const errorMessage = (prisma.auditLog.create as jest.Mock).mock.calls[0][0].data.errorMessage;
      expect(errorMessage).not.toContain('Bearer-token');
      expect(errorMessage).not.toContain('0555000000');
    });
  });
});
