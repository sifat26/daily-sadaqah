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

// Enum tables so request bodies are checked against what the database accepts
// instead of being cast with `as any`.
step('enum-constants', (src) =>
  src.replace(
    'const MAX_LOGIN_ATTEMPTS = 8;',
    `const BLOOD_GROUPS = {
  'A+': 'A_POS',
  'A-': 'A_NEG',
  'B+': 'B_POS',
  'B-': 'B_NEG',
  'AB+': 'AB_POS',
  'AB-': 'AB_NEG',
  'O+': 'O_POS',
  'O-': 'O_NEG',
} as const;

type BloodGroupValue = (typeof BLOOD_GROUPS)[keyof typeof BLOOD_GROUPS];

type HelpCategoryValue =
  | 'MEDICAL'
  | 'EDUCATION'
  | 'FOOD'
  | 'CLEAN_WATER'
  | 'HOUSING'
  | 'EMERGENCY'
  | 'OTHER';

const HELP_CATEGORIES: readonly HelpCategoryValue[] = [
  'MEDICAL',
  'EDUCATION',
  'FOOD',
  'CLEAN_WATER',
  'HOUSING',
  'EMERGENCY',
  'OTHER',
];

const MAX_LOGIN_ATTEMPTS = 8;`
  )
);

// Blood donor sign-up: require a real session and validate every field.
step('blood-donor-preamble', (src) =>
  src.replace(
    /  if \(path === 'blood-donors'\) \{\n    const user = await getSessionUser\(request\);\n    const \{ displayName, bloodGroup, district, area, contactPhone, publicPhoneConsent \} = body;[\s\S]*?      const donor = await prisma\.bloodDonor\.upsert\(\{/,
    `  if (path === 'blood-donors') {
    const user = await getSessionUser(request);
    // Never attach a donor profile to "the first user in the database": an
    // anonymous post used to be able to claim someone else's account.
    if (!user) return unauthorized('রক্তদাতা হিসেবে নিবন্ধনের জন্য আগে লগইন করুন।');

    const displayName = cleanText(body.displayName, 80);
    if (!displayName) return badRequest('আপনার নাম লিখুন।');

    const rawGroup = typeof body.bloodGroup === 'string' ? body.bloodGroup.trim().toUpperCase() : '';
    const bgFormatted = BLOOD_GROUPS[rawGroup as keyof typeof BLOOD_GROUPS] as
      | BloodGroupValue
      | undefined;
    if (!bgFormatted) return badRequest('সঠিক রক্তের গ্রুপ নির্বাচন করুন।');

    const district = cleanText(body.district, 60);
    if (!district) return badRequest('জেলা নির্বাচন করুন।');

    const area = cleanText(body.area, 80);
    if (!area) return badRequest('এলাকার নাম লিখুন।');

    const contactPhone = parseBdPhone(body.contactPhone);
    if (!contactPhone) return badRequest('সঠিক মোবাইল নম্বর দিন।');

    const publicPhoneConsent = body.publicPhoneConsent === true || body.publicPhoneConsent === 'true';

    try {
      const donor = await prisma.bloodDonor.upsert({`
  )
);

step('blood-donor-data', (src) =>
  src
    .replace(/bloodGroup: bgFormatted as any,/g, 'bloodGroup: bgFormatted,')
    .replace(/userId: donorUserId,/g, 'userId: user.id,')
    .replace(/contactPhone,\n(\s*)publicPhoneConsent: Boolean\(publicPhoneConsent\),/g, (m, indent) =>
      `contactPhone: contactPhone.e164,\n${indent}publicPhoneConsent,`.replace(/\n/g, '\n')
    )
);

fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
console.log(report.join('\n'));
