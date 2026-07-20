import { IsNotEmpty, IsString } from 'class-validator';

export class ReleaseReservationDto {
  @IsString()
  @IsNotEmpty()
  reservationId!: string;
}
