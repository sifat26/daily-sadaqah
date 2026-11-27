const { patch } = require('./patch-lib.cjs');

patch('apps/web/app/api/[...slug]/route.ts', [
  [
    'badRequest-helper',
    `function forbidden(message: string) {
  return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message } }, { status: 403 });
}`,
    `function forbidden(message: string) {
  return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message } }, { status: 403 });
}

function badRequest(message: string, status = 400) {
  return NextResponse.json(
    { success: false, error: { code: status === 404 ? 'NOT_FOUND' : 'VALIDATION_ERROR', message } },
    { status }
  );
}

function unauthorized(message: string) {
  return NextResponse.json({ success: false, error: { code: 'UNAUTHORIZED', message } }, { status: 401 });
}`,
  ],
  [
    'donations-validate',
    `  if (path === 'donations') {
    const { projectId, amountBdt, provider, senderPhone, transactionId, donorName, message, isAnonymous } = body;

    if (!projectId || !amountBdt || !provider || !senderPhone || !transactionId) {
      return NextResponse.json({ success: false, error: { message: 'সব প্রয়োজনীয় তথ্য দিন।' } }, { status: 400 });
    }

    try {
      const existing = await prisma.donation.findUnique({
        where: { transactionId: transactionId.trim().toUpperCase() },
      });`,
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
      });`,
  ],
  [
    'donations-create',
    `      const donation = await prisma.donation.create({
        data: {
          projectId,
          userId: currentUser?.id || null,
          amountBdt: Number(amountBdt),
          provider: provider as 'BKASH' | 'NAGAD',
          senderPhone: senderPhone.trim(),
          transactionId: transactionId.trim().toUpperCase(),
          donorName: donorName || 'সম্মানিত দাতা',
          message: message || '',
          isAnonymous: Boolean(isAnonymous),
          status: 'PENDING',
        },
      });`,
    `      const donation = await prisma.donation.create({
        data: {
          projectId,
          userId: currentUser?.id ?? null,
          amountBdt,
          provider,
          senderPhone: phone.e164,
          transactionId,
          donorName: cleanText(body.donorName, 80) || currentUser?.name || 'সম্মানিত দাতা',
          message: cleanMultiline(body.message, 300),
          isAnonymous: Boolean(body.isAnonymous),
          status: 'PENDING',
        },
      });`,
  ],
]);
