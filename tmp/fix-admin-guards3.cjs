// Same intent as fix-admin-guards.cjs, but matches ASCII-only fragments so
// Unicode normalisation in the Bengali messages can never block the patch.
// Usage: node tmp/fix-admin-guards3.cjs
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'apps', 'web', 'app', 'api', '[...slug]', 'route.ts');
let src = fs.readFileSync(file, 'utf8');
const before = src;
const applied = [];

function apply(label, pattern, replacement) {
  if (!pattern.test(src)) {
    console.log(`skip (no match): ${label}`);
    return;
  }
  src = src.replace(pattern, replacement);
  applied.push(label);
}

// 1. Expense creation guard: keep the 401/403 the helper produced and drop the
// unreachable duplicate check that followed it.
apply(
  'expense guard',
  /const \{ user: adminUser \} = await requireAnyPermission\(request, \[PERMISSIONS\.EXPENSE_MANAGE, PERMISSIONS\.PROJECT_MANAGE\]\);\r?\n\s*if \(!adminUser\) return forbidden\([^\n]*\);\r?\n\s*if \(!adminUser\) return NextResponse\.json\([^\n]*\);/,
  [
    'const { user: expenseAdmin, error: expenseError } = await requireAnyPermission(request, [',
    '        PERMISSIONS.EXPENSE_MANAGE,',
    '        PERMISSIONS.PROJECT_MANAGE,',
    '      ]);',
    '      if (!expenseAdmin) return expenseError;',
  ].join('\n')
);

// 2. Expense record + audit now reference the renamed variable.
apply(
  'expense actor',
  /createdById: adminUser\.id,(\r?\n\s*)approvedById: adminUser\.id,/,
  'createdById: expenseAdmin.id,$1approvedById: expenseAdmin.id,'
);
apply(
  'expense audit actor',
  /actorId: adminUser\.id,(\r?\n\s*)action: 'EXPENSE_RECORDED',/,
  "actorId: expenseAdmin.id,$1action: 'EXPENSE_RECORDED',"
);

// 3. Help request approve + reject guards (two identical pairs).
apply(
  'help-request guards',
  /const \{ user: adminUser \} = await requirePermission\(request, PERMISSIONS\.HELP_REQUEST_REVIEW\);\r?\n\s*if \(!adminUser\) return forbidden\([^\n]*\);/g,
  [
    'const { user: reviewAdmin, error: reviewError } = await requirePermission(request, PERMISSIONS.HELP_REQUEST_REVIEW);',
    '      if (!reviewAdmin) return reviewError;',
  ].join('\n')
);
apply('help-request actor', /reviewedById: adminUser\.id,/g, 'reviewedById: reviewAdmin.id,');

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
