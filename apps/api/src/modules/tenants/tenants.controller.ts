import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface';
import { RequireRoles } from '../../common/decorators/roles.decorator';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Post()
  create(@Body() createTenantDto: CreateTenantDto, @Req() req: AuthenticatedRequest) {
    return this.tenantsService.create(createTenantDto, req.user.userId);
  }

  @Get(':id')
  @RequireRoles('OWNER')
  findOne(@Param('id') id: string) {
    return this.tenantsService.findById(id);
  }

  @Patch(':id')
  @RequireRoles('OWNER')
  update(@Param('id') id: string, @Body() updateTenantDto: UpdateTenantDto) {
    return this.tenantsService.update(id, updateTenantDto);
  }

  @Get(':id/members')
  getMembers(@Param('id') id: string) {
    return this.tenantsService.getMembers(id);
  }

  @Post(':id/members/invite')
  @RequireRoles('OWNER')
  inviteMember(
    @Param('id') id: string,
    @Body() dto: InviteMemberDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.tenantsService.inviteMember(id, dto, req.user.userId);
  }

  @Patch(':id/members/:membershipId/role')
  @RequireRoles('OWNER')
  updateMemberRole(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
    @Body('role') role: string,
  ) {
    return this.tenantsService.updateMemberRole(id, membershipId, role);
  }

  @Delete(':id/members/:membershipId')
  @RequireRoles('OWNER')
  removeMember(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
  ) {
    return this.tenantsService.removeMember(id, membershipId);
  }

  @Patch(':id/members/:membershipId/permissions')
  @RequireRoles('OWNER')
  setMemberPermissions(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
    @Body('permissions') permissions: string[],
  ) {
    return this.tenantsService.setMemberPermissions(id, membershipId, permissions);
  }

  @Patch(':id/members/:membershipId/store-access')
  @RequireRoles('OWNER')
  setMemberStoreAccess(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
    @Body('storeIds') storeIds: string[],
  ) {
    return this.tenantsService.setMemberStoreAccess(id, membershipId, storeIds);
  }
}
