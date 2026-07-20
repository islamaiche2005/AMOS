import { IsNotEmpty, IsString } from 'class-validator';

export class CommitReservationDto {
  @IsString()
  @IsNotEmpty()
  reservationId!: string;
}
