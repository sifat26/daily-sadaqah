const fs = require('fs');
const path = require('path');
const { normalize } = require('./patch-range.cjs');

const file = path.join(__dirname, '..', 'apps/web/app/api/[...slug]/route.ts');
const raw = fs.readFileSync(file, 'utf8');
const crlf = raw.includes('\r\n');
let text = normalize(raw);
const report = [];
function step(label, fn) {
  const before = text;
  text = fn(text);
  report.push(`${text === before ? 'MISS' : 'OK  '} [${label}]`);
}

step('daily-sadaqah-me', (src) =>
  src.replace(
    /  if \(path === 'daily-sadaqah\/me'\) \{\n    const user = await getSessionUser\(request\);[\s\S]*?      const pref = await prisma\.dailySadaqahPreference\.upsert\(\{\n        where: \{ userId: user\.id \},\n        update: \{[\s\S]*?\n        create: \{[\s\S]*?\n        \},\n      \}\);/,
    `  if (path === 'daily-sadaqah/me') {
    const user = await getSessionUser(request);
    if (!user) return unauthorized('লগইন করুন।');

    const amountBdt = parseBdtAmount(body.amountBdt ?? 10);
    if (!amountBdt) return badRequest('দৈনিক পরিমাণ পূর্ণসংখ্যায় দিন (সর্বনিম্ন ৳১)।');

    const reminderTime = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '';
    if (reminderTime && !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(reminderTime)) {
      return badRequest('রিমাইন্ডারের সময় ২৪ ঘণ্টার ফরম্যাটে দিন (যেমন: 09:00)।');
    }

    const projectId = cleanText(body.projectId, 64) || 'proj_general';
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : true;

    try {
      const project = await prisma.donationProject.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true },
      });
      if (!project) return badRequest('নির্বাচিত প্রকল্পটি পাওয়া যায়নি।', 404);

      const pref = await prisma.dailySadaqahPreference.upsert({
        where: { userId: user.id },
        update: {
          projectId,
          amountBdt,
          enabled,
          reminderTime: reminderTime || '09:00',
        },
        create: {
          userId: user.id,
          projectId,
          amountBdt,
          enabled,
          reminderTime: reminderTime || '09:00',
        },
      });`
  )
);

fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
console.log(report.join('\n'));
