import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsString, IsOptional, Matches } from 'class-validator';

export class CreateAppointmentDto {
  @ApiProperty()
  @IsUUID()
  businessId: string;

  @ApiProperty()
  @IsUUID()
  locationId: string;

  @ApiProperty()
  @IsUUID()
  serviceId: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiProperty({ example: '2024-02-15' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date must be in YYYY-MM-DD format',
  })
  appointmentDate: string;

  @ApiProperty({ example: '14:30' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'Time must be in HH:MM format',
  })
  startTime: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  customerNotes?: string;
}
