import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class EventLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, take = 50, skip = 0) {
    return this.prisma.eventLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    });
  }

  async findOne(tenantId: string, id: string) {
    return this.prisma.eventLog.findFirstOrThrow({
      where: { id, tenantId },
    });
  }
}
