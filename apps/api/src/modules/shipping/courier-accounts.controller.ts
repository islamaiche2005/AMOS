import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CourierAccountsService } from './courier-accounts.service';
import {
  CreateCourierAccountDto,
  UpdateCourierAccountDto,
} from './dto/courier-account.dto';

@ApiTags('Courier Accounts')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller({ version: '1', path: 'stores/:storeId/courier-accounts' })
export class CourierAccountsController {
  constructor(private readonly accounts: CourierAccountsService) {}

  @Get()
  @RequirePermissions(Permissions.SHIPPING_READ)
  @ApiOperation({ summary: 'List Store-scoped courier accounts with safe status projections' })
  list(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
  ) {
    return this.accounts.listAccounts(tenantId, storeId);
  }

  @Get(':accountId')
  @RequirePermissions(Permissions.SHIPPING_READ)
  @ApiOperation({ summary: 'Read one exact Store-scoped courier account' })
  get(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return this.accounts.getAccount(tenantId, storeId, accountId);
  }

  @Post()
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Create a Warehouse-bound courier account' })
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: CreateCourierAccountDto,
  ) {
    return this.accounts.createAccount(tenantId, storeId, userId, dto);
  }

  @Patch(':accountId')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Update account label, Warehouse, credentials, or enabled state' })
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: UpdateCourierAccountDto,
  ) {
    return this.accounts.updateAccount(tenantId, storeId, userId, accountId, dto);
  }

  @Post(':accountId/disable')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Disable an account without deleting shipment history' })
  disable(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return this.accounts.disableAccount(tenantId, storeId, userId, accountId);
  }

  @Post(':accountId/test-credentials')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Run a safe credential test only when the verified adapter supports it' })
  testCredentials(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return this.accounts.testCredentials(tenantId, storeId, accountId);
  }
}

@ApiTags('Courier Providers')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller({ version: '1', path: 'stores/:storeId/courier-providers' })
export class CourierProvidersController {
  constructor(private readonly accounts: CourierAccountsService) {}

  @Get()
  @RequirePermissions(Permissions.SHIPPING_READ)
  @ApiOperation({ summary: 'List canonical courier registry capabilities and verification truth' })
  list(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
  ) {
    return this.accounts.listProviders(tenantId, storeId);
  }

  @Post(':providerCode/enable')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  @ApiOperation({ summary: 'Explicitly enable a verified canonical provider for this Store' })
  enable(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('providerCode') providerCode: string,
  ) {
    return this.accounts.enableProviderForStore(tenantId, storeId, userId, providerCode);
  }
}
