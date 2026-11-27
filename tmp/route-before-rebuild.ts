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

/** Use when a panel needs read access from more than one kind of role. */
async function requireAnyPermission(request: NextRequest, allowed: Permission[]) {
  const user = await getSessionUser(request);
  if (!user) return { user: null, error: forbidden('আগে অ্যাডমিন হিসেবে লগইন করুন।') };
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
      if (!p || p.deletedAt) return NextResponse.json({ success: false, error: { message: 'Project not found' } }, { status: 404 });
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
      return NextResponse.json({ success: false, error: { message: 'Project not found' } }, { status: 404 });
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
    const user = await getSessionUser(request);
    if (!user) return unauthorized('লগইন করুন।');

    const amountBdt = parseBdtAmount(body.amountBdt ?? 10);
    if (!amountBdt) return badRequest('দৈনিক পরিমাণ পূর্ণসংখ্যায় দিন (সর্বনিম্ন ৳১)।');

    const reminderTime = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '';
    if (reminderTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)) {
      return badRequest('রিমাইন্ডারের সময় ২৪ ঘণ্টার ফরম্যাটে দিন (যেমন: 09:00)।');
    }

    const projectId = cleanText(body.projectId, 64) || 'proj_general';
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : true;

    try {
      const project = await prisma.donationProject.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true },
      });
      if (!project) return badRequest('নির্বাচিত প্রকল্পটি পাওয়া যায়নি।', 404);

      const pref = await prisma.dailySadaqahPreference.upsert({
        where: { userId: user.id },
        update: {
          projectId,
          amountBdt,
          enabled,
          reminderTime: reminderTime || '09:00',
        },
        create: {
          userId: user.id,
          projectId,
          amountBdt,
          enabled,
          reminderTime: reminderTime || '09:00',
        },
      });
      return NextResponse.json({ success: true, data: { message: 'দৈনিক সাদাকা সেটিংস সফলভাবে সংরক্ষিত হয়েছে।', preference: pref } });
    } catch (e: unknown) {
      return NextResponse.json({ success: false, error: { message: (e as Error).message } }, { status: 500 });
    }
  }

  // --------------------------------------------------------------------------
  // Admin Action: Approve Donation
  // --------------------------------------------------------------------------
  if (path.startsWith('admin/donations/') && path.endsWith('/approve')) {
    const id = path.split('/')[2];
    try {
      const donation = await prisma.donation.findUnique({ where: { id } });
      if (!donation) return NextResponse.json({ success: false, error: { message: 'দান পাওয়া যায়নি।' } }, { status: 404 });

      const { user: adminUser } = await requirePermission(request, PERMISSIONS.DONATION_REVIEW);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');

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
            actorId: adminUser.id,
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
      if (!donation) return NextResponse.json({ success: false, error: { message: 'দান পাওয়া যায়নি।' } }, { status: 404 });

      const { user: adminUser } = await requirePermission(request, PERMISSIONS.DONATION_REVIEW);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');

      await prisma.$transaction([
        prisma.donation.update({
          where: { id },
          data: { status: 'REJECTED' },
        }),
        prisma.auditLog.create({
          data: {
            actorId: adminUser.id,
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
      const { user: adminUser } = await requireAnyPermission(request, [PERMISSIONS.EXPENSE_MANAGE, PERMISSIONS.PROJECT_MANAGE]);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');
      if (!adminUser) return NextResponse.json({ success: false, error: { message: 'অ্যাডমিন ইউজার পাওয়া যায়নি।' } }, { status: 401 });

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
          createdById: adminUser.id,
          approvedById: adminUser.id,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: adminUser.id,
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
      const { user: adminUser } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');
      const updated = await prisma.helpRequest.update({
        where: { id },
        data: {
          status: 'VERIFIED',
          publicVisibility: true,
          adminNotes: body.adminNotes || null,
          reviewedById: adminUser.id,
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
      const { user: adminUser } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');
      const updated = await prisma.helpRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          publicVisibility: false,
          adminNotes: body.adminNotes || null,
          reviewedById: adminUser.id,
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

  return NextResponse.json({ success: false, error: { message: `Route POST /api/${path} not found` } }, { status: 404 });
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

  return NextResponse.json({ success: false, error: { message: `Route PATCH /api/${path} not found` } }, { status: 404 });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  return POST(request, { params });
}
