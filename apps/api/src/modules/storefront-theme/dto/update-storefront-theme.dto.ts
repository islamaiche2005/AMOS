import { IsObject } from 'class-validator';

export class UpdateStorefrontThemeDto {
  @IsObject()
  theme!: Record<string, unknown>;
}
