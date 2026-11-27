// ============================================================================
// Daily Sadaqah — Reset Demo / Seed Data
// ----------------------------------------------------------------------------
// Removes every demo record that shipped with this project (projects, donations,
// expenses, blood donors, help requests, ...), so the site starts completely
// empty and everything can be entered from the admin panel instead.
//
// KEPT ON PURPOSE: user accounts, roles and sessions — otherwise the admin would
// be locked out of the panel.
//
// Usage:
//   pnpm db:reset-demo                # dry run, only prints what would be deleted
//   pnpm db:reset-demo --confirm      # actually delete
// ============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const confirmed = process.argv.includes('--confirm') || process.argv.includes('--yes');

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?(.*?)["']?\s*$/i);
    if (!match) continue;
    if (!process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

loadEnv();

if (!process.env.DATABASE_URL) {
  console.error('[Reset] DATABASE_URL is missing. Add it to the root .env file first.');
  process.exit(1);
}

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Children first so foreign keys never block a delete.
const DEMO_MODELS = [
  ['donationVerification', 'দানের যাচাইয়ের রেকর্ড'],
  ['donation', 'দান'],
  ['expenseEvidence', 'খরচের প্রমাণপত্র'],
  ['expense', 'খরচ'],
  ['projectUpdate', 'প্রকল্পের আপডেট'],
  ['helpRequestDocument', 'আবেদনের কাগজপত্র'],
  ['helpRequest', 'সাহায্যের আবেদন'],
  ['bloodDonor', 'রক্তদাতা'],
  ['dailySadaqahPreference', 'দৈনিক সাদাকার সেটিং'],
  ['notificationPreference', 'নোটিফিকেশন সেটিং'],
  ['auditLog', 'অডিট লগ'],
  ['donationProject', 'কল্যাণমূলক প্রকল্প'],
];

async function main() {
  console.log('\n[Reset] Daily Sadaqah — demo data reset');
  console.log('--------------------------------------------------');

  const counts = [];
  for (const [model, label] of DEMO_MODELS) {
    const count = await prisma[model].count();
    counts.push({ model, label, count });
  }
  const remainingUsers = await prisma.user.count();
  const remainingRoles = await prisma.role.count();
  const remainingContent = await prisma.siteContent.count();

  for (const { label, count } of counts) {
    console.log(`  ${count > 0 ? '•' : '·'} ${label}: ${count}`);
  }
  console.log(`\n  রাখা হবে (সংরক্ষিত): ব্যবহারকারী ${remainingUsers}, রোল ${remainingRoles}, সাইটের লেখা ${remainingContent}`);

  if (!confirmed) {
    console.log('\n[Reset] এটি শুধু একটি পরীক্ষামূলক হিসাব (dry run) — কিছুই মোছা হয়নি।');
    console.log('[Reset] সত্যিই মুছতে চাইলে চালান:  pnpm db:reset-demo --confirm\n');
    return;
  }

  console.log('\n[Reset] Deleting demo records...');
  await prisma.$transaction(
    DEMO_MODELS.map(([model]) => prisma[model].deleteMany({}))
  );

  console.log('[Reset] SUCCESS — সব ডেমো তথ্য মুছে ফেলা হয়েছে।');
  console.log('[Reset] এখন অ্যাডমিন প্যানেল থেকে নিজের প্রকল্প, খরচ ও লেখা যোগ করুন।\n');
}

main()
  .catch((error) => {
    console.error('\n[Reset] ব্যর্থ হয়েছে:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
