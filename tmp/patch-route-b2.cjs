const { patch } = require('./patch-lib.cjs');

patch('apps/web/app/api/[...slug]/route.ts', [
  [
    'logout',
    `  if (path === 'auth/logout') {
    const token = request.cookies.get('ds_session')?.value;
    if (token) {
      try {
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        await prisma.session.updateMany({
          where: { tokenHash },
          data: { revokedAt: new Date() },
        });
      } catch {
        // ignore
      }
    }
    const response = NextResponse.json({ success: true, data: { message: 'সফলভাবে লগআউট হয়েছে।' } });
    response.cookies.delete('ds_session');
    return response;
  }`,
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
    return response;
  }`,
  ],
]);
