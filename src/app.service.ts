import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth(): object {
    return {
      status: 'OK',
      message: 'Appointment System API is running',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }
}
