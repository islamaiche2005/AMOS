import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';

export class CreateInventoryDto {
  @IsString()
  @IsNotEmpty()
  warehouseId!: string;

  @IsNumber()
  @Min(0)
  initialStock!: number;
}
