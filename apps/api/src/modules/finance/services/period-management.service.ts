import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { FiscalYear, AccountingPeriod, PeriodStatus } from '@prisma/client';

@Injectable()
export class PeriodManagementService {
  private readonly logger = new Logger(PeriodManagementService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createFiscalYear(tenantId: string, name: string, startDate: Date, endDate: Date): Promise<FiscalYear> {
    // Check if overlap exists
    const overlapping = await this.prisma.fiscalYear.findFirst({
      where: {
        tenantId,
        OR: [
          { startDate: { lte: endDate }, endDate: { gte: startDate } }
        ]
      }
    });
    
    if (overlapping) {
      throw new BadRequestException('Fiscal year overlaps with an existing fiscal year.');
    }

    return this.prisma.fiscalYear.create({
      data: {
        tenantId,
        name,
        startDate,
        endDate,
        status: PeriodStatus.OPEN,
      }
    });
  }

  async generatePeriodsForFiscalYear(tenantId: string, fiscalYearId: string): Promise<AccountingPeriod[]> {
    const fiscalYear = await this.prisma.fiscalYear.findUnique({
      where: { id: fiscalYearId, tenantId }
    });

    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');

    const periods: any[] = [];
    let currentStart = new Date(fiscalYear.startDate);

    while (currentStart < fiscalYear.endDate) {
      let currentEnd = new Date(currentStart);
      currentEnd.setMonth(currentEnd.getMonth() + 1);
      currentEnd.setDate(0); // Last day of the month

      if (currentEnd > fiscalYear.endDate) {
        currentEnd = new Date(fiscalYear.endDate);
      }

      const monthName = currentStart.toLocaleString('en-US', { month: 'long', year: 'numeric' });

      periods.push({
        tenantId,
        fiscalYearId,
        name: monthName,
        startDate: new Date(currentStart),
        endDate: new Date(currentEnd),
        status: PeriodStatus.OPEN
      });

      currentStart = new Date(currentEnd);
      currentStart.setDate(currentStart.getDate() + 1);
    }

    await this.prisma.accountingPeriod.createMany({
      data: periods,
      skipDuplicates: true,
    });

    return this.prisma.accountingPeriod.findMany({
      where: { fiscalYearId, tenantId },
      orderBy: { startDate: 'asc' }
    });
  }

  async getOpenPeriodForDate(tenantId: string, date: Date): Promise<AccountingPeriod> {
    const period = await this.prisma.accountingPeriod.findFirst({
      where: {
        tenantId,
        startDate: { lte: date },
        endDate: { gte: date },
      }
    });

    if (!period) {
      throw new BadRequestException(`No accounting period found for date ${date.toISOString().split('T')[0]}`);
    }

    if (period.status !== PeriodStatus.OPEN) {
      throw new BadRequestException(`Accounting period '${period.name}' is ${period.status}. Cannot post transactions.`);
    }

    return period;
  }
}
