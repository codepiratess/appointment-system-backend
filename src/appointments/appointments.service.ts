import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AppointmentStatus } from '@prisma/client';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

@Injectable()
export class AppointmentsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createAppointmentDto: CreateAppointmentDto) {
    const {
      businessId,
      locationId,
      serviceId,
      staffId,
      appointmentDate,
      startTime,
    } = createAppointmentDto;

    // Verify service exists and get duration
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    // Check if slot is available
    const isAvailable = await this.checkSlotAvailability(
      locationId,
      staffId,
      appointmentDate,
      startTime,
      service.durationMinutes,
    );

    if (!isAvailable) {
      throw new BadRequestException('Time slot is not available');
    }

    // Calculate end time
    const endTime = this.calculateEndTime(startTime, service.durationMinutes);

    // Create appointment
    return this.prisma.appointment.create({
      data: {
        customerId: userId,
        businessId,
        locationId,
        serviceId,
        staffId,
        appointmentDate: new Date(appointmentDate),
        startTime: new Date(`1970-01-01T${startTime}`),
        endTime: new Date(`1970-01-01T${endTime}`),
        status: AppointmentStatus.SCHEDULED,
        customerNotes: createAppointmentDto.customerNotes,
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        business: {
          select: {
            id: true,
            businessName: true,
          },
        },
        location: {
          select: {
            id: true,
            locationName: true,
            address: true,
          },
        },
        service: true,
        staff: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });
  }

  async findAll(params?: { skip?: number; take?: number; where?: any }) {
    const { skip, take, where } = params || {};

    const [appointments, total] = await Promise.all([
      this.prisma.appointment.findMany({
        skip,
        take,
        where,
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
          business: {
            select: {
              id: true,
              businessName: true,
            },
          },
          service: {
            select: {
              id: true,
              serviceName: true,
              durationMinutes: true,
              price: true,
            },
          },
          staff: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
        orderBy: [{ appointmentDate: 'asc' }, { startTime: 'asc' }],
      }),
      this.prisma.appointment.count({ where }),
    ]);

    return { appointments, total };
  }

  async findMyAppointments(
    userId: string,
    params?: {
      skip?: number;
      take?: number;
      status?: AppointmentStatus;
    },
  ) {
    const { skip, take, status } = params || {};
    const where: any = { customerId: userId };

    if (status) {
      where.status = status;
    }

    return this.findAll({ skip, take, where });
  }

  async findBusinessAppointments(
    businessId: string,
    userId: string,
    params?: {
      skip?: number;
      take?: number;
      date?: string;
      locationId?: string;
      status?: AppointmentStatus;
    },
  ) {
    // Verify user owns the business
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this business');
    }

    const { skip, take, date, locationId, status } = params || {};
    const where: any = { businessId };

    if (date) {
      where.appointmentDate = new Date(date);
    }

    if (locationId) {
      where.locationId = locationId;
    }

    if (status) {
      where.status = status;
    }

