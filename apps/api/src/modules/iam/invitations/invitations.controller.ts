import { Controller, Get, Post, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { InvitationsService } from './invitations.service';
import { InviteUserDto } from '../dto/iam.dto';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../../common/decorators/roles.decorator';

@Controller('iam/invitations')
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Post()
  @RequireRoles('OWNER', 'MANAGER')
  async createInvitation(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: InviteUserDto
  ) {
    return this.invitationsService.createInvitation(tenantId, dto.email, dto.roleId, user.id);
  }

  @Get()
  @RequireRoles('OWNER', 'MANAGER')
  async getInvitations(@CurrentTenant() tenantId: string) {
    const data = await this.invitationsService.getInvitations(tenantId);
    return { data };
  }

  @Patch(':id/revoke')
  @RequireRoles('OWNER', 'MANAGER')
  async revokeInvitation(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('id') id: string
  ) {
    return this.invitationsService.revokeInvitation(tenantId, id, user.id);
  }
}
