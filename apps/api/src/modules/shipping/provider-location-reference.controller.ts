import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ProviderLocationReferenceService } from './provider-location-reference.service';

@ApiTags('Communes')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
@Controller({ version: '1', path: 'wilayas/:wilayaId/communes' })
export class CommunesController {
  constructor(private readonly locations: ProviderLocationReferenceService) {}

  @Get()
  @RequirePermissions(Permissions.SHIPPING_READ)
  @ApiOperation({ summary: 'List active canonical Communes for one persisted Wilaya' })
  list(@Param('wilayaId', new ParseUUIDPipe()) wilayaId: string) {
    return this.locations.listActiveCommunes(wilayaId);
  }
}

@ApiTags('Platform Shipping Reference Data')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
@Controller({ version: '1', path: 'platform/shipping/location-reference' })
export class PlatformLocationReferenceController {
  constructor(private readonly locations: ProviderLocationReferenceService) {}

  @Get('provider-wilaya-mappings')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Read global provider Wilaya mappings (SuperAdmin only)' })
  listProviderWilayaMappings(@CurrentUser('isSuperAdmin') isSuperAdmin: boolean) {
    return this.locations.listProviderWilayaMappings(Boolean(isSuperAdmin));
  }

  @Get('provider-commune-mappings')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Read global provider Commune mappings (SuperAdmin only)' })
  listProviderCommuneMappings(@CurrentUser('isSuperAdmin') isSuperAdmin: boolean) {
    return this.locations.listProviderCommuneMappings(Boolean(isSuperAdmin));
  }

  @Get('pickup-points')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiQuery({ name: 'verifiedOnly', required: false, enum: ['true', 'false'] })
  @ApiOperation({ summary: 'Read global STOP_DESK references with verified mapping state (SuperAdmin only)' })
  listPickupPoints(
    @CurrentUser('isSuperAdmin') isSuperAdmin: boolean,
    @Query('verifiedOnly', new DefaultValuePipe(false), ParseBoolPipe) verifiedOnly: boolean,
  ) {
    return this.locations.listPickupPoints(Boolean(isSuperAdmin), verifiedOnly);
  }
}
