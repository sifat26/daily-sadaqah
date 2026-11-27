const fs = require('fs');
const src = fs.readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8');
const lines = src.split(/\r\n|\n|\r/);
const idx = [];
lines.forEach((l, i) => {
  const t = l.trim();
  if (t.startsWith('if (path') && t.includes("'admin/")) idx.push(i);
});
const out = [];
idx.forEach((start, k) => {
  const end = k + 1 < idx.length ? idx[k + 1] : lines.length;
  const body = lines.slice(start, end).join('\n');
  const guards = ['requirePermission', 'requireAnyPermission', 'getContentEditor', 'getSessionUser']
    .filter((g) => body.includes(g + '('))
    .join('+');
  out.push(`${guards ? 'GUARDED' : '**UNGUARDED**'}  L${start + 1}  [${guards || '-'}]  ${lines[start].trim().slice(0, 60)}`);
});
fs.writeFileSync('tmp/audit-guards2.txt', out.join('\n'));
