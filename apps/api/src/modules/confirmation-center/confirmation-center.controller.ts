import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ConfirmationCenterService } from './confirmation-center.service';
import {
  AddConfirmationNoteDto,
  AssignConfirmationDto,
  ConfirmationQueueQueryDto,
  RecordConfirmationAttemptDto,
  TransitionConfirmationDto,
} from './dto/confirmation-center.dto';

@ApiTags('Confirmation Center')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('confirmation-center/stores/:storeId')
export class ConfirmationCenterController {
  constructor(private readonly service: ConfirmationCenterService) {}

  private scope(tenantId: string, storeId: string, user: any) {
    return { tenantId, storeId, userId: user.userId, membershipId: user.membershipId };
  }

  @Get()
  @RequirePermissions(Permissions.CONFIRMATION_QUEUE_READ)
  @ApiOperation({ summary: 'List paginated confirmation work' })
  list(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Query() query: ConfirmationQueueQueryDto,
  ) {
    return this.service.list(this.scope(tenantId, storeId, user), query);
  }

  @Get('assignees')
  @RequirePermissions(Permissions.CONFIRMATION_ASSIGN)
  @ApiOperation({ summary: 'List eligible confirmation assignees for the store' })
  listAssignees(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
  ) {
    return this.service.listAssignees(this.scope(tenantId, storeId, user));
  }

  @Get(':orderId')
  @RequirePermissions(Permissions.CONFIRMATION_DETAIL_READ)
  detail(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.service.detail(this.scope(tenantId, storeId, user), orderId);
  }

  @Post(':orderId/assign')
  @RequirePermissions(Permissions.CONFIRMATION_ASSIGN)
  assign(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('orderId') orderId: string,
    @Body() dto: AssignConfirmationDto,
  ) {
    return this.service.assign(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/attempts')
  @RequirePermissions(Permissions.CONFIRMATION_ATTEMPT_CREATE)
  recordAttempt(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('orderId') orderId: string,
    @Body() dto: RecordConfirmationAttemptDto,
  ) {
    return this.service.recordAttempt(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/transition')
  @RequirePermissions(Permissions.CONFIRMATION_TRANSITION)
  transition(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('orderId') orderId: string,
    @Body() dto: TransitionConfirmationDto,
  ) {
    return this.service.transition(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/notes')
  @RequirePermissions(Permissions.CONFIRMATION_ATTEMPT_CREATE)
  addNote(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('orderId') orderId: string,
    @Body() dto: AddConfirmationNoteDto,
  ) {
    return this.service.addNote(this.scope(tenantId, storeId, user), orderId, dto);
  }
}
