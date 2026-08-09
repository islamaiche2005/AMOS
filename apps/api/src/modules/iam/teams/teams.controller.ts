import { Controller, Get, Delete, Param } from '@nestjs/common';
import { TeamsService } from './teams.service';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../../common/decorators/roles.decorator';

@Controller('iam/teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get('members')
  @RequireRoles('OWNER', 'MANAGER')
  async getMembers(@CurrentTenant() tenantId: string) {
    const data = await this.teamsService.getMembers(tenantId);
    return { data };
  }

  @Delete('members/:id')
  @RequireRoles('OWNER')
  async removeMember(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('id') id: string
  ) {
    return this.teamsService.removeMember(tenantId, id, user.userId);
  }
}
