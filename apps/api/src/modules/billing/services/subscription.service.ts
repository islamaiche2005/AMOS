import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { SubscriptionStatus, SubscriptionAction } from '@prisma/client';

@Injectable()
export class SubscriptionService {
  constructor(private prisma: PrismaService) {}

  async createSubscription(tenantId: string, planVersionId: string, performedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.create({
        data: {
          tenantId,
          planVersionId,
          status: SubscriptionStatus.TRIALING,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 14-day trial
        }
      });

      await tx.subscriptionHistory.create({
        data: {
          subscriptionId: sub.id,
          action: SubscriptionAction.TRIAL_STARTED,
          newStatus: SubscriptionStatus.TRIALING,
          performedBy,
          reason: 'Initial signup'
        }
      });

      return sub;
    });
  }

  async updateStatus(subscriptionId: string, status: SubscriptionStatus, action: SubscriptionAction, performedBy: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.subscription.findUnique({ where: { id: subscriptionId } });
      if (!current) throw new NotFoundException('Subscription not found');

      const updated = await tx.subscription.update({
        where: { id: subscriptionId },
        data: { status }
      });

      await tx.subscriptionHistory.create({
        data: {
          subscriptionId,
          action,
          previousStatus: current.status,
          newStatus: status,
          performedBy,
          reason
        }
      });

      return updated;
    });
  }
}
