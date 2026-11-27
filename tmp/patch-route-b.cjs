const { patch } = require('./patch-lib.cjs');

const ROUTE = 'apps/web/app/api/[...slug]/route.ts';

patch(ROUTE, [
  [
    'auth/me',
    `  if (path === 'auth/me') {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ success: true, data: { user: null, permissions: [] } });
    }
    const role = user.role.name;
    return NextResponse.json({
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
      },
    });
  }`,
    `  if (path === 'auth/me') {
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
  }`,
  ],
  [
    'donations/my-owner-only',
    `      const donations = await prisma.donation.findMany({
        where: {
          OR: [{ userId: user.id }, { senderPhone: user.phone }],
        },`,
    `      // Only donations submitted while signed in belong to this account. Matching
      // on the typed sender phone would let anyone who registers a stranger's
      // number read that stranger's giving history.
      const donations = await prisma.donation.findMany({
        where: { userId: user.id },`,
  ],
  [
    'donations/my-summary',
    `      let totalVerifiedBdt = 0;
      let verifiedCount = 0;
      let pendingCount = 0;

      const formatted = donations.map((d) => {
        const amt = Number(d.amountBdt);
        if (d.status === 'VERIFIED') {
          totalVerifiedBdt += amt;
          verifiedCount++;
        } else if (d.status === 'PENDING') {
          pendingCount++;
        }`,
    `      let totalVerifiedBdt = 0;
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
        }`,
  ],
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

// Every summary payload (anonymous + signed-in + error fallback) gains totalPendingBdt.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', ROUTE);
let text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const before = text;
text = text
  .split('{ totalVerifiedBdt: 0, verifiedCount: 0, pendingCount: 0 }')
  .join('{ totalVerifiedBdt: 0, totalPendingBdt: 0, verifiedCount: 0, pendingCount: 0 }')
  .split('summary: { totalVerifiedBdt, verifiedCount, pendingCount }')
  .join('summary: { totalVerifiedBdt, totalPendingBdt, verifiedCount, pendingCount }');
if (text !== before) {
  fs.writeFileSync(file, text.includes('\r\n') ? text.replace(/\n/g, '\r\n') : text);
  console.log('OK   [summary-pending]');
}
