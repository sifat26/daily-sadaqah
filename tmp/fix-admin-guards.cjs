// Replaces the "flatten every refusal into 403" guards in the admin POST
// handlers with the exact response the permission helper already produced
// (401 when signed out, 403 when signed in without the capability).
// Usage: node tmp/fix-admin-guards.cjs
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'apps', 'web', 'app', 'api', '[...slug]', 'route.ts');
let src = fs.readFileSync(file, 'utf8');
const before = src;
const applied = [];
const EOL = src.includes('\r\n') ? '\r\n' : '\n';
const nl = (text) => text.split('\n').join(EOL);

function swap(label, from, to) {
  const needle = nl(from);
  if (!src.includes(needle)) {
    console.log(`skip (not found): ${label}`);
    return;
  }
  src = src.replace(needle, nl(to));
  applied.push(label);
}

// 1. Expense creation (also drops the unreachable duplicate 401 check).
swap(
  'expense guard',
  `      const { user: adminUser } = await requireAnyPermission(request, [PERMISSIONS.EXPENSE_MANAGE, PERMISSIONS.PROJECT_MANAGE]);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');
      if (!adminUser) return NextResponse.json({ success: false, error: { message: 'অ্যাডমিন ইউজার পাওয়া যায়নি।' } }, { status: 401 });`,
  `      const { user: expenseAdmin, error: expenseError } = await requireAnyPermission(request, [
        PERMISSIONS.EXPENSE_MANAGE,
        PERMISSIONS.PROJECT_MANAGE,
      ]);
      if (!expenseAdmin) return expenseError;`
);
swap(
  'expense actor',
  `          createdById: adminUser.id,
          approvedById: adminUser.id,`,
  `          createdById: expenseAdmin.id,
          approvedById: expenseAdmin.id,`
);

// 2. Help request approve / reject (two identical guard pairs).
for (let round = 1; round <= 2; round += 1) {
  swap(
    `help-request guard ${round}`,
    `      const { user: adminUser } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');`,
    `      const { user: reviewAdmin, error: reviewError } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!reviewAdmin) return reviewError;`
  );
}
swap(
  'help-request actor',
  `          reviewedById: adminUser.id,`,
  `          reviewedById: reviewAdmin.id,`
);
swap(
  'help-request actor (2)',
  `          reviewedById: adminUser.id,`,
  `          reviewedById: reviewAdmin.id,`
);

// 3. Any remaining adminUser reference would now be undefined; report instead of
// silently writing a broken file.
const leftover = src.match(/adminUser/g);
if (leftover) {
  console.log(`ABORT: ${leftover.length} adminUser reference(s) still present`);
  process.exit(1);
}

if (src === before) {
  console.log('No changes applied (already patched?).');
  process.exit(0);
}

fs.writeFileSync(file, src, 'utf8');
console.log('Applied:', applied.join(', '));

// 1. Expense creation (also drops the unreachable duplicate 401 check).
swap(
  'expense guard',
  `const { user: adminUser } = await requireAnyPermission(request, [PERMISSIONS.EXPENSE_MANAGE, PERMISSIONS.PROJECT_MANAGE]);`,
  `const { user: expenseAdmin, error: expenseError } = await requireAnyPermission(request, [
        PERMISSIONS.EXPENSE_MANAGE,
        PERMISSIONS.PROJECT_MANAGE,
      ]);`
);
swap(
  'expense guard body',
  `if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');
      if (!adminUser) return NextResponse.json({ success: false, error: { message: 'অ্যাডমিন ইউজার পাওয়া যায়নি।' } }, { status: 401 });`,
  `if (!expenseAdmin) return expenseError;`
);
swap(
  'expense actor',
  `createdById: adminUser.id,
          approvedById: adminUser.id,`,
  `createdById: expenseAdmin.id,
          approvedById: expenseAdmin.id,`
);

// 2. Help request approve / reject (two identical guard pairs).
const helpGuard = `const { user: adminUser } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!adminUser) return forbidden('এই কাজটি করার অনুমতি আপনার নেই।');`;
const helpReplacement = `const { user: reviewAdmin, error: reviewError } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);
      if (!reviewAdmin) return reviewError;`;
while (src.includes(helpGuard)) {
  src = src.replace(helpGuard, helpReplacement);
  applied.push('help-request guard');
}
swap('help-request actor', 'reviewedById: adminUser.id,', 'reviewedById: reviewAdmin.id,');

// 3. Any remaining adminUser reference would now be undefined; report instead of
// silently writing a broken file.
const leftover = src.match(/adminUser/g);
if (leftover) {
  console.log(`ABORT: ${leftover.length} adminUser reference(s) still present`);
  process.exit(1);
}

if (src === before) {
  console.log('No changes applied (already patched?).');
  process.exit(0);
}

fs.writeFileSync(file, src, 'utf8');
console.log('Applied:', applied.join(', '));
