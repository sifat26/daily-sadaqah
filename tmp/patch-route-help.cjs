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

step('help-request-preamble', (src) =>
  src.replace(
    /  if \(path === 'help-requests'\) \{\n    const user = await getSessionUser\(request\);\n    const \{ title, description, category, district, area, requiredAmountBdt, applicantName, applicantPhone \} = body;[\s\S]*?      const helpRequest = await prisma\.helpRequest\.create\(\{/,
    `  if (path === 'help-requests') {
    const user = await getSessionUser(request);
    // An anonymous request used to be filed under whichever user row the
    // database returned first, which handed strangers someone else's identity.
    if (!user) return unauthorized('সাহায্যের আবেদন জমা দিতে আগে লগইন করুন।');

    const title = cleanText(body.title, 120);
    if (!title) return badRequest('আবেদনের শিরোনাম লিখুন।');

    const description = cleanMultiline(body.description, 2000);
    if (description.length < 20) return badRequest('আবেদনের বিবরণ কমপক্ষে ২০ অক্ষরে লিখুন।');

    const requiredAmountBdt = parseBdtAmount(body.requiredAmountBdt);
    if (!requiredAmountBdt) return badRequest('প্রয়োজনীয় টাকার পরিমাণ পূর্ণসংখ্যায় দিন।');

    const applicantName = cleanText(body.applicantName, 80);
    if (!applicantName) return badRequest('আবেদনকারীর নাম লিখুন।');

    const applicantPhone = parseBdPhone(body.applicantPhone);
    if (!applicantPhone) return badRequest('সঠিক মোবাইল নম্বর দিন।');

    const rawCategory = typeof body.category === 'string' ? body.category.trim().toUpperCase() : '';
    const category: HelpCategoryValue = (HELP_CATEGORIES as readonly string[]).includes(rawCategory)
      ? (rawCategory as HelpCategoryValue)
      : 'OTHER';

    const district = cleanText(body.district, 60) || 'ঢাকা';
    const area = cleanText(body.area, 80) || 'সদর';

    try {
      const helpRequest = await prisma.helpRequest.create({`
  )
);

step('help-request-data', (src) =>
  src
    .replace(/          applicantId,\n/g, '          applicantId: user.id,\n')
    .replace(/          category: \(category \|\| 'OTHER'\) as any,\n/g, '          category,\n')
    .replace(/          district: district \|\| '[\s\S]*?',\n/g, '          district,\n')
    .replace(/          area: area \|\| '[^']*',\n/g, '          area,\n')
    .replace(/          requiredAmountBdt: Number\(requiredAmountBdt\),\n/g, '          requiredAmountBdt,\n')
    .replace(/          applicantPhone,\n/g, '          applicantPhone: applicantPhone.e164,\n')
);

fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
console.log(report.join('\n'));
