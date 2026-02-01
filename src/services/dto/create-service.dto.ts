// create-service.dto.ts
import { IsString, IsInt, IsOptional, IsBoolean } from 'class-validator';

export class CreateServiceDto {
  @IsString()
  businessId: string;

  @IsString()
  serviceName: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  durationMinutes: number;

  @IsOptional()
  price?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
