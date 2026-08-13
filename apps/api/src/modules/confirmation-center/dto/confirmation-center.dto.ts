import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ConfirmationStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ConfirmationAttemptChannel,
  ConfirmationAttemptOutcome,
} from '../confirmation-center.types';

export class ConfirmationQueueQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit = 20;

  @ApiPropertyOptional({ enum: ConfirmationStatus })
  @IsEnum(ConfirmationStatus)
  @IsOptional()
  state?: ConfirmationStatus;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  wilayaId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  assigneeId?: string;

  @ApiPropertyOptional()
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  unassigned?: boolean;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  createdFrom?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  createdTo?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ enum: ConfirmationAttemptOutcome })
  @IsEnum(ConfirmationAttemptOutcome)
  @IsOptional()
  attemptOutcome?: ConfirmationAttemptOutcome;
}

export class AssignConfirmationDto {
  @ApiProperty({ description: 'Tenant membership ID of the assignee' })
  @IsUUID()
  assigneeId!: string;
}

export class RecordConfirmationAttemptDto {
  @ApiProperty({ enum: ConfirmationAttemptOutcome })
  @IsEnum(ConfirmationAttemptOutcome)
  outcome!: ConfirmationAttemptOutcome;

  @ApiPropertyOptional({ enum: ConfirmationAttemptChannel, default: ConfirmationAttemptChannel.PHONE })
  @IsEnum(ConfirmationAttemptChannel)
  @IsOptional()
  channel?: ConfirmationAttemptChannel;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  notes?: string;
}

export class TransitionConfirmationDto {
  @ApiProperty({ enum: ConfirmationStatus })
  @IsEnum(ConfirmationStatus)
  to!: ConfirmationStatus;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({ maxLength: 250 })
  @IsString()
  @MaxLength(250)
  @IsOptional()
  reason?: string;
}

export class AddConfirmationNoteDto {
  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  content!: string;
}
