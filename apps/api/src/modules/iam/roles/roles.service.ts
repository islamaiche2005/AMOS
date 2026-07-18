import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  // Basic stubs
  async getTenantRoles(tenantId: string) {
    return this.prisma.role.findMany({ where: { tenantId } });
  }
}
