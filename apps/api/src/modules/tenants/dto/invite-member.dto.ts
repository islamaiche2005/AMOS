import { IsEmail, IsEnum, IsNotEmpty } from 'class-validator';
import { TenantRole } from '@amos/shared';

export class InviteMemberDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsEnum(TenantRole)
  role!: TenantRole;
}
