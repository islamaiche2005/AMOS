import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PlanService {
  constructor(private prisma: PrismaService) {}

  async createPlan(data: Prisma.PlanCreateInput) {
    return this.prisma.plan.create({ data });
  }

  async createPlanVersion(planId: string, data: Prisma.PlanVersionCreateWithoutPlanInput) {
    return this.prisma.planVersion.create({
      data: {
        ...data,
        planId
      }
    });
  }

  async getActivePlanVersion(planId: string) {
    const version = await this.prisma.planVersion.findFirst({
      where: { planId, isActive: true, deprecatedAt: null },
      orderBy: { version: 'desc' },
      include: { prices: true, features: { include: { feature: true } } }
    });
    if (!version) throw new NotFoundException('No active plan version found');
    return version;
  }

  async deprecatePlanVersion(planVersionId: string) {
    return this.prisma.planVersion.update({
      where: { id: planVersionId },
      data: { deprecatedAt: new Date(), isActive: false }
    });
  }
}
