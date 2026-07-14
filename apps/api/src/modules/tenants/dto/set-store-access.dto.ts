import { IsArray, IsUUID } from 'class-validator';

export class SetStoreAccessDto {
  @IsArray()
  @IsUUID('4', { each: true })
  storeIds!: string[];
}
