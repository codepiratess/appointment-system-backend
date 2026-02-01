import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';

@Injectable()
export class BusinessesService {
  constructor(private prisma: PrismaService) {}

  async create(ownerId: string, createBusinessDto: CreateBusinessDto) {
    return this.prisma.business.create({
      data: {
        ...createBusinessDto,
        ownerId,
      },
      include: {
        owner: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async findAll(params?: { skip?: number; take?: number; where?: any }) {
    const { skip, take, where } = params || {};

    const [businesses, total] = await Promise.all([
      this.prisma.business.findMany({
        skip,
        take,
        where,
        include: {
          owner: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          _count: {
            select: {
              locations: true,
              services: true,
              staff: true,
            },
          },
        },
      }),
      this.prisma.business.count({ where }),
    ]);

    return { businesses, total };
  }

  async findOne(id: string) {
    const business = await this.prisma.business.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
        locations: true,
        services: {
          where: { isActive: true },
        },
        _count: {
          select: {
            staff: true,
            appointments: true,
            reviews: true,
          },
        },
      },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    return business;
  }

  async update(
    id: string,
    userId: string,
    updateBusinessDto: UpdateBusinessDto,
  ) {
    const business = await this.prisma.business.findUnique({
      where: { id },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    return this.prisma.business.update({
      where: { id },
      data: updateBusinessDto,
    });
  }

  async delete(id: string, userId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    return this.prisma.business.delete({ where: { id } });
  }

  async getMyBusinesses(userId: string) {
    return this.prisma.business.findMany({
      where: { ownerId: userId },
      include: {
        _count: {
          select: {
            locations: true,
            services: true,
            staff: true,
          },
        },
      },
    });
  }
}
