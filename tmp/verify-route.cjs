const fs = require('fs');
const target = 'apps/web/app/api/[...slug]/route.ts';
const src = fs.readFileSync(target, 'utf8');
const lines = src.split(/\r?\n/);

const checks = {
  'BLOOD_GROUPS definitions': /const BLOOD_GROUPS = \{/,
  'no bgFormatted': (s) => !s.includes('bgFormatted'),
  'no ds_session literal': (s) => !s.includes("'ds_session'"),
  'BLOOD_GROUPS used in handler': /contactPhone: phone\.e164,/,
  'applicantId: user.id': /applicantId: user\.id,/,
  'applicantPhone.e164': /applicantPhone: applicantPhone\.e164,/,
  'userId: user.id in blood donor upsert': /where: \{ userId: user\.id \}/,
  'help category whitelist': /HELP_CATEGORIES\.includes/,
  'daily amount parse': /parseBdtAmount\(body\.amountBdt \?\? 10/,
  'daily project resolve': /donationProject\.findFirst/,
  'donations duplicate guard': /DUPLICATE_TRANSACTION/,
  'login throttle': /isRateLimited\(throttleKey/,
  'google token verified': /verifyGoogleIdToken\(credential, audience\)/,
  'change password audit': /PASSWORD_CHANGED/,
  'admin audit guard': /PERMISSIONS\.AUDIT_VIEW/,
  'site content public': /path === 'site-content'/,
  'POST logout short circuit': /if \(path === 'auth\/logout'\) return logout\(request\);/,
};

let failed = 0;
for (const [name, rule] of Object.entries(checks)) {
  const ok = typeof rule === 'function' ? rule(src) : rule.test(src);
  if (!ok) failed++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}`);
}

const counts = (needle) => src.split(needle).length - 1;
const dupes = ['getSessionUser(request)', 'export async function GET(', 'export async function POST(', 'mutationGate(request, path)'];
for (const d of dupes) console.log('count', d, '=>', counts(d));

const fnNames = [...src.matchAll(/^(?:async )?function ([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
const duplicateFns = fnNames.filter((n, i) => fnNames.indexOf(n) !== i);
console.log('duplicate helper functions:', duplicateFns.length ? duplicateFns.join(', ') : 'none');

console.log('total lines:', lines.length);
console.log(failed === 0 ? 'ALL CHECKS PASSED' : `${failed} CHECK(S) FAILED`);
process.exitCode = failed === 0 ? 0 : 1;
