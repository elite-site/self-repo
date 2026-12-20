import path from 'path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { seedSkills } from '../prisma/seedSkillsData';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

async function main() {
  console.log('--- Verifying Skills Seed Idempotency ---');
  const run1 = await seedSkills(prisma);
  const skillsAfterRun1 = await prisma.skill.count();
  const mapsAfterRun1 = await prisma.skillSourceMap.count();
  console.log(
    `First run completed: ${run1.skillsCount} skills cataloged, ${run1.mapsCount} mappings (DB: ${skillsAfterRun1} skills, ${mapsAfterRun1} mappings).`,
  );

  await seedSkills(prisma);
  const skillCount = await prisma.skill.count();
  const mapCount = await prisma.skillSourceMap.count();
  console.log(`Second run completed. Database state: ${skillCount} skills, ${mapCount} mappings.`);

  if (skillCount === 0 || mapCount === 0) {
    throw new Error('Verification failed: zero skills or mappings found in database');
  }
  if (skillCount !== skillsAfterRun1 || mapCount !== mapsAfterRun1) {
    throw new Error(
      `Verification failed: seed is not idempotent (run1=${skillsAfterRun1}/${mapsAfterRun1}, run2=${skillCount}/${mapCount})`,
    );
  }

  console.log('✅ Skills seed verification passed successfully.');
}

main()
  .catch((err) => {
    console.error('❌ Verification failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
