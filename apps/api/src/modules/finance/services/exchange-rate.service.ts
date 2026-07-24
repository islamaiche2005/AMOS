import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ExchangeRateService {
  private readonly logger = new Logger(ExchangeRateService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves the exchange rate for a given date.
   * If both currencies are the same, returns 1.
   * Falls back to returning 1 and logging a warning if no rate is found.
   */
  async getRate(tenantId: string, fromCurrency: string, toCurrency: string, date: Date): Promise<Prisma.Decimal> {
    if (fromCurrency === toCurrency) {
      return new Prisma.Decimal(1);
    }

    const rate = await this.prisma.exchangeRate.findFirst({
      where: {
        tenantId,
        fromCurrency,
        toCurrency,
        validFrom: { lte: date },
        OR: [
          { validTo: null },
          { validTo: { gte: date } }
        ]
      },
      orderBy: { validFrom: 'desc' }
    });

    if (!rate) {
      // Look for the inverse rate
      const inverseRate = await this.prisma.exchangeRate.findFirst({
        where: {
          tenantId,
          fromCurrency: toCurrency,
          toCurrency: fromCurrency,
          validFrom: { lte: date },
          OR: [
            { validTo: null },
            { validTo: { gte: date } }
          ]
        },
        orderBy: { validFrom: 'desc' }
      });

      if (inverseRate) {
        return new Prisma.Decimal(1).dividedBy(inverseRate.rate);
      }

      this.logger.warn(`No exchange rate found for ${fromCurrency} to ${toCurrency} on ${date.toISOString()}. Defaulting to 1.`);
      return new Prisma.Decimal(1);
    }

    return rate.rate;
  }
}
