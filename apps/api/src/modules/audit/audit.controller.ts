import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { AuditService } from './audit.service';
import { GetAuditLogsDto } from './dto/get-audit-logs.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@Controller('audit-logs')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @RequirePermissions(Permissions.AUDIT_READ)
  async getAuditLogs(
    @CurrentTenant() tenantId: string,
    @Query() dto: GetAuditLogsDto
  ) {
    if (tenantId) {
      dto.tenantId = tenantId;
    }
    return this.auditService.getAuditLogs(dto);
  }

  @Get('export')
  @RequirePermissions(Permissions.AUDIT_EXPORT)
  async exportAuditLogs(
    @CurrentTenant() tenantId: string,
    @Query() dto: GetAuditLogsDto
  ) {
    if (tenantId) {
      dto.tenantId = tenantId;
    }
    // For now, this is structurally ready. It can be extended to stream a CSV response.
    // For Phase 15, we just return the JSON data matching the filter, pretending it's an export format, 
    // or we can implement basic CSV here.
    const result = await this.auditService.getAuditLogs({ ...dto, limit: 10000 }); // Large limit for export
    return {
      message: 'Export ready',
      data: result.data,
      note: 'Architecturally ready for CSV/Excel generation in the future',
    };
  }
}
