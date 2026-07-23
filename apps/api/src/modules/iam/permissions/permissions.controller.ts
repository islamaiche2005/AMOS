import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { Permissions, PermissionRegistry } from '@amos/shared';

@ApiTags('IAM - Permissions')
@ApiBearerAuth()
@Controller('permissions')
@UseGuards(AuthGuard, TenantGuard)
export class PermissionsController {
  
  @Get('metadata')
  @ApiOperation({ summary: 'Get all permission metadata grouped by module' })
  @ApiResponse({ status: 200, description: 'Permission metadata retrieved successfully' })
  @RequirePermissions(Permissions.ROLES_READ)
  getMetadata() {
    return PermissionRegistry.getGroupedMetadata();
  }
}
