import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CreateTemplateDto, UpdateTemplateDto } from '../dto/template.dto';
import { User } from '@prisma/client';

@Injectable()
export class NotificationTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(tenantId: string, dto: CreateTemplateDto, currentUser: User) {
    const template = await this.prisma.notificationTemplate.create({
      data: {
        tenantId,
        ...dto,
      },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Template.Create',
      entityType: 'NotificationTemplate',
      entityId: template.id,
      after: template,
    });

    return template;
  }

  async findAll(tenantId: string) {
    return this.prisma.notificationTemplate.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const template = await this.prisma.notificationTemplate.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!template) throw new NotFoundException('Template not found');
    return template;
  }

  async update(tenantId: string, id: string, dto: UpdateTemplateDto, currentUser: User) {
    const existing = await this.findOne(tenantId, id);

    // Soft delete old version
    await this.prisma.notificationTemplate.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });

    const newTemplate = await this.prisma.notificationTemplate.create({
      data: {
        tenantId,
        code: dto.code !== undefined ? dto.code : existing.code,
        name: dto.name !== undefined ? dto.name : existing.name,
        description: dto.description !== undefined ? dto.description : existing.description,
        channel: dto.channel !== undefined ? dto.channel : existing.channel,
        subject: dto.subject !== undefined ? dto.subject : existing.subject,
        body: dto.body !== undefined ? dto.body : existing.body,
        html: dto.html !== undefined ? dto.html : existing.html,
        variables: dto.variables !== undefined ? dto.variables : (existing.variables || []),
        language: dto.language !== undefined ? dto.language : existing.language,
        isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
        version: existing.version + 1,
        previousVersionId: existing.id,
      },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Template.Update',
      entityType: 'NotificationTemplate',
      entityId: newTemplate.id,
      before: existing,
      after: newTemplate,
    });

    return newTemplate;
  }

  async remove(tenantId: string, id: string, currentUser: User) {
    const existing = await this.findOne(tenantId, id);
    
    const deleted = await this.prisma.notificationTemplate.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Template.Delete',
      entityType: 'NotificationTemplate',
      entityId: id,
      before: existing,
      after: deleted,
    });

    return { success: true };
  }
}
