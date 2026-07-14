import { Controller, Get, Patch, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { SetPermissionsDto } from './dto/set-permissions.dto';
import { SetStoreAccessDto } from './dto/set-store-access.dto';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permission, TenantRole } from '@amos/shared';

@Controller('tenants')
export class TenantsController {
  constructor(private tenantsService: TenantsService) {}

  @Get('current')
  getCurrentTenant(@CurrentTenant() tenantId: string) {
    return this.tenantsService.findById(tenantId);
  }

  @Patch('current')
  @Roles(TenantRole.OWNER)
  updateCurrentTenant(@CurrentTenant() tenantId: string, @Body() dto: UpdateTenantDto) {
    return this.tenantsService.update(tenantId, dto);
  }

  @Get('current/members')
  @RequirePermissions(Permission.TEAM_VIEW)
  getMembers(@CurrentTenant() tenantId: string) {
    return this.tenantsService.getMembers(tenantId);
  }

  @Post('current/members')
  @RequirePermissions(Permission.TEAM_MANAGE)
  inviteMember(
    @CurrentTenant() tenantId: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: any,
  ) {
    return this.tenantsService.inviteMember(tenantId, dto, user.userId);
  }

  @Patch('current/members/:membershipId')
  @Roles(TenantRole.OWNER)
  updateMemberRole(
    @CurrentTenant() tenantId: string,
    @Param('membershipId') membershipId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.tenantsService.updateMemberRole(tenantId, membershipId, dto.role);
  }

  @Delete('current/members/:membershipId')
  @Roles(TenantRole.OWNER)
  removeMember(
    @CurrentTenant() tenantId: string,
    @Param('membershipId') membershipId: string,
  ) {
    return this.tenantsService.removeMember(tenantId, membershipId);
  }

  @Put('current/members/:membershipId/permissions')
  @Roles(TenantRole.OWNER)
  setPermissions(
    @CurrentTenant() tenantId: string,
    @Param('membershipId') membershipId: string,
    @Body() dto: SetPermissionsDto,
  ) {
    return this.tenantsService.setMemberPermissions(tenantId, membershipId, dto.permissions);
  }

  @Put('current/members/:membershipId/store-access')
  @Roles(TenantRole.OWNER)
  setStoreAccess(
    @CurrentTenant() tenantId: string,
    @Param('membershipId') membershipId: string,
    @Body() dto: SetStoreAccessDto,
  ) {
    return this.tenantsService.setMemberStoreAccess(tenantId, membershipId, dto.storeIds);
  }

  // Self-service onboarding
  @Post()
  createTenant(@Body() dto: CreateTenantDto, @CurrentUser() user: any) {
    return this.tenantsService.create(dto, user.userId);
  }
}
