const { patch } = require('./patch-lib.cjs');

const ROUTE = 'apps/web/app/api/[...slug]/route.ts';

patch(ROUTE, [
  [
    'session-cookie-import',
    `import {
  applySessionCookies,`,
    `import {
  SESSION_COOKIE,
  applySessionCookies,`,
  ],
  [
    'getSessionUser',
    `async function getSessionUser(request: NextRequest) {
  const token = request.cookies.get('ds_session')?.value;
  if (!token) return null;
  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: true } } },
    });
    if (!session || session.revokedAt || new Date() > session.expiresAt || session.user.status !== 'ACTIVE') {
      return null;
    }
    return session.user;
  } catch {
    return null;
  }
}`,
    `/**
 * The signed-in user, or null. Every session rule (expiry, revocation, deleted
 * accounts, inactive status) lives in lib/session, so API routes and page-level
 * guards can never disagree about who is signed in.
 */
async function getSessionUser(request: NextRequest) {
  const ctx = await getRequestSession(request);
  return ctx?.user ?? null;
}

/**
 * Refuses a mutating request that carries a session cookie but not that
 * session's CSRF token (double-submit check). Anonymous requests hold no
 * ambient authority to abuse, so they pass through to the origin check.
 */
async function requireCsrf(request: NextRequest): Promise<NextResponse | null> {
  const ctx = await getRequestSession(request);
  if (!ctx) return null;
  if (hasValidCsrfToken(request, ctx)) return null;
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'CSRF_INVALID',
        message: 'নিরাপত্তা টোকেন যাচাই করা যায়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।',
      },
    },
    { status: 403 }
  );
}`,
  ],
  [
    'rate-limit-helper',
    `async function clearLoginFailures(key: string, ip: string) {`,
    `/**
 * Counts an action (sign-ups from one IP, password changes, ...) in the same
 * lightweight table the login limiter uses, so no schema change is needed.
 * Returns true once the caller is over the limit.
 */
async function isRateLimited(key: string, maxAttempts: number, windowMs: number): Promise<boolean> {
  const now = new Date();
  try {
    const row = await prisma.otpVerification.findFirst({
      where: { phone: key, verifiedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (row) {
      if (row.attempts >= maxAttempts) return true;
      await prisma.otpVerification.update({ where: { id: row.id }, data: { attempts: row.attempts + 1 } });
      return false;
    }
    await prisma.otpVerification.create({
      data: {
        phone: key,
        otpHash: crypto.createHash('sha256').update(\`\${key}:\${now.toISOString()}\`).digest('hex'),
        expiresAt: new Date(now.getTime() + windowMs),
        maxAttempts,
        ipAddress: 'n/a',
      },
    });
    return false;
  } catch {
    // Bookkeeping must never break the request; the real checks still apply.
    return false;
  }
}

async function clearLoginFailures(key: string, ip: string) {`,
  ],
  [
    'createSessionForUser',
    `async function createSessionForUser(user: { id: string }, response: NextResponse) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 86400_000); // 30 days

  await prisma.session.create({
    data: {
      tokenHash,
      csrfToken,
      userId: user.id,
      expiresAt,
    },
  });

  response.cookies.set('ds_session', rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 86400,
    path: '/',
  });

  return response;
}`,
    `/**
 * Creates a database-backed session and sets both cookies: the httpOnly session
 * token and the readable CSRF token. Only the token's sha256 is stored.
 */
async function createSessionForUser(user: { id: string }, response: NextResponse) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const ttlDays = sessionTtlDays();
  const expiresAt = new Date(Date.now() + ttlDays * 86400_000);

  await prisma.session.create({
    data: {
      tokenHash: hashSessionToken(rawToken),
      csrfToken,
      userId: user.id,
      expiresAt,
    },
  });

  applySessionCookies(response, { rawToken, csrfToken, ttlDays });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}`,
  ],
]);
