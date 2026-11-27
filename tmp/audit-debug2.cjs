const fs = require('fs');
const out = [];
const src = fs.readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8');
const lines = src.split(/\r?\n/);
const sample = lines.find((l) => l.includes("'admin/donations'"));
out.push('sample json: ' + JSON.stringify(sample));
out.push('codes: ' + [...sample].slice(0, 14).map((c) => c.charCodeAt(0)).join(','));
out.push('indexOf path: ' + sample.indexOf('path'));
const variants = {
  a: /path ===/,
  b: /path ={3}/,
  c: /path (===|\.startsWith)/,
  d: /path/,
};
for (const [k, re] of Object.entries(variants)) out.push(`variant ${k}: ${re.test(sample)}`);
fs.writeFileSync('tmp/audit-debug2.txt', out.join('\n'));
