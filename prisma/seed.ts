// ============================================================================
// Daily Sadaqah — Base Data Seed Script (prisma/seed.ts)
// ----------------------------------------------------------------------------
// This script creates only data the website cannot run without:
//   • the three roles (USER / ADMIN / MODERATOR)
//   • the editable website text (SiteContent) filled with its Bengali defaults
//   • one empty starter project ("সাধারণ সাদাকা") so the donate form still works
//
// It intentionally does NOT create any donation, expense, blood donor, help
// request or extra project. That is real information an admin now enters from
// the admin panel, so inventing it here would put fake money numbers on a
// charity website.
//
// SAFETY GUARD: requires the explicit `--confirm-seed` CLI flag.
// ============================================================================

import { DEFAULT_CONTENT } from '../packages/shared/src/content/registry';

/**
 * The minimal project the donation flow needs so an empty database still has
 * somewhere to point a donation. It carries ৳0 collected and ৳0 target so nothing
 * is invented, and an admin can freely rename, edit or delete it from the panel.
 */
export const STARTER_PROJECTS = [
  {
    id: 'proj_general',
    name: 'সাধারণ সাদাকা',
    slug: 'general-sadaqah',
    category: 'GENERAL_SADAQAH' as const,
    description:
      'প্রতিদিনের ছোট ছোট দান, যা প্রয়োজন অনুযায়ী সবচেয়ে জরুরি কল্যাণমূলক কাজে ব্যয় করা হয়। অ্যাডমিন প্যানেল থেকে এই প্রকল্পের নাম ও বিবরণ পরিবর্তন করা যাবে।',
    imageUrl: '/assets/banner.jpg',
    targetAmountBdt: 0,
    status: 'ACTIVE' as const,
  },
];

async function main() {
  if (!process.argv.includes('--confirm-seed')) {
    console.error('ABORT: Pass `--confirm-seed` explicitly to run the seed script.');
    process.exit(1);
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  try {
    console.log('Seeding roles...');
    for (const roleName of ['USER', 'ADMIN', 'MODERATOR'] as const) {
      await prisma.role.upsert({
        where: { name: roleName },
        update: {},
        create: { name: roleName, description: `${roleName} role` },
      });
    }

    console.log('Seeding editable website text (Bengali defaults)...');
    let contentRows = 0;
    for (const [key, value] of Object.entries(DEFAULT_CONTENT)) {
      await prisma.siteContent.upsert({
        where: { key },
        update: {},
        create: { key, section: key.split('.')[0], value },
      });
      contentRows += 1;
    }

    console.log('Seeding starter project...');
    for (const p of STARTER_PROJECTS) {
      await prisma.donationProject.upsert({
        where: { slug: p.slug },
        update: {},
        create: {
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          category: p.category,
          imageUrl: p.imageUrl,
          targetAmountBdt: p.targetAmountBdt,
          collectedBdt: 0,
          status: p.status,
        },
      });
    }

    console.log(
      `Seed completed: 3 roles, ${contentRows} website text entries, ${STARTER_PROJECTS.length} starter project.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
