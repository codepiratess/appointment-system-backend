import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createServiceDto: CreateServiceDto) {
    // Verify user owns the business
    const business = await this.prisma.business.findUnique({
      where: { id: createServiceDto.businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    return this.prisma.service.create({
      data: createServiceDto,
    });
  }

  async findAll(params?: { skip?: number; take?: number; where?: any }) {
    const { skip, take, where } = params || {};

    const [services, total] = await Promise.all([
      this.prisma.service.findMany({
        skip,
        take,
        where,
        include: {
          business: {
            select: {
              id: true,
              businessName: true,
            },
          },
        },
      }),
      this.prisma.service.count({ where }),
    ]);

    return { services, total };
  }

  async findByBusiness(businessId: string, activeOnly = true) {
    return this.prisma.service.findMany({
      where: {
        businessId,
        ...(activeOnly && { isActive: true }),
      },
      orderBy: {
        serviceName: 'asc',
      },
    });
  }

  async findOne(id: string) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: {
        business: {
          select: {
            id: true,
            businessName: true,
          },
        },
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    return service;
  }

  async update(id: string, userId: string, updateServiceDto: UpdateServiceDto) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: { business: true },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    if (service.business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    return this.prisma.service.update({
      where: { id },
      data: updateServiceDto,
    });
  }

  async delete(id: string, userId: string) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: { business: true },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    if (service.business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    // Soft delete by setting isActive to false
    return this.prisma.service.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async hardDelete(id: string, userId: string) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: { business: true },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    if (service.business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    return this.prisma.service.delete({ where: { id } });
  }
}
