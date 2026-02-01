import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      passwordHash: adminPassword,
      firstName: 'Admin',
      lastName: 'User',
      role: UserRole.ADMIN,
      isVerified: true,
    },
  });
  console.log('✅ Admin user created:', admin.email);

  // Create customer user
  const customerPassword = await bcrypt.hash('customer123', 10);
  const customer = await prisma.user.upsert({
    where: { email: 'customer@example.com' },
    update: {},
    create: {
      email: 'customer@example.com',
      passwordHash: customerPassword,
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
      role: UserRole.CUSTOMER,
      isVerified: true,
    },
  });
  console.log('✅ Customer user created:', customer.email);

  // Create sample business
  const business = await prisma.business.create({
    data: {
      ownerId: admin.id,
      businessName: 'Happy Salon & Spa',
      businessType: 'Salon',
      description: 'Premium salon and spa services',
      phone: '+1234567891',
      email: 'info@happysalon.com',
      city: 'New York',
      country: 'USA',
      timezone: 'America/New_York',
    },
  });
  console.log('✅ Business created:', business.businessName);

  console.log('🎉 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
