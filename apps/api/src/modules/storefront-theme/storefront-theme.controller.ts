import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { UpdateStorefrontThemeDto } from './dto/update-storefront-theme.dto';
import { StorefrontThemeService } from './storefront-theme.service';

@ApiTags('Storefront Theme')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller({ version: '1', path: 'stores/:storeId/storefront-theme' })
export class StorefrontThemeController {
  constructor(private readonly themes: StorefrontThemeService) {}

  @Get()
  @RequirePermissions(Permissions.SETTINGS_READ)
  get(
    @CurrentTenant() tenantId: string,
    @Param('storeId', ParseUUIDPipe) storeId: string,
  ) {
    return this.themes.getTheme(tenantId, storeId);
  }

  @Put()
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  save(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() dto: UpdateStorefrontThemeDto,
  ) {
    return this.themes.saveTheme(tenantId, storeId, actorId, dto.theme);
  }
}
