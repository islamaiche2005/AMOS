import { IsString, IsOptional, IsBoolean, IsArray, IsUrl } from 'class-validator';

export class CreateWebhookDto {
  @IsUrl()
  url!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  secret?: string;

  @IsArray()
  events!: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateWebhookDto extends CreateWebhookDto {}
