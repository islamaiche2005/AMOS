import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam } from '@nestjs/swagger';
import { MediaService } from './media.service';
import { FindAllMediaDto } from './dto/find-all-media.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';

@ApiTags('Media')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('stores/:storeId/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get()
  @ApiOperation({ summary: 'List media attached within an explicit store scope' })
  @ApiResponse({ status: 200, description: 'Paginated media list returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (permission or StoreAccess)' })
  @RequirePermissions(Permissions.PRODUCTS_READ)
  async findAll(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: FindAllMediaDto,
  ) {
    return this.mediaService.findAllForStore({
      tenantId,
      storeId,
      ...query,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get media details only when attached within the explicit store' })
  @ApiParam({ name: 'id', description: 'Media ID' })
  @ApiResponse({ status: 200, description: 'Media details returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (permission or StoreAccess)' })
  @ApiResponse({ status: 404, description: 'Media not found' })
  @RequirePermissions(Permissions.PRODUCTS_READ)
  async findOne(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.mediaService.getByIdForStore(tenantId, storeId, id);
  }
}
