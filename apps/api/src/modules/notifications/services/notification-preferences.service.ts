import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { UpdatePreferenceDto } from '../dto/preference.dto';
import { User } from '@prisma/client';

@Injectable()
export class NotificationPreferencesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(tenantId: string, targetUserId: string) {
    return this.prisma.notificationPreference.findMany({
      where: { tenantId, userId: targetUserId, deletedAt: null },
    });
  }

  async update(tenantId: string, targetUserId: string, dto: UpdatePreferenceDto, currentUser: User) {
    const existing = await this.prisma.notificationPreference.findUnique({
      where: {
        tenantId_userId_channel: {
          tenantId,
          userId: targetUserId,
          channel: dto.channel,
        },
      },
    });

    const preference = await this.prisma.notificationPreference.upsert({
      where: {
        tenantId_userId_channel: {
          tenantId,
          userId: targetUserId,
          channel: dto.channel,
        },
      },
      create: {
        tenantId,
        userId: targetUserId,
        channel: dto.channel,
        enabled: dto.enabled,
      },
      update: {
        enabled: dto.enabled,
        deletedAt: null,
      },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Preference.Update',
      entityType: 'NotificationPreference',
      entityId: preference.id,
      before: existing,
      after: preference,
    });

    return preference;
  }
}
