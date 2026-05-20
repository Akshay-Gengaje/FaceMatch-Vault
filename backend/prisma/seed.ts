import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database…');

  // Create company admin
  const passwordHash = await bcrypt.hash('Admin@1234', 10);

  const company = await prisma.user.upsert({
    where: { email: 'admin@facevault.com' },
    update: {},
    create: {
      email: 'admin@facevault.com',
      name: 'FaceVault Admin',
      passwordHash,
      role: 'company',
    },
  });

  console.log(`✅ Company admin: ${company.email} / Admin@1234`);

  // Create a demo photographer
  const photographerHash = await bcrypt.hash('Photo@1234', 10);
  const photographer = await prisma.user.upsert({
    where: { email: 'photographer@demo.com' },
    update: {},
    create: {
      email: 'photographer@demo.com',
      name: 'Demo Photographer',
      passwordHash: photographerHash,
      role: 'photographer',
    },
  });

  console.log(`✅ Demo photographer: ${photographer.email} / Photo@1234`);

  // Create a demo event
  const event = await prisma.event.upsert({
    where: { shareToken: 'demo-event-2024' },
    update: {},
    create: {
      name: 'Demo Wedding 2024',
      description: 'A beautiful wedding event',
      photographerId: photographer.id,
      shareToken: 'demo-event-2024',
      status: 'completed',
      totalImages: 120,
      processedImages: 120,
    },
  });

  console.log(`✅ Demo event: ${event.name} (shareToken: ${event.shareToken})`);
  console.log('');
  console.log('🎉 Seed complete!');
  console.log('');
  console.log('Guest URL: http://localhost:3000/event/demo-event-2024');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
