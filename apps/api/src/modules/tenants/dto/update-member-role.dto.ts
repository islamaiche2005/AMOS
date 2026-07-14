import { IsEnum } from 'class-validator';
import { TenantRole } from '@amos/shared';

export class UpdateMemberRoleDto {
  @IsEnum(TenantRole)
  role!: TenantRole;
}
