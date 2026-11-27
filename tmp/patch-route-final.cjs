const { replaceRegex, replaceRange } = require('./patch-range.cjs');

const ROUTE = 'apps/web/app/api/[...slug]/route.ts';

// --- Donations: normalise + validate every field -----------------------------
replaceRegex(
  ROUTE,
  'donations-validate',
  /  if \(path === 'donations'\) \{[\s\S]*?        where: \{ transactionId: transactionId\.trim\(\)\.toUpperCase\(\) \},\n      \}\);/,
  `  if (path === 'donations') {
    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;
    const csrfError = await requireCsrf(request);
    if (csrfError) return csrfError;

    // Validated field by field so the donor gets one clear message per problem
    // instead of a generic "fill everything" reply.
    const projectId = cleanText(body.projectId, 64);
    if (!projectId) return badRequest('প্রকল্প নির্বাচন করুন।');

    const phone = parseBdPhone(body.senderPhone);
    if (!phone) return badRequest('সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');

    const amountBdt = parseBdtAmount(body.amountBdt);
    if (!amountBdt) {
      return badRequest('দানের পরিমাণ পূর্ণসংখ্যায় দিন (সর্বনিম্ন ৳১, সর্বোচ্চ ৳১,০০,০০,০০০)।');
    }

    const transactionId = parseTransactionId(body.transactionId);
    if (!transactionId) {
      return badRequest('সঠিক Transaction ID দিন (৬ থেকে ২৪ অক্ষরের ইংরেজি বর্ণ ও সংখ্যা)।');
    }

    const provider = body.provider === 'BKASH' || body.provider === 'NAGAD' ? body.provider : null;
    if (!provider) return badRequest('বিকাশ অথবা নগদ — একটি পেমেন্ট মাধ্যম নির্বাচন করুন।');

    try {
      const project = await prisma.donationProject.findFirst({
        where: { id: projectId, deletedAt: null },
      });
      if (!project) return badRequest('নির্বাচিত প্রকল্পটি পাওয়া যায়নি।', 404);

      const existing = await prisma.donation.findUnique({
        where: { transactionId },
      });`
);

// --- Sign-in: accept every Bangladeshi phone spelling ------------------------
replaceRegex(
  ROUTE,
  'login-input',
  /  if \(path === 'auth\/login-password' \|\| path === 'auth\/login-pin'\) \{[\s\S]*?    if \(crossSite\) return crossSite;/,
  `  if (path === 'auth/login-password' || path === 'auth/login-pin') {
    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;

    // 01712345678, +8801712345678, ০১৭১২৩৪৫৬৭৮ and "017 1234 5678" are the same
    // account; without this, typing the number in Bengali digits created a second,
    // unreachable login identity.
    const rawIdentifier = cleanText(body.identifier ?? body.phone ?? body.email, 160);
    const phoneForms = parseBdPhone(rawIdentifier);
    const email = phoneForms ? null : parseEmail(rawIdentifier);
    const identifier = phoneForms?.local ?? email;
    if (!identifier) return badRequest('সঠিক মোবাইল নম্বর অথবা ইমেইল দিন।');

    // min: 1 keeps existing short PINs working; the length rule lives in sign-up.
    const secretCheck = readSecret(body.password ?? body.pin, {
      min: 1,
      max: 200,
      label: 'পাসওয়ার্ড/পিন',
    });
    if (!secretCheck.ok) return badRequest(secretCheck.error);
    const secret = secretCheck.value;`
);

// --- Sign-out: one code path for revoking the row and clearing both cookies ---
replaceRange(
  ROUTE,
  'logout',
  "  if (path === 'auth/logout') {",
  '    return response;',
  `  if (path === 'auth/logout') {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      try {
        await prisma.session.updateMany({
          where: { tokenHash: hashSessionToken(token) },
          data: { revokedAt: new Date() },
        });
      } catch {
        // Signing out still clears the cookies even if the row is already gone.
      }
    }
    const response = NextResponse.json({ success: true, data: { message: 'সফলভাবে লগআউট হয়েছে।' } });
    clearSessionCookies(response);
    response.headers.set('Cache-Control', 'no-store');
    return response;`
);
