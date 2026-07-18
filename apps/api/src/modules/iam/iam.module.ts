import { Module, Global } from '@nestjs/common';
import { RolesService } from './roles/roles.service';
import { PermissionsService } from './permissions/permissions.service';
import { TeamsService } from './teams/teams.service';
import { InvitationsService } from './invitations/invitations.service';

@Global()
@Module({
  providers: [RolesService, PermissionsService, TeamsService, InvitationsService],
  exports: [RolesService, PermissionsService, TeamsService, InvitationsService],
})
export class IamModule {}
