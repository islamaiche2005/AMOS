import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GetAuditLogsDto } from './dto/get-audit-logs.dto';

interface AuditLogData {
  tenantId: string;
  userId?: string;
  storeId?: string;
  membershipId?: string;
  module: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: any;
  after?: any;
  metadata?: any;
  requestId?: string;
  success?: boolean;
  errorMessage?: string;
  ipAddress?: string;
  userAgent?: string;
}

const SENSITIVE_FIELDS = [
  'password',
  'passwordHash',
  'refreshToken',
  'accessToken',
  'authorization',
  'cookie',
  'cookies',
  'apiKey',
  'apiSecret',
  'secret',
  'otp',
  'csrfToken'
];

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Logs an action to the audit log.
   * This method is fire-and-forget and will never throw an exception to interrupt business logic.
   */
  async logAction(data: AuditLogData): Promise<void> {
    try {
      const sanitizedBefore = this.sanitize(data.before);
      const sanitizedAfter = this.sanitize(data.after);
      const sanitizedMetadata = this.sanitize(data.metadata);

      await this.prisma.auditLog.create({
        data: {
          tenantId: data.tenantId,
          userId: data.userId,
          storeId: data.storeId,
          membershipId: data.membershipId,
          module: data.module,
          action: data.action,
          entityType: data.entityType,
          entityId: data.entityId,
          before: sanitizedBefore,
          after: sanitizedAfter,
          metadata: sanitizedMetadata,
          requestId: data.requestId,
          success: data.success ?? true,
          errorMessage: data.errorMessage,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
        },
      });
    } catch (error: any) {
      // We explicitly catch and swallow all errors here to prevent them from
      // interrupting the primary business operation. We only log it to standard error/logger.
      this.logger.error(`Failed to create audit log for ${data.module}.${data.action} on ${data.entityType} ${data.entityId}: ${error?.message || 'Unknown error'}`);
    }
  }

  /**
   * Retrieves audit logs based on the provided filters and pagination parameters.
   */
  async getAuditLogs(dto: GetAuditLogsDto) {
    const { 
      tenantId, userId, module, action, entityType, entityId, success, 
      startDate, endDate, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' 
    } = dto;

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (userId) where.userId = userId;
    if (module) where.module = module;
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (entityId) where.entityId = entityId;
    if (success !== undefined) where.success = success;
    
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [total, data] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Recursively sanitize sensitive fields from an object
   */
  private sanitize(obj: any): any {
    if (!obj) {
      return obj;
    }

    // Convert complex objects (like Prisma Decimal or Date) into primitive JSON first
    let plainObj: any;
    try {
      plainObj = JSON.parse(JSON.stringify(obj));
    } catch {
      plainObj = obj;
    }

    if (typeof plainObj !== 'object' || plainObj === null) {
      return plainObj;
    }

    if (Array.isArray(plainObj)) {
      return plainObj.map(item => this.sanitize(item));
    }

    const sanitized = { ...plainObj };
    for (const key of Object.keys(sanitized)) {
      if (SENSITIVE_FIELDS.map(f => f.toLowerCase()).includes(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
        sanitized[key] = this.sanitize(sanitized[key]);
      }
    }
    return sanitized;
  }
}
