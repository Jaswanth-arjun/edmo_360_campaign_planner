import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_USERS = [
  {
    name: 'Maya Chen',
    email: 'maya.chen@example.edu',
    role: 'MARKETING',
    password: 'Marketing!2026',
  },
  {
    name: 'Daniel Reyes',
    email: 'daniel.reyes@example.edu',
    role: 'ADMISSIONS_ADVISOR',
    password: 'Advisor!2026',
  },
];

async function main() {
  for (const demo of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(demo.password, 12);
    await prisma.user.upsert({
      where: { email: demo.email },
      update: {
        name: demo.name,
        role: demo.role,
        passwordHash,
      },
      create: {
        name: demo.name,
        email: demo.email,
        role: demo.role,
        passwordHash,
      },
    });
    console.log(`Seeded ${demo.role.toLowerCase()} demo user: ${demo.email}`);
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
