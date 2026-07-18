
import { IsString, IsOptional, IsEmail, IsJSON } from 'class-validator';

export class CreateCustomerDto {
  @IsString()
  firstName!: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  phonePrimary!: string;

  @IsString()
  @IsOptional()
  phoneSecondary?: string;

  @IsJSON()
  @IsOptional()
  tags?: any;

  @IsString()
  @IsOptional()
  notes?: string;
}