    return this.findAll({ skip, take, where });
  }

  async findOne(id: string, userId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        business: {
          select: {
            id: true,
            businessName: true,
            ownerId: true,
          },
        },
        location: true,
        service: true,
        staff: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    // Check if user is customer or business owner
    if (
      appointment.customerId !== userId &&
      appointment.business.ownerId !== userId
    ) {
      throw new ForbiddenException(
        'You do not have access to this appointment',
      );
    }

    return appointment;
  }

  async updateStatus(
    id: string,
    userId: string,
    status: AppointmentStatus,
    notes?: string,
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: { business: true },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    // Only business owner or customer can update
    if (
      appointment.customerId !== userId &&
      appointment.business.ownerId !== userId
    ) {
      throw new ForbiddenException(
        'You do not have permission to update this appointment',
      );
    }

    return this.prisma.appointment.update({
      where: { id },
      data: {
        status,
        ...(notes && { notes }),
      },
    });
  }

  async cancel(id: string, userId: string, cancellationReason: string) {
    const appointment = await this.findOne(id, userId);

    if (
      appointment.status === AppointmentStatus.COMPLETED ||
      appointment.status === AppointmentStatus.CANCELLED
    ) {
      throw new BadRequestException('Cannot cancel this appointment');
    }

    return this.prisma.appointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.CANCELLED,
        cancellationReason,
      },
    });
  }

  async getAvailableSlots(params: {
    businessId: string;
    locationId: string;
    serviceId: string;
    date: string;
    staffId?: string;
  }) {
    const { businessId, locationId, serviceId, date, staffId } = params;

    // Get service to know duration
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    // Get business hours for this day
    const dayOfWeek = new Date(date).getDay();
    const businessHours = await this.prisma.businessHours.findUnique({
      where: {
        locationId_dayOfWeek: {
          locationId,
          dayOfWeek,
        },
      },
    });

    if (!businessHours || !businessHours.isOpen) {
      return { availableSlots: [] };
    }

    // Get all appointments for this day and location
    const existingAppointments = await this.prisma.appointment.findMany({
      where: {
        businessId,
        locationId,
        appointmentDate: new Date(date),
        ...(staffId && { staffId }),
        status: {
          notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
        },
      },
      select: {
        startTime: true,
        endTime: true,
        staffId: true,
      },
    });

    // Generate time slots
    const slots = this.generateTimeSlots(
      businessHours.openTime!,
      businessHours.closeTime!,
      service.durationMinutes,
      existingAppointments,
    );

    return { date, availableSlots: slots };
  }

  private generateTimeSlots(
    openTime: Date,
    closeTime: Date,
    durationMinutes: number,
    existingAppointments: any[],
  ): string[] {
    const slots: string[] = [];
    const slotInterval = 15; // 15-minute intervals

    const openHour = openTime.getHours();
    const openMinute = openTime.getMinutes();
    const closeHour = closeTime.getHours();
    const closeMinute = closeTime.getMinutes();

    let currentHour = openHour;
    let currentMinute = openMinute;

    while (
      currentHour < closeHour ||
      (currentHour === closeHour && currentMinute <= closeMinute)
    ) {
      const timeString = `${String(currentHour).padStart(2, '0')}:${String(currentMinute).padStart(2, '0')}`;
      const endTime = this.calculateEndTime(timeString, durationMinutes);

      // Check if slot is available
      const isAvailable = !existingAppointments.some((apt) => {
        const aptStart = this.formatTime(apt.startTime);
        const aptEnd = this.formatTime(apt.endTime);
        return (
          (timeString >= aptStart && timeString < aptEnd) ||
          (endTime > aptStart && endTime <= aptEnd)
        );
      });

      if (
        isAvailable &&
        this.isWithinBusinessHours(endTime, closeHour, closeMinute)
      ) {
        slots.push(timeString);
      }

      // Increment by slot interval
      currentMinute += slotInterval;
      if (currentMinute >= 60) {
        currentHour += 1;
        currentMinute = 0;
      }
    }

    return slots;
  }

  private formatTime(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  private calculateEndTime(startTime: string, durationMinutes: number): string {
    const [hours, minutes] = startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + durationMinutes;
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;
    return `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;
  }

  private isWithinBusinessHours(
    time: string,
    closeHour: number,
    closeMinute: number,
  ): boolean {
    const [hours, minutes] = time.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes;
    const closeTotalMinutes = closeHour * 60 + closeMinute;
    return totalMinutes <= closeTotalMinutes;
  }

  private async checkSlotAvailability(
    locationId: string,
    staffId: string | undefined,
    date: string,
    startTime: string,
    durationMinutes: number,
  ): Promise<boolean> {
    const endTime = this.calculateEndTime(startTime, durationMinutes);

    const conflicts = await this.prisma.appointment.count({
      where: {
        locationId,
        ...(staffId && { staffId }),
        appointmentDate: new Date(date),
        status: {
          notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
        },
        OR: [
          {
            AND: [
              { startTime: { lte: new Date(`1970-01-01T${startTime}`) } },
              { endTime: { gt: new Date(`1970-01-01T${startTime}`) } },
            ],
          },
          {
            AND: [
              { startTime: { lt: new Date(`1970-01-01T${endTime}`) } },
              { endTime: { gte: new Date(`1970-01-01T${endTime}`) } },
            ],
          },
        ],
      },
    });

    return conflicts === 0;
  }
}
