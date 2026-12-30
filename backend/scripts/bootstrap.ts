import { prisma } from '../src/app/lib/prisma';
import { ensureBusiness } from '../src/app/utils/ensureBusiness';

ensureBusiness()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
