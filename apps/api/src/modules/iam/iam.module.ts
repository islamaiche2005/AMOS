import { Module, Global } from '@nestjs/common';
import { RolesService } from './roles/roles.service';
import { PermissionsService } from './permissions/permissions.service';
import { TeamsService } from './teams/teams.service';
import { InvitationsService } from './invitations/invitations.service';
import { AuthorizationService } from './authorization.service';

import { RolesController } from './roles/roles.controller';
import { PermissionsController } from './permissions/permissions.controller';
import { TeamsController } from './teams/teams.controller';
import { InvitationsController } from './invitations/invitations.controller';

@Global()
@Module({
  controllers: [RolesController, PermissionsController, TeamsController, InvitationsController],
  providers: [RolesService, PermissionsService, TeamsService, InvitationsService, AuthorizationService],
  exports: [RolesService, PermissionsService, TeamsService, InvitationsService, AuthorizationService],
})
export class IamModule {}
