import { Controller, Post, Body, UseGuards, Req, Param, Get } from '@nestjs/common';
import { LedgerService, CreateJournalEntryDto } from '../services/ledger.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PrismaService } from '../../../prisma/prisma.service';

@Controller('finance/ledger')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class LedgerController {
  constructor(
    private readonly ledgerService: LedgerService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('journal-entries')
  @RequirePermissions('finance:write')
  async postManualEntry(@Req() req: any, @Body() body: CreateJournalEntryDto) {
    const tenantId = req.user.tenantId;
    const userId = req.user.id;
    // For REST API manual posts, we override date to ensure it's a real Date object
    body.date = new Date(body.date);
    return this.ledgerService.postJournalEntry(tenantId, body, userId);
  }

  @Get('journal-entries')
  @RequirePermissions('finance:read')
  async listEntries(@Req() req: any) {
    const tenantId = req.user.tenantId;
    return this.prisma.journalEntry.findMany({
      where: { tenantId },
      include: { lines: true },
      orderBy: { date: 'desc' },
      take: 50,
    });
  }

  @Get('journal-entries/:id')
  @RequirePermissions('finance:read')
  async getEntry(@Req() req: any, @Param('id') id: string) {
    const tenantId = req.user.tenantId;
    return this.prisma.journalEntry.findUniqueOrThrow({
      where: { id, tenantId },
      include: { lines: { include: { account: true } } },
    });
  }
}
