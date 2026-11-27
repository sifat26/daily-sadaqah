const fs = require('fs');
const path = require('path');
const { normalize } = require('./patch-range.cjs');

const file = path.join(__dirname, '..', 'apps/web/app/api/[...slug]/route.ts');
const raw = fs.readFileSync(file, 'utf8');
const crlf = raw.includes('\r\n');
let text = normalize(raw);
const report = [];
function step(label, fn) {
  const before = text;
  text = fn(text);
  report.push(`${text === before ? 'MISS' : 'OK  '} [${label}]`);
}

// 1. The inline logout handler moves into a helper so the POST entry point can
//    short-circuit it before the CSRF check.
step('remove-inline-logout', (src) =>
  src.replace(
    /  if \(path === 'auth\/logout'\) \{\n[\s\S]*?\n    return response;\n  \}\n\n/,
    ''
  )
);

// 2. Helpers: logout (CSRF-exempt) and the shared mutation gate.
step('add-helpers', (src) =>
  src.replace(
    `// Admin-only routes must never fall back to "the first admin user in the database" —`,
    `/**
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

// Admin-only routes must never fall back to "the first admin user in the database" —`
  )
);

// 3. PATCH /admin/blood-donors/:id was reachable by anyone.
step('patch-blood-donor-guard', (src) =>
  src.replace(
    `  if (path.startsWith('admin/blood-donors/')) {
    const id = path.split('/')[2];
    try {`,
    `  if (path.startsWith('admin/blood-donors/')) {
    const { user, error } = await requirePermission(request, PERMISSIONS.BLOOD_DONOR_MANAGE);
    if (error) return error;

    const id = path.split('/')[2];
    if (!id) return badRequest('ডোনার আইডি প্রয়োজন।');

    try {`
  )
);

step('patch-blood-donor-audit', (src) =>
  src.replace(
    `      const updated = await prisma.bloodDonor.update({
        where: { id },
        data: {
          ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
          ...(typeof body.isAvailable === 'boolean' ? { isAvailable: body.isAvailable } : {}),
        },
      });
      return NextResponse.json({ success: true, data: updated });`,
    `      const updated = await prisma.bloodDonor.update({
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
      return NextResponse.json({ success: true, data: updated });`
  )
);

fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
console.log(report.join('\n'));
