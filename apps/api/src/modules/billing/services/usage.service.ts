import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class UsageService {
  constructor(private prisma: PrismaService) {}

  /**
   * CQRS: Command to record usage (Append-Only Event + Counter Increment)
   */
  async recordUsage(subscriptionId: string, featureCode: string, quantity: number, periodStart: Date, periodEnd: Date) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Append Event
      await tx.usageEvent.create({
        data: {
          subscriptionId,
          featureCode,
          quantity
        }
      });

      // 2. Upsert Counter for fast reads
      return tx.usageCounter.upsert({
        where: {
          subscriptionId_featureCode_periodStart_periodEnd: {
            subscriptionId,
            featureCode,
            periodStart,
            periodEnd
          }
        },
        create: {
          subscriptionId,
          featureCode,
          periodStart,
          periodEnd,
          currentCount: quantity
        },
        update: {
          currentCount: { increment: quantity },
          lastUpdatedAt: new Date()
        }
      });
    });
  }

  /**
   * CQRS: Query to check usage against limits (Fast Read)
   */
  async checkLimit(subscriptionId: string, featureCode: string, periodStart: Date, periodEnd: Date): Promise<boolean> {
    const counter = await this.prisma.usageCounter.findUnique({
      where: {
        subscriptionId_featureCode_periodStart_periodEnd: {
          subscriptionId,
          featureCode,
          periodStart,
          periodEnd
        }
      }
    });

    if (!counter || counter.limit === null) return true;
    return counter.currentCount < counter.limit;
  }
}
