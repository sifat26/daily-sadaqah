const { patch } = require('./patch-lib.cjs');

patch('apps/web/app/api/[...slug]/route.ts', [
  [
    'login-input',
    `  if (path === 'auth/login-password' || path === 'auth/login-pin') {
    const identifier = (body.identifier || body.phone || body.email || '').trim();
    const secret = (body.password || body.pin || '').trim();

    if (!identifier || !secret) {
      return NextResponse.json({ success: false, error: { message: 'মোবাইল নম্বর/ইমেইল এবং পাসওয়ার্ড/পিন দিন।' } }, { status: 400 });
    }

    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;`,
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

    // min: 1 keeps existing short PINs working; the length check lives in sign-up.
    const secretCheck = readSecret(body.password ?? body.pin, {
      min: 1,
      max: 200,
      label: 'পাসওয়ার্ড/পিন',
    });
    if (!secretCheck.ok) return badRequest(secretCheck.error);
    const secret = secretCheck.value;`,
  ],
  [
    'login-lookup',
    `      const user = await prisma.user.findFirst({
        where: {
          OR: [{ phone: identifier }, { email: identifier }],
        },
        include: { role: true },
      });`,
    `      const user = await prisma.user.findFirst({
        where: {
          OR: [
            // Both stored forms are matched, so rows saved before this
            // normalisation existed still log in.
            ...(phoneForms ? [{ phone: { in: [phoneForms.local, phoneForms.e164] } }] : []),
            { phone: identifier },
            { email: identifier },
          ],
        },
        include: { role: true },
      });`,
  ],
]);
