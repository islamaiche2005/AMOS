import { IsArray, IsEnum } from 'class-validator';
import { Permission } from '@amos/shared';

export class SetPermissionsDto {
  @IsArray()
  @IsEnum(Permission, { each: true })
  permissions!: Permission[];
}
