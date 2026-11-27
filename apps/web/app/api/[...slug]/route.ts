import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  SESSION_COOKIE,
  applySessionCookies,
  clearSessionCookies,
  getRequestSession,
  hasValidCsrfToken,
  hashSessionToken,
  sessionTtlDays,
} from '../../../lib/session';
import {
  cleanMultiline,
  cleanText,
  normalizePhoneLocal,
  parseBdPhone,
  parseBdtAmount,
  parseEmail,
  parseIsoDate,
  parseTransactionId,
  readSecret,
} from '../../../lib/validation';
import { prisma } from '../../../lib/prisma';
import { hashSecret, needsRehash, verifySecret } from '../../../lib/password';
import {
  CONTENT_SECTIONS,
  ContentMap,
  DEFAULT_CONTENT,
  resolveContent,
  sanitizeContentInput,
} from '../../../../../packages/shared/src/content/registry';
import {
  Permission,
  PERMISSIONS,
  canAccessAdminPanel,
  permissionsForRole,
} from '../../../../../packages/shared/src/auth/permissions';

export const dynamic = 'force-dynamic';

const BLOOD_GROUPS = {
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

const MAX_LOGIN_ATTEMPTS = 8;
const MAX_IP_LOGIN_ATTEMPTS = 60;
const LOGIN_WINDOW_MS = 15 * 60_000;
// A throwaway scrypt hash. Verifying against it when the account does not exist keeps
// the "no such user" and "wrong password" replies equally slow, so response timing
// cannot be used to discover which phone numbers are registered.
let decoyHash: string | null = null;
async function getDecoyHash() {
  if (!decoyHash) decoyHash = await hashSecret(crypto.randomBytes(24).toString('hex'));
  return decoyHash;
}

function clientIp(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

/**
 * Throttles sign-in attempts per identifier and per IP using the existing
 * otp_verifications table (phone = "login:<identifier>"), so no schema change is
 * needed and old rows expire on their own.
 */
async function loginThrottle(identifier: string, ip: string): Promise<{ blocked: boolean; key: string }> {
  const key = `login:${identifier.toLowerCase()}`;
  try {
    const row = await prisma.otpVerification.findFirst({
      where: { phone: key, verifiedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (row && row.attempts >= row.maxAttempts) {
      return { blocked: true, key };
    }
    const ipRow = await prisma.otpVerification.findFirst({
      where: { phone: `login-ip:${ip}`, verifiedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (ipRow && ipRow.attempts >= ipRow.maxAttempts) {
      return { blocked: true, key };
    }
  } catch {
    // If the throttle store is unreachable we fail open on *counting* but the
    // password check below still gates access.
  }
  return { blocked: false, key };
}

async function recordLoginFailure(key: string, ip: string) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + LOGIN_WINDOW_MS);
  for (const [phone, maxAttempts] of [
    [key, MAX_LOGIN_ATTEMPTS],
    [`login-ip:${ip}`, MAX_IP_LOGIN_ATTEMPTS],
  ] as const) {
    try {
      const existing = await prisma.otpVerification.findFirst({
        where: { phone, verifiedAt: null, expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        await prisma.otpVerification.update({
          where: { id: existing.id },
          data: { attempts: existing.attempts + 1 },
        });
      } else {
        await prisma.otpVerification.create({
          data: {
            phone,
            otpHash: crypto.createHash('sha256').update(phone + now.toISOString()).digest('hex'),
            expiresAt,
            maxAttempts,
            ipAddress: ip,
          },
        });
      }
    } catch {
      // never let throttle bookkeeping break a login attempt
    }
  }
}

/**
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
        otpHash: crypto.createHash('sha256').update(`${key}:${now.toISOString()}`).digest('hex'),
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

async function clearLoginFailures(key: string, ip: string) {
  try {
    await prisma.otpVerification.updateMany({
      where: { phone: { in: [key, `login-ip:${ip}`] }, verifiedAt: null },
      data: { verifiedAt: new Date() },
    });
  } catch {
    // ignore
  }
}

/**
 * Rejects cross-site form posts. The session cookie is SameSite=Lax already, but
 * this closes the gap for browsers/extensions that send it anyway.
 */
function rejectCrossSite(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin) return null; // same-origin fetch from the app may omit Origin on some browsers
  try {
    const originHost = new URL(origin).host;
    const targetHost = request.headers.get('host');
    if (targetHost && originHost !== targetHost) {
      return forbidden('অনুরোধটি বিশ্বস্ত সাইট থেকে আসেনি। পুনরায় চেষ্টা করুন।');
    }
  } catch {
    return forbidden('অনুরোধটি যাচাই করা যায়নি।');
  }
  return null;
}

type GoogleTokenPayload = { email: string; sub: string; name?: string; aud: string };

/**
 * Validates a Google ID token with Google's tokeninfo endpoint. Signature, expiry
 * and audience are all checked by Google; we only compare the audience when a
 * client id is configured, so dev builds without one still work.
 */
async function verifyGoogleIdToken(token: string, expectedAudience: string): Promise<GoogleTokenPayload | null> {
  try {
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as Partial<GoogleTokenPayload> & { email_verified?: string };
    if (!payload.email || !payload.sub) return null;
    if (payload.email_verified === 'false') return null;
    if (expectedAudience && payload.aud !== expectedAudience) return null;
    return { email: payload.email, sub: payload.sub, name: payload.name, aud: payload.aud || '' };
  } catch {
    return null;
  }
}

async function readSiteContent(): Promise<ContentMap> {
  try {
    const rows = await prisma.siteContent.findMany({ select: { key: true, value: true } });
    const overrides: ContentMap = {};
    for (const row of rows) overrides[row.key] = row.value;
    return resolveContent(overrides);
  } catch {
    return { ...DEFAULT_CONTENT };
  }
}

/** Returns the signed-in user only when they may edit website content. */
async function getContentEditor(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return null;
  return permissionsForRole(user.role.name).includes(PERMISSIONS.CONTENT_EDIT) ? user : null;
}

function getReceivingNumbers() {
  return {
    bkash: process.env.BKASH_RECEIVING_NUMBER || '01681253714',
    nagad: process.env.NAGAD_RECEIVING_NUMBER || '01681253714',
  };
}

/**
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
}

/**
 * Sign-out is the one mutation that stays callable without a CSRF token: a stale
 * token must never be able to keep someone signed in. Clearing the cookies ends
 * the browser session; revoking the row ends it on every device.
 */
async function logout(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await prisma.session.updateMany({
        where: { tokenHash: hashSessionToken(token) },
        data: { revokedAt: new Date() },
      });
    } catch {
      // Clearing the cookies is enough even if the row is already gone.
    }
  }
  const response = NextResponse.json({
    success: true,
    data: { message: 'সফলভাবে লগআউট হয়েছে।' },
  });
  clearSessionCookies(response);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

/**
 * Origin check plus the CSRF double-submit check applied to every mutation in one
 * place. A response means "reject"; null means the handler may run. Anonymous
 * writes (donations, OTP requests) carry no session cookie, so requireCsrf lets
 * them through and the origin check is what protects them.
 */
async function mutationGate(request: NextRequest, path: string) {
  const crossSite = rejectCrossSite(request);
  if (crossSite) return crossSite;
  return requireCsrf(request);
}

// Admin-only routes must never fall back to "the first admin user in the database" —
// that let any anonymous visitor change site data. Callers must be signed in with a
// role that actually holds the permission the route needs.

/**
 * Each admin route names the single capability it needs, so the navigation the panel
 * shows and what the server actually allows can never drift apart.
 */
async function requirePermission(request: NextRequest, permission: Permission) {
  return requireAnyPermission(request, [permission]);
}

type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

/**
 * A refusal is always a ready-to-return response, so handlers can `return error`
 * instead of inventing their own status code and losing the 401/403 distinction.
 */
type PermissionCheck =
  | { user: SessionUser; error: null }
  | { user: null; error: NextResponse };

/** Use when a panel needs read access from more than one kind of role. */
async function requireAnyPermission(
  request: NextRequest,
  allowed: Permission[]
): Promise<PermissionCheck> {
  const user = await getSessionUser(request);
  // 401 for "you are not signed in", 403 for "signed in but not allowed" — the two
  // failures need different fixes (log in vs. ask a super admin), so they must not
  // collapse into one status code the client cannot act on.
  if (!user) return { user: null, error: unauthorized('আগে অ্যাডমিন হিসেবে লগইন করুন।') };
  if (!canAccessAdminPanel(user.role?.name)) {
    return { user: null, error: forbidden('এই কাজটি করার অনুমতি আপনার নেই।') };
  }
  const granted = permissionsForRole(user.role?.name);
  if (!allowed.some((permission) => granted.includes(permission))) {
    return { user: null, error: forbidden('আপনার একাউন্টে এই কাজটি করার অনুমতি নেই। প্রয়োজনে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।') };
  }
  return { user, error: null };
}

function forbidden(message: string) {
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
}

/**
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
}

// ============================================================================
// GET Handlers
// ============================================================================
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';

  // 1. /api/transparency/summary
  if (path === 'transparency/summary') {
    try {
      const [donationsAgg, expensesAgg, projects, pendingCount, verifiedCount, approvedExpensesCount] =
        await Promise.all([
          prisma.donation.aggregate({
            _sum: { amountBdt: true },
            where: { status: 'VERIFIED' },
          }),
          prisma.expense.aggregate({
            _sum: { amountBdt: true },
            where: { status: 'APPROVED' },
          }),
          prisma.donationProject.findMany({
            where: { status: 'ACTIVE', deletedAt: null },
            select: { id: true, name: true, collectedBdt: true },
          }),
          prisma.donation.count({ where: { status: 'PENDING' } }),
          prisma.donation.count({ where: { status: 'VERIFIED' } }),
          prisma.expense.count({ where: { status: 'APPROVED' } }),
        ]);

      const totalVerifiedDonationsBdt = Number(donationsAgg._sum.amountBdt || 0);
      const totalApprovedExpensesBdt = Number(expensesAgg._sum.amountBdt || 0);
      const remainingBalanceBdt = totalVerifiedDonationsBdt - totalApprovedExpensesBdt;

      return NextResponse.json({
        success: true,
        data: {
          totalVerifiedDonationsBdt,
          totalApprovedExpensesBdt,
          remainingBalanceBdt,
          pendingDonationsCount: pendingCount,
          verifiedDonationsCount: verifiedCount,
          approvedExpensesCount,
          receivingNumbers: getReceivingNumbers(),
          monthlyReport: [
            {
              month: 'অক্টোবর ২০২৬',
              donationsBdt: totalVerifiedDonationsBdt,
              expensesBdt: totalApprovedExpensesBdt,
            },
          ],
          projectAllocations: projects.map((p) => ({
            projectId: p.id,
            projectName: p.name,
            verifiedDonationsBdt: Number(p.collectedBdt),
            approvedExpensesBdt: 0,
          })),
        },
      });
    } catch {
      return NextResponse.json({
        success: true,
        data: {
          totalVerifiedDonationsBdt: 0,
          totalApprovedExpensesBdt: 0,
          remainingBalanceBdt: 0,
          pendingDonationsCount: 0,
          verifiedDonationsCount: 0,
          approvedExpensesCount: 0,
          receivingNumbers: getReceivingNumbers(),
          monthlyReport: [],
          projectAllocations: [],
        },
      });
    }
  }

  // 2. /api/transparency/expenses
  if (path === 'transparency/expenses') {
    try {
      const expenses = await prisma.expense.findMany({
        where: { status: 'APPROVED', publicDisclosure: true },
        include: { project: true, evidences: true },
        orderBy: { expenseDate: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: expenses.map((e) => ({
          id: e.id,
          projectName: e.project.name,
          category: e.project.category,
          amountBdt: Number(e.amountBdt),
          expenseDate: e.expenseDate.toISOString().split('T')[0],
          purpose: e.purpose,
          evidence:
            e.evidences && e.evidences.length > 0
              ? { fileName: e.evidences[0].fileName, mimeType: e.evidences[0].mimeType }
              : null,
        })),
      });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  }

  // 3. /api/projects
  if (path === 'projects') {
    try {
      const projects = await prisma.donationProject.findMany({
        where: { status: 'ACTIVE', deletedAt: null },
        orderBy: { createdAt: 'asc' },
      });
      return NextResponse.json({
        success: true,
        data: projects.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          category: p.category,
          imageUrl: p.imageUrl || '/assets/banner.jpg',
          targetAmountBdt: Number(p.targetAmountBdt),
          collectedBdt: Number(p.collectedBdt),
          status: p.status,
        })),
      });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  }

  // 4. /api/projects/:slug
  if (path.startsWith('projects/')) {
    const slug = path.split('/')[1];
    try {
      const p = await prisma.donationProject.findUnique({
        where: { slug },
        include: { updates: true },
      });
      if (!p || p.deletedAt) return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } }, { status: 404 });
      return NextResponse.json({
        success: true,
        data: {
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          category: p.category,
          imageUrl: p.imageUrl || '/assets/banner.jpg',
          targetAmountBdt: Number(p.targetAmountBdt),
          collectedBdt: Number(p.collectedBdt),
          status: p.status,
          updates: p.updates.map((u) => ({
            id: u.id,
            title: u.title,
            content: u.content,
            publishedAt: u.createdAt.toISOString(),
          })),
        },
      });
    } catch {
      return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } }, { status: 404 });
    }
  }

  // 5. /api/blood-donors
  if (path === 'blood-donors') {
    try {
      const donors = await prisma.bloodDonor.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: donors.map((d) => ({
          id: d.id,
          displayName: d.displayName,
          bloodGroup: d.bloodGroup.replace('_POS', '+').replace('_NEG', '-'),
          district: d.district,
          area: d.area,
          contactPhone: d.publicPhoneConsent ? d.contactPhone : null,
          maskedPhone: d.contactPhone.slice(0, 6) + '*****' + d.contactPhone.slice(-2),
          publicPhoneConsent: d.publicPhoneConsent,
          estimatedNextDate: d.estimatedNextDate ? d.estimatedNextDate.toISOString().split('T')[0] : null,
          isAvailable: d.isAvailable,
          medicalDisclaimer: 'রক্তদানের পূর্বে চিকিৎসকের পরামর্শ ও পরীক্ষা আবশ্যক।',
        })),
      });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  }

  // 6. /api/help-requests
  if (path === 'help-requests') {
    try {
      const requests = await prisma.helpRequest.findMany({
        where: { status: 'VERIFIED', publicVisibility: true },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: requests.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          category: r.category,
          district: r.district,
          area: r.area,
          requiredAmountBdt: Number(r.requiredAmountBdt),
          applicantName: r.applicantName,
          status: r.status,
        })),
      });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  }

  // 7. /api/auth/me
  if (path === 'auth/me') {
    const ctx = await getRequestSession(request);
    const user = ctx?.user ?? null;
    const noStore = { 'Cache-Control': 'no-store' };
    if (!user) {
      return NextResponse.json(
        { success: true, data: { user: null, permissions: [], canAccessAdmin: false, csrfToken: null } },
        { headers: noStore }
      );
    }
    const role = user.role.name;
    return NextResponse.json(
      {
        success: true,
        data: {
          user: {
            id: user.id,
            phone: user.phone,
            email: user.email,
            name: user.name,
            role,
            status: user.status,
            createdAt: user.createdAt.toISOString(),
          },
          permissions: permissionsForRole(role),
          canAccessAdmin: canAccessAdminPanel(role),
          // Lets a client that lost the readable cookie recover the token. It is
          // only useful together with the httpOnly session cookie.
          csrfToken: ctx?.session.csrfToken ?? null,
        },
      },
      { headers: noStore }
    );
  }

  // 8. /api/donations/my
  if (path === 'donations/my') {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({
        success: true,
        data: { donations: [], summary: { totalVerifiedBdt: 0, totalPendingBdt: 0, verifiedCount: 0, pendingCount: 0 } },
      });
    }

    try {
      // Only donations submitted while signed in belong to this account. Matching
      // on the typed sender phone would let anyone who registers a stranger's
      // number read that stranger's giving history.
      const donations = await prisma.donation.findMany({
        where: { userId: user.id },
        include: { project: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      });

      let totalVerifiedBdt = 0;
      let totalPendingBdt = 0;
      let verifiedCount = 0;
      let pendingCount = 0;

      const formatted = donations.map((d) => {
        const amt = Number(d.amountBdt);
        if (d.status === 'VERIFIED') {
          totalVerifiedBdt += amt;
          verifiedCount++;
        } else if (d.status === 'PENDING') {
          totalPendingBdt += amt;
          pendingCount++;
        }
        return {
          id: d.id,
          projectName: d.project.name,
          amountBdt: amt,
          provider: d.provider,
          transactionId: d.transactionId,
          status: d.status,
          isDailySadaqah: false,
          createdAt: d.createdAt.toISOString(),
        };
      });

      return NextResponse.json({
        success: true,
        data: {
          donations: formatted,
          summary: { totalVerifiedBdt, totalPendingBdt, verifiedCount, pendingCount },
        },
      });
    } catch {
      return NextResponse.json({
        success: true,
        data: { donations: [], summary: { totalVerifiedBdt: 0, totalPendingBdt: 0, verifiedCount: 0, pendingCount: 0 } },
      });
    }
  }

  // 9. /api/daily-sadaqah/me
if (path === 'daily-sadaqah/me') {
    // Signed-out visitors still get a usable preview of the reminder card.
    const defaultPreference = {
      id: 'pref_default',
      projectId: '',
      amountBdt: 10,
      enabled: true,
      reminderTime: '09:00',
      currentStreak: 0,
    };

    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({
        success: true,
        data: {
          preference: defaultPreference,
          verifiedDailyContributionsBdt: 0,
          notice: 'দৈনিক সাদাকা রিমাইন্ডার সক্রিয় রয়েছে। কোনো স্বয়ংক্রিয় টাকা কাটা হবে না।',
        },
      });
    }

    try {
      const pref = await prisma.dailySadaqahPreference.findUnique({ where: { userId: user.id } });
      const fallbackProject = pref
        ? null
        : await prisma.donationProject.findFirst({
            where: { deletedAt: null },
            orderBy: { createdAt: 'asc' },
            select: { id: true },
          });

      return NextResponse.json({
        success: true,
        data: {
          preference: {
            id: pref?.id ?? defaultPreference.id,
            projectId: pref?.projectId ?? fallbackProject?.id ?? '',
            amountBdt: pref ? Number(pref.amountBdt) : defaultPreference.amountBdt,
            enabled: pref?.enabled ?? defaultPreference.enabled,
            reminderTime: pref?.reminderTime ?? defaultPreference.reminderTime,
            currentStreak: pref?.currentStreak ?? defaultPreference.currentStreak,
          },
          verifiedDailyContributionsBdt: 0,
          notice: 'দৈনিক সাদাকার সেটিংস এখান থেকে বদলাতে পারেন। এটি শুধু নিয়ত ও রিমাইন্ডারের জন্য — কোনো টাকা স্বয়ংক্রিয়ভাবে কাটা হবে না।',
        },
      });
    } catch {
      return NextResponse.json({
        success: true,
        data: {
          preference: defaultPreference,
          verifiedDailyContributionsBdt: 0,
          notice: 'দৈনিক সাদাকা রিমাইন্ডার সক্রিয় রয়েছে।',
        },
      });
    }
  }


  // 10. /api/blood-donors/me
  if (path === 'blood-donors/me') {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: true, data: null });
    try {
      const donor = await prisma.bloodDonor.findUnique({ where: { userId: user.id } });
      if (!donor) return NextResponse.json({ success: true, data: null });
      return NextResponse.json({
        success: true,
        data: {
          id: donor.id,
          displayName: donor.displayName,
          bloodGroup: donor.bloodGroup.replace('_POS', '+').replace('_NEG', '-'),
          district: donor.district,
          area: donor.area,
          contactPhone: donor.contactPhone,
          publicPhoneConsent: donor.publicPhoneConsent,
          lastDonationDate: donor.lastDonationDate
            ? donor.lastDonationDate.toISOString().split('T')[0]
            : undefined,
          estimatedNextDate: donor.estimatedNextDate
            ? donor.estimatedNextDate.toISOString().split('T')[0]
            : undefined,
          isAvailable: donor.isAvailable,
        },
      });
    } catch {
      return NextResponse.json({ success: true, data: null });
    }
  }

  // 11. /api/help-requests/my
  if (path === 'help-requests/my') {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: true, data: [] });
    try {
      const reqs = await prisma.helpRequest.findMany({
        where: { applicantId: user.id },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: reqs.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          district: r.district,
          area: r.area,
          requiredAmountBdt: Number(r.requiredAmountBdt),
          status: r.status,
          publicVisibility: r.publicVisibility,
          adminNotes: r.adminNotes || undefined,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  }

// --------------------------------------------------------------------------
  // Admin Read Endpoints — each one names the permission it needs, so a panel can
  // only ever load data its role was actually granted.
  // --------------------------------------------------------------------------
  // 12. /api/admin/donations
  if (path === 'admin/donations') {
    const { error } = await requirePermission(request, PERMISSIONS.DONATION_REVIEW);
    if (error) return error;

    try {
      const donations = await prisma.donation.findMany({
        include: { project: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: donations.map((d) => ({
          id: d.id,
          projectName: d.project.name,
          senderPhone: d.senderPhone,
          donorName: d.donorName || 'সম্মানিত দাতা',
          amountBdt: Number(d.amountBdt),
          provider: d.provider,
          transactionId: d.transactionId,
          status: d.status,
          isDailySadaqah: false,
          createdAt: d.createdAt.toISOString(),
        })),
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // 13. /api/admin/expenses
  if (path === 'admin/expenses') {
    const { error } = await requireAnyPermission(request, [
      PERMISSIONS.EXPENSE_MANAGE,
      PERMISSIONS.DONATION_REVIEW,
    ]);
    if (error) return error;

    try {
      const expenses = await prisma.expense.findMany({
        include: { project: { select: { name: true } } },
        orderBy: { expenseDate: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: expenses.map((e) => ({
          id: e.id,
          projectId: e.projectId,
          projectName: e.project.name,
          category: e.category,
          amountBdt: Number(e.amountBdt),
          expenseDate: e.expenseDate.toISOString().split('T')[0],
          purpose: e.purpose,
          recipientRef: e.recipientRef || undefined,
          publicDisclosure: e.publicDisclosure,
          status: e.status,
          createdAt: e.createdAt.toISOString(),
        })),
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // 14. /api/admin/help-requests
  if (path === 'admin/help-requests') {
    const { error } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
    if (error) return error;

    try {
      const helpRequests = await prisma.helpRequest.findMany({
        include: { documents: true },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: helpRequests.map((r) => ({
          id: r.id,
          applicantId: r.applicantId,
          title: r.title,
          description: r.description,
          category: r.category,
          district: r.district,
          area: r.area,
          requiredAmountBdt: Number(r.requiredAmountBdt),
          applicantName: r.applicantName,
          applicantPhone: r.applicantPhone,
          status: r.status,
          publicVisibility: r.publicVisibility,
          adminNotes: r.adminNotes || undefined,
          documents: r.documents.map((d) => ({
            id: d.id,
            fileName: d.fileName,
            mimeType: d.mimeType,
            isPrivate: d.isPrivate,
          })),
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // 15. /api/admin/blood-donors
  if (path === 'admin/blood-donors') {
    const { error } = await requirePermission(request, PERMISSIONS.BLOOD_DONOR_MANAGE);
    if (error) return error;

    try {
      const donors = await prisma.bloodDonor.findMany({ orderBy: { createdAt: 'desc' } });
      return NextResponse.json({
        success: true,
        data: donors.map((d) => ({
          id: d.id,
          displayName: d.displayName,
          bloodGroup: d.bloodGroup.replace('_POS', '+').replace('_NEG', '-'),
          district: d.district,
          area: d.area,
          contactPhone: d.contactPhone,
          publicPhoneConsent: d.publicPhoneConsent,
          isAvailable: d.isAvailable,
          isActive: d.isActive,
          createdAt: d.createdAt.toISOString(),
        })),
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

// 16. /api/admin/audit-logs
  if (path === 'admin/audit-logs') {
    const { error } = await requirePermission(request, PERMISSIONS.AUDIT_VIEW);
    if (error) return error;

    try {
      const logs = await prisma.auditLog.findMany({ take: 50, orderBy: { createdAt: 'desc' } });
      return NextResponse.json({
        success: true,
        data: logs.map((l) => ({
          id: l.id,
          actorId: l.actorId,
          action: l.action,
          entityType: l.entityType,
          entityId: l.entityId,
          createdAt: l.createdAt.toISOString(),
        })),
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // 17. /api/admin/projects — the project manager and the expense form both need it
  if (path === 'admin/projects') {
    const { error } = await requireAnyPermission(request, [
      PERMISSIONS.PROJECT_MANAGE,
      PERMISSIONS.EXPENSE_MANAGE,
    ]);
    if (error) return error;

    try {
      const projects = await prisma.donationProject.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({
        success: true,
        data: projects.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          category: p.category,
          imageUrl: p.imageUrl || '/assets/banner.jpg',
          targetAmountBdt: Number(p.targetAmountBdt),
          collectedBdt: Number(p.collectedBdt),
          status: p.status,
        })),
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // 18. /api/site-content — public website text, edited from the admin panel
  if (path === 'site-content') {
    return NextResponse.json({ success: true, data: await readSiteContent() });
  }

  // 19. /api/admin/site-content
  if (path === 'admin/site-content') {
    const editor = await getContentEditor(request);
    if (!editor) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');

    return NextResponse.json({ success: true, data: { content: await readSiteContent() } });
  }

  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: `Route GET /api/${path} not found` } },
    { status: 404 }
  );
}

// ============================================================================
// POST Handlers
// ============================================================================
export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';
  const body = await request.json().catch(() => ({}));

  // Signing out is the one mutation that must work with an expired session/CSRF
  // token, otherwise a user could get stuck signed in on a shared device.
  if (path === 'auth/logout') return logout(request);

  // One origin + CSRF gate for every mutation below.
  const gate = await mutationGate(request, path);
  if (gate) return gate;

// --------------------------------------------------------------------------
  // Public & User Donation Submit
  // --------------------------------------------------------------------------
  if (path === 'donations') {
    const requestedProject = cleanText(body.projectId, 64);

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
      // Older links carry a fixed project id (proj_medical …). Resolve whatever the
      // donor sent to a real, visible project so a genuine payment is never lost
      // just because a project was renamed or archived.
      const project =
        (requestedProject
          ? await prisma.donationProject.findFirst({
              where: {
                deletedAt: null,
                OR: [{ id: requestedProject }, { slug: requestedProject }],
              },
              select: { id: true },
            })
          : null) ??
        (await prisma.donationProject.findFirst({
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        }));

      if (!project) {
        return badRequest('বর্তমানে কোনো প্রকল্প চালু নেই, তাই দান জমা নেওয়া যাচ্ছে না।', 404);
      }

      const existing = await prisma.donation.findUnique({ where: { transactionId } });
      if (existing) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'DUPLICATE_TRANSACTION',
              message: 'এই Transaction ID (TrxID) ইতিপূর্বে জমা দেওয়া হয়েছে।',
            },
          },
          { status: 409 }
        );
      }

      const currentUser = await getSessionUser(request);

      const donation = await prisma.donation.create({
        data: {
          projectId: project.id,
          userId: currentUser?.id ?? null,
          amountBdt,
          provider,
          senderPhone: phone.e164,
          transactionId,
          donorName: cleanText(body.donorName, 80) || currentUser?.name || 'সম্মানিত দাতা',
          message: cleanMultiline(body.message, 300) || null,
          isAnonymous: Boolean(body.isAnonymous),
          status: 'PENDING',
        },
      });

      return NextResponse.json({
        success: true,
        data: {
          message:
            'আলহামদুলিল্লাহ! আপনার দানের তথ্য সফলভাবে জমা হয়েছে। অ্যাডমিন ভেরিফিকেশন সম্পন্ন হলে তহবিলে যুক্ত হবে।',
          donation: { id: donation.id },
        },
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'দান সংরক্ষণে সমস্যা হয়েছে।';
      return NextResponse.json({ success: false, error: { message: msg } }, { status: 500 });
    }
  }

// --------------------------------------------------------------------------
  // Authentication: Phone/Email + Secret PIN/Password Login
  // --------------------------------------------------------------------------
  if (path === 'auth/login-password' || path === 'auth/login-pin') {
    const rawIdentifier = cleanText(body.identifier ?? body.phone ?? body.email ?? '', 254);
    const secret = readSecret(body.password ?? body.pin, { min: 4, label: 'পিন/পাসওয়ার্ড' });
    if (!rawIdentifier) return badRequest('মোবাইল নম্বর বা ইমেইল দিন।');
    if (!secret.ok) return badRequest(secret.error);

    // Either a BD mobile number or an e-mail address may be typed.
    const phone = parseBdPhone(rawIdentifier);
    const email = phone ? null : parseEmail(rawIdentifier);
    if (!phone && !email) {
      return badRequest('সঠিক মোবাইল নম্বর (017XXXXXXXX) অথবা ইমেইল দিন।');
    }

    const ip = clientIp(request);
    const throttleKey = `login:${phone ? phone.local : email}`;

    try {
      if (await isRateLimited(throttleKey, MAX_LOGIN_ATTEMPTS, LOGIN_WINDOW_MS)) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'TOO_MANY_ATTEMPTS',
              message: 'অনেকবার ভুল পিন দেওয়া হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
            },
          },
          { status: 429 }
        );
      }

      const user = await prisma.user.findFirst({
        where: {
          deletedAt: null,
          OR: phone ? [{ phone: phone.local }, { phone: phone.e164 }] : [{ email: email as string }],
        },
        include: { role: true },
      });

      // Always run a real hash comparison, so the reply time cannot reveal whether
      // the phone number exists.
      const storedHash = user?.passwordHash ?? (await getDecoyHash());
      const isValid = await verifySecret(secret.value, storedHash);

      if (!user || !isValid) {
        await recordLoginFailure(throttleKey, ip);
        return NextResponse.json(
          {
            success: false,
            error: { code: 'INVALID_CREDENTIALS', message: 'মোবাইল নম্বর বা পিন সঠিক নয়।' },
          },
          { status: 401 }
        );
      }

      if (user.status !== 'ACTIVE') {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'ACCOUNT_INACTIVE',
              message: 'আপনার একাউন্টটি বর্তমানে নিষ্ক্রিয়। সহায়তার জন্য যোগাযোগ করুন।',
            },
          },
          { status: 403 }
        );
      }

      // A successful sign-in quietly upgrades a legacy fast hash to scrypt.
      if (user.passwordHash && needsRehash(user.passwordHash)) {
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: await hashSecret(secret.value) },
        });
      }

      const response = NextResponse.json({
        success: true,
        data: {
          user: {
            id: user.id,
            phone: user.phone,
            email: user.email,
            name: user.name,
            role: user.role.name,
          },
          permissions: permissionsForRole(user.role.name),
        },
      });

      return await createSessionForUser(user, response);
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

// --------------------------------------------------------------------------
  // Authentication: Sign Up with Phone + Secret PIN
  // --------------------------------------------------------------------------
  if (path === 'auth/register-pin') {
    const phone = parseBdPhone(body.phone);
    const secret = readSecret(body.pin ?? body.password, { min: 4, label: 'পিন' });
    const name = cleanText(body.name, 80);
    const email = body.email === undefined || body.email === '' ? null : parseEmail(body.email);

    if (!phone) return badRequest('সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
    if (!secret.ok) return badRequest(secret.error);
    if (body.email && !email) return badRequest('সঠিক ইমেইল ঠিকানা দিন।');
    if (email && (await prisma.user.findUnique({ where: { email } }))) {
      return NextResponse.json(
        { success: false, error: { code: 'EMAIL_TAKEN', message: 'এই ইমেইল দিয়ে ইতিমধ্যে একাউন্ট রয়েছে।' } },
        { status: 409 }
      );
    }

    const ip = clientIp(request);
    if (await isRateLimited(`register-ip:${ip}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'TOO_MANY_ATTEMPTS', message: 'অনেকবার চেষ্টা করা হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করুন।' },
        },
        { status: 429 }
      );
    }

    try {
      const existing = await prisma.user.findFirst({
        where: { OR: [{ phone: phone.local }, { phone: phone.e164 }], deletedAt: null },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'PHONE_TAKEN',
              message: 'এই মোবাইল নম্বর দিয়ে ইতিমধ্যে একাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন।',
            },
          },
          { status: 409 }
        );
      }

      let userRole = await prisma.role.findUnique({ where: { name: 'USER' } });
      if (!userRole) {
        userRole = await prisma.role.create({ data: { name: 'USER', description: 'Regular User' } });
      }

      const newUser = await prisma.user.create({
        data: {
          phone: phone.local,
          email,
          name: name || 'সম্মানিত সদস্য',
          passwordHash: await hashSecret(secret.value),
          roleId: userRole.id,
          status: 'ACTIVE',
        },
        include: { role: true },
      });

      const response = NextResponse.json({
        success: true,
        data: {
          user: {
            id: newUser.id,
            phone: newUser.phone,
            email: newUser.email,
            name: newUser.name,
            role: newUser.role.name,
          },
          permissions: permissionsForRole(newUser.role.name),
        },
      });

      return await createSessionForUser(newUser, response);
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

// --------------------------------------------------------------------------
  // Authentication: 1-Click Google Sign-In
  // --------------------------------------------------------------------------
  if (path === 'auth/google') {
    const credential = typeof body.credential === 'string' ? body.credential : '';
    if (!credential) return badRequest('গুগল ক্রেডেনশিয়াল পাওয়া যায়নি।');

    // The token is verified by Google itself; a client-sent email is never trusted,
    // otherwise anyone could sign in as any address they type.
    const audience = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
    const profile = await verifyGoogleIdToken(credential, audience);
    if (!profile) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'INVALID_GOOGLE_TOKEN', message: 'গুগল লগইন যাচাই করা যায়নি। আবার চেষ্টা করুন।' },
        },
        { status: 401 }
      );
    }

    const email = parseEmail(profile.email);
    if (!email) return badRequest('গুগল একাউন্টের ইমেইলটি ব্যবহারযোগ্য নয়।');

    try {
      let user = await prisma.user.findFirst({
        where: { OR: [{ googleId: profile.sub }, { email }], deletedAt: null },
        include: { role: true },
      });

      if (user && user.status !== 'ACTIVE') {
        return NextResponse.json(
          {
            success: false,
            error: { code: 'ACCOUNT_INACTIVE', message: 'আপনার একাউন্টটি বর্তমানে নিষ্ক্রিয়।' },
          },
          { status: 403 }
        );
      }

      if (!user) {
        const userRole =
          (await prisma.role.findUnique({ where: { name: 'USER' } })) ??
          (await prisma.role.create({ data: { name: 'USER', description: 'Regular User' } }));

        // Phone is required and unique in the schema, so Google accounts get a
        // deterministic placeholder they can later replace from the account page.
        user = await prisma.user.create({
          data: {
            email,
            googleId: profile.sub,
            name: cleanText(profile.name, 80) || 'গুগল ব্যবহারকারী',
            phone: `g_${profile.sub.slice(-18)}`,
            roleId: userRole.id,
            status: 'ACTIVE',
          },
          include: { role: true },
        });
      } else if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { googleId: profile.sub, email: user.email || email },
          include: { role: true },
        });
      }

      const response = NextResponse.json({
        success: true,
        data: {
          user: {
            id: user.id,
            phone: user.phone,
            email: user.email,
            name: user.name,
            role: user.role.name,
          },
          permissions: permissionsForRole(user.role.name),
        },
      });

      return await createSessionForUser(user, response);
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Legacy OTP compatibility fallback (PIN sign-in replaced OTP)
  // --------------------------------------------------------------------------
  if (path === 'auth/request-otp') {
    return NextResponse.json({
      success: true,
      data: { message: 'দয়া করে সরাসরি আপনার গোপন পিন দিয়ে লগইন করুন।' },
    });
  }

  if (path === 'auth/verify-otp') {
    return NextResponse.json(
      {
        success: false,
        error: { message: 'ওটিপি পদ্ধতি হালনাগাদ করা হয়েছে। সরাসরি মোবাইল ও পিন দিয়ে প্রবেশ করুন।' },
      },
      { status: 400 }
    );
  }

// --------------------------------------------------------------------------
  // Change PIN / Password (signed-in accounts only)
  // --------------------------------------------------------------------------
  if (path === 'auth/change-password' || path === 'auth/change-pin') {
    const user = await getSessionUser(request);
    if (!user) return unauthorized('আগে লগইন করুন।');

    if (await isRateLimited(`password-change:${user.id}`, 10, 15 * 60_000)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'RATE_LIMITED', message: 'অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।' },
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

    if (!(await verifySecret(currentCheck.value, user.passwordHash))) {
      return unauthorized('বর্তমান পাসওয়ার্ড/পিন সঠিক নয়।');
    }

    if (currentCheck.value === nextCheck.value) {
      return badRequest('নতুন পাসওয়ার্ড/পিন আগেরটির মতো হতে পারবে না।');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashSecret(nextCheck.value) },
    });

    // Sign out every other device: a cookie stolen before the change must die
    // together with the old password, while the current device stays signed in.
    const rawToken = request.cookies.get(SESSION_COOKIE)?.value;
    await prisma.session.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(rawToken ? { tokenHash: { not: hashSessionToken(rawToken) } } : {}),
      },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog
      .create({
        data: {
          actorId: user.id,
          action: 'PASSWORD_CHANGED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: clientIp(request),
        },
      })
      .catch(() => undefined);

    return NextResponse.json({
      success: true,
      data: {
        message: 'পাসওয়ার্ড/পিন সফলভাবে পরিবর্তন হয়েছে। অন্য সব ডিভাইস থেকে লগআউট করা হয়েছে।',
      },
    });
  }

// --------------------------------------------------------------------------
  // Blood Donor Registration / Update
  // --------------------------------------------------------------------------
  if (path === 'blood-donors') {
    const user = await getSessionUser(request);
    if (!user) return unauthorized('রক্তদাতা হিসেবে নিবন্ধনের আগে লগইন করুন।');

    const displayName = cleanText(body.displayName, 80);
    const district = cleanText(body.district, 60);
    const area = cleanText(body.area, 80);
    const phone = parseBdPhone(body.contactPhone);

    // The form sends 'A+', older clients sent 'A_POS' — both end up in the enum.
    const groupInput = typeof body.bloodGroup === 'string' ? body.bloodGroup.trim().toUpperCase() : '';
    const displayGroup = groupInput.replace('_POS', '+').replace('_NEG', '-');
    const bloodGroup = BLOOD_GROUPS[displayGroup as keyof typeof BLOOD_GROUPS];

    if (!displayName) return badRequest('আপনার নাম লিখুন।');
    if (!bloodGroup) return badRequest('রক্তের গ্রুপ নির্বাচন করুন।');
    if (!district) return badRequest('জেলা লিখুন।');
    if (!area) return badRequest('এলাকা লিখুন।');
    if (!phone) return badRequest('সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');

    let lastDonationDate: Date | null = null;
    if (body.lastDonationDate) {
      lastDonationDate = parseIsoDate(body.lastDonationDate);
      if (!lastDonationDate) return badRequest('শেষ রক্তদানের তারিখ সঠিকভাবে দিন (YYYY-MM-DD)।');
    }

    // Whole blood can usually be donated again after 90 days; the date is only a
    // private scheduling aid, never shown to the public.
    const estimatedNextDate = lastDonationDate
      ? new Date(lastDonationDate.getTime() + 90 * 24 * 60 * 60 * 1000)
      : null;

    try {
      const data = {
        displayName,
        bloodGroup,
        district,
        area,
        contactPhone: phone.e164,
        publicPhoneConsent: Boolean(body.publicPhoneConsent),
        lastDonationDate,
        estimatedNextDate,
        isAvailable: typeof body.isAvailable === 'boolean' ? body.isAvailable : true,
        isActive: true,
      };

      const donor = await prisma.bloodDonor.upsert({
        where: { userId: user.id },
        update: data,
        create: { userId: user.id, ...data },
      });

      return NextResponse.json({
        success: true,
        data: {
          message: 'রক্তদাতা হিসেবে আপনার তথ্য সফলভাবে সংরক্ষণ হয়েছে। ধন্যবাদ!',
          id: donor.id,
          displayName: donor.displayName,
          bloodGroup: displayGroup,
          district: donor.district,
          area: donor.area,
          contactPhone: donor.contactPhone,
          publicPhoneConsent: donor.publicPhoneConsent,
          lastDonationDate: lastDonationDate ? lastDonationDate.toISOString().split('T')[0] : undefined,
          estimatedNextDate: estimatedNextDate ? estimatedNextDate.toISOString().split('T')[0] : undefined,
          isAvailable: donor.isAvailable,
        },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

// --------------------------------------------------------------------------
  // Help Request Submit
  // --------------------------------------------------------------------------
  if (path === 'help-requests') {
    const user = await getSessionUser(request);
    if (!user) return unauthorized('সাহায্যের আবেদন জমা দিতে আগে লগইন করুন।');

    const title = cleanText(body.title, 120);
    const description = cleanMultiline(body.description, 2000);
    const applicantName = cleanText(body.applicantName, 80);
    const applicantPhone = parseBdPhone(body.applicantPhone);
    const requiredAmountBdt = parseBdtAmount(body.requiredAmountBdt, { min: 100, max: 10_000_000 });

    if (title.length < 5) return badRequest('আবেদনের শিরোনাম কমপক্ষে ৫ অক্ষরের হতে হবে।');
    if (description.length < 20) return badRequest('আবেদনের বিবরণ কমপক্ষে ২০ অক্ষরের হতে হবে।');
    if (!requiredAmountBdt) {
      return badRequest('প্রয়োজনীয় পরিমাণ ৳১০০ থেকে ৳১,০০,০০,০০০ এর মধ্যে পূর্ণসংখ্যায় দিন।');
    }
    if (!applicantName) return badRequest('আবেদনকারীর নাম লিখুন।');
    if (!applicantPhone) return badRequest('সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');

    const categoryInput = typeof body.category === 'string' ? body.category.trim().toUpperCase() : '';
    const category: HelpCategoryValue = HELP_CATEGORIES.includes(categoryInput as HelpCategoryValue)
      ? (categoryInput as HelpCategoryValue)
      : 'OTHER';

    try {
      // A single account may not flood the review queue with applications.
      if (await isRateLimited(`help-request:${user.id}`, 5, 24 * 60 * 60 * 1000)) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: 'RATE_LIMITED',
              message: 'আপনি ইতিমধ্যে কয়েকটি আবেদন জমা দিয়েছেন। ২৪ ঘণ্টা পর আবার চেষ্টা করুন।',
            },
          },
          { status: 429 }
        );
      }

      const helpRequest = await prisma.helpRequest.create({
        data: {
          applicantId: user.id,
          title,
          description,
          category,
          district: cleanText(body.district, 60) || 'ঢাকা',
          area: cleanText(body.area, 80) || 'সদর',
          requiredAmountBdt,
          applicantName,
          applicantPhone: applicantPhone.e164,
          status: 'PENDING',
          // An application stays private until a human reviewer approves it.
          publicVisibility: false,
        },
      });

      return NextResponse.json({
        success: true,
        data: {
          message: 'আপনার সাহায্যের আবেদন জমা হয়েছে। অ্যাডমিন টিম যাচাই করে এটি অনুমোদন করবেন।',
          helpRequest: {
            id: helpRequest.id,
            title: helpRequest.title,
            category: helpRequest.category,
            district: helpRequest.district,
            area: helpRequest.area,
            requiredAmountBdt: Number(helpRequest.requiredAmountBdt),
            status: helpRequest.status,
            publicVisibility: helpRequest.publicVisibility,
            createdAt: helpRequest.createdAt.toISOString(),
          },
        },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

// --------------------------------------------------------------------------
  // Daily Sadaqah Preference Update
  // --------------------------------------------------------------------------
  if (path === 'daily-sadaqah/me') {
    const user = await getSessionUser(request);
    if (!user) return unauthorized('দৈনিক সাদাকার সেটিংস সংরক্ষণ করতে আগে লগইন করুন।');

    const amountBdt = parseBdtAmount(body.amountBdt ?? 10, { min: 1, max: 100_000 });
    if (!amountBdt) {
      return badRequest('দৈনিক পরিমাণ ৳১ থেকে ৳১,০০,০০০ এর মধ্যে পূর্ণসংখ্যায় দিন।');
    }

    const rawTime = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '';
    if (rawTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime)) {
      return badRequest('রিমাইন্ডারের সময় ২৪ ঘণ্টার ফরম্যাটে দিন (যেমন: 09:00)।');
    }
    const reminderTime = rawTime || '09:00';
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : true;

    try {
      // projectId is a real foreign key, so the preference always points at an
      // existing project — a stale id from an old browser never breaks saving.
      const requested = cleanText(body.projectId, 64);
      const project =
        (requested
          ? await prisma.donationProject.findFirst({
              where: { deletedAt: null, OR: [{ id: requested }, { slug: requested }] },
              select: { id: true },
            })
          : null) ??
        (await prisma.donationProject.findFirst({
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        }));

      if (!project) {
        return badRequest('বর্তমানে কোনো প্রকল্প নেই, তাই সেটিংস সংরক্ষণ করা যাচ্ছে না।', 404);
      }

      const pref = await prisma.dailySadaqahPreference.upsert({
        where: { userId: user.id },
        update: { projectId: project.id, amountBdt, enabled, reminderTime },
        create: { userId: user.id, projectId: project.id, amountBdt, enabled, reminderTime },
      });

      return NextResponse.json({
        success: true,
        data: {
          message: 'দৈনিক সাদাকা সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
          preference: {
            id: pref.id,
            projectId: pref.projectId,
            amountBdt: Number(pref.amountBdt),
            enabled: pref.enabled,
            reminderTime: pref.reminderTime,
            currentStreak: pref.currentStreak,
          },
        },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  if (path.startsWith('admin/donations/') && path.endsWith('/approve')) {
    const id = path.split('/')[2];
    try {
      const donation = await prisma.donation.findUnique({ where: { id } });
      if (!donation) return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'দান পাওয়া যায়নি।' } }, { status: 404 });

      const { user: approveAdmin, error: approveError } = await requirePermission(request, PERMISSIONS.DONATION_REVIEW);
      if (!approveAdmin) return approveError;

      await prisma.$transaction([
        prisma.donation.update({
          where: { id },
          data: { status: 'VERIFIED' },
        }),
        prisma.donationProject.update({
          where: { id: donation.projectId },
          data: { collectedBdt: { increment: donation.amountBdt } },
        }),
        prisma.auditLog.create({
          data: {
            actorId: approveAdmin.id,
            action: 'DONATION_VERIFIED',
            entityType: 'Donation',
            entityId: id,
            metadata: { amountBdt: Number(donation.amountBdt), trx: donation.transactionId },
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        data: { message: `দান ট্রানজেকশন (${donation.transactionId}) সফলভাবে অনুমোদিত ও তহবিলে যুক্ত হয়েছে।` },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Reject Donation
  // --------------------------------------------------------------------------
  if (path.startsWith('admin/donations/') && path.endsWith('/reject')) {
    const id = path.split('/')[2];
    try {
      const donation = await prisma.donation.findUnique({ where: { id } });
      if (!donation) return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'দান পাওয়া যায়নি।' } }, { status: 404 });

      const { user: rejectAdmin, error: rejectError } = await requirePermission(request, PERMISSIONS.DONATION_REVIEW);
      if (!rejectAdmin) return rejectError;

      await prisma.$transaction([
        prisma.donation.update({
          where: { id },
          data: { status: 'REJECTED' },
        }),
        prisma.auditLog.create({
          data: {
            actorId: rejectAdmin.id,
            action: 'DONATION_REJECTED',
            entityType: 'Donation',
            entityId: id,
            metadata: { notes: body.notes || 'বাতিল করা হয়েছে' },
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        data: { message: `দান ট্রানজেকশন (${donation.transactionId}) বাতিল (Rejected) করা হয়েছে।` },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Create Expense
  // --------------------------------------------------------------------------
  if (path === 'admin/expenses') {
    const { projectId, category, amountBdt, expenseDate, purpose, recipientRef, status, publicDisclosure } = body;
    if (!projectId || !amountBdt || !purpose) {
      return NextResponse.json({ success: false, error: { message: 'খরচের বিবরণ ও পরিমাণ দিন।' } }, { status: 400 });
    }

    try {
      const { user: expenseAdmin, error: expenseError } = await requireAnyPermission(request, [
        PERMISSIONS.EXPENSE_MANAGE,
        PERMISSIONS.PROJECT_MANAGE,
      ]);
      if (!expenseAdmin) return expenseError;

      const exp = await prisma.expense.create({
        data: {
          projectId,
          category: (category || 'GENERAL') as any,
          amountBdt: Number(amountBdt),
          expenseDate: new Date(expenseDate || Date.now()),
          purpose,
          recipientRef: recipientRef || null,
          status: (status || 'APPROVED') as any,
          publicDisclosure: typeof publicDisclosure === 'boolean' ? publicDisclosure : true,
          createdById: expenseAdmin.id,
          approvedById: expenseAdmin.id,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: expenseAdmin.id,
          action: 'EXPENSE_RECORDED',
          entityType: 'Expense',
          entityId: exp.id,
          metadata: { amountBdt: Number(amountBdt), purpose },
        },
      });

      return NextResponse.json({
        success: true,
        data: { message: 'নতুন খরচের রেকর্ড সফলভাবে যুক্ত হয়েছে।', id: exp.id },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Approve Help Request
  // --------------------------------------------------------------------------
  if (path.startsWith('admin/help-requests/') && path.endsWith('/approve')) {
    const id = path.split('/')[2];
    try {
      const { user: reviewAdmin, error: reviewError } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!reviewAdmin) return reviewError;
      const updated = await prisma.helpRequest.update({
        where: { id },
        data: {
          status: 'VERIFIED',
          publicVisibility: true,
          adminNotes: body.adminNotes || null,
          reviewedById: reviewAdmin.id,
          reviewedAt: new Date(),
        },
      });
      return NextResponse.json({
        success: true,
        data: { message: 'আবেদনটি সফলভাবে অনুমোদিত হয়েছে এবং জনসমক্ষে প্রকাশ পেয়েছে।', data: updated },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Reject Help Request
  // --------------------------------------------------------------------------
  if (path.startsWith('admin/help-requests/') && path.endsWith('/reject')) {
    const id = path.split('/')[2];
    try {
      const { user: reviewAdmin, error: reviewError } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!reviewAdmin) return reviewError;
      const updated = await prisma.helpRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          publicVisibility: false,
          adminNotes: body.adminNotes || null,
          reviewedById: reviewAdmin.id,
          reviewedAt: new Date(),
        },
      });
      return NextResponse.json({
        success: true,
        data: { message: 'আবেদনটি বাতিল করা হয়েছে।', data: updated },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Create / Update Welfare Project
  // --------------------------------------------------------------------------
  if (path === 'admin/projects') {
    const { user, error } = await requireAnyPermission(request, [PERMISSIONS.PROJECT_MANAGE]);
    if (!user) return error;

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!name) {
      return NextResponse.json({ success: false, error: { message: 'প্রকল্পের নাম লিখুন।' } }, { status: 400 });
    }

    const category = typeof body.category === 'string' && body.category ? body.category : 'GENERAL_SADAQAH';
    const status = typeof body.status === 'string' && body.status ? body.status : 'ACTIVE';
    const targetAmountBdt = Number(body.targetAmountBdt) || 0;

    try {
      const id = typeof body.id === 'string' ? body.id : '';
      const existing = id ? await prisma.donationProject.findUnique({ where: { id } }) : null;

      // A unique, human-readable slug is generated once and then kept stable so that
      // existing links (and the donation history attached to this project) keep working.
      let slug = existing?.slug || '';
      if (!slug) {
        const base =
          (typeof body.slug === 'string' && body.slug.trim()) ||
          `${category.toLowerCase()}-${Date.now().toString(36)}`;
        const cleanBase = base
          .toLowerCase()
          .replace(/[^a-z0-9\u0980-\u09FF]+/g, '-')
          .replace(/^-+|-+$/g, '') || `project-${Date.now().toString(36)}`;
        slug = cleanBase;
        let suffix = 1;
        while (await prisma.donationProject.findUnique({ where: { slug } })) {
          slug = `${cleanBase}-${++suffix}`;
        }
      }

      const data = {
        name,
        slug,
        description,
        category: category as any,
        status: status as any,
        targetAmountBdt,
        imageUrl:
          typeof body.imageUrl === 'string' && body.imageUrl.trim()
            ? body.imageUrl.trim()
            : existing?.imageUrl || '/assets/banner.jpg',
      };

      const saved = existing
        ? await prisma.donationProject.update({ where: { id: existing.id }, data })
        : await prisma.donationProject.create({ data });

      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: existing ? 'PROJECT_UPDATED' : 'PROJECT_CREATED',
          entityType: 'DonationProject',
          entityId: saved.id,
          metadata: { name, category, status, targetAmountBdt },
        },
      });

      return NextResponse.json({
        success: true,
        data: {
          message: existing ? 'প্রকল্পের তথ্য সফলভাবে হালনাগাদ হয়েছে।' : 'নতুন কল্যাণমূলক প্রকল্প সফলভাবে যোগ হয়েছে।',
          id: saved.id,
        },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Delete Welfare Project
  // --------------------------------------------------------------------------
  if (path === 'admin/projects/delete') {
    const { user, error } = await requireAnyPermission(request, [PERMISSIONS.PROJECT_MANAGE]);
    if (!user) return error;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) {
      return NextResponse.json({ success: false, error: { message: 'প্রকল্প নির্বাচন করুন।' } }, { status: 400 });
    }

    try {
      const [donationCount, expenseCount] = await Promise.all([
        prisma.donation.count({ where: { projectId: id } }),
        prisma.expense.count({ where: { projectId: id } }),
      ]);

      // Money records must never disappear silently, so a project that already has
      // donations or expenses is archived (hidden from the site) instead of deleted.
      if (donationCount > 0 || expenseCount > 0) {
        const archived = await prisma.donationProject.update({
          where: { id },
          data: { status: 'ARCHIVED', deletedAt: new Date() },
        });
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'PROJECT_ARCHIVED',
            entityType: 'DonationProject',
            entityId: archived.id,
            metadata: { donationCount, expenseCount },
          },
        });
        return NextResponse.json({
          success: true,
          data: {
            message:
              'এই প্রকল্পে দান বা খরচের রেকর্ড আছে, তাই মুছে ফেলা হয়নি — বরং ওয়েবসাইট থেকে লুকিয়ে আর্কাইভ করা হয়েছে।',
          },
        });
      }

      await prisma.donationProject.delete({ where: { id } });
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'PROJECT_DELETED',
          entityType: 'DonationProject',
          entityId: id,
          metadata: {},
        },
      });
      return NextResponse.json({ success: true, data: { message: 'প্রকল্পটি মুছে ফেলা হয়েছে।' } });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Save Website Content
  // --------------------------------------------------------------------------
  if (path === 'admin/site-content' || path === 'admin/site-content/reset') {
    const editor = await getContentEditor(request);
    if (!editor) {
      return NextResponse.json(
        { success: false, error: { message: 'এই কাজটি করার অনুমতি আপনার নেই।' } },
        { status: 403 }
      );
    }

    const isReset = path.endsWith('/reset');

    try {
      if (isReset) {
        await prisma.siteContent.deleteMany({});
        await prisma.siteContent.createMany({
          data: Object.entries(DEFAULT_CONTENT).map(([key, value]) => ({
            key,
            section: key.split('.')[0],
            value,
          })),
          skipDuplicates: true,
        });
        await prisma.auditLog.create({
          data: {
            actorId: editor.id,
            action: 'SITE_CONTENT_RESET',
            entityType: 'SiteContent',
            entityId: 'all',
            metadata: { count: Object.keys(DEFAULT_CONTENT).length },
          },
        });
        return NextResponse.json({
          success: true,
          data: {
            message: 'সব লেখা আগের অবস্থায় ফিরিয়ে আনা হয়েছে।',
            content: await readSiteContent(),
          },
        });
      }

      const { values, errors } = sanitizeContentInput(body?.content ?? body ?? {});
      if (errors.length > 0) {
        return NextResponse.json(
          { success: false, error: { message: errors.join(' ') } },
          { status: 400 }
        );
      }

      await prisma.$transaction(
        Object.entries(values).map(([key, value]) =>
          prisma.siteContent.upsert({
            where: { key },
            update: { value, section: key.split('.')[0], updatedById: editor.id },
            create: { key, section: key.split('.')[0], value, updatedById: editor.id },
          })
        )
      );

      await prisma.auditLog.create({
        data: {
          actorId: editor.id,
          action: 'SITE_CONTENT_UPDATED',
          entityType: 'SiteContent',
          entityId: 'bulk',
          metadata: { keys: Object.keys(values) },
        },
      });

      return NextResponse.json({
        success: true,
        data: {
          message: 'লেখাগুলো সফলভাবে সংরক্ষণ করা হয়েছে।',
          content: await readSiteContent(),
        },
      });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: `Route POST /api/${path} not found` } },
    { status: 404 }
  );
}

// ============================================================================
// PATCH & PUT Handlers
// ============================================================================
export async function PATCH(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';
  const body = await request.json().catch(() => ({}));

  const gate = await mutationGate(request, path);
  if (gate) return gate;

  // /api/admin/blood-donors/:id
  if (path.startsWith('admin/blood-donors/')) {
    const { user, error } = await requirePermission(request, PERMISSIONS.BLOOD_DONOR_MANAGE);
    if (error) return error;

    const id = path.split('/')[2];
    if (!id) return badRequest('ডোনার আইডি প্রয়োজন।');

    try {
      const updated = await prisma.bloodDonor.update({
        where: { id },
        data: {
          ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
          ...(typeof body.isAvailable === 'boolean' ? { isAvailable: body.isAvailable } : {}),
        },
      });
      await prisma.auditLog
        .create({
          data: {
            actorId: user!.id,
            action: 'BLOOD_DONOR_UPDATED',
            entityType: 'BloodDonor',
            entityId: id,
            ipAddress: clientIp(request),
          },
        })
        .catch(() => undefined);
      return NextResponse.json({ success: true, data: updated });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: `Route PATCH /api/${path} not found` } },
    { status: 404 }
  );
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  return POST(request, { params });
}
