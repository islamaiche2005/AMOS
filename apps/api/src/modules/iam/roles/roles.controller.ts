import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';

@ApiTags('IAM - Roles')
@ApiBearerAuth()
@Controller('roles')
@UseGuards(AuthGuard, TenantGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new role' })
  @ApiResponse({ status: 201, description: 'Role created successfully' })
  @RequirePermissions(Permissions.ROLES_CREATE)
  create(@CurrentTenant() tenantId: string, @CurrentUser('userId') userId: string, @Body() createRoleDto: CreateRoleDto) {
    return this.rolesService.createRole(tenantId, userId, createRoleDto.name, createRoleDto.description || '', createRoleDto.permissions);
  }

  @Get()
  @ApiOperation({ summary: 'List all roles' })
  @ApiResponse({ status: 200, description: 'Roles retrieved successfully' })
  @RequirePermissions(Permissions.ROLES_READ)
  findAll(@CurrentTenant() tenantId: string) {
    return this.rolesService.getTenantRoles(tenantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific role' })
  @ApiResponse({ status: 200, description: 'Role retrieved successfully' })
  @RequirePermissions(Permissions.ROLES_READ)
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string
  ) {
    return this.rolesService.getRoleById(tenantId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a custom role' })
  @ApiResponse({ status: 200, description: 'Role updated successfully' })
  @RequirePermissions(Permissions.ROLES_UPDATE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('id') id: string,
    @Body() updateRoleDto: UpdateRoleDto
  ) {
    return this.rolesService.updateRole(tenantId, userId, id, updateRoleDto.name, updateRoleDto.permissions, updateRoleDto.description);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a custom role' })
  @ApiResponse({ status: 200, description: 'Role deleted successfully' })
  @RequirePermissions(Permissions.ROLES_DELETE)
  remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('id') id: string
  ) {
    return this.rolesService.deleteRole(tenantId, userId, id);
  }
}
