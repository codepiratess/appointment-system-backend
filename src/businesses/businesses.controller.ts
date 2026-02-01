import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BusinessesService } from './businesses.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

export interface JwtUser {
  id: string;
  email: string;
  role: UserRole;
}

@ApiTags('Businesses')
@Controller('businesses')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BusinessesController {
  constructor(private businessesService: BusinessesService) {}

  @Post()
  @ApiOperation({ summary: 'Create new business' })
  create(
    @CurrentUser() user: JwtUser,
    @Body() createBusinessDto: CreateBusinessDto,
  ) {
    return this.businessesService.create(user.id, createBusinessDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all businesses' })
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    const skip = (page - 1) * limit;
    return this.businessesService.findAll({ skip, take: limit });
  }

  @Get('my')
  @ApiOperation({ summary: 'Get my businesses' })
  getMyBusinesses(@CurrentUser() user: any) {
    return this.businessesService.getMyBusinesses(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get business by ID' })
  findOne(@Param('id') id: string) {
    return this.businessesService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update business' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() updateBusinessDto: UpdateBusinessDto,
  ) {
    return this.businessesService.update(id, user.id, updateBusinessDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete business' })
  delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.businessesService.delete(id, user.id);
  }
}
