const { patch } = require('./patch-lib.cjs');

patch('apps/web/app/api/[...slug]/route.ts', [
  [
    'register-input',
    `  if (path === 'auth/register-pin') {
    const phone = (body.phone || '').trim();
    const pin = (body.pin || body.password || '').trim();
    const name = (body.name || '').trim();

    if (!phone || !pin) {
      return NextResponse.json({ success: false, error: { message: 'মোবাইল নম্বর এবং গোপন পিন দিন।' } }, { status: 400 });
    }

    if (pin.length < 4) {
      return NextResponse.json({ success: false, error: { message: 'পিন কোড কমপক্ষে ৪ সংখ্যার হতে হবে।' } }, { status: 400 });
    }

    try {
      const existing = await prisma.user.findUnique({ where: { phone } });`,
    `  if (path === 'auth/register-pin') {
    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;

    if (await isRateLimited(\`register-ip:\${clientIp(request)}\`, 10, 60 * 60_000)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'অনেকবার রেজিস্ট্রেশন চেষ্টা হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করুন।',
          },
        },
        { status: 429 }
      );
    }

    const phoneForms = parseBdPhone(body.phone);
    if (!phoneForms) return badRequest('সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');

    const pinCheck = readSecret(body.pin ?? body.password);
    if (!pinCheck.ok) return badRequest(pinCheck.error);
    const pin = pinCheck.value;

    const email = body.email ? parseEmail(body.email) : null;
    if (body.email && !email) return badRequest('সঠিক ইমেইল ঠিকানা দিন।');

    const phone = phoneForms.local;
    const name = cleanText(body.name, 80);

    try {
      const existing = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: { in: [phoneForms.local, phoneForms.e164] } },
            ...(email ? [{ email }] : []),
          ],
        },
      });`,
  ],
  [
    'register-create',
    `      const newUser = await prisma.user.create({
        data: {
          phone,
          name: name || 'সম্মানিত সদস্য',
          passwordHash,
          roleId: userRole.id,
          status: 'ACTIVE',
        },
        include: { role: true },
      });`,
    `      const newUser = await prisma.user.create({
        data: {
          phone,
          email: email ?? undefined,
          name: name || 'সম্মানিত সদস্য',
          passwordHash,
          roleId: userRole.id,
          status: 'ACTIVE',
        },
        include: { role: true },
      });`,
  ],
  [
    'register-response',
    `      const response = NextResponse.json({
        success: true,
        data: {
          user: {
            id: newUser.id,
            phone: newUser.phone,
            name: newUser.name,
            role: newUser.role.name,
          },
        },
      });

      return await createSessionForUser(newUser, response);`,
    `      const response = NextResponse.json({
        success: true,
        data: {
          user: {
            id: newUser.id,
            phone: newUser.phone,
            email: newUser.email,
            name: newUser.name,
            role: newUser.role.name,
          },
        },
      });

      return await createSessionForUser(newUser, response);`,
  ],
]);
