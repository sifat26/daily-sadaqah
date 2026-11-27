const { patch } = require('./patch-lib.cjs');

patch('apps/web/app/api/[...slug]/route.ts', [
  [
    'change-password',
    `  if (path === 'auth/logout') {`,
    `  // --------------------------------------------------------------------------
  // Change PIN / Password (signed-in accounts only)
  // --------------------------------------------------------------------------
  if (path === 'auth/change-password' || path === 'auth/change-pin') {
    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;
    const csrfError = await requireCsrf(request);
    if (csrfError) return csrfError;

    const user = await getSessionUser(request);
    if (!user) return unauthorized('আগে লগইন করুন।');

    if (await isRateLimited(\`password-change:\${user.id}\`, 10, 15 * 60_000)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।',
          },
        },
        { status: 429 }
      );
    }

    const currentCheck = readSecret(body.currentPassword ?? body.currentPin, {
      min: 1,
      max: 200,
      label: 'বর্তমান পাসওয়ার্ড/পিন',
    });
    if (!currentCheck.ok) return badRequest(currentCheck.error);

    const nextCheck = readSecret(body.newPassword ?? body.newPin);
    if (!nextCheck.ok) return badRequest(nextCheck.error);

    if (!user.passwordHash) {
      return badRequest('এই একাউন্টে পাসওয়ার্ড সেট করা নেই। সহায়তার জন্য যোগাযোগ করুন।');
    }

    const verified = await verifySecret(currentCheck.value, user.passwordHash);
    if (!verified) return unauthorized('বর্তমান পাসওয়ার্ড/পিন সঠিক নয়।');

    if (currentCheck.value === nextCheck.value) {
      return badRequest('নতুন পাসওয়ার্ড/পিন আগেরটির মতো হতে পারবে না।');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashSecret(nextCheck.value) },
    });

    // Sign out every other device: a session cookie stolen before the change must
    // die together with the old password.
    const rawToken = request.cookies.get(SESSION_COOKIE)?.value;
    await prisma.session.updateMany({
      where: {
        userId: user.id,
        ...(rawToken ? { tokenHash: { not: hashSessionToken(rawToken) } } : {}),
      },
      data: { revokedAt: new Date() },
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'PASSWORD_CHANGED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: clientIp(request),
        },
      });
    } catch {
      // The password is already saved; a missing audit row must not fail the request.
    }

    return NextResponse.json({
      success: true,
      data: {
        message: 'পাসওয়ার্ড/পিন সফলভাবে পরিবর্তন হয়েছে। অন্য সব ডিভাইস থেকে লগআউট করা হয়েছে।',
      },
    });
  }

  if (path === 'auth/logout') {`,
  ],
]);
